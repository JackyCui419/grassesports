import { buildApp } from "./app.js";
import { serverConfig } from "./config/serverConfig.js";

const app = await buildApp(serverConfig);

try {
  await app.listen({
    host: serverConfig.host,
    port: serverConfig.port
  });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
