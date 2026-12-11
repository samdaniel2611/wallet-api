import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";

type Db = Database.Database;

export type WalletErrorCode =
  | "INVALID_AMOUNT"
  | "NOT_FOUND"
  | "SAME_ACCOUNT"
  | "INSUFFICIENT_FUNDS";

export class WalletError extends Error {
  code: WalletErrorCode;
  constructor(code: WalletErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

function checkAmount(amount: unknown): asserts amount is number {
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount <= 0) {
    throw new WalletError("INVALID_AMOUNT", "Amount must be a positive whole number of paise");
  }
}

export function createAccount(db: Db) {
  const id = randomUUID();
  db.prepare("INSERT INTO accounts (id) VALUES (?)").run(id);
  return { id, balance_paise: 0 };
}

export function getBalance(db: Db, id: string): number {
  const row = db
    .prepare("SELECT balance_paise FROM accounts WHERE id = ?")
    .get(id) as { balance_paise: number } | undefined;
  if (!row) throw new WalletError("NOT_FOUND", `Account ${id} not found`);
  return row.balance_paise;
}

export function deposit(db: Db, id: string, amount: unknown) {
  checkAmount(amount);
  const result = db
    .prepare("UPDATE accounts SET balance_paise = balance_paise + ? WHERE id = ?")
    .run(amount, id);
  if (result.changes === 0) throw new WalletError("NOT_FOUND", `Account ${id} not found`);
  return { id, balance_paise: getBalance(db, id) };
}

export function transfer(db: Db, from: string, to: string, amount: unknown) {
  checkAmount(amount);
  if (from === to) {
    throw new WalletError("SAME_ACCOUNT", "Cannot transfer to the same account");
  }

  const run = db.transaction(() => {
    const debit = db
      .prepare(
        "UPDATE accounts SET balance_paise = balance_paise - ? WHERE id = ? AND balance_paise >= ?"
      )
      .run(amount, from, amount);

    if (debit.changes === 0) {
      // Either the account is missing or it lacks funds. Find out which.
      getBalance(db, from); // throws NOT_FOUND if missing
      throw new WalletError("INSUFFICIENT_FUNDS", "Insufficient funds");
    }

    const credit = db
      .prepare("UPDATE accounts SET balance_paise = balance_paise + ? WHERE id = ?")
      .run(amount, to);

    if (credit.changes === 0) {
      // Throwing here rolls back the debit above.
      throw new WalletError("NOT_FOUND", `Account ${to} not found`);
    }
  });

  run();
  return { from: { id: from, balance_paise: getBalance(db, from) },
           to: { id: to, balance_paise: getBalance(db, to) } };
}