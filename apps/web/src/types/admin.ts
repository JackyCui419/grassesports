import type { PublicUser } from "./auth";
import type { TrialFeedback } from "./feedback";
import type { PublicRoom, RoomStatus, RoomType } from "./lobby";

export type AdminUserSummary = PublicUser & {
  totalLosses: number;
  totalMatches: number;
  totalWinRate: number;
  totalWins: number;
};

export type AdminRoomSummary = PublicRoom;

export type AdminOverview = {
  feedback: TrialFeedback[];
  roomCounts: Record<RoomStatus, number>;
  roomTypeCounts: Record<RoomType, number>;
  rooms: AdminRoomSummary[];
  totalRooms: number;
  totalUsers: number;
  users: AdminUserSummary[];
};
