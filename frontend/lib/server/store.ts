import fs from "fs";
import path from "path";
import { createSeedDb } from "./seed";
import { Db } from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

let db: Db | null = null;

function load(): Db {
  if (db) return db;
  try {
    if (fs.existsSync(DATA_FILE)) {
      db = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")) as Db;
      return db;
    }
  } catch {
    // fall through to seed
  }
  db = createSeedDb();
  save();
  return db;
}

export function save() {
  if (!db) return;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

export function getDb(): Db {
  return load();
}

export function resetDb() {
  db = createSeedDb();
  save();
}
