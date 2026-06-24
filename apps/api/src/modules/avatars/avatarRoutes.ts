import type { FastifyPluginAsync } from "fastify";
import { avatarRepository } from "./avatarRepository.js";

export const avatarRoutes: FastifyPluginAsync = async (app) => {
  app.get("/avatars", async () => ({
    avatars: avatarRepository.listOfficialAvatars()
  }));
};
