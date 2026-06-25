export type TcpDependencyConfig = {
  host: string;
  port: number;
};

export type StorageConfig = {
  chat: {
    store: "memory" | "redis";
    ttlSeconds: number;
  };
  mysql: TcpDependencyConfig & {
    database: string;
    password: string;
    user: string;
  };
  friends: {
    store: "memory" | "mysql";
  };
  feedback: {
    store: "memory" | "mysql";
  };
  redis: TcpDependencyConfig;
  rooms: {
    inviteTtlSeconds: number;
    opponentWaitTtlSeconds: number;
    store: "memory" | "redis";
    ttlSeconds: number;
  };
  rpsMatches: {
    store: "memory" | "redis";
    ttlSeconds: number;
  };
  session: {
    store: "memory" | "redis";
    ttlSeconds: number;
  };
  stats: {
    store: "memory" | "mysql";
  };
  users: {
    store: "memory" | "mysql";
  };
};

const toPort = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const toPositiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const toSessionStore = (value: string | undefined): StorageConfig["session"]["store"] =>
  value === "redis" ? "redis" : "memory";

const toStatsStore = (value: string | undefined): StorageConfig["stats"]["store"] =>
  value === "mysql" ? "mysql" : "memory";

const toChatStore = (value: string | undefined): StorageConfig["chat"]["store"] =>
  value === "redis" ? "redis" : "memory";

const toFriendStore = (value: string | undefined): StorageConfig["friends"]["store"] =>
  value === "mysql" ? "mysql" : "memory";

const toFeedbackStore = (value: string | undefined): StorageConfig["feedback"]["store"] =>
  value === "mysql" ? "mysql" : "memory";

const toRoomStore = (value: string | undefined): StorageConfig["rooms"]["store"] =>
  value === "redis" ? "redis" : "memory";

const toRpsMatchStore = (value: string | undefined): StorageConfig["rpsMatches"]["store"] =>
  value === "redis" ? "redis" : "memory";

const toUserStore = (value: string | undefined): StorageConfig["users"]["store"] =>
  value === "mysql" ? "mysql" : "memory";

export const storageConfig: StorageConfig = {
  chat: {
    store: toChatStore(process.env.CHAT_STORE),
    ttlSeconds: toPositiveInt(process.env.CHAT_TTL_SECONDS, 24 * 60 * 60)
  },
  mysql: {
    database: process.env.MYSQL_DATABASE ?? "grass_games",
    host: process.env.MYSQL_HOST ?? "127.0.0.1",
    password: process.env.MYSQL_PASSWORD ?? "grass_app_password",
    port: toPort(process.env.MYSQL_PORT, 3306),
    user: process.env.MYSQL_USER ?? "grass_app"
  },
  friends: {
    store: toFriendStore(process.env.FRIEND_STORE)
  },
  feedback: {
    store: toFeedbackStore(process.env.FEEDBACK_STORE ?? process.env.USER_STORE)
  },
  redis: {
    host: process.env.REDIS_HOST ?? "127.0.0.1",
    port: toPort(process.env.REDIS_PORT, 6379)
  },
  rooms: {
    inviteTtlSeconds: toPositiveInt(process.env.ROOM_INVITE_TTL_SECONDS, 3 * 60),
    opponentWaitTtlSeconds: toPositiveInt(process.env.ROOM_OPPONENT_WAIT_TTL_SECONDS, 5 * 60),
    store: toRoomStore(process.env.ROOM_STORE),
    ttlSeconds: toPositiveInt(process.env.ROOM_TTL_SECONDS, 20 * 60)
  },
  rpsMatches: {
    store: toRpsMatchStore(process.env.RPS_MATCH_STORE),
    ttlSeconds: toPositiveInt(process.env.RPS_MATCH_TTL_SECONDS, 20 * 60)
  },
  session: {
    store: toSessionStore(process.env.SESSION_STORE),
    ttlSeconds: toPositiveInt(process.env.SESSION_TTL_SECONDS, 7 * 24 * 60 * 60)
  },
  stats: {
    store: toStatsStore(process.env.STATS_STORE)
  },
  users: {
    store: toUserStore(process.env.USER_STORE)
  }
};
