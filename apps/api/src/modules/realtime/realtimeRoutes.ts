import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { WebSocket, type RawData } from "ws";
import { rpsChoiceSchema } from "../../game-engines/rock-paper-scissors/rpsEngine.js";
import { authService } from "../auth/authService.js";
import type { GameRoom } from "../rooms/roomModel.js";
import { roomService } from "../rooms/roomService.js";
import { rpsMatchStore } from "./rpsMatchStore.js";
import type { ClientRpsMessage, RpsMatchState, ServerRpsMessage } from "./realtimeModel.js";

const wsParamsSchema = z.object({
  id: z.string()
});

const wsQuerySchema = z.object({
  token: z.string().optional()
});

const clientMessageSchema = z.object({
  choice: rpsChoiceSchema.optional(),
  type: z.enum(["rps:choose", "room:sync"])
});

const sendJson = (socket: WebSocket, message: ServerRpsMessage): void => {
  if (socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(JSON.stringify(message));
};

const sendState = (socket: WebSocket, state: RpsMatchState): void => {
  sendJson(socket, {
    state,
    type: "room:state"
  });
};

const rawDataToString = (message: RawData): string => {
  if (typeof message === "string") {
    return message;
  }

  if (Buffer.isBuffer(message)) {
    return message.toString();
  }

  if (Array.isArray(message)) {
    return Buffer.concat(message).toString();
  }

  return Buffer.from(message).toString();
};

const parseClientMessage = (message: RawData): ClientRpsMessage => {
  const payload = JSON.parse(rawDataToString(message)) as unknown;
  return clientMessageSchema.parse(payload);
};

export const realtimeRoutes: FastifyPluginAsync = async (app) => {
  app.get("/ws/rooms/:id", { websocket: true }, async (socket, request) => {
    let params: z.infer<typeof wsParamsSchema>;
    let user: Awaited<ReturnType<typeof authService.requireUserFromToken>>;
    let room: GameRoom;

    try {
      params = wsParamsSchema.parse(request.params);
      const query = wsQuerySchema.parse(request.query);
      user = await authService.requireUserFromToken(query.token);
      room = await roomService.getRoomForUser(params.id, user);
    } catch (error) {
      sendJson(socket, {
        message: error instanceof Error ? error.message : "请先登录。",
        type: "error"
      });
      socket.close();
      return;
    }

    const listener = (state: RpsMatchState) => {
      sendState(socket, state);
    };

    socket.on("message", (rawMessage) => {
      void (async () => {
        try {
          const message = parseClientMessage(rawMessage);

          if (message.type === "room:sync") {
            sendState(socket, await rpsMatchStore.getState(await roomService.getRoomForUser(params.id, user)));
            return;
          }

          if (message.type === "rps:choose") {
            sendState(socket, await rpsMatchStore.choose(params.id, user.id, message.choice));
          }
        } catch (error) {
          sendJson(socket, {
            message: error instanceof Error ? error.message : "消息格式不正确。",
            type: "error"
          });
        }
      })();
    });

    socket.on("close", () => {
      void rpsMatchStore.disconnect(params.id, user.id, listener);
    });

    sendState(socket, await rpsMatchStore.connect(room, user.id, listener));
  });
};
