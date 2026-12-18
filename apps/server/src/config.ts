import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

// Resolve the server package root from this module's location so the server
// behaves the same whether it is started from apps/server (tsx/node), from the
// monorepo root, or from a production `npm start`.
const SERVER_ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const MONOREPO_ROOT = path.resolve(SERVER_ROOT, "../..");

// Load .env files if present (Node 20.12+ / 22+ has process.loadEnvFile).
for (const candidate of [path.resolve(SERVER_ROOT, ".env"), path.resolve(MONOREPO_ROOT, ".env")]) {
  try {
    if (fs.existsSync(candidate)) process.loadEnvFile(candidate);
  } catch {
    /* ignore malformed / missing env files */
  }
}

const DATA_DIR = path.resolve(SERVER_ROOT, process.env.DATA_DIR || "data");

export const config = {
  serverRoot: SERVER_ROOT,
  monorepoRoot: MONOREPO_ROOT,
  isProd: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT || 2567),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET || "little-us-local-dev-secret-change-me",
  dataDir: DATA_DIR,
  uploadDir: path.join(DATA_DIR, "uploads"),
  dbPath: path.join(DATA_DIR, "little-us.sqlite"),
  seedDemo: process.env.SEED_DEMO !== "false",
  webDist: path.resolve(SERVER_ROOT, "../web/dist"),
};

export function ensureDataDirs(): void {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}
