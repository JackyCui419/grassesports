import { z } from "zod";

export const userGameStatsSchema = z.object({
  gameId: z.string(),
  gameKey: z.string(),
  losses: z.number().int().nonnegative(),
  totalMatches: z.number().int().nonnegative(),
  userId: z.string(),
  winRate: z.number().nonnegative(),
  wins: z.number().int().nonnegative()
});

export type UserGameStats = z.infer<typeof userGameStatsSchema>;

export type StoredUserGameStats = Omit<UserGameStats, "totalMatches" | "winRate"> & {
  updatedAt: string;
};

export type MatchRecordInput = {
  endReason: "disconnect" | "normal" | "quit" | "timeout";
  finalScore: {
    guest: number;
    host: number;
  };
  gameId: string;
  gameKey: string;
  loserUserId: string;
  roomId: string;
  winnerUserId: string;
};

export const toUserGameStats = (storedStats: StoredUserGameStats): UserGameStats => {
  const totalMatches = storedStats.wins + storedStats.losses;

  return {
    gameId: storedStats.gameId,
    gameKey: storedStats.gameKey,
    losses: storedStats.losses,
    totalMatches,
    userId: storedStats.userId,
    winRate: totalMatches === 0 ? 0 : Math.round((storedStats.wins / totalMatches) * 100),
    wins: storedStats.wins
  };
};
