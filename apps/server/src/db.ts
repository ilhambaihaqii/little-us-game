import { DatabaseSync } from "node:sqlite";
import { config, ensureDataDirs } from "./config.js";

ensureDataDirs();

export const db = new DatabaseSync(config.dbPath);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar_color TEXT NOT NULL DEFAULT '#F4B6C8',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS couples (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  invite_code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  coins INTEGER NOT NULL DEFAULT 600,
  anniversary_date TEXT,
  together_since TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS couple_members (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK (slot IN (1, 2)),
  role TEXT NOT NULL CHECK (role IN ('owner', 'partner')),
  joined_at TEXT NOT NULL,
  UNIQUE (couple_id, user_id),
  UNIQUE (couple_id, slot)
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  model_kind TEXT NOT NULL DEFAULT 'classic',
  body_type TEXT NOT NULL,
  skin_color TEXT NOT NULL,
  eye_shape TEXT NOT NULL,
  eye_color TEXT NOT NULL,
  hair_style TEXT NOT NULL,
  hair_color TEXT NOT NULL,
  top_style TEXT NOT NULL,
  top_color TEXT NOT NULL,
  bottom_style TEXT NOT NULL,
  bottom_color TEXT NOT NULL,
  shoes_style TEXT NOT NULL,
  shoes_color TEXT NOT NULL,
  accessory TEXT NOT NULL,
  expression TEXT NOT NULL,
  couple_outfit INTEGER NOT NULL DEFAULT 0,
  couple_color TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS worlds (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL UNIQUE REFERENCES couples(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  theme TEXT NOT NULL,
  weather TEXT NOT NULL,
  floor_color TEXT NOT NULL,
  wall_color TEXT NOT NULL,
  garden_style TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS furniture (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  catalog_id TEXT NOT NULL,
  name TEXT NOT NULL,
  room TEXT NOT NULL,
  x REAL NOT NULL DEFAULT 0,
  y REAL NOT NULL DEFAULT 0,
  z REAL NOT NULL DEFAULT 0,
  rotation REAL NOT NULL DEFAULT 0,
  color TEXT NOT NULL,
  placed INTEGER NOT NULL DEFAULT 0,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_furniture_couple ON furniture(couple_id);

CREATE TABLE IF NOT EXISTS pets (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  species TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  accessory TEXT NOT NULL DEFAULT 'none',
  hunger INTEGER NOT NULL DEFAULT 80,
  happiness INTEGER NOT NULL DEFAULT 80,
  cleanliness INTEGER NOT NULL DEFAULT 80,
  room TEXT NOT NULL DEFAULT 'living',
  x REAL NOT NULL DEFAULT 0,
  z REAL NOT NULL DEFAULT 0,
  following_user_id TEXT,
  last_interaction_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pets_couple ON pets(couple_id);

CREATE TABLE IF NOT EXISTS garden_plots (
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  plot_id INTEGER NOT NULL,
  stage TEXT NOT NULL DEFAULT 'empty',
  flower_key TEXT,
  planted_by TEXT,
  planted_at INTEGER NOT NULL DEFAULT 0,
  ready_at INTEGER NOT NULL DEFAULT 0,
  watered_by TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (couple_id, plot_id)
);

CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL,
  item_key TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  UNIQUE (couple_id, item_type, item_key)
);

CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  personal_message TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'kenangan',
  mood TEXT NOT NULL DEFAULT '🥰',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memories_couple ON memories(couple_id, event_date);

CREATE TABLE IF NOT EXISTS memory_assets (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'video', 'audio')),
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  duration_seconds REAL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memory_assets_memory ON memory_assets(memory_id);

CREATE TABLE IF NOT EXISTS memory_comments (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memory_comments_memory ON memory_comments(memory_id);

CREATE TABLE IF NOT EXISTS memory_reactions (
  id TEXT PRIMARY KEY,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (memory_id, user_id)
);

CREATE TABLE IF NOT EXISTS memory_objects (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  object_type TEXT NOT NULL,
  zone TEXT NOT NULL DEFAULT 'garden',
  x REAL NOT NULL,
  y REAL NOT NULL DEFAULT 0,
  z REAL NOT NULL,
  rotation REAL NOT NULL DEFAULT 0,
  scale REAL NOT NULL DEFAULT 1,
  label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_memory_objects_couple ON memory_objects(couple_id);

CREATE TABLE IF NOT EXISTS gift_catalog (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('wearable', 'display')),
  model_type TEXT NOT NULL,
  description TEXT NOT NULL,
  base_colors TEXT NOT NULL,
  accessories TEXT NOT NULL,
  default_accessory TEXT NOT NULL,
  default_color TEXT NOT NULL,
  wearable_slot TEXT,
  rarity TEXT NOT NULL DEFAULT 'common',
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  catalog_id TEXT NOT NULL REFERENCES gift_catalog(id),
  name TEXT NOT NULL,
  given_date TEXT NOT NULL,
  giver_id TEXT NOT NULL,
  receiver_id TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  story TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gifts_couple ON gifts(couple_id);

CREATE TABLE IF NOT EXISTS gift_assets (
  id TEXT PRIMARY KEY,
  gift_id TEXT NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gift_assets_gift ON gift_assets(gift_id);

CREATE TABLE IF NOT EXISTS gift_customizations (
  gift_id TEXT PRIMARY KEY REFERENCES gifts(id) ON DELETE CASCADE,
  color TEXT NOT NULL,
  accessory TEXT NOT NULL,
  ribbon_color TEXT NOT NULL,
  charm TEXT,
  engraving TEXT,
  scale REAL NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS gift_placements (
  id TEXT PRIMARY KEY,
  gift_id TEXT NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  room TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL DEFAULT 0,
  z REAL NOT NULL,
  rotation REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gift_placements_couple ON gift_placements(couple_id);

CREATE TABLE IF NOT EXISTS gift_equipment (
  id TEXT PRIMARY KEY,
  gift_id TEXT NOT NULL UNIQUE REFERENCES gifts(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  slot TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gift_equipment_user ON gift_equipment(user_id);

CREATE TABLE IF NOT EXISTS gift_history (
  id TEXT PRIMARY KEY,
  gift_id TEXT NOT NULL REFERENCES gifts(id) ON DELETE CASCADE,
  couple_id TEXT NOT NULL REFERENCES couples(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gift_history_gift ON gift_history(gift_id);
`;

export function initDatabase(): void {
  db.exec(SCHEMA_SQL);
  const columns = db.prepare("PRAGMA table_info(characters)").all() as { name: string }[];
  if (!columns.some((column) => column.name === "model_kind")) {
    db.exec("ALTER TABLE characters ADD COLUMN model_kind TEXT NOT NULL DEFAULT 'classic'");
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Run a function inside a SQLite transaction. */
export function transaction<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
