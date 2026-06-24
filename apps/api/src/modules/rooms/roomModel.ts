import { z } from "zod";

export const roomTypeSchema = z.enum(["public", "private"]);
export const roomStatusSchema = z.enum(["waiting", "playing", "ended", "closed"]);
export const boSchema = z.union([
  z.literal(1),
  z.literal(3),
  z.literal(5),
  z.literal(7),
  z.literal(9),
  z.literal(11)
]);

export const roomConfigSchema = z.object({
  bo: boSchema,
  roundSeconds: z.literal(15),
  winTarget: z.number().int().min(1).max(6)
});

export const roomParticipantSchema = z.object({
  userId: z.string(),
  nickname: z.string(),
  avatarId: z.string()
});

export const gameRoomSchema = z.object({
  id: z.string(),
  gameId: z.string(),
  gameKey: z.string(),
  gameName: z.string(),
  roomType: roomTypeSchema,
  roomCode: z.string().nullable(),
  inviteToken: z.string(),
  inviteExpiresAt: z.string(),
  host: roomParticipantSchema,
  guest: roomParticipantSchema.nullable(),
  status: roomStatusSchema,
  config: roomConfigSchema,
  currentPlayers: z.number().int().min(1).max(2),
  maxPlayers: z.literal(2),
  createdAt: z.string(),
  joinDeadlineAt: z.string(),
  expiresAt: z.string(),
  closedAt: z.string().nullable()
});

export const publicRoomSchema = gameRoomSchema.omit({
  inviteExpiresAt: true,
  inviteToken: true,
  roomCode: true
});

export type RoomType = z.infer<typeof roomTypeSchema>;
export type RoomStatus = z.infer<typeof roomStatusSchema>;
export type BoRule = z.infer<typeof boSchema>;
export type RoomConfig = z.infer<typeof roomConfigSchema>;
export type RoomParticipant = z.infer<typeof roomParticipantSchema>;
export type GameRoom = z.infer<typeof gameRoomSchema>;
export type PublicRoom = z.infer<typeof publicRoomSchema>;

export const calculateWinTarget = (bo: BoRule): number => Math.floor(bo / 2) + 1;

export const toPublicRoom = (room: GameRoom): PublicRoom => ({
  id: room.id,
  gameId: room.gameId,
  gameKey: room.gameKey,
  gameName: room.gameName,
  roomType: room.roomType,
  host: room.host,
  guest: room.guest,
  status: room.status,
  config: room.config,
  currentPlayers: room.currentPlayers,
  maxPlayers: room.maxPlayers,
  createdAt: room.createdAt,
  joinDeadlineAt: room.joinDeadlineAt,
  expiresAt: room.expiresAt,
  closedAt: room.closedAt
});
