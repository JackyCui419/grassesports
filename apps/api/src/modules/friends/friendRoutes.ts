import type { FastifyPluginAsync } from "fastify";
import { ZodError, z } from "zod";
import { AuthError, authService } from "../auth/authService.js";
import { FriendError, friendService } from "./friendService.js";

const searchQuerySchema = z.object({
  nickname: z.string().max(16).optional().default("")
});

const sendRequestSchema = z.object({
  targetUserId: z.string().min(1)
});

const requestParamsSchema = z.object({
  id: z.string().min(1)
});

const toErrorResponse = (error: unknown): { statusCode: number; body: { message: string } } => {
  if (error instanceof AuthError || error instanceof FriendError) {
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

export const friendRoutes: FastifyPluginAsync = async (app) => {
  app.get("/friends", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      return await friendService.listFriends(user.id);
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.get("/friends/search", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const query = searchQuerySchema.parse(request.query);

      return {
        users: await friendService.searchUsers({
          nickname: query.nickname,
          user
        })
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/friends/request", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const input = sendRequestSchema.parse(request.body);

      return {
        request: await friendService.sendRequest({
          targetUserId: input.targetUserId,
          user
        })
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/friends/requests/:id/accept", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const params = requestParamsSchema.parse(request.params);

      return await friendService.acceptRequest({
        requestId: params.id,
        user
      });
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
