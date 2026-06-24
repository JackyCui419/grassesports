import type { RpsChoice, RpsRoundResult } from "../../game-engines/rock-paper-scissors/rpsEngine.js";
import type { GameRoom, RoomParticipant } from "../rooms/roomModel.js";

export type RpsMatchPhase = "waiting" | "choosing" | "round_result" | "finished";

export type RpsPlayerState = RoomParticipant & {
  connected: boolean;
  hasChosen: boolean;
  score: number;
};

export type RpsMatchState = {
  finalResult: {
    loserUserId: string;
    reason: "normal" | "disconnect" | "quit";
    winnerUserId: string;
  } | null;
  lastRound: (RpsRoundResult & { round: number }) | null;
  phase: RpsMatchPhase;
  players: {
    guest: RpsPlayerState | null;
    host: RpsPlayerState;
  };
  room: GameRoom;
  round: number;
  roundDeadlineAt: string | null;
};

export type ClientRpsMessage = {
  choice?: RpsChoice;
  type: "rps:choose" | "room:sync";
};

export type ServerRpsMessage =
  | {
      state: RpsMatchState;
      type: "room:state";
    }
  | {
      message: string;
      type: "error";
    };
