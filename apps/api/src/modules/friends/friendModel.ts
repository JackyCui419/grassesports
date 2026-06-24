import type { PublicUser } from "../users/userModel.js";

export type FriendRequestStatus = "accepted" | "pending";

export type FriendRequest = {
  createdAt: string;
  id: string;
  recipientId: string;
  requesterId: string;
  status: FriendRequestStatus;
  updatedAt: string;
};

export type Friendship = {
  createdAt: string;
  id: string;
  userAId: string;
  userBId: string;
};

export type FriendRequestSummary = {
  createdAt: string;
  id: string;
  recipient: PublicUser;
  requester: PublicUser;
  status: FriendRequestStatus;
  updatedAt: string;
};

export type FriendListPayload = {
  friends: PublicUser[];
  incomingRequests: FriendRequestSummary[];
  outgoingRequests: FriendRequestSummary[];
};
