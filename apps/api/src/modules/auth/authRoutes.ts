import type { FastifyPluginAsync } from "fastify";
import { ZodError, z } from "zod";
import { authService, AuthError } from "./authService.js";

const registerSchema = z.object({
  nickname: z.string(),
  password: z.string(),
  avatarId: z.string().optional()
});

const loginSchema = z.object({
  nickname: z.string(),
  password: z.string()
});

const toErrorResponse = (error: unknown): { statusCode: number; body: { message: string } } => {
  if (error instanceof AuthError) {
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

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post("/auth/register", async (request, reply) => {
    try {
      const input = registerSchema.parse(request.body);
      return await authService.register(input);
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.post("/auth/login", async (request, reply) => {
    try {
      const input = loginSchema.parse(request.body);
      return await authService.login(input);
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
