import type { FastifyPluginAsync } from "fastify";
import { ZodError, z } from "zod";
import { avatarRepository } from "../avatars/avatarRepository.js";
import { AuthError, authService } from "../auth/authService.js";
import { nicknameSchema, toPublicUser } from "./userModel.js";
import { userRepository } from "./userRepository.js";

const updateProfileSchema = z.object({
  nickname: nicknameSchema.optional(),
  avatarId: z.string().optional()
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

export const userRoutes: FastifyPluginAsync = async (app) => {
  app.get("/me", async (request, reply) => {
    try {
      return {
        user: await authService.requireUserFromAuthorization(request.headers.authorization)
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });

  app.patch("/me/profile", async (request, reply) => {
    try {
      const currentUser = await authService.requireUserFromAuthorization(request.headers.authorization);
      const input = updateProfileSchema.parse(request.body);

      if (input.nickname && (await userRepository.isNicknameTaken(input.nickname, currentUser.id))) {
        return reply.status(409).send({ message: "这个昵称已经被使用。" });
      }

      if (
        input.avatarId &&
        !avatarRepository.listOfficialAvatars().some((avatar) => avatar.id === input.avatarId)
      ) {
        return reply.status(400).send({ message: "请选择有效的官方头像。" });
      }

      const updatedUser = await userRepository.updateProfile(currentUser.id, input);

      if (!updatedUser) {
        return reply.status(404).send({ message: "用户不存在。" });
      }

      return {
        user: toPublicUser(updatedUser)
      };
    } catch (error) {
      const response = toErrorResponse(error);
      return reply.status(response.statusCode).send(response.body);
    }
  });
};
