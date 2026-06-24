import type { SessionRepository } from "../modules/auth/sessionRepository.js";
import type { AvatarRepository } from "../modules/avatars/avatarRepository.js";
import type { ChatRealtimeHub } from "../modules/chat/chatRealtimeHub.js";
import type { ChatRepository } from "../modules/chat/chatRepository.js";
import type { FriendRepository } from "../modules/friends/friendRepository.js";
import type { GameRepository } from "../modules/games/gameRepository.js";
import type { RpsMatchStore } from "../modules/realtime/rpsMatchStore.js";
import type { RoomRepository } from "../modules/rooms/roomRepository.js";
import type { StatsRepository } from "../modules/stats/statsRepository.js";
import type { UserRepository } from "../modules/users/userRepository.js";

export type DurableRepositoryBundle = {
  avatars: AvatarRepository;
  friends: FriendRepository;
  games: GameRepository;
  stats: StatsRepository;
  users: UserRepository;
};

export type VolatileStoreBundle = {
  chat: ChatRepository;
  chatRealtime: ChatRealtimeHub;
  rooms: RoomRepository;
  rpsMatches: RpsMatchStore;
  sessions: SessionRepository;
};

export type StorageAdapterBundle = {
  durable: DurableRepositoryBundle;
  volatile: VolatileStoreBundle;
};

export const storageAdapterTargets = {
  durable: {
    avatars: "mysql",
    friends: "mysql",
    games: "mysql",
    stats: "mysql",
    users: "mysql"
  },
  volatile: {
    chat: "redis",
    chatRealtime: "redis-pubsub",
    rooms: "redis",
    rpsMatches: "redis",
    sessions: "redis"
  }
} as const;
