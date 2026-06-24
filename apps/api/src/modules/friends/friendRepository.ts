import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { storageConfig } from "../../config/storageConfig.js";
import { getMysqlPool } from "../../storage/mysqlClient.js";
import {
  friendRequestsTableMigrationSql,
  friendshipsTableMigrationSql
} from "../../storage/mysqlMigrations.js";
import type { FriendRequest, FriendRequestStatus, Friendship } from "./friendModel.js";

type CreateRequestInput = {
  recipientId: string;
  requesterId: string;
};

type FriendRequestRow = RowDataPacket & {
  created_at: Date | string;
  id: string;
  recipient_id: string;
  requester_id: string;
  status: FriendRequestStatus;
  updated_at: Date | string;
};

type FriendshipRow = RowDataPacket & {
  created_at: Date | string;
  id: string;
  user_a_id: string;
  user_b_id: string;
};

const friendRequests = new Map<string, FriendRequest>();
const friendships = new Map<string, Friendship>();
const mysqlFailureBackoffMs = 5000;
let mysqlUnavailableUntil = 0;
let friendTablesReady = false;
let friendTablesPromise: Promise<void> | null = null;

const pairKey = (leftUserId: string, rightUserId: string): string =>
  [leftUserId, rightUserId].sort().join(":");

const shouldUseMysql = (): boolean =>
  storageConfig.friends.store === "mysql" && Date.now() >= mysqlUnavailableUntil;

const markMysqlUnavailable = (): void => {
  mysqlUnavailableUntil = Date.now() + mysqlFailureBackoffMs;
  friendTablesPromise = null;
};

const toIsoString = (value: Date | string): string =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

const rowToFriendRequest = (row: FriendRequestRow): FriendRequest => ({
  createdAt: toIsoString(row.created_at),
  id: row.id,
  recipientId: row.recipient_id,
  requesterId: row.requester_id,
  status: row.status,
  updatedAt: toIsoString(row.updated_at)
});

const rowToFriendship = (row: FriendshipRow): Friendship => ({
  createdAt: toIsoString(row.created_at),
  id: row.id,
  userAId: row.user_a_id,
  userBId: row.user_b_id
});

const rememberRequest = (request: FriendRequest): FriendRequest => {
  friendRequests.set(request.id, request);
  return request;
};

const rememberFriendship = (friendship: Friendship): Friendship => {
  friendships.set(pairKey(friendship.userAId, friendship.userBId), friendship);
  return friendship;
};

const createMemoryRequest = (input: CreateRequestInput, id = randomUUID()): FriendRequest => {
  const now = new Date().toISOString();
  return rememberRequest({
    createdAt: now,
    id,
    recipientId: input.recipientId,
    requesterId: input.requesterId,
    status: "pending",
    updatedAt: now
  });
};

const acceptMemoryRequest = (requestId: string): { friendship: Friendship; request: FriendRequest } | null => {
  const request = friendRequests.get(requestId);

  if (!request || request.status !== "pending") {
    return null;
  }

  const now = new Date().toISOString();
  const friendshipKey = pairKey(request.requesterId, request.recipientId);
  const friendship = rememberFriendship(
    friendships.get(friendshipKey) ?? {
      createdAt: now,
      id: randomUUID(),
      userAId: request.requesterId,
      userBId: request.recipientId
    }
  );
  const acceptedRequest = rememberRequest({
    ...request,
    status: "accepted",
    updatedAt: now
  });

  return {
    friendship,
    request: acceptedRequest
  };
};

const ensureFriendTables = async (): Promise<void> => {
  if (friendTablesReady) {
    return;
  }

  friendTablesPromise ??= (async () => {
    const pool = await getMysqlPool();
    await pool.execute(friendRequestsTableMigrationSql);
    await pool.execute(friendshipsTableMigrationSql);
    friendTablesReady = true;
  })();

  await friendTablesPromise;
};

const withMysql = async <T>(operation: () => Promise<T>): Promise<T | null> => {
  if (!shouldUseMysql()) {
    return null;
  }

  try {
    await ensureFriendTables();
    return await operation();
  } catch {
    markMysqlUnavailable();
    return null;
  }
};

