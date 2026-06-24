import type { FastifyPluginAsync } from "fastify";
import { AuthError, authService } from "../auth/authService.js";
import { adminService } from "./adminService.js";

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

export const adminRoutes: FastifyPluginAsync = async (app) => {
  app.get("/admin/overview", async (request, reply) => {
    try {
      await authService.requireUserFromAuthorization(request.headers.authorization);
      return await adminService.getOverview();
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
