import { randomInt, randomUUID } from "node:crypto";
import { storageConfig } from "../../config/storageConfig.js";
import { getRedisClient, type RedisClient } from "../../storage/redisClient.js";
import type { Game } from "../games/gameModel.js";
import type { PublicUser } from "../users/userModel.js";
import {
  calculateWinTarget,
  gameRoomSchema,
  toPublicRoom,
  type BoRule,
  type GameRoom,
  type PublicRoom,
  type RoomType
} from "./roomModel.js";

type CreateRoomInput = {
  bo: BoRule;
  game: Game;
  host: PublicUser;
  roomType: RoomType;
};

type JoinRoomResult =
  | { room: GameRoom; result: "joined" | "already_in_room" }
  | { room: null; result: "not_found" | "not_joinable" | "full" };

type LeaveRoomResult =
  | { room: GameRoom; result: "closed" }
  | { room: null; result: "not_found" | "not_in_room" };

const rooms = new Map<string, GameRoom>();
const roomCodeIndex = new Map<string, string>();

const redisKeys = {
  allRooms: "rooms:all",
  codes: "rooms:codes",
  publicRooms: "rooms:public",
  room: (roomId: string) => `room:${roomId}`,
  roomCode: (roomCode: string) => `room:code:${roomCode}`
};

const secondsToMs = (seconds: number): number => seconds * 1000;

const addMs = (date: Date, ms: number): string => new Date(date.getTime() + ms).toISOString();

const secondsUntil = (isoDate: string, now = new Date()): number =>
  Math.max(1, Math.ceil((new Date(isoDate).getTime() - now.getTime()) / 1000));

const generateRoomCode = async (exists: (code: string) => Promise<boolean>): Promise<string> => {
  let code = "";

  do {
    code = String(randomInt(100000, 1000000));
  } while (await exists(code));

  return code;
};

const toRoomParticipant = (user: PublicUser) => ({
  userId: user.id,
  nickname: user.nickname,
  avatarId: user.avatarId
});

const createRoomSnapshot = async (
  input: CreateRoomInput,
  roomCodeExists: (code: string) => Promise<boolean>
): Promise<GameRoom> => {
  const now = new Date();
  const roomCode = input.roomType === "private" ? await generateRoomCode(roomCodeExists) : null;

  return {
    closedAt: null,
    config: {
      bo: input.bo,
      roundSeconds: 15,
      winTarget: calculateWinTarget(input.bo)
    },
    createdAt: now.toISOString(),
    currentPlayers: 1,
    expiresAt: addMs(now, secondsToMs(storageConfig.rooms.ttlSeconds)),
    gameId: input.game.id,
    gameKey: input.game.gameKey,
    gameName: input.game.name,
    guest: null,
    host: toRoomParticipant(input.host),
    id: randomUUID(),
    inviteExpiresAt: addMs(now, secondsToMs(storageConfig.rooms.inviteTtlSeconds)),
    inviteToken: randomUUID(),
    joinDeadlineAt: addMs(now, secondsToMs(storageConfig.rooms.opponentWaitTtlSeconds)),
    maxPlayers: 2,
    roomCode,
    roomType: input.roomType,
    status: "waiting"
  };
};

const closeExpiredRoom = (room: GameRoom, now = new Date()): GameRoom | null => {
  if (room.status !== "waiting") {
    return null;
  }

  const roomExpired = new Date(room.expiresAt).getTime() <= now.getTime();
  const waitingExpired =
    room.currentPlayers < room.maxPlayers && new Date(room.joinDeadlineAt).getTime() <= now.getTime();

  if (!roomExpired && !waitingExpired) {
    return null;
  }

  return {
    ...room,
    closedAt: now.toISOString(),
    status: "closed"
  };
};

const sortRoomsDesc = (storedRooms: GameRoom[]): GameRoom[] =>
  storedRooms.sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );

