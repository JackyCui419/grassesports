import { gameRepository } from "../games/gameRepository.js";
import type { PublicUser } from "../users/userModel.js";
import { roomRepository } from "./roomRepository.js";
import type { BoRule, GameRoom, PublicRoom, RoomType } from "./roomModel.js";

export class RoomError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

export const roomService = {
  createRoom(input: {
    bo: BoRule;
    gameId: string;
    host: PublicUser;
    roomType: RoomType;
  }): Promise<GameRoom> {
    const game = gameRepository.findById(input.gameId);

    if (!game) {
      throw new RoomError("游戏不存在。", 404);
    }

    if (game.status !== "enabled") {
      throw new RoomError("这个游戏暂未开放创建房间。", 400);
    }

    return roomRepository.createRoom({
      bo: input.bo,
      game,
      host: input.host,
      roomType: input.roomType
    });
  },

  listPublicRooms(): Promise<PublicRoom[]> {
    return roomRepository.listPublicWaitingRooms();
  },

  async getRoomForUser(roomId: string, user: PublicUser): Promise<GameRoom> {
    const room = await roomRepository.findById(roomId);

    if (!room) {
      throw new RoomError("房间不存在或已过期。", 404);
    }

    if (room.host.userId !== user.id && room.guest?.userId !== user.id) {
      throw new RoomError("你还不在这个房间。", 403);
    }

    return room;
  },

  async joinRoom(input: { roomId: string; user: PublicUser }): Promise<GameRoom> {
    const result = await roomRepository.joinRoom(input.roomId, input.user);

    if (result.result === "not_found") {
      throw new RoomError("房间不存在或已过期。", 404);
    }

    if (result.result === "not_joinable") {
      throw new RoomError("房间已经不能加入。", 409);
    }

    if (result.result === "full") {
      throw new RoomError("房间已经满员。", 409);
    }

    if (!result.room) {
      throw new RoomError("房间已经不能加入。", 409);
    }

    return result.room;
  },

  async joinRoomByCode(input: { roomCode: string; user: PublicUser }): Promise<GameRoom> {
    const room = await roomRepository.findByRoomCode(input.roomCode);

    if (!room || room.roomType !== "private") {
      throw new RoomError("房间码无效或已过期。", 404);
    }

    return this.joinRoom({
      roomId: room.id,
      user: input.user
    });
  },

  async leaveRoom(input: { roomId: string; user: PublicUser }): Promise<GameRoom> {
    const result = await roomRepository.leaveRoom(input.roomId, input.user.id);

    if (result.result === "not_found") {
      throw new RoomError("房间不存在或已过期。", 404);
    }

    if (result.result === "not_in_room") {
      throw new RoomError("你还不在这个房间。", 403);
    }

    if (!result.room) {
      throw new RoomError("房间不存在或已过期。", 404);
    }

    return result.room;
  }
};
