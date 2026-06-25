import type { PublicUser } from "../users/userModel.js";
import type { TrialFeedbackSummary } from "../feedback/feedbackModel.js";
import type { GameRoom, RoomStatus, RoomType } from "../rooms/roomModel.js";

export type AdminUserSummary = PublicUser & {
  totalLosses: number;
  totalMatches: number;
  totalWinRate: number;
  totalWins: number;
};

export type AdminRoomSummary = Pick<
  GameRoom,
  | "closedAt"
  | "config"
  | "createdAt"
  | "currentPlayers"
  | "expiresAt"
  | "gameId"
  | "gameKey"
  | "gameName"
  | "guest"
  | "host"
  | "id"
  | "joinDeadlineAt"
  | "maxPlayers"
  | "roomType"
  | "status"
>;

export type AdminOverview = {
  feedback: TrialFeedbackSummary[];
  roomCounts: Record<RoomStatus, number>;
  roomTypeCounts: Record<RoomType, number>;
  rooms: AdminRoomSummary[];
  totalRooms: number;
  totalUsers: number;
  users: AdminUserSummary[];
};
