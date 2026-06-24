import { z } from "zod";
import { rpsEngine, rpsChoiceSchema, type RpsChoice } from "../../game-engines/rock-paper-scissors/rpsEngine.js";
import { storageConfig } from "../../config/storageConfig.js";
import { getRedisClient } from "../../storage/redisClient.js";
import { roomRepository } from "../rooms/roomRepository.js";
import { gameRoomSchema, type GameRoom, type RoomParticipant } from "../rooms/roomModel.js";
import { statsRepository } from "../stats/statsRepository.js";
import type { RpsMatchState, RpsPlayerState } from "./realtimeModel.js";

type MutableRpsMatchState = RpsMatchState & {
  choices: Map<string, RpsChoice>;
  nextRoundTimer: NodeJS.Timeout | null;
  roundTimer: NodeJS.Timeout | null;
};

type MatchStoreListener = (state: RpsMatchState) => void;

const roundResultDelayMs = 1500;
const redisFailureBackoffMs = 5000;
const matches = new Map<string, MutableRpsMatchState>();
const connectedUsersByRoom = new Map<string, Set<string>>();
const listenersByRoom = new Map<string, Set<MatchStoreListener>>();
let redisUnavailableUntil = 0;

const rpsMatchKeys = {
  all: "rps:matches",
  match: (roomId: string): string => `rps:match:${roomId}`
};

const storedRpsMatchStateSchema = z.object({
  choices: z.array(z.tuple([z.string(), rpsChoiceSchema])),
  finalResult: z
    .object({
      loserUserId: z.string(),
      reason: z.enum(["normal", "disconnect", "quit"]),
      winnerUserId: z.string()
    })
    .nullable(),
  guestScore: z.number().int().min(0),
  hostScore: z.number().int().min(0),
  lastRound: z
    .object({
      guestChoice: rpsChoiceSchema.nullable(),
      hostChoice: rpsChoiceSchema.nullable(),
      outcome: z.enum(["host_win", "guest_win", "draw", "void"]),
      reason: z.enum(["normal", "timeout"]),
      round: z.number().int().min(1)
    })
    .nullable(),
  phase: z.enum(["waiting", "choosing", "round_result", "finished"]),
  room: gameRoomSchema,
  round: z.number().int().min(1),
  roundDeadlineAt: z.string().nullable()
});

type StoredRpsMatchState = z.infer<typeof storedRpsMatchStateSchema>;

const toPlayerState = (
  participant: RoomParticipant,
  score: number,
  connectedUserIds: Set<string>,
  choices: Map<string, RpsChoice>
): RpsPlayerState => ({
  ...participant,
  connected: connectedUserIds.has(participant.userId),
  hasChosen: choices.has(participant.userId),
  score
});

const cloneState = (state: MutableRpsMatchState): RpsMatchState => ({
  finalResult: state.finalResult,
  lastRound: state.lastRound,
  phase: state.phase,
  players: state.players,
  room: state.room,
  round: state.round,
  roundDeadlineAt: state.roundDeadlineAt
});

const emitState = (roomId: string): void => {
  const state = matches.get(roomId);
  const listeners = listenersByRoom.get(roomId);

  if (!state || !listeners) {
    return;
  }

  const snapshot = cloneState(state);

  for (const listener of listeners) {
    listener(snapshot);
  }
};

const clearRoundTimers = (state: MutableRpsMatchState): void => {
  if (state.roundTimer) {
    clearTimeout(state.roundTimer);
    state.roundTimer = null;
  }

  if (state.nextRoundTimer) {
    clearTimeout(state.nextRoundTimer);
    state.nextRoundTimer = null;
  }
};

const getConnectedUsers = (roomId: string): Set<string> => connectedUsersByRoom.get(roomId) ?? new Set();

const shouldUseRedis = (): boolean =>
  storageConfig.rpsMatches.store === "redis" && Date.now() >= redisUnavailableUntil;

