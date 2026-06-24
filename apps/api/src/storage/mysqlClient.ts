import { createPool, type Pool } from "mysql2/promise";
import { storageConfig } from "../config/storageConfig.js";

let poolPromise: Promise<Pool> | null = null;

export const getMysqlPool = async (): Promise<Pool> => {
  poolPromise ??= Promise.resolve(
    createPool({
      connectTimeout: 500,
      connectionLimit: 10,
      database: storageConfig.mysql.database,
      host: storageConfig.mysql.host,
      password: storageConfig.mysql.password,
      port: storageConfig.mysql.port,
      user: storageConfig.mysql.user,
      waitForConnections: true
    })
  );

  try {
    const pool = await poolPromise;
    await pool.query("SELECT 1");
    return pool;
  } catch (error) {
    poolPromise = null;
    throw error;
  }
};

export const closeMysqlPool = async (): Promise<void> => {
  if (!poolPromise) {
    return;
  }

  const pool = await poolPromise;
  await pool.end();
  poolPromise = null;
};
