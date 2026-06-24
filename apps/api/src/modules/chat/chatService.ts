import { friendRepository } from "../friends/friendRepository.js";
import { roomRepository } from "../rooms/roomRepository.js";
import { toPublicUser, type PublicUser } from "../users/userModel.js";
import { userRepository } from "../users/userRepository.js";
import type { ChatMessage, ChatMessageSummary, FriendChatPayload } from "./chatModel.js";
import { chatRepository } from "./chatRepository.js";
import { chatRealtimeHub } from "./chatRealtimeHub.js";

export class ChatError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

const toMessageSummary = async (message: ChatMessage): Promise<ChatMessageSummary> => {
  const [sender, recipient] = await Promise.all([
    userRepository.findById(message.senderId),
    userRepository.findById(message.recipientId)
  ]);

  if (!sender || !recipient) {
    throw new ChatError("聊天消息数据不完整。", 500);
  }

  return {
    ...message,
    recipient: toPublicUser(recipient),
    sender: toPublicUser(sender)
  };
};

const assertCanChat = async (userId: string, friendId: string): Promise<void> => {
  if (userId === friendId) {
    throw new ChatError("不能给自己发送消息。", 400);
  }

  if (!(await userRepository.findById(friendId))) {
    throw new ChatError("用户不存在。", 404);
  }

  if (!(await friendRepository.areFriends(userId, friendId))) {
    throw new ChatError("只有好友之间可以发消息。", 403);
  }
};

export const chatService = {
  async listFriendMessages(input: { friendId: string; user: PublicUser }): Promise<FriendChatPayload> {
    await assertCanChat(input.user.id, input.friendId);

    return {
      messages: await Promise.all(
        (await chatRepository.listFriendMessages(input.user.id, input.friendId)).map(toMessageSummary)
      )
    };
  },

  async sendFriendMessage(input: {
    content: string;
    friendId: string;
    user: PublicUser;
  }): Promise<ChatMessageSummary> {
    const content = input.content.trim();

    if (!content) {
      throw new ChatError("消息不能为空。", 400);
    }

    await assertCanChat(input.user.id, input.friendId);

    const message = await toMessageSummary(
      await chatRepository.createMessage({
        content,
        recipientId: input.friendId,
        senderId: input.user.id
      })
    );

    chatRealtimeHub.publish(message);
    return message;
  },

  async sendGameInvite(input: {
    friendId: string;
    roomId: string;
    user: PublicUser;
  }): Promise<ChatMessageSummary> {
    await assertCanChat(input.user.id, input.friendId);

    const room = await roomRepository.findById(input.roomId);

    if (!room) {
      throw new ChatError("房间不存在或已过期。", 404);
    }

    if (room.host.userId !== input.user.id) {
      throw new ChatError("只有房主可以发送这个房间邀请。", 403);
    }

    if (room.roomType !== "private" || !room.roomCode) {
      throw new ChatError("只有私密房可以发送好友邀请。", 400);
    }

    if (room.status !== "waiting") {
      throw new ChatError("只能邀请好友加入等待中的房间。", 400);
    }

    const message = await toMessageSummary(
      await chatRepository.createMessage({
        content: `邀请你加入${room.gameName}私密房`,
        gameInvite: {
          bo: room.config.bo,
          gameKey: room.gameKey,
          gameName: room.gameName,
          roomCode: room.roomCode,
          roomExpiresAt: room.expiresAt,
          roomId: room.id,
          winTarget: room.config.winTarget
        },
        messageType: "game_invite",
        recipientId: input.friendId,
        senderId: input.user.id
      })
    );

    chatRealtimeHub.publish(message);
    return message;
  }
};