const markRedisUnavailable = (): void => {
  redisUnavailableUntil = Date.now() + redisFailureBackoffMs;
};

const rebuildPlayers = (state: MutableRpsMatchState): void => {
  const connectedUserIds = getConnectedUsers(state.room.id);
  const hostScore = state.players.host.score;
  const guestScore = state.players.guest?.score ?? 0;

  state.players = {
    host: toPlayerState(state.room.host, hostScore, connectedUserIds, state.choices),
    guest: state.room.guest
      ? toPlayerState(state.room.guest, guestScore, connectedUserIds, state.choices)
      : null
  };
};

const toStoredMatchState = (state: MutableRpsMatchState): StoredRpsMatchState => ({
  choices: [...state.choices.entries()],
  finalResult: state.finalResult,
  guestScore: state.players.guest?.score ?? 0,
  hostScore: state.players.host.score,
  lastRound: state.lastRound,
  phase: state.phase,
  room: state.room,
  round: state.round,
  roundDeadlineAt: state.roundDeadlineAt
});

const fromStoredMatchState = (stored: StoredRpsMatchState, room: GameRoom): MutableRpsMatchState => {
  const choices = new Map<string, RpsChoice>(stored.choices);
  const connectedUserIds = getConnectedUsers(room.id);

  return {
    choices,
    finalResult: stored.finalResult,
    lastRound: stored.lastRound,
    nextRoundTimer: null,
    phase: stored.phase,
    players: {
      host: toPlayerState(room.host, stored.hostScore, connectedUserIds, choices),
      guest: room.guest ? toPlayerState(room.guest, stored.guestScore, connectedUserIds, choices) : null
    },
    room,
    round: stored.round,
    roundDeadlineAt: stored.roundDeadlineAt,
    roundTimer: null
  };
};

const persistMatchState = async (state: MutableRpsMatchState): Promise<void> => {
  if (!shouldUseRedis()) {
    return;
  }

  const client = await getRedisClient();
  await client.set(rpsMatchKeys.match(state.room.id), JSON.stringify(toStoredMatchState(state)), {
    EX: storageConfig.rpsMatches.ttlSeconds
  });
  await client.zAdd(rpsMatchKeys.all, {
    score: new Date(state.room.createdAt).getTime(),
    value: state.room.id
  });
};

const persistMatchStateSafely = async (state: MutableRpsMatchState): Promise<void> => {
  await persistMatchState(state).catch(() => {
    markRedisUnavailable();
  });
};

