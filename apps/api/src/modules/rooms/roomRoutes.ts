import type { FastifyPluginAsync } from "fastify";
import { ZodError, z } from "zod";
import { AuthError, authService } from "../auth/authService.js";
import { boSchema, roomTypeSchema } from "./roomModel.js";
import { RoomError, roomService } from "./roomService.js";

const createRoomSchema = z.object({
  bo: boSchema,
  gameId: z.string(),
  roomType: roomTypeSchema
});

const roomParamsSchema = z.object({
  id: z.string()
});

const joinByCodeSchema = z.object({
  roomCode: z.string().regex(/^\d{6}$/, "请输入 6 位房间码。")
});

const toErrorResponse = (error: unknown): { statusCode: number; body: { message: string } } => {
  if (error instanceof AuthError || error instanceof RoomError) {
    return {
      statusCode: error.statusCode,
      body: { message: error.message }
    };
  }

  if (error instanceof ZodError) {
    return {
      statusCode: 400,
      body: { message: error.issues[0]?.message ?? "输入格式不正确。" }
    };
  }

  return {
    statusCode: 500,
    body: { message: "服务暂时不可用。" }
  };
};

export const roomRoutes: FastifyPluginAsync = async (app) => {
  app.get("/rooms/public", async () => ({
    rooms: await roomService.listPublicRooms()
  }));

  app.post("/rooms", async (request, reply) => {
    try {
      const host = await authService.requireUserFromAuthorization(request.headers.authorization);
      const input = createRoomSchema.parse(request.body);
      const room = await roomService.createRoom({
        ...input,
        host
      });

      return { room };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.get("/rooms/:id", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const { id } = roomParamsSchema.parse(request.params);
      const room = await roomService.getRoomForUser(id, user);

      return { room };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/rooms/:id/join", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const { id } = roomParamsSchema.parse(request.params);
      const room = await roomService.joinRoom({
        roomId: id,
        user
      });

      return { room };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/rooms/join-by-code", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const { roomCode } = joinByCodeSchema.parse(request.body);
      const room = await roomService.joinRoomByCode({
        roomCode,
        user
      });

      return { room };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/rooms/:id/leave", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const { id } = roomParamsSchema.parse(request.params);
      const room = await roomService.leaveRoom({
        roomId: id,
        user
      });

      return { room };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
