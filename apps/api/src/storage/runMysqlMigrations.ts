import type { RowDataPacket } from "mysql2";
import { closeMysqlPool, getMysqlPool } from "./mysqlClient.js";
import { mysqlMigrations } from "./mysqlMigrations.js";

type MigrationRow = RowDataPacket & {
  id: string;
};

export const runMysqlMigrations = async (): Promise<string[]> => {
  const pool = await getMysqlPool();
  const appliedMigrationIdsNow: string[] = [];
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(128) NOT NULL PRIMARY KEY,
      applied_at DATETIME(3) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  const [rows] = await pool.execute<MigrationRow[]>("SELECT id FROM schema_migrations");
  const appliedMigrationIds = new Set(rows.map((row) => row.id));

  for (const migration of mysqlMigrations) {
    if (appliedMigrationIds.has(migration.id)) {
      continue;
    }

    await pool.execute(migration.sql);
    await pool.execute("INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)", [
      migration.id,
      new Date()
    ]);
    appliedMigrationIdsNow.push(migration.id);
  }

  return appliedMigrationIdsNow;
};

try {
  const appliedMigrationIds = await runMysqlMigrations();
  console.log(
    appliedMigrationIds.length ?
      `Applied MySQL migrations: ${appliedMigrationIds.join(", ")}`
    : "MySQL migrations already up to date."
  );
} finally {
  await closeMysqlPool();
}
