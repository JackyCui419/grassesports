import { randomUUID } from "node:crypto";
import { storageConfig } from "../../config/storageConfig.js";
import { getRedisClient } from "../../storage/redisClient.js";

const memorySessions = new Map<string, string>();
const redisIssuedTokens = new Set<string>();

const sessionKey = (token: string): string => `session:${token}`;

const memorySessionRepository = {
  async clear(): Promise<void> {
    memorySessions.clear();
  },

  async createSession(userId: string): Promise<string> {
    const token = randomUUID();
    memorySessions.set(token, userId);
    return token;
  },

  async findUserIdByToken(token: string): Promise<string | null> {
    return memorySessions.get(token) ?? null;
  }
};

const redisSessionRepository = {
  async clear(): Promise<void> {
    if (!redisIssuedTokens.size) {
      return;
    }

    const client = await getRedisClient();
    await client.del([...redisIssuedTokens].map(sessionKey));
    redisIssuedTokens.clear();
  },

  async createSession(userId: string): Promise<string> {
    const token = randomUUID();
    const client = await getRedisClient();
    await client.set(sessionKey(token), userId, {
      EX: storageConfig.session.ttlSeconds
    });
    redisIssuedTokens.add(token);
    return token;
  },

  async findUserIdByToken(token: string): Promise<string | null> {
    const client = await getRedisClient();
    return client.get(sessionKey(token));
  }
};

const shouldUseRedis = (): boolean => storageConfig.session.store === "redis";

export const sessionRepository = {
  async clear(): Promise<void> {
    await memorySessionRepository.clear();

    if (!shouldUseRedis()) {
      return;
    }

    await redisSessionRepository.clear().catch(() => undefined);
  },

  async createSession(userId: string): Promise<string> {
    if (!shouldUseRedis()) {
      return memorySessionRepository.createSession(userId);
    }

    return redisSessionRepository.createSession(userId).catch(() =>
      memorySessionRepository.createSession(userId)
    );
  },

  async findUserIdByToken(token: string): Promise<string | null> {
    if (!shouldUseRedis()) {
      return memorySessionRepository.findUserIdByToken(token);
    }

    const redisUserId = await redisSessionRepository.findUserIdByToken(token).catch(() => null);
    return redisUserId ?? memorySessionRepository.findUserIdByToken(token);
  }
};

export type SessionRepository = typeof sessionRepository;
