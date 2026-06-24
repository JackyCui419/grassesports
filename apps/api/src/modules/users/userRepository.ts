import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { storageConfig } from "../../config/storageConfig.js";
import { getMysqlPool } from "../../storage/mysqlClient.js";
import { usersTableMigrationSql } from "../../storage/mysqlMigrations.js";
import type { User } from "./userModel.js";

type CreateUserInput = {
  nickname: string;
  passwordHash: string;
  avatarId: string;
};

type UpdateProfileInput = {
  nickname?: string;
  avatarId?: string;
};

type UserRow = RowDataPacket & {
  avatar_id: string;
  created_at: Date | string;
  id: string;
  nickname: string;
  password_hash: string;
  updated_at: Date | string;
};

const users = new Map<string, User>();
const nicknameIndex = new Map<string, string>();
const mysqlFailureBackoffMs = 5000;
let mysqlUnavailableUntil = 0;
let usersTableReady = false;
let usersTablePromise: Promise<void> | null = null;

const normalizeNickname = (nickname: string): string => nickname.trim().toLowerCase();

const shouldUseMysql = (): boolean =>
  storageConfig.users.store === "mysql" && Date.now() >= mysqlUnavailableUntil;

const markMysqlUnavailable = (): void => {
  mysqlUnavailableUntil = Date.now() + mysqlFailureBackoffMs;
  usersTablePromise = null;
};

const toIsoString = (value: Date | string): string =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

const rowToUser = (row: UserRow): User => ({
  avatarId: row.avatar_id,
  createdAt: toIsoString(row.created_at),
  id: row.id,
  nickname: row.nickname,
  passwordHash: row.password_hash,
  updatedAt: toIsoString(row.updated_at)
});

const rememberUser = (user: User): User => {
  const previous = users.get(user.id);
  if (previous) {
    nicknameIndex.delete(normalizeNickname(previous.nickname));
  }

  users.set(user.id, user);
  nicknameIndex.set(normalizeNickname(user.nickname), user.id);
  return user;
};

const createMemoryUser = (input: CreateUserInput, id = randomUUID()): User => {
  const now = new Date().toISOString();
  return rememberUser({
    avatarId: input.avatarId,
    createdAt: now,
    id,
    nickname: input.nickname,
    passwordHash: input.passwordHash,
    updatedAt: now
  });
};

const findMemoryById = (id: string): User | null => users.get(id) ?? null;

const findMemoryByNickname = (nickname: string): User | null => {
  const id = nicknameIndex.get(normalizeNickname(nickname));
  return id ? users.get(id) ?? null : null;
};

const listMemoryUsers = (): User[] =>
  [...users.values()].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );

const ensureUsersTable = async (): Promise<void> => {
  if (usersTableReady) {
    return;
  }

  usersTablePromise ??= (async () => {
    const pool = await getMysqlPool();
    await pool.execute(usersTableMigrationSql);
    usersTableReady = true;
  })();

  await usersTablePromise;
};

const withMysql = async <T>(operation: () => Promise<T>): Promise<T | null> => {
  if (!shouldUseMysql()) {
    return null;
  }

  try {
    await ensureUsersTable();
    return await operation();
  } catch {
    markMysqlUnavailable();
    return null;
  }
};

export const userRepository = {
  async createUser(input: CreateUserInput): Promise<User> {
    const id = randomUUID();
    const now = new Date();
    const user: User = {
      avatarId: input.avatarId,
      createdAt: now.toISOString(),
      id,
      nickname: input.nickname,
      passwordHash: input.passwordHash,
      updatedAt: now.toISOString()
    };

    const savedUser = await withMysql(async () => {
      const pool = await getMysqlPool();
      await pool.execute<ResultSetHeader>(
        `INSERT INTO users
          (id, nickname, nickname_normalized, password_hash, avatar_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          user.id,
          user.nickname,
          normalizeNickname(user.nickname),
          user.passwordHash,
          user.avatarId,
          now,
          now
        ]
      );
      return user;
    });

    return rememberUser(savedUser ?? createMemoryUser(input, id));
  },

  async findById(id: string): Promise<User | null> {
    const user = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<UserRow[]>(
        `SELECT id, nickname, password_hash, avatar_id, created_at, updated_at
         FROM users
         WHERE id = ?
         LIMIT 1`,
        [id]
      );
      return rows[0] ? rowToUser(rows[0]) : null;
    });

    return user ? rememberUser(user) : findMemoryById(id);
  },

  async findByNickname(nickname: string): Promise<User | null> {
    const normalizedNickname = normalizeNickname(nickname);
    const user = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<UserRow[]>(
        `SELECT id, nickname, password_hash, avatar_id, created_at, updated_at
         FROM users
         WHERE nickname_normalized = ?
         LIMIT 1`,
        [normalizedNickname]
      );
      return rows[0] ? rowToUser(rows[0]) : null;
    });

    return user ? rememberUser(user) : findMemoryByNickname(nickname);
  },

  async listUsers(): Promise<User[]> {
    const usersFromMysql = await withMysql(async () => {
      const pool = await getMysqlPool();
      const [rows] = await pool.execute<UserRow[]>(
        `SELECT id, nickname, password_hash, avatar_id, created_at, updated_at
         FROM users
         ORDER BY created_at DESC`
      );
      return rows.map(rowToUser);
    });

    if (usersFromMysql) {
      usersFromMysql.forEach(rememberUser);
      return usersFromMysql;
    }

    return listMemoryUsers();
  },

  async isNicknameTaken(nickname: string, exceptUserId?: string): Promise<boolean> {
    const user = await this.findByNickname(nickname);
    return Boolean(user && user.id !== exceptUserId);
  },

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<User | null> {
    const updatedUser = await withMysql(async () => {
      const currentUser = await this.findById(userId);
      if (!currentUser) {
        return null;
      }

      const nextUser: User = {
        ...currentUser,
        avatarId: input.avatarId ?? currentUser.avatarId,
        nickname: input.nickname ?? currentUser.nickname,
        updatedAt: new Date().toISOString()
      };

      const pool = await getMysqlPool();
      await pool.execute<ResultSetHeader>(
        `UPDATE users
         SET nickname = ?, nickname_normalized = ?, avatar_id = ?, updated_at = ?
         WHERE id = ?`,
        [
          nextUser.nickname,
          normalizeNickname(nextUser.nickname),
          nextUser.avatarId,
          new Date(nextUser.updatedAt),
          userId
        ]
      );
      return nextUser;
    });

    if (updatedUser) {
      return rememberUser(updatedUser);
    }

    const currentUser = findMemoryById(userId);
    if (!currentUser) {
      return null;
    }

    return rememberUser({
      ...currentUser,
      avatarId: input.avatarId ?? currentUser.avatarId,
      nickname: input.nickname ?? currentUser.nickname,
      updatedAt: new Date().toISOString()
    });
  },

  async clear(): Promise<void> {
    users.clear();
    nicknameIndex.clear();

    await withMysql(async () => {
      const pool = await getMysqlPool();
      await pool.execute("DELETE FROM users");
    });
  }
};

export type UserRepository = typeof userRepository;