const loadStoredMatchState = async (roomId: string): Promise<StoredRpsMatchState | null> => {
  if (!shouldUseRedis()) {
    return null;
  }

  let rawValue: string | null;

  try {
    const client = await getRedisClient();
    rawValue = await client.get(rpsMatchKeys.match(roomId));

    if (!rawValue) {
      await client.zRem(rpsMatchKeys.all, roomId);
      return null;
    }
  } catch {
    markRedisUnavailable();
    return null;
  }

  try {
    const parsed = storedRpsMatchStateSchema.safeParse(JSON.parse(rawValue) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

const clearStoredMatchStates = async (): Promise<void> => {
  if (!shouldUseRedis()) {
    return;
  }

  const client = await getRedisClient();
  const roomIds = await client.zRange(rpsMatchKeys.all, 0, -1);
  const keys = [...roomIds.map(rpsMatchKeys.match), rpsMatchKeys.all];

  if (keys.length) {
    await client.del(keys);
  }
};

const finishMatch = async (
  state: MutableRpsMatchState,
  winnerUserId: string,
  loserUserId: string,
  reason: "normal" | "disconnect" | "quit"
): Promise<void> => {
  clearRoundTimers(state);
  state.phase = "finished";
  state.roundDeadlineAt = null;
  state.finalResult = {
    loserUserId,
    reason,
    winnerUserId
  };
  await statsRepository.recordMatch({
    endReason: reason,
    finalScore: {
      guest: state.players.guest?.score ?? 0,
      host: state.players.host.score
    },
    gameId: state.room.gameId,
    gameKey: state.room.gameKey,
    loserUserId,
    roomId: state.room.id,
    winnerUserId
  });
  const finishedRoom = await roomRepository.finishRoom(state.room.id);
  state.room = finishedRoom ?? state.room;
  rebuildPlayers(state);
  await persistMatchStateSafely(state);
  emitState(state.room.id);
};

const emitFinishedFallback = (state: MutableRpsMatchState): void => {
  rebuildPlayers(state);
  emitState(state.room.id);
};

const startRound = async (state: MutableRpsMatchState): Promise<void> => {
  clearRoundTimers(state);
  state.phase = "choosing";
  state.lastRound = null;
  state.choices.clear();
  state.roundDeadlineAt = new Date(Date.now() + state.room.config.roundSeconds * 1000).toISOString();
  rebuildPlayers(state);

  state.roundTimer = setTimeout(() => {
    void settleRound(state.room.id, true);
  }, state.room.config.roundSeconds * 1000);

  await persistMatchStateSafely(state);
  emitState(state.room.id);
};

const scheduleNextRound = (state: MutableRpsMatchState): void => {
  state.nextRoundTimer = setTimeout(() => {
    state.round += 1;
    void startRound(state);
  }, roundResultDelayMs);
};

const restoreRoundTimers = (state: MutableRpsMatchState): void => {
  clearRoundTimers(state);

  if (state.phase === "choosing" && state.roundDeadlineAt) {
    const delayMs = Math.max(0, new Date(state.roundDeadlineAt).getTime() - Date.now());
    state.roundTimer = setTimeout(() => {
      void settleRound(state.room.id, true);
    }, delayMs);
  }

  if (state.phase === "round_result" && !state.finalResult) {
    scheduleNextRound(state);
  }
};

const settleRound = async (roomId: string, isTimeout: boolean): Promise<void> => {
  const state = matches.get(roomId);

  if (!state || state.phase !== "choosing" || !state.room.guest) {
    return;
  }

  clearRoundTimers(state);

  const result = rpsEngine.judgeRound({
    guestChoice: state.choices.get(state.room.guest.userId) ?? null,
    hostChoice: state.choices.get(state.room.host.userId) ?? null,
    isTimeout
  });

  let hostScore = state.players.host.score;
  let guestScore = state.players.guest?.score ?? 0;

  if (result.outcome === "host_win") {
    hostScore += 1;
  }

  if (result.outcome === "guest_win") {
    guestScore += 1;
  }

  state.players.host.score = hostScore;

  if (state.players.guest) {
    state.players.guest.score = guestScore;
  }

  state.phase = "round_result";
  state.roundDeadlineAt = null;
  state.lastRound = {
    ...result,
    round: state.round
  };
  rebuildPlayers(state);
  await persistMatchStateSafely(state);
  emitState(roomId);

  if (hostScore >= state.room.config.winTarget) {
    await finishMatch(state, state.room.host.userId, state.room.guest.userId, "normal").catch(() => {
      emitFinishedFallback(state);
    });
    return;
  }

  if (guestScore >= state.room.config.winTarget) {
    await finishMatch(state, state.room.guest.userId, state.room.host.userId, "normal").catch(() => {
      emitFinishedFallback(state);
    });
    return;
  }

  scheduleNextRound(state);
};

const createMatchState = (room: GameRoom): MutableRpsMatchState => {
  const choices = new Map<string, RpsChoice>();
  const connectedUserIds = getConnectedUsers(room.id);

  return {
    choices,
    finalResult: null,
    lastRound: null,
    nextRoundTimer: null,
    phase: "waiting",
    players: {
      host: toPlayerState(room.host, 0, connectedUserIds, choices),
      guest: room.guest ? toPlayerState(room.guest, 0, connectedUserIds, choices) : null
    },
    room,
    round: 1,
    roundDeadlineAt: null,
    roundTimer: null
  };
};

const getOrCreateMatch = async (room: GameRoom): Promise<MutableRpsMatchState> => {
  const current = matches.get(room.id);

  if (current) {
    current.room = room;
    rebuildPlayers(current);
    return current;
  }

  const stored = await loadStoredMatchState(room.id).catch(() => null);
  const match = stored ? fromStoredMatchState(stored, room) : createMatchState(room);
  matches.set(room.id, match);
  restoreRoundTimers(match);
  return match;
};

const canStart = (state: MutableRpsMatchState): boolean => {
  if (!state.room.guest || state.phase !== "waiting") {
    return false;
  }

  const connectedUserIds = getConnectedUsers(state.room.id);
  return connectedUserIds.has(state.room.host.userId) && connectedUserIds.has(state.room.guest.userId);
};

const maybeStartMatch = async (state: MutableRpsMatchState): Promise<void> => {
  if (!canStart(state)) {
    emitState(state.room.id);
    return;
  }

  const playingRoom = await roomRepository.markPlaying(state.room.id);

  if (playingRoom) {
    state.room = playingRoom;
  }

  await startRound(state);
};

export const rpsMatchStore = {
  async clear(): Promise<void> {
    for (const state of matches.values()) {
      clearRoundTimers(state);
    }

    matches.clear();
    connectedUsersByRoom.clear();
    listenersByRoom.clear();
    await clearStoredMatchStates().catch(() => undefined);
  },

  async connect(room: GameRoom, userId: string, listener: MatchStoreListener): Promise<RpsMatchState> {
    const connectedUserIds = connectedUsersByRoom.get(room.id) ?? new Set<string>();
    connectedUserIds.add(userId);
    connectedUsersByRoom.set(room.id, connectedUserIds);

    const listeners = listenersByRoom.get(room.id) ?? new Set<MatchStoreListener>();
    listeners.add(listener);
    listenersByRoom.set(room.id, listeners);

    const state = await getOrCreateMatch(room);
    rebuildPlayers(state);
    await maybeStartMatch(state);

    return cloneState(state);
  },

  async disconnect(roomId: string, userId: string, listener: MatchStoreListener): Promise<void> {
    const listeners = listenersByRoom.get(roomId);
    listeners?.delete(listener);

    const connectedUserIds = connectedUsersByRoom.get(roomId);
    connectedUserIds?.delete(userId);

    const state = matches.get(roomId);

    if (!state) {
      return;
    }

    rebuildPlayers(state);

    if (state.phase === "choosing" || state.phase === "round_result") {
      const hostUserId = state.room.host.userId;
      const guestUserId = state.room.guest?.userId;

      if (guestUserId && (userId === hostUserId || userId === guestUserId)) {
        const winnerUserId = userId === hostUserId ? guestUserId : hostUserId;
        await finishMatch(state, winnerUserId, userId, "disconnect").catch(() => {
          emitFinishedFallback(state);
        });
        return;
      }
    }

    emitState(roomId);
  },

  async getState(room: GameRoom): Promise<RpsMatchState> {
    return cloneState(await getOrCreateMatch(room));
  },

  async choose(roomId: string, userId: string, choice: unknown): Promise<RpsMatchState> {
    const state = matches.get(roomId);
    const parsedChoice = rpsChoiceSchema.parse(choice);

    if (!state) {
      throw new Error("房间对战状态不存在。");
    }

    if (state.phase !== "choosing") {
      throw new Error("当前不能出拳。");
    }

    if (userId !== state.room.host.userId && userId !== state.room.guest?.userId) {
      throw new Error("你不在这个房间。");
    }

    state.choices.set(userId, parsedChoice);
    rebuildPlayers(state);
    await persistMatchStateSafely(state);
    emitState(roomId);

    const guestUserId = state.room.guest?.userId;

    if (guestUserId && state.choices.has(state.room.host.userId) && state.choices.has(guestUserId)) {
      await settleRound(roomId, false);
    }

    return cloneState(state);
  }
};

export type RpsMatchStore = typeof rpsMatchStore;
