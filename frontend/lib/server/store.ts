import fs from "fs";
import path from "path";
import { createSeedDb } from "./seed";
import { Db } from "./types";

declare global {
  // eslint-disable-next-line no-var
  var __transitDb: Db | undefined;
}

function dataDir(): string {
  // Vercel/serverless: only /tmp is writable
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "ai-smart-transport");
  }
  return path.join(process.cwd(), ".data");
}

function dataFile(): string {
  return path.join(dataDir(), "db.json");
}

let db: Db | null = null;

function load(): Db {
  if (db) return db;
  if (globalThis.__transitDb) {
    db = globalThis.__transitDb;
    return db;
  }

  const file = dataFile();
  try {
    if (fs.existsSync(file)) {
      db = JSON.parse(fs.readFileSync(file, "utf-8")) as Db;
      globalThis.__transitDb = db;
      return db;
    }
  } catch {
    // fall through to seed
  }

  db = createSeedDb();
  globalThis.__transitDb = db;
  save();
  return db;
}

export function save() {
  if (!db) return;
  globalThis.__transitDb = db;

  try {
    const dir = dataDir();
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(dataFile(), JSON.stringify(db, null, 2));
  } catch (err) {
    // On read-only filesystems, keep data in memory only (works for warm instances)
    console.warn("Could not persist database to disk:", err);
  }
}

export function getDb(): Db {
  return load();
}

export function resetDb() {
  db = createSeedDb();
  globalThis.__transitDb = db;
  save();
}
