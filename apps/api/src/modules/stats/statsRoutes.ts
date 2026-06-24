import type { FastifyPluginAsync } from "fastify";
import { AuthError, authService } from "../auth/authService.js";
import { statsRepository } from "./statsRepository.js";

const toErrorResponse = (error: unknown): { statusCode: number; body: { message: string } } => {
  if (error instanceof AuthError) {
    return {
      statusCode: error.statusCode,
      body: { message: error.message }
    };
  }

  return {
    statusCode: 500,
    body: { message: "服务暂时不可用。" }
  };
};

export const statsRoutes: FastifyPluginAsync = async (app) => {
  app.get("/stats/me", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);

      return {
        stats: await statsRepository.getUserStats(user.id)
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
