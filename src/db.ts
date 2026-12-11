import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

export function openDb(path = "wallet.db"): Db {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      balance_paise INTEGER NOT NULL DEFAULT 0
        CHECK (balance_paise >= 0)
    )
  `);
  return db;
}