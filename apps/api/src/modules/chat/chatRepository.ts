import { randomUUID } from "node:crypto";
import { storageConfig } from "../../config/storageConfig.js";
import { getRedisClient } from "../../storage/redisClient.js";
import type { ChatMessage, GameInvitePayload } from "./chatModel.js";

type CreateMessageInput = {
  content: string;
  gameInvite?: GameInvitePayload | null;
  messageType?: ChatMessage["messageType"];
  recipientId: string;
  senderId: string;
};

const messages = new Map<string, ChatMessage>();
const redisConversationIds = new Set<string>();

const conversationIdFor = (leftUserId: string, rightUserId: string): string =>
  [leftUserId, rightUserId].sort().join(":");

const conversationKey = (conversationId: string): string => `chat:${conversationId}`;

const cleanupExpiredMessages = (now = new Date()): void => {
  for (const message of messages.values()) {
    if (new Date(message.expiresAt).getTime() <= now.getTime()) {
      messages.delete(message.id);
    }
  }
};

const createChatMessage = (input: CreateMessageInput): ChatMessage => {
  const now = new Date();

  return {
    content: input.content,
    conversationId: conversationIdFor(input.senderId, input.recipientId),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + storageConfig.chat.ttlSeconds * 1000).toISOString(),
    gameInvite: input.gameInvite ?? null,
    id: randomUUID(),
    messageType: input.messageType ?? "text",
    recipientId: input.recipientId,
    senderId: input.senderId
  };
};

const parseStoredMessage = (value: string): ChatMessage | null => {
  try {
    return JSON.parse(value) as ChatMessage;
  } catch {
    return null;
  }
};

const sortMessages = (storedMessages: ChatMessage[]): ChatMessage[] =>
  storedMessages.sort(
    (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  );

const memoryChatRepository = {
  async clear(): Promise<void> {
    messages.clear();
  },

  async createMessage(input: CreateMessageInput): Promise<ChatMessage> {
    cleanupExpiredMessages();
    const message = createChatMessage(input);
    messages.set(message.id, message);
    return message;
  },

  async listFriendMessages(leftUserId: string, rightUserId: string): Promise<ChatMessage[]> {
    cleanupExpiredMessages();
    const conversationId = conversationIdFor(leftUserId, rightUserId);

    return sortMessages([...messages.values()].filter((message) => message.conversationId === conversationId));
  }
};

const redisChatRepository = {
  async clear(): Promise<void> {
    if (!redisConversationIds.size) {
      return;
    }

    const client = await getRedisClient();
    await client.del([...redisConversationIds].map(conversationKey));
    redisConversationIds.clear();
  },

  async createMessage(input: CreateMessageInput): Promise<ChatMessage> {
    const message = createChatMessage(input);
    const key = conversationKey(message.conversationId);
    const client = await getRedisClient();
    await client.rPush(key, JSON.stringify(message));
    await client.expire(key, storageConfig.chat.ttlSeconds);
    redisConversationIds.add(message.conversationId);
    return message;
  },

  async listFriendMessages(leftUserId: string, rightUserId: string): Promise<ChatMessage[]> {
    const conversationId = conversationIdFor(leftUserId, rightUserId);
    const client = await getRedisClient();
    const values = await client.lRange(conversationKey(conversationId), 0, -1);
    const now = Date.now();

    return sortMessages(
      values
        .map(parseStoredMessage)
        .filter((message): message is ChatMessage => Boolean(message))
        .filter((message) => new Date(message.expiresAt).getTime() > now)
    );
  }
};

const shouldUseRedis = (): boolean => storageConfig.chat.store === "redis";

export const chatRepository = {
  async clear(): Promise<void> {
    await memoryChatRepository.clear();

    if (!shouldUseRedis()) {
      return;
    }

    await redisChatRepository.clear().catch(() => undefined);
  },

  async createMessage(input: CreateMessageInput): Promise<ChatMessage> {
    if (!shouldUseRedis()) {
      return memoryChatRepository.createMessage(input);
    }

    return redisChatRepository.createMessage(input).catch(() => memoryChatRepository.createMessage(input));
  },

  async listFriendMessages(leftUserId: string, rightUserId: string): Promise<ChatMessage[]> {
    if (!shouldUseRedis()) {
      return memoryChatRepository.listFriendMessages(leftUserId, rightUserId);
    }

    const redisMessages = await redisChatRepository
      .listFriendMessages(leftUserId, rightUserId)
      .catch(() => null);

    return redisMessages ?? memoryChatRepository.listFriendMessages(leftUserId, rightUserId);
  }
};

export type ChatRepository = typeof chatRepository;
