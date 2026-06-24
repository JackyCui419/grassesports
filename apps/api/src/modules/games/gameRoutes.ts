import type { FastifyPluginAsync } from "fastify";
import { gameRepository } from "./gameRepository.js";

export const gameRoutes: FastifyPluginAsync = async (app) => {
  app.get("/games", async () => ({
    games: gameRepository.listGames()
  }));
};
