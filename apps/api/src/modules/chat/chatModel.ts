import type { PublicUser } from "../users/userModel.js";

export type GameInvitePayload = {
  bo: number;
  gameKey: string;
  gameName: string;
  roomCode: string;
  roomExpiresAt: string;
  roomId: string;
  winTarget: number;
};

export type ChatMessage = {
  content: string;
  conversationId: string;
  createdAt: string;
  expiresAt: string;
  gameInvite: GameInvitePayload | null;
  id: string;
  messageType: "game_invite" | "text";
  recipientId: string;
  senderId: string;
};

export type ChatMessageSummary = ChatMessage & {
  recipient: PublicUser;
  sender: PublicUser;
};

export type FriendChatPayload = {
  messages: ChatMessageSummary[];
};
