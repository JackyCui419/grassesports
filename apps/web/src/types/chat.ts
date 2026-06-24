import type { PublicUser } from "./auth";

export type GameInvitePayload = {
  bo: number;
  gameKey: string;
  gameName: string;
  roomCode: string;
  roomExpiresAt: string;
  roomId: string;
  winTarget: number;
};

export type ChatMessageSummary = {
  content: string;
  conversationId: string;
  createdAt: string;
  expiresAt: string;
  gameInvite: GameInvitePayload | null;
  id: string;
  messageType: "game_invite" | "text";
  recipient: PublicUser;
  recipientId: string;
  sender: PublicUser;
  senderId: string;
};

export type FriendChatPayload = {
  messages: ChatMessageSummary[];
};

export type ChatServerMessage =
  | {
      message: ChatMessageSummary;
      type: "chat:message";
    }
  | {
      type: "chat:ready";
    }
  | {
      message: string;
      type: "error";
    };
