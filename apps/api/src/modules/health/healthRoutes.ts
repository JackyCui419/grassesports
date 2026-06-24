import net from "node:net";
import type { FastifyPluginAsync } from "fastify";
import { storageConfig, type TcpDependencyConfig } from "../../config/storageConfig.js";

type DependencyHealth = {
  durationMs: number;
  host: string;
  ok: boolean;
  port: number;
};

const checkTcpDependency = (
  dependency: TcpDependencyConfig,
  timeoutMs = 500
): Promise<DependencyHealth> =>
  new Promise((resolve) => {
    let finished = false;
    const startedAt = Date.now();
    const socket = net.createConnection(dependency);

    const finish = (ok: boolean) => {
      if (finished) {
        return;
      }

      finished = true;
      socket.destroy();
      resolve({
        durationMs: Date.now() - startedAt,
        host: dependency.host,
        ok,
        port: dependency.port
      });
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
  });

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health", async () => ({
    ok: true,
    service: "two-player-mini-games-api"
  }));

  app.get("/health/dependencies", async (_request, reply) => {
    const [mysql, redis] = await Promise.all([
      checkTcpDependency(storageConfig.mysql),
      checkTcpDependency(storageConfig.redis)
    ]);
    const ok = mysql.ok && redis.ok;

    if (!ok) {
      reply.code(503);
    }

    return {
      dependencies: {
        mysql: {
          ...mysql,
          database: storageConfig.mysql.database,
          user: storageConfig.mysql.user
        },
        redis
      },
      ok
    };
  });
};
