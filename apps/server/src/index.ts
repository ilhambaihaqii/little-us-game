import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import multer from "multer";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { config, ensureDataDirs } from "./config.js";
import { initDatabase } from "./db.js";
import { seedOnBoot } from "./seed.js";
import { HttpError } from "./store.js";
import { WorldRoom } from "./rooms/WorldRoom.js";
import { authRouter } from "./routes/auth.js";
import { coupleRouter } from "./routes/couple.js";
import { characterRouter } from "./routes/character.js";
import { worldRouter } from "./routes/world.js";
import { petsRouter } from "./routes/pets.js";
import { memoriesRouter } from "./routes/memories.js";
import { giftPlacementsRouter, giftsRouter } from "./routes/gifts.js";
import { mediaRouter } from "./routes/media.js";

// ── Boot database + seed ─────────────────────────────────────────────────────
ensureDataDirs();
initDatabase();
seedOnBoot();

const app = express();
app.disable("x-powered-by");

const allowedOrigins = new Set<string>([config.clientOrigin]);
for (const extra of (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)) allowedOrigins.add(extra);

app.use(
  cors({
    origin(origin, cb) {
      // Same-origin requests / curl have no Origin header. Dev servers on localhost or LAN
      // (e.g. testing from an Android phone) are allowed by default.
      if (!origin) return cb(null, true);
      if (allowedOrigins.has(origin)) return cb(null, true);
      if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)) return cb(null, true);
      if (!config.isProd && /^https?:\/\/(\d{1,3}\.){3}\d{1,3}(:\d+)?$/i.test(origin)) return cb(null, true);
      return cb(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Range"],
    exposedHeaders: ["Content-Range", "Content-Length", "Content-Type"],
    maxAge: 86400,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

// Basic security headers for API responses (the web app is served separately / via static below).
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  next();
});

// ── REST API ─────────────────────────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, name: "Little Us API", mode: "local-sqlite", time: new Date().toISOString() });
});

app.use("/api/auth", authRouter);
app.use("/api/couple", coupleRouter);
app.use("/api/character", characterRouter);
app.use("/api/world", worldRouter);
app.use("/api/pets", petsRouter);
app.use("/api/memories", memoriesRouter);
app.use("/api/gifts", giftsRouter);
app.use("/api/gift-placements", giftPlacementsRouter);
app.use("/api/media", mediaRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Endpoint API tidak ditemukan." });
});

// ── Static frontend (production build) ───────────────────────────────────────
const indexHtml = path.join(config.webDist, "index.html");
if (fs.existsSync(indexHtml)) {
  app.use(
    express.static(config.webDist, {
      index: false,
      setHeaders(res, filePath) {
        if (/\.(js|css|woff2?|png|svg|webp|jpg)$/i.test(filePath)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      },
    }),
  );
  app.get("*", (req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api") || req.path.startsWith("/uploads")) return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexHtml);
  });
} else {
  app.get("/", (_req, res) => {
    res.type("text/plain").send("Little Us API is running. Start the web dev server with `npm run dev:web` or build the web app into apps/web/dist.");
  });
}

// ── Error handler ────────────────────────────────────────────────────────────
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return;
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ error: "Ukuran file terlalu besar. Maksimal 25 MB untuk media dan 15 MB untuk audio." });
      return;
    }
    res.status(400).json({ error: `Upload gagal: ${err.message}` });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ error: "Data yang dikirim terlalu besar." });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: "Format JSON tidak valid." });
    return;
  }
  if (typeof err?.status === "number" && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: err.message || "Permintaan tidak valid." });
    return;
  }
  console.error(`[api] ${req.method} ${req.originalUrl} failed:`, err);
  res.status(500).json({ error: "Terjadi kesalahan di server. Coba lagi sebentar ya." });
});

// ── HTTP + Colyseus realtime server ──────────────────────────────────────────
const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer,
    pingInterval: 10000,
    pingMaxRetries: 3,
  }),
  greet: false,
});

// One persistent WorldRoom per couple; filterBy uses the `coupleId` option from joinOrCreate.
gameServer.define("world", WorldRoom).filterBy(["coupleId"]);

const PORT = config.port;
httpServer.listen(PORT, "0.0.0.0", () => {
  console.log("");
  console.log("  💗  Little Us server is running");
  console.log(`      REST API   → http://localhost:${PORT}/api`);
  console.log(`      WebSocket  → ws://localhost:${PORT}`);
  console.log(`      Database   → ${config.dbPath}`);
  console.log(`      Frontend   → ${fs.existsSync(indexHtml) ? `http://localhost:${PORT} (built web app)` : config.clientOrigin + " (vite dev server)"}`);
  console.log("      Demo login → ilham@littleus.app / biyaa@littleus.app (sandi: littleus123)");
  console.log("");
});

async function shutdown(): Promise<void> {
  console.log("\n[server] shutting down...");
  try {
    await gameServer.gracefullyShutdown(false);
  } catch {
    /* ignore */
  }
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2500).unref();
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