const sortRoomsAsc = (storedRooms: GameRoom[]): GameRoom[] =>
  storedRooms.sort(
    (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  );

const isPublicWaitingRoom = (room: GameRoom): boolean =>
  room.roomType === "public" && room.status === "waiting" && room.currentPlayers < room.maxPlayers;

const memoryRoomRepository = {
  async clear(): Promise<void> {
    rooms.clear();
    roomCodeIndex.clear();
  },

  async closeExpiredWaitingRooms(now = new Date()): Promise<void> {
    for (const room of rooms.values()) {
      const closedRoom = closeExpiredRoom(room, now);

      if (closedRoom) {
        rooms.set(room.id, closedRoom);
      }
    }
  },

  async createRoom(input: CreateRoomInput): Promise<GameRoom> {
    const room = await createRoomSnapshot(input, async (code) => roomCodeIndex.has(code));
    rooms.set(room.id, room);

    if (room.roomCode) {
      roomCodeIndex.set(room.roomCode, room.id);
    }

    return room;
  },

  async findById(roomId: string): Promise<GameRoom | null> {
    await this.closeExpiredWaitingRooms();
    return rooms.get(roomId) ?? null;
  },

  async findByRoomCode(roomCode: string): Promise<GameRoom | null> {
    await this.closeExpiredWaitingRooms();
    const roomId = roomCodeIndex.get(roomCode);
    return roomId ? rooms.get(roomId) ?? null : null;
  },

  async finishRoom(roomId: string): Promise<GameRoom | null> {
    const room = rooms.get(roomId);

    if (!room) {
      return null;
    }

    const updatedRoom: GameRoom = {
      ...room,
      closedAt: new Date().toISOString(),
      status: "ended"
    };

    rooms.set(roomId, updatedRoom);
    return updatedRoom;
  },

  async joinRoom(roomId: string, user: PublicUser): Promise<JoinRoomResult> {
    await this.closeExpiredWaitingRooms();
    const room = rooms.get(roomId);

    if (!room) {
      return { room: null, result: "not_found" };
    }

    if (room.host.userId === user.id || room.guest?.userId === user.id) {
      return { room, result: "already_in_room" };
    }

    if (room.status !== "waiting") {
      return { room: null, result: "not_joinable" };
    }

    if (room.currentPlayers >= room.maxPlayers || room.guest) {
      return { room: null, result: "full" };
    }

    const updatedRoom: GameRoom = {
      ...room,
      currentPlayers: 2,
      guest: toRoomParticipant(user)
    };

    rooms.set(room.id, updatedRoom);
    return { room: updatedRoom, result: "joined" };
  },

  async leaveRoom(roomId: string, userId: string): Promise<LeaveRoomResult> {
    await this.closeExpiredWaitingRooms();
    const room = rooms.get(roomId);

    if (!room) {
      return { room: null, result: "not_found" };
    }

    const isHost = room.host.userId === userId;
    const isGuest = room.guest?.userId === userId;

    if (!isHost && !isGuest) {
      return { room: null, result: "not_in_room" };
    }

    const closedRoom: GameRoom = {
      ...room,
      closedAt: new Date().toISOString(),
      status: "closed"
    };

    rooms.set(room.id, closedRoom);
    return { room: closedRoom, result: "closed" };
  },

  async listPublicWaitingRooms(): Promise<PublicRoom[]> {
    await this.closeExpiredWaitingRooms();

    return sortRoomsAsc([...rooms.values()].filter(isPublicWaitingRoom)).map(toPublicRoom);
  },

  async listRooms(): Promise<GameRoom[]> {
    await this.closeExpiredWaitingRooms();
    return sortRoomsDesc([...rooms.values()]);
  },

  async markPlaying(roomId: string): Promise<GameRoom | null> {
    await this.closeExpiredWaitingRooms();
    const room = rooms.get(roomId);

    if (!room || room.status !== "waiting" || !room.guest) {
      return null;
    }

    const updatedRoom: GameRoom = {
      ...room,
      status: "playing"
    };

    rooms.set(roomId, updatedRoom);
    return updatedRoom;
  }
};

const parseStoredRoom = (value: string | null): GameRoom | null => {
  if (!value) {
    return null;
  }

  try {
    const parsed = gameRoomSchema.safeParse(JSON.parse(value) as unknown);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

const removeRoomFromIndexes = async (client: RedisClient, roomId: string): Promise<void> => {
  await Promise.all([
    client.zRem(redisKeys.allRooms, roomId),
    client.zRem(redisKeys.publicRooms, roomId)
  ]);
};

const setStoredRoom = async (client: RedisClient, room: GameRoom): Promise<void> => {
  const ttlSeconds = secondsUntil(room.expiresAt);

  await client.set(redisKeys.room(room.id), JSON.stringify(room), {
    EX: ttlSeconds
  });
  await client.zAdd(redisKeys.allRooms, {
    score: new Date(room.createdAt).getTime(),
    value: room.id
  });

  if (isPublicWaitingRoom(room)) {
    await client.zAdd(redisKeys.publicRooms, {
      score: new Date(room.createdAt).getTime(),
      value: room.id
    });
  } else {
    await client.zRem(redisKeys.publicRooms, room.id);
  }

  if (room.roomCode) {
    await client.set(redisKeys.roomCode(room.roomCode), room.id, {
      EX: ttlSeconds
    });
    await client.sAdd(redisKeys.codes, room.roomCode);
  }
};

const getStoredRoom = async (client: RedisClient, roomId: string): Promise<GameRoom | null> => {
  const room = parseStoredRoom(await client.get(redisKeys.room(roomId)));

  if (!room) {
    await removeRoomFromIndexes(client, roomId);
  }

  return room;
};

const listStoredRooms = async (client: RedisClient): Promise<GameRoom[]> => {
  const roomIds = await client.zRange(redisKeys.allRooms, 0, -1);
  const storedRooms = await Promise.all(roomIds.map((roomId) => getStoredRoom(client, roomId)));

  return storedRooms.filter((room): room is GameRoom => Boolean(room));
};

const redisRoomRepository = {
  async clear(): Promise<void> {
    const client = await getRedisClient();
    const roomIds = new Set([
      ...(await client.zRange(redisKeys.allRooms, 0, -1)),
      ...(await client.zRange(redisKeys.publicRooms, 0, -1))
    ]);
    const roomCodes = await client.sMembers(redisKeys.codes);
    const keys = [
      ...[...roomIds].map(redisKeys.room),
      ...roomCodes.map(redisKeys.roomCode),
      redisKeys.allRooms,
      redisKeys.codes,
      redisKeys.publicRooms
    ];

    if (keys.length) {
      await client.del(keys);
    }
  },

  async closeExpiredWaitingRooms(now = new Date()): Promise<void> {
    const client = await getRedisClient();
    const storedRooms = await listStoredRooms(client);

    await Promise.all(
      storedRooms.map(async (room) => {
        const closedRoom = closeExpiredRoom(room, now);

        if (closedRoom) {
          await setStoredRoom(client, closedRoom);
        }
      })
    );
  },

  async createRoom(input: CreateRoomInput): Promise<GameRoom> {
    const client = await getRedisClient();
    const room = await createRoomSnapshot(input, async (code) => {
      const exists = await client.exists(redisKeys.roomCode(code));
      return exists > 0;
    });

    await setStoredRoom(client, room);
    return room;
  },

  async findById(roomId: string): Promise<GameRoom | null> {
    const client = await getRedisClient();
    await this.closeExpiredWaitingRooms();
    return getStoredRoom(client, roomId);
  },

  async findByRoomCode(roomCode: string): Promise<GameRoom | null> {
    const client = await getRedisClient();
    await this.closeExpiredWaitingRooms();
    const roomId = await client.get(redisKeys.roomCode(roomCode));
    return roomId ? getStoredRoom(client, roomId) : null;
  },

  async finishRoom(roomId: string): Promise<GameRoom | null> {
    const client = await getRedisClient();
    const room = await getStoredRoom(client, roomId);

    if (!room) {
      return null;
    }

    const updatedRoom: GameRoom = {
      ...room,
      closedAt: new Date().toISOString(),
      status: "ended"
    };

    await setStoredRoom(client, updatedRoom);
    return updatedRoom;
  },

  async joinRoom(roomId: string, user: PublicUser): Promise<JoinRoomResult> {
    const client = await getRedisClient();
    await this.closeExpiredWaitingRooms();
    const room = await getStoredRoom(client, roomId);

    if (!room) {
      return { room: null, result: "not_found" };
    }

    if (room.host.userId === user.id || room.guest?.userId === user.id) {
      return { room, result: "already_in_room" };
    }

    if (room.status !== "waiting") {
      return { room: null, result: "not_joinable" };
    }

    if (room.currentPlayers >= room.maxPlayers || room.guest) {
      return { room: null, result: "full" };
    }

    const updatedRoom: GameRoom = {
      ...room,
      currentPlayers: 2,
      guest: toRoomParticipant(user)
    };

    await setStoredRoom(client, updatedRoom);
    return { room: updatedRoom, result: "joined" };
  },

  async leaveRoom(roomId: string, userId: string): Promise<LeaveRoomResult> {
    const client = await getRedisClient();
    await this.closeExpiredWaitingRooms();
    const room = await getStoredRoom(client, roomId);

    if (!room) {
      return { room: null, result: "not_found" };
    }

    const isHost = room.host.userId === userId;
    const isGuest = room.guest?.userId === userId;

    if (!isHost && !isGuest) {
      return { room: null, result: "not_in_room" };
    }

    const closedRoom: GameRoom = {
      ...room,
      closedAt: new Date().toISOString(),
      status: "closed"
    };

    await setStoredRoom(client, closedRoom);
    return { room: closedRoom, result: "closed" };
  },

  async listPublicWaitingRooms(): Promise<PublicRoom[]> {
    const client = await getRedisClient();
    await this.closeExpiredWaitingRooms();
    const roomIds = await client.zRange(redisKeys.publicRooms, 0, -1);
    const storedRooms = await Promise.all(roomIds.map((roomId) => getStoredRoom(client, roomId)));

    return sortRoomsAsc(storedRooms.filter((room): room is GameRoom => Boolean(room))).map(toPublicRoom);
  },

  async listRooms(): Promise<GameRoom[]> {
    const client = await getRedisClient();
    await this.closeExpiredWaitingRooms();
    return sortRoomsDesc(await listStoredRooms(client));
  },

  async markPlaying(roomId: string): Promise<GameRoom | null> {
    const client = await getRedisClient();
    await this.closeExpiredWaitingRooms();
    const room = await getStoredRoom(client, roomId);

    if (!room || room.status !== "waiting" || !room.guest) {
      return null;
    }

    const updatedRoom: GameRoom = {
      ...room,
      status: "playing"
    };

    await setStoredRoom(client, updatedRoom);
    return updatedRoom;
  }
};

const shouldUseRedis = (): boolean => storageConfig.rooms.store === "redis";

export const roomRepository = {
  async clear(): Promise<void> {
    await memoryRoomRepository.clear();

    if (!shouldUseRedis()) {
      return;
    }

    await redisRoomRepository.clear().catch(() => undefined);
  },

  async createRoom(input: CreateRoomInput): Promise<GameRoom> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.createRoom(input);
    }

    return redisRoomRepository.createRoom(input).catch(() => memoryRoomRepository.createRoom(input));
  },

  async findById(roomId: string): Promise<GameRoom | null> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.findById(roomId);
    }

    const redisRoom = await redisRoomRepository.findById(roomId).catch(() => null);
    return redisRoom ?? memoryRoomRepository.findById(roomId);
  },

  async findByRoomCode(roomCode: string): Promise<GameRoom | null> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.findByRoomCode(roomCode);
    }

    const redisRoom = await redisRoomRepository.findByRoomCode(roomCode).catch(() => null);
    return redisRoom ?? memoryRoomRepository.findByRoomCode(roomCode);
  },

  async finishRoom(roomId: string): Promise<GameRoom | null> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.finishRoom(roomId);
    }

    const redisRoom = await redisRoomRepository.finishRoom(roomId).catch(() => null);
    return redisRoom ?? memoryRoomRepository.finishRoom(roomId);
  },

  async joinRoom(roomId: string, user: PublicUser): Promise<JoinRoomResult> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.joinRoom(roomId, user);
    }

    return redisRoomRepository.joinRoom(roomId, user).catch(() => memoryRoomRepository.joinRoom(roomId, user));
  },

  async leaveRoom(roomId: string, userId: string): Promise<LeaveRoomResult> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.leaveRoom(roomId, userId);
    }

    return redisRoomRepository.leaveRoom(roomId, userId).catch(() =>
      memoryRoomRepository.leaveRoom(roomId, userId)
    );
  },

  async listPublicWaitingRooms(): Promise<PublicRoom[]> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.listPublicWaitingRooms();
    }

    return redisRoomRepository
      .listPublicWaitingRooms()
      .catch(() => memoryRoomRepository.listPublicWaitingRooms());
  },

  async listRooms(): Promise<GameRoom[]> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.listRooms();
    }

    return redisRoomRepository.listRooms().catch(() => memoryRoomRepository.listRooms());
  },

  async markPlaying(roomId: string): Promise<GameRoom | null> {
    if (!shouldUseRedis()) {
      return memoryRoomRepository.markPlaying(roomId);
    }

    const redisRoom = await redisRoomRepository.markPlaying(roomId).catch(() => null);
    return redisRoom ?? memoryRoomRepository.markPlaying(roomId);
  }
};

export type RoomRepository = typeof roomRepository;
