import { roomRepository } from "../rooms/roomRepository.js";
import { feedbackService } from "../feedback/feedbackService.js";
import { statsRepository } from "../stats/statsRepository.js";
import { toPublicUser } from "../users/userModel.js";
import { userRepository } from "../users/userRepository.js";
import type { AdminOverview, AdminRoomSummary, AdminUserSummary } from "./adminModel.js";
import type { GameRoom } from "../rooms/roomModel.js";

const toAdminUserSummary = async (userId: string): Promise<AdminUserSummary> => {
  const user = await userRepository.findById(userId);

  if (!user) {
    throw new Error("User not found while building admin summary.");
  }

  const stats = await statsRepository.getUserStats(user.id);
  const totalWins = stats.reduce((sum, item) => sum + item.wins, 0);
  const totalLosses = stats.reduce((sum, item) => sum + item.losses, 0);
  const totalMatches = totalWins + totalLosses;

  return {
    ...toPublicUser(user),
    totalLosses,
    totalMatches,
    totalWinRate: totalMatches === 0 ? 0 : Math.round((totalWins / totalMatches) * 100),
    totalWins
  };
};

const toAdminRoomSummary = (room: GameRoom): AdminRoomSummary => ({
  closedAt: room.closedAt,
  config: room.config,
  createdAt: room.createdAt,
  currentPlayers: room.currentPlayers,
  expiresAt: room.expiresAt,
  gameId: room.gameId,
  gameKey: room.gameKey,
  gameName: room.gameName,
  guest: room.guest,
  host: room.host,
  id: room.id,
  joinDeadlineAt: room.joinDeadlineAt,
  maxPlayers: room.maxPlayers,
  roomType: room.roomType,
  status: room.status
});

export const adminService = {
  async getOverview(): Promise<AdminOverview> {
    const users = await Promise.all((await userRepository.listUsers()).map((user) => toAdminUserSummary(user.id)));
    const rooms = (await roomRepository.listRooms()).map(toAdminRoomSummary);

    return {
      feedback: await feedbackService.listRecentFeedback(20),
      roomCounts: {
        closed: rooms.filter((room) => room.status === "closed").length,
        ended: rooms.filter((room) => room.status === "ended").length,
        playing: rooms.filter((room) => room.status === "playing").length,
        waiting: rooms.filter((room) => room.status === "waiting").length
      },
      roomTypeCounts: {
        private: rooms.filter((room) => room.roomType === "private").length,
        public: rooms.filter((room) => room.roomType === "public").length
      },
      rooms,
      totalRooms: rooms.length,
      totalUsers: users.length,
      users
    };
  }
};
