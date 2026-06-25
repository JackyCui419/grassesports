import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance } from "fastify";
import { adminRoutes } from "./modules/admin/adminRoutes.js";
import { avatarRoutes } from "./modules/avatars/avatarRoutes.js";
import { authRoutes } from "./modules/auth/authRoutes.js";
import { chatRoutes } from "./modules/chat/chatRoutes.js";
import { feedbackRoutes } from "./modules/feedback/feedbackRoutes.js";
import { friendRoutes } from "./modules/friends/friendRoutes.js";
import { gameRoutes } from "./modules/games/gameRoutes.js";
import { healthRoutes } from "./modules/health/healthRoutes.js";
import { realtimeRoutes } from "./modules/realtime/realtimeRoutes.js";
import { roomRoutes } from "./modules/rooms/roomRoutes.js";
import { statsRoutes } from "./modules/stats/statsRoutes.js";
import { userRoutes } from "./modules/users/userRoutes.js";
import type { ServerConfig } from "./config/serverConfig.js";

export const buildApp = async (config: ServerConfig): Promise<FastifyInstance> => {
  const app = Fastify({
    logger: true
  });

  await app.register(cors, {
    origin: config.corsOrigin
  });
  await app.register(websocket);

  await app.register(healthRoutes, { prefix: "/api" });
  await app.register(authRoutes, { prefix: "/api" });
  await app.register(userRoutes, { prefix: "/api" });
  await app.register(avatarRoutes, { prefix: "/api" });
  await app.register(gameRoutes, { prefix: "/api" });
  await app.register(roomRoutes, { prefix: "/api" });
  await app.register(statsRoutes, { prefix: "/api" });
  await app.register(friendRoutes, { prefix: "/api" });
  await app.register(chatRoutes, { prefix: "/api" });
  await app.register(feedbackRoutes, { prefix: "/api" });
  await app.register(adminRoutes, { prefix: "/api" });
  await app.register(realtimeRoutes, { prefix: "/api" });

  return app;
};
