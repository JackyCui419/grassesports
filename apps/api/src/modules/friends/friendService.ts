import { toPublicUser, type PublicUser } from "../users/userModel.js";
import { userRepository } from "../users/userRepository.js";
import {
  type FriendListPayload,
  type FriendRequest,
  type FriendRequestSummary
} from "./friendModel.js";
import { friendRepository } from "./friendRepository.js";

export class FriendError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

const toRequestSummary = async (request: FriendRequest): Promise<FriendRequestSummary> => {
  const [requester, recipient] = await Promise.all([
    userRepository.findById(request.requesterId),
    userRepository.findById(request.recipientId)
  ]);

  if (!requester || !recipient) {
    throw new FriendError("好友申请数据不完整。", 500);
  }

  return {
    createdAt: request.createdAt,
    id: request.id,
    recipient: toPublicUser(recipient),
    requester: toPublicUser(requester),
    status: request.status,
    updatedAt: request.updatedAt
  };
};

export const friendService = {
  async acceptRequest(input: { requestId: string; user: PublicUser }): Promise<FriendListPayload> {
    const request = await friendRepository.findRequestById(input.requestId);

    if (!request || request.status !== "pending") {
      throw new FriendError("好友申请不存在或已处理。", 404);
    }

    if (request.recipientId !== input.user.id) {
      throw new FriendError("只能处理发给你的好友申请。", 403);
    }

    const result = await friendRepository.acceptRequest(request.id);

    if (!result) {
      throw new FriendError("好友申请不存在或已处理。", 404);
    }

    return this.listFriends(input.user.id);
  },

  async listFriends(userId: string): Promise<FriendListPayload> {
    const friendships = await friendRepository.listFriends(userId);
    const friends = (
      await Promise.all(
        friendships.map(async (friendship) => {
        const friendId = friendship.userAId === userId ? friendship.userBId : friendship.userAId;
        const friend = await userRepository.findById(friendId);
        return friend ? toPublicUser(friend) : null;
        })
      )
    )
      .filter((friend): friend is PublicUser => Boolean(friend))
      .sort((left, right) => left.nickname.localeCompare(right.nickname, "zh-CN"));

    return {
      friends,
      incomingRequests: await Promise.all((await friendRepository.listIncomingRequests(userId)).map(toRequestSummary)),
      outgoingRequests: await Promise.all((await friendRepository.listOutgoingRequests(userId)).map(toRequestSummary))
    };
  },

  async searchUsers(input: { nickname: string; user: PublicUser }): Promise<PublicUser[]> {
    const keyword = input.nickname.trim().toLowerCase();

    if (!keyword) {
      return [];
    }

    return (await userRepository.listUsers())
      .filter((user) => user.id !== input.user.id)
      .filter((user) => user.nickname.toLowerCase().includes(keyword))
      .slice(0, 10)
      .map(toPublicUser);
  },

  async sendRequest(input: { targetUserId: string; user: PublicUser }): Promise<FriendRequestSummary> {
    if (input.targetUserId === input.user.id) {
      throw new FriendError("不能添加自己为好友。", 400);
    }

    const targetUser = await userRepository.findById(input.targetUserId);

    if (!targetUser) {
      throw new FriendError("用户不存在。", 404);
    }

    if (await friendRepository.areFriends(input.user.id, input.targetUserId)) {
      throw new FriendError("你们已经是好友。", 409);
    }

    if (await friendRepository.findPendingRequestBetween(input.user.id, input.targetUserId)) {
      throw new FriendError("已经存在待处理的好友申请。", 409);
    }

    return toRequestSummary(
      await friendRepository.createRequest({
        recipientId: input.targetUserId,
        requesterId: input.user.id
      })
    );
  }
};
