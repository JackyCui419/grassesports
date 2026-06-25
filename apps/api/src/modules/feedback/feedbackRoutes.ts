import type { FastifyPluginAsync } from "fastify";
import { ZodError } from "zod";
import { AuthError, authService } from "../auth/authService.js";
import { createFeedbackSchema } from "./feedbackModel.js";
import { feedbackService } from "./feedbackService.js";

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

export const feedbackRoutes: FastifyPluginAsync = async (app) => {
  app.post("/feedback", async (request, reply) => {
    try {
      const user = await authService.requireUserFromAuthorization(request.headers.authorization);
      const input = createFeedbackSchema.parse(request.body);

      return {
        feedback: await feedbackService.createFeedback({
          ...input,
          user,
          userAgent: request.headers["user-agent"]
        })
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
