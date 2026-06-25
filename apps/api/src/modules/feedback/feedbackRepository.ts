import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { storageConfig } from "../../config/storageConfig.js";
import { getMysqlPool } from "../../storage/mysqlClient.js";
import { trialFeedbackTableMigrationSql } from "../../storage/mysqlMigrations.js";
import type { CreateFeedbackInput, TrialFeedback } from "./feedbackModel.js";

type TrialFeedbackRow = RowDataPacket & {
  category: TrialFeedback["category"];
  contact: string | null;
  content: string;
  created_at: Date | string;
  id: string;
  page_path: string;
  user_agent: string;
  user_id: string;
};

const feedbackItems = new Map<string, TrialFeedback>();
const mysqlFailureBackoffMs = 5000;
let feedbackTableReady = false;
let feedbackTablePromise: Promise<void> | null = null;
let mysqlUnavailableUntil = 0;

const shouldUseMysql = (): boolean =>
  storageConfig.feedback.store === "mysql" && Date.now() >= mysqlUnavailableUntil;

const markMysqlUnavailable = (): void => {
  mysqlUnavailableUntil = Date.now() + mysqlFailureBackoffMs;
  feedbackTablePromise = null;
};

const toIsoString = (value: Date | string): string =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

const rowToFeedback = (row: TrialFeedbackRow): TrialFeedback => ({
  category: row.category,
  contact: row.contact,
  content: row.content,
  createdAt: toIsoString(row.created_at),
  id: row.id,
  pagePath: row.page_path,
  userAgent: row.user_agent,
  userId: row.user_id
});

const rememberFeedback = (feedback: TrialFeedback): TrialFeedback => {
  feedbackItems.set(feedback.id, feedback);
  return feedback;
};

const listMemoryRecent = (limit: number): TrialFeedback[] =>
  [...feedbackItems.values()]
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())
    .slice(0, limit);

const ensureFeedbackTable = async (): Promise<void> => {
  if (feedbackTableReady) {
    return;
  }

  feedbackTablePromise ??= (async () => {
    const pool = await getMysqlPool();
    await pool.execute(trialFeedbackTableMigrationSql);
    feedbackTableReady = true;
  })();

  await feedbackTablePromise;
};

const withMysql = async <T>(operation: () => Promise<T>): Promise<T | null> => {
  if (!shouldUseMysql()) {
    return null;
  }

  try {
    await ensureFeedbackTable();
    return await operation();
  } catch {
    markMysqlUnavailable();
    return null;
  }
};

export const feedbackRepository = {
  async clear(): Promise<void> {
    feedbackItems.clear();

    await withMysql(async () => {
      const pool = await getMysqlPool();
      await pool.execute("DELETE FROM trial_feedback");
    });
  },

  async create(input: CreateFeedbackInput): Promise<TrialFeedback> {
    const now = new Date();
    const feedback: TrialFeedback = {
      category: input.category,
      contact: input.contact?.trim() || null,
      content: input.content.trim(),
      createdAt: now.toISOString(),
      id: randomUUID(),
      pagePath: input.pagePath?.trim() || "unknown",
      userAgent: input.userAgent?.slice(0, 300) || "unknown",
      userId: input.userId
    };

    const savedFeedback = await withMysql(async () => {
      const pool = await getMysqlPool();
      await pool.execute<ResultSetHeader>(
        `INSERT INTO trial_feedback
          (id, user_id, category, content, contact, page_path, user_agent, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          feedback.id,
          feedback.userId,
          feedback.category,
          feedback.content,
          feedback.contact,
          feedback.pagePath,
          feedback.userAgent,
          now
        ]
      );
      return feedback;
    });

    return rememberFeedback(savedFeedback ?? feedback);
  },

  async listRecent(limit = 20): Promise<TrialFeedback[]> {
    const cappedLimit = Math.min(Math.max(limit, 1), 50);
    const feedbackFromMysql = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<TrialFeedbackRow[]>(
        `SELECT id, user_id, category, content, contact, page_path, user_agent, created_at
         FROM trial_feedback
         ORDER BY created_at DESC
         LIMIT ?`,
        [cappedLimit]
      );
      return rows.map(rowToFeedback);
    });

    if (feedbackFromMysql) {
      feedbackFromMysql.forEach(rememberFeedback);
      return feedbackFromMysql;
    }

    return listMemoryRecent(cappedLimit);
  }
};

export type FeedbackRepository = typeof feedbackRepository;
