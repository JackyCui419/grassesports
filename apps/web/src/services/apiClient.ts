import type { AdminOverview } from "../types/admin";
import type {
  AuthCredentials,
  AuthResult,
  ProfileUpdateInput,
  PublicUser,
  RegisterInput
} from "../types/auth";
import type { ChatMessageSummary, FriendChatPayload } from "../types/chat";
import type { FriendListPayload, FriendRequestSummary } from "../types/friends";
import type { CreateFeedbackInput, TrialFeedback } from "../types/feedback";
import type {
  CreateRoomInput,
  Game,
  GameRoom,
  OfficialAvatar,
  PublicRoom
} from "../types/lobby";
import type { UserGameStats } from "../types/stats";

type GamesResponse = {
  games: Game[];
};

type AvatarsResponse = {
  avatars: OfficialAvatar[];
};

type PublicRoomsResponse = {
  rooms: PublicRoom[];
};

type RoomResponse = {
  room: GameRoom;
};

type StatsResponse = {
  stats: UserGameStats[];
};

type FriendSearchResponse = {
  users: PublicUser[];
};

type FriendRequestResponse = {
  request: FriendRequestSummary;
};

type ChatMessageResponse = {
  message: ChatMessageSummary;
};

type FeedbackResponse = {
  feedback: TrialFeedback;
};

type MeResponse = {
  user: PublicUser;
};

type RequestOptions = {
  body?: unknown;
  method?: string;
  token?: string;
};

const requestJson = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  const headers = new Headers();

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  const response = await fetch(`/api${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(payload?.message ?? `Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
};

export const apiClient = {
  login(input: AuthCredentials): Promise<AuthResult> {
    return requestJson<AuthResult>("/auth/login", {
      method: "POST",
      body: input
    });
  },

  register(input: RegisterInput): Promise<AuthResult> {
    return requestJson<AuthResult>("/auth/register", {
      method: "POST",
      body: input
    });
  },

  async getMe(token: string): Promise<PublicUser> {
    const payload = await requestJson<MeResponse>("/me", { token });
    return payload.user;
  },

  async updateProfile(token: string, input: ProfileUpdateInput): Promise<PublicUser> {
    const payload = await requestJson<MeResponse>("/me/profile", {
      body: input,
      method: "PATCH",
      token
    });

    return payload.user;
  },

  async getGames(): Promise<Game[]> {
    const payload = await requestJson<GamesResponse>("/games");
    return payload.games;
  },

  async getOfficialAvatars(): Promise<OfficialAvatar[]> {
    const payload = await requestJson<AvatarsResponse>("/avatars");
    return payload.avatars;
  },

  async getPublicRooms(): Promise<PublicRoom[]> {
    const payload = await requestJson<PublicRoomsResponse>("/rooms/public");
    return payload.rooms;
  },

  async createRoom(token: string, input: CreateRoomInput): Promise<GameRoom> {
    const payload = await requestJson<RoomResponse>("/rooms", {
      method: "POST",
      body: input,
      token
    });

    return payload.room;
  },

  async getRoom(token: string, roomId: string): Promise<GameRoom> {
    const payload = await requestJson<RoomResponse>(`/rooms/${roomId}`, { token });
    return payload.room;
  },

  async joinRoom(token: string, roomId: string): Promise<GameRoom> {
    const payload = await requestJson<RoomResponse>(`/rooms/${roomId}/join`, {
      method: "POST",
      token
    });

    return payload.room;
  },

  async joinRoomByCode(token: string, roomCode: string): Promise<GameRoom> {
    const payload = await requestJson<RoomResponse>("/rooms/join-by-code", {
      method: "POST",
      body: { roomCode },
      token
    });

    return payload.room;
  },

  async leaveRoom(token: string, roomId: string): Promise<GameRoom> {
    const payload = await requestJson<RoomResponse>(`/rooms/${roomId}/leave`, {
      method: "POST",
      token
    });

    return payload.room;
  },

  async getMyStats(token: string): Promise<UserGameStats[]> {
    const payload = await requestJson<StatsResponse>("/stats/me", { token });
    return payload.stats;
  },

  getAdminOverview(token: string): Promise<AdminOverview> {
    return requestJson<AdminOverview>("/admin/overview", { token });
  },

  getFriends(token: string): Promise<FriendListPayload> {
    return requestJson<FriendListPayload>("/friends", { token });
  },

  async searchFriends(token: string, nickname: string): Promise<PublicUser[]> {
    const params = new URLSearchParams({ nickname });
    const payload = await requestJson<FriendSearchResponse>(`/friends/search?${params.toString()}`, {
      token
    });

    return payload.users;
  },

  async sendFriendRequest(token: string, targetUserId: string): Promise<FriendRequestSummary> {
    const payload = await requestJson<FriendRequestResponse>("/friends/request", {
      body: { targetUserId },
      method: "POST",
      token
    });

    return payload.request;
  },

  acceptFriendRequest(token: string, requestId: string): Promise<FriendListPayload> {
    return requestJson<FriendListPayload>(`/friends/requests/${requestId}/accept`, {
      method: "POST",
      token
    });
  },

  getFriendMessages(token: string, friendId: string): Promise<FriendChatPayload> {
    return requestJson<FriendChatPayload>(`/chat/friends/${friendId}/messages`, { token });
  },

  async sendFriendMessage(
    token: string,
    friendId: string,
    content: string
  ): Promise<ChatMessageSummary> {
    const payload = await requestJson<ChatMessageResponse>(`/chat/friends/${friendId}/messages`, {
      body: { content },
      method: "POST",
      token
    });

    return payload.message;
  },

  async sendFriendGameInvite(
    token: string,
    friendId: string,
    roomId: string
  ): Promise<ChatMessageSummary> {
    const payload = await requestJson<ChatMessageResponse>(`/chat/friends/${friendId}/game-invites`, {
      body: { roomId },
      method: "POST",
      token
    });

    return payload.message;
  },

  async submitFeedback(token: string, input: CreateFeedbackInput): Promise<TrialFeedback> {
    const payload = await requestJson<FeedbackResponse>("/feedback", {
      body: input,
      method: "POST",
      token
    });

    return payload.feedback;
  }
};
