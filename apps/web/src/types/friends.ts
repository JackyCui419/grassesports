import type { PublicUser } from "./auth";

export type FriendRequestStatus = "accepted" | "pending";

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
