import type { ChatMessageSummary } from "./chatModel.js";

type ChatListener = (message: ChatMessageSummary) => void;

const listenersByUserId = new Map<string, Set<ChatListener>>();

export const chatRealtimeHub = {
  clear(): void {
    listenersByUserId.clear();
  },

  publish(message: ChatMessageSummary): void {
    const userIds = new Set([message.recipientId, message.senderId]);

    for (const userId of userIds) {
      const listeners = listenersByUserId.get(userId);

      if (!listeners) {
        continue;
      }

      for (const listener of listeners) {
        listener(message);
      }
    }
  },

  subscribe(userId: string, listener: ChatListener): () => void {
    const listeners = listenersByUserId.get(userId) ?? new Set<ChatListener>();
    listeners.add(listener);
    listenersByUserId.set(userId, listeners);

    return () => {
      listeners.delete(listener);

      if (!listeners.size) {
        listenersByUserId.delete(userId);
      }
    };
  }
};

export type ChatRealtimeHub = typeof chatRealtimeHub;
