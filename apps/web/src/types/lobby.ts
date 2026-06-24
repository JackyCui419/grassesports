export type GameStatus = "enabled" | "coming_soon";

export type Game = {
  id: string;
  gameKey: string;
  name: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  status: GameStatus;
  sortOrder: number;
};

export type OfficialAvatar = {
  id: string;
  name: string;
  url: string;
  sortOrder: number;
};

export type RoomType = "public" | "private";
export type RoomStatus = "waiting" | "playing" | "ended" | "closed";
export type BoRule = 1 | 3 | 5 | 7 | 9 | 11;

export type RoomConfig = {
  bo: BoRule;
  roundSeconds: 15;
  winTarget: number;
};

export type RoomParticipant = {
  userId: string;
  nickname: string;
  avatarId: string;
};

export type PublicRoom = {
  id: string;
  gameId: string;
  gameKey: string;
  gameName: string;
  roomType: RoomType;
  host: RoomParticipant;
  guest: RoomParticipant | null;
  status: RoomStatus;
  config: RoomConfig;
  currentPlayers: number;
  maxPlayers: 2;
  createdAt: string;
  joinDeadlineAt: string;
  expiresAt: string;
  closedAt: string | null;
};

export type GameRoom = PublicRoom & {
  roomCode: string | null;
  inviteToken: string;
  inviteExpiresAt: string;
};

export type CreateRoomInput = {
  bo: BoRule;
  gameId: string;
  roomType: RoomType;
};
