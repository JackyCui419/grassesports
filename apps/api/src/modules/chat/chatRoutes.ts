import type { FastifyPluginAsync } from "fastify";
import { WebSocket } from "ws";
import { ZodError, z } from "zod";
import { AuthError, authService } from "../auth/authService.js";
import type { ChatMessageSummary } from "./chatModel.js";
import { chatRealtimeHub } from "./chatRealtimeHub.js";
import { ChatError, chatService } from "./chatService.js";

const friendParamsSchema = z.object({
  friendId: z.string().min(1)
});

const wsQuerySchema = z.object({
  token: z.string().optional()
});

const sendMessageSchema = z.object({
  content: z.string().trim().min(1, "消息不能为空。").max(500, "消息最多 500 个字符。")
});

const sendGameInviteSchema = z.object({
  roomId: z.string().min(1)
});

type ServerChatMessage =
  | {
      message: ChatMessageSummary;
      type: "chat:message";
    }
  | {
      type: "chat:ready";
    }
  | {
      message: string;
      type: "error";
    };

const sendJson = (socket: WebSocket, message: ServerChatMessage): void => {
  if (socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(JSON.stringify(message));
};

const toErrorResponse = (error: unknown): { statusCode: number; body: { message: string } } => {
  if (error instanceof AuthError || error instanceof ChatError) {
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

export const chatRoutes: FastifyPluginAsync = async (app) => {
  app.get("/ws/chat", { websocket: true }, async (socket, request) => {
    try {
      const query = wsQuerySchema.parse(request.query);
      const user = await authService.requireUserFromToken(query.token);
      const unsubscribe = chatRealtimeHub.subscribe(user.id, (message) => {
        sendJson(socket, {
          message,
          type: "chat:message"
        });
      });

      socket.on("close", unsubscribe);
      sendJson(socket, { type: "chat:ready" });
    } catch (error) {
      sendJson(socket, {
        message: error instanceof Error ? error.message : "聊天实时连接失败。",
        type: "error"
      });
      socket.close();
    }
  });

  app.get("/chat/friends/:friendId/messages", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const params = friendParamsSchema.parse(request.params);

      return await chatService.listFriendMessages({
        friendId: params.friendId,
        user
      });
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/chat/friends/:friendId/messages", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const params = friendParamsSchema.parse(request.params);
      const input = sendMessageSchema.parse(request.body);

      return {
        message: await chatService.sendFriendMessage({
          content: input.content,
          friendId: params.friendId,
          user
        })
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/chat/friends/:friendId/game-invites", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const params = friendParamsSchema.parse(request.params);
      const input = sendGameInviteSchema.parse(request.body);

      return {
        message: await chatService.sendGameInvite({
          friendId: params.friendId,
          roomId: input.roomId,
          user
        })
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
