import { execSync } from "child_process";

/**
 * Points the integration suite at the dedicated test database and applies
 * migrations. Skipped silently when no PostgreSQL is reachable — the unit
 * suite still runs; CI always provides a database.
 */
export default function globalSetup() {
  const url =
    process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/compactcv_test";
  process.env.DATABASE_URL = url;
  try {
    execSync("npx prisma migrate deploy", {
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
      timeout: 60_000,
    });
    process.env.INTEGRATION_DB_READY = "1";
  } catch {
    console.warn("[tests] PostgreSQL not reachable — integration tests will be skipped.");
    process.env.INTEGRATION_DB_READY = "";
  }
}
