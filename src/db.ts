import Database from "better-sqlite3";

export function openDb(path = "wallet.db") {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      balance_paise INTEGER NOT NULL DEFAULT 0
        CHECK (balance_paise >= 0)
    )
  `);
  return db;
}