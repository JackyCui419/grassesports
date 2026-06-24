import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { storageConfig } from "../../config/storageConfig.js";
import { getMysqlPool } from "../../storage/mysqlClient.js";
import {
  matchRecordsTableMigrationSql,
  userGameStatsTableMigrationSql
} from "../../storage/mysqlMigrations.js";
import type { Game } from "../games/gameModel.js";
import { gameRepository } from "../games/gameRepository.js";
import { toUserGameStats, type MatchRecordInput, type StoredUserGameStats, type UserGameStats } from "./statsModel.js";

type UserGameStatsRow = RowDataPacket & {
  game_id: string;
  game_key: string;
  losses: number;
  updated_at: Date | string;
  user_id: string;
  wins: number;
};

const userStatsByUserAndGame = new Map<string, StoredUserGameStats>();
const matchRecordsByRoom = new Map<string, MatchRecordInput>();
const mysqlFailureBackoffMs = 5000;
let mysqlUnavailableUntil = 0;
let statsTablesReady = false;
let statsTablesPromise: Promise<void> | null = null;

const statsKey = (userId: string, gameId: string): string => `${userId}:${gameId}`;

const shouldUseMysql = (): boolean =>
  storageConfig.stats.store === "mysql" && Date.now() >= mysqlUnavailableUntil;

const markMysqlUnavailable = (): void => {
  mysqlUnavailableUntil = Date.now() + mysqlFailureBackoffMs;
  statsTablesPromise = null;
};

const toIsoString = (value: Date | string): string =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

const rowToStoredStats = (row: UserGameStatsRow): StoredUserGameStats => ({
  gameId: row.game_id,
  gameKey: row.game_key,
  losses: row.losses,
  updatedAt: toIsoString(row.updated_at),
  userId: row.user_id,
  wins: row.wins
});

const createEmptyStoredStats = (userId: string, game: Game): StoredUserGameStats => ({
  gameId: game.id,
  gameKey: game.gameKey,
  losses: 0,
  updatedAt: new Date().toISOString(),
  userId,
  wins: 0
});

const rememberStats = (stats: StoredUserGameStats): StoredUserGameStats => {
  userStatsByUserAndGame.set(statsKey(stats.userId, stats.gameId), stats);
  return stats;
};

const getMemoryStoredStats = (userId: string, game: Game): StoredUserGameStats => {
  const key = statsKey(userId, game.id);
  const existingStats = userStatsByUserAndGame.get(key);

  if (existingStats) {
    return existingStats;
  }

  return rememberStats(createEmptyStoredStats(userId, game));
};

const updateMemoryStoredStats = (
  userId: string,
  game: Game,
  updater: (stats: StoredUserGameStats) => StoredUserGameStats
): StoredUserGameStats => {
  const nextStats = updater(getMemoryStoredStats(userId, game));
  return rememberStats(nextStats);
};

const recordMemoryMatch = (input: MatchRecordInput, game: Game): boolean => {
  if (matchRecordsByRoom.has(input.roomId)) {
    return false;
  }

  matchRecordsByRoom.set(input.roomId, input);
  const now = new Date().toISOString();

  updateMemoryStoredStats(input.winnerUserId, game, (stats) => ({
    ...stats,
    updatedAt: now,
    wins: stats.wins + 1
  }));
  updateMemoryStoredStats(input.loserUserId, game, (stats) => ({
    ...stats,
    losses: stats.losses + 1,
    updatedAt: now
  }));

  return true;
};

const ensureStatsTables = async (): Promise<void> => {
  if (statsTablesReady) {
    return;
  }

  statsTablesPromise ??= (async () => {
    const pool = await getMysqlPool();
    await pool.execute(matchRecordsTableMigrationSql);
    await pool.execute(userGameStatsTableMigrationSql);
    statsTablesReady = true;
  })();

  await statsTablesPromise;
};

const withMysql = async <T>(operation: () => Promise<T>): Promise<T | null> => {
  if (!shouldUseMysql()) {
    return null;
  }

  try {
    await ensureStatsTables();
    return await operation();
  } catch {
    markMysqlUnavailable();
    return null;
  }
};

const upsertUserStatsSql = `
INSERT INTO user_game_stats (user_id, game_id, game_key, wins, losses, updated_at)
VALUES (?, ?, ?, ?, ?, ?)
ON DUPLICATE KEY UPDATE
  game_key = VALUES(game_key),
  wins = wins + VALUES(wins),
  losses = losses + VALUES(losses),
  updated_at = VALUES(updated_at)
`;

export const statsRepository = {
  async clear(): Promise<void> {
    userStatsByUserAndGame.clear();
    matchRecordsByRoom.clear();

    await withMysql(async () => {
      const pool = await getMysqlPool();
      await pool.execute("DELETE FROM match_records");
      await pool.execute("DELETE FROM user_game_stats");
    });
  },

  async getUserStats(userId: string): Promise<UserGameStats[]> {
    const enabledGames = gameRepository.listGames().filter((game) => game.status === "enabled");
    const storedStatsFromMysql = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<UserGameStatsRow[]>(
        `SELECT user_id, game_id, game_key, wins, losses, updated_at
         FROM user_game_stats
         WHERE user_id = ?`,
        [userId]
      );
      const rowsByGameId = new Map(rows.map((row) => [row.game_id, rowToStoredStats(row)]));
      return enabledGames.map((game) => rowsByGameId.get(game.id) ?? createEmptyStoredStats(userId, game));
    });

    if (storedStatsFromMysql) {
      storedStatsFromMysql.forEach(rememberStats);
      return storedStatsFromMysql.map(toUserGameStats);
    }

    return enabledGames.map((game) => toUserGameStats(getMemoryStoredStats(userId, game)));
  },

  async recordMatch(input: MatchRecordInput): Promise<boolean> {
    const game = gameRepository.findById(input.gameId);

    if (!game) {
      return false;
    }

    const recorded = await withMysql(async () => {
      const pool = await getMysqlPool();
      const connection = await pool.getConnection();

      try {
        await connection.beginTransaction();
        const now = new Date();
        const [insertResult] = await connection.execute<ResultSetHeader>(
          `INSERT IGNORE INTO match_records
            (room_id, game_id, game_key, winner_user_id, loser_user_id, end_reason, host_score, guest_score, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            input.roomId,
            input.gameId,
            input.gameKey,
            input.winnerUserId,
            input.loserUserId,
            input.endReason,
            input.finalScore.host,
            input.finalScore.guest,
            now
          ]
        );

        if (insertResult.affectedRows === 0) {
          await connection.rollback();
          return false;
        }

        await connection.execute<ResultSetHeader>(upsertUserStatsSql, [
          input.winnerUserId,
          game.id,
          game.gameKey,
          1,
          0,
          now
        ]);
        await connection.execute<ResultSetHeader>(upsertUserStatsSql, [
          input.loserUserId,
          game.id,
          game.gameKey,
          0,
          1,
          now
        ]);
        await connection.commit();

        recordMemoryMatch(input, game);
        return true;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    });

    return recorded ?? recordMemoryMatch(input, game);
  }
};

export type StatsRepository = typeof statsRepository;
