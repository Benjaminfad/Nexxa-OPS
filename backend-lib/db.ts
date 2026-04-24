import { mkdirSync } from "node:fs";
import path from "node:path";
import { Database } from "bun:sqlite";

const DEFAULT_DB_PATH = path.join("data", "nexxa_incidents.db");

function ensureParentDirectory(filePath: string) {
  mkdirSync(path.dirname(filePath), { recursive: true });
}

export function resolveDbPath() {
  const configured = process.env.INCIDENTS_DB_PATH?.trim();
  const dbPath = configured
    ? (path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured))
    : path.resolve(process.cwd(), DEFAULT_DB_PATH);

  ensureParentDirectory(dbPath);
  return dbPath;
}

export function getDb() {
  return new Database(resolveDbPath(), { create: true });
}
