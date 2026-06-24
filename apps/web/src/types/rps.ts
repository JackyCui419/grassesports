import type { GameRoom, RoomParticipant } from "./lobby";

export type RpsChoice = "rock" | "paper" | "scissors";
export type RpsMatchPhase = "waiting" | "choosing" | "round_result" | "finished";
export type RpsRoundOutcome = "host_win" | "guest_win" | "draw" | "void";

export type RpsPlayerState = RoomParticipant & {
  connected: boolean;
  hasChosen: boolean;
  score: number;
};

export type RpsRoundResult = {
  guestChoice: RpsChoice | null;
  hostChoice: RpsChoice | null;
  outcome: RpsRoundOutcome;
  reason: "normal" | "timeout";
  round: number;
};

export type RpsMatchState = {
  finalResult: {
    loserUserId: string;
    reason: "normal" | "disconnect" | "quit";
    winnerUserId: string;
  } | null;
  lastRound: RpsRoundResult | null;
  phase: RpsMatchPhase;
  players: {
    guest: RpsPlayerState | null;
    host: RpsPlayerState;
  };
  room: GameRoom;
  round: number;
  roundDeadlineAt: string | null;
};

export type RpsServerMessage =
  | {
      state: RpsMatchState;
      type: "room:state";
    }
  | {
      message: string;
      type: "error";
    };
