export type ServerConfig = {
  host: string;
  port: number;
  corsOrigin: string;
};

const toPort = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

export const serverConfig: ServerConfig = {
  host: process.env.HOST ?? "0.0.0.0",
  port: toPort(process.env.PORT, 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173"
};