export const friendRepository = {
  async acceptRequest(requestId: string): Promise<{ friendship: Friendship; request: FriendRequest } | null> {
    const result = await withMysql(async () => {
      const pool = await getMysqlPool();
      const connection = await pool.getConnection();

      try {
        await connection.beginTransaction();

        const [requestRows] = await connection.execute<FriendRequestRow[]>(
          `SELECT id, requester_id, recipient_id, status, created_at, updated_at
           FROM friend_requests
           WHERE id = ?
           LIMIT 1
           FOR UPDATE`,
          [requestId]
        );
        const request = requestRows[0] ? rowToFriendRequest(requestRows[0]) : null;

        if (!request || request.status !== "pending") {
          await connection.rollback();
          return null;
        }

        const friendshipKey = pairKey(request.requesterId, request.recipientId);
        const [friendshipRows] = await connection.execute<FriendshipRow[]>(
          `SELECT id, user_a_id, user_b_id, created_at
           FROM friendships
           WHERE pair_key = ?
           LIMIT 1`,
          [friendshipKey]
        );
        const now = new Date();
        const friendship =
          friendshipRows[0] ?
            rowToFriendship(friendshipRows[0])
          : {
              createdAt: now.toISOString(),
              id: randomUUID(),
              userAId: request.requesterId,
              userBId: request.recipientId
            };

        if (!friendshipRows[0]) {
          await connection.execute<ResultSetHeader>(
            `INSERT INTO friendships (id, user_a_id, user_b_id, pair_key, created_at)
             VALUES (?, ?, ?, ?, ?)`,
            [
              friendship.id,
              friendship.userAId,
              friendship.userBId,
              friendshipKey,
              now
            ]
          );
        }

        const acceptedRequest: FriendRequest = {
          ...request,
          status: "accepted",
          updatedAt: now.toISOString()
        };
        await connection.execute<ResultSetHeader>(
          `UPDATE friend_requests
           SET status = ?, updated_at = ?
           WHERE id = ?`,
          [acceptedRequest.status, now, acceptedRequest.id]
        );
        await connection.commit();

        rememberFriendship(friendship);
        rememberRequest(acceptedRequest);
        return {
          friendship,
          request: acceptedRequest
        };
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    });

    return result ?? acceptMemoryRequest(requestId);
  },

  async areFriends(leftUserId: string, rightUserId: string): Promise<boolean> {
    const areFriends = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<FriendshipRow[]>(
        `SELECT id, user_a_id, user_b_id, created_at
         FROM friendships
         WHERE pair_key = ?
         LIMIT 1`,
        [pairKey(leftUserId, rightUserId)]
      );

      if (rows[0]) {
        rememberFriendship(rowToFriendship(rows[0]));
      }

      return Boolean(rows[0]);
    });

    return areFriends ?? friendships.has(pairKey(leftUserId, rightUserId));
  },

  async clear(): Promise<void> {
    friendRequests.clear();
    friendships.clear();

    await withMysql(async () => {
      const pool = await getMysqlPool();
      await pool.execute("DELETE FROM friend_requests");
      await pool.execute("DELETE FROM friendships");
    });
  },

  async createRequest(input: CreateRequestInput): Promise<FriendRequest> {
    const id = randomUUID();
    const now = new Date();
    const request: FriendRequest = {
      createdAt: now.toISOString(),
      id,
      recipientId: input.recipientId,
      requesterId: input.requesterId,
      status: "pending",
      updatedAt: now.toISOString()
    };
    const savedRequest = await withMysql(async () => {
      const pool = await getMysqlPool();
      await pool.execute<ResultSetHeader>(
        `INSERT INTO friend_requests
          (id, requester_id, recipient_id, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          request.id,
          request.requesterId,
          request.recipientId,
          request.status,
          now,
          now
        ]
      );
      return request;
    });

    return rememberRequest(savedRequest ?? createMemoryRequest(input, id));
  },

  async findPendingRequestBetween(leftUserId: string, rightUserId: string): Promise<FriendRequest | null> {
    const request = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<FriendRequestRow[]>(
        `SELECT id, requester_id, recipient_id, status, created_at, updated_at
         FROM friend_requests
         WHERE status = 'pending'
           AND (
             (requester_id = ? AND recipient_id = ?)
             OR (requester_id = ? AND recipient_id = ?)
           )
         ORDER BY created_at DESC
         LIMIT 1`,
        [
          leftUserId,
          rightUserId,
          rightUserId,
          leftUserId
        ]
      );
      return rows[0] ? rowToFriendRequest(rows[0]) : null;
    });

    if (request) {
      return rememberRequest(request);
    }

    return (
      [...friendRequests.values()].find(
        (candidate) =>
          candidate.status === "pending" &&
          ((candidate.requesterId === leftUserId && candidate.recipientId === rightUserId) ||
            (candidate.requesterId === rightUserId && candidate.recipientId === leftUserId))
      ) ?? null
    );
  },

  async findRequestById(requestId: string): Promise<FriendRequest | null> {
    const request = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<FriendRequestRow[]>(
        `SELECT id, requester_id, recipient_id, status, created_at, updated_at
         FROM friend_requests
         WHERE id = ?
         LIMIT 1`,
        [requestId]
      );
      return rows[0] ? rowToFriendRequest(rows[0]) : null;
    });

    return request ? rememberRequest(request) : friendRequests.get(requestId) ?? null;
  },

  async listFriends(userId: string): Promise<Friendship[]> {
    const rows = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [friendshipRows] = await pool.execute<FriendshipRow[]>(
        `SELECT id, user_a_id, user_b_id, created_at
         FROM friendships
         WHERE user_a_id = ? OR user_b_id = ?
         ORDER BY created_at DESC`,
        [userId, userId]
      );
      return friendshipRows.map(rowToFriendship);
    });

    if (rows) {
      rows.forEach(rememberFriendship);
      return rows;
    }

    return [...friendships.values()].filter(
      (friendship) => friendship.userAId === userId || friendship.userBId === userId
    );
  },

  async listIncomingRequests(userId: string): Promise<FriendRequest[]> {
    const rows = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [requestRows] = await pool.execute<FriendRequestRow[]>(
        `SELECT id, requester_id, recipient_id, status, created_at, updated_at
         FROM friend_requests
         WHERE recipient_id = ? AND status = 'pending'
         ORDER BY created_at DESC`,
        [userId]
      );
      return requestRows.map(rowToFriendRequest);
    });

    if (rows) {
      rows.forEach(rememberRequest);
      return rows;
    }

    return [...friendRequests.values()]
      .filter((request) => request.recipientId === userId && request.status === "pending")
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
  },

  async listOutgoingRequests(userId: string): Promise<FriendRequest[]> {
    const rows = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [requestRows] = await pool.execute<FriendRequestRow[]>(
        `SELECT id, requester_id, recipient_id, status, created_at, updated_at
         FROM friend_requests
         WHERE requester_id = ? AND status = 'pending'
         ORDER BY created_at DESC`,
        [userId]
      );
      return requestRows.map(rowToFriendRequest);
    });

    if (rows) {
      rows.forEach(rememberRequest);
      return rows;
    }

    return [...friendRequests.values()]
      .filter((request) => request.requesterId === userId && request.status === "pending")
      .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
  }
};

export type FriendRepository = typeof friendRepository;
