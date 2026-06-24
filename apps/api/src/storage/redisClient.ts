import { createClient } from "redis";
import { storageConfig } from "../config/storageConfig.js";

export type RedisClient = ReturnType<typeof createClient>;

let redisClientPromise: Promise<RedisClient> | null = null;

export const getRedisClient = async (): Promise<RedisClient> => {
  if (redisClientPromise) {
    return redisClientPromise;
  }

  redisClientPromise = (async () => {
    const client = createClient({
      socket: {
        connectTimeout: 500,
        host: storageConfig.redis.host,
        port: storageConfig.redis.port,
        reconnectStrategy: false
      }
    });

    client.on("error", () => {
      // Redis availability is reported through /health/dependencies.
    });

    await client.connect();
    return client;
  })();

  try {
    return await redisClientPromise;
  } catch (error) {
    redisClientPromise = null;
    throw error;
  }
};
