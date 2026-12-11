import { describe, it, expect, beforeEach } from "vitest";
import { openDb } from "../src/db";
import { createAccount, deposit, getBalance, transfer, WalletError } from "../src/wallet";

let db: ReturnType<typeof openDb>;

beforeEach(() => {
  db = openDb(":memory:");
});

describe("transfer", () => {
  it("moves money between two accounts", () => {
    const a = createAccount(db);
    const b = createAccount(db);
    deposit(db, a.id, 10_000);

    transfer(db, a.id, b.id, 2_500);

    expect(getBalance(db, a.id)).toBe(7_500);
    expect(getBalance(db, b.id)).toBe(2_500);
  });

  it("refuses a transfer that would take the balance below zero", () => {
    const a = createAccount(db);
    const b = createAccount(db);
    deposit(db, a.id, 1_000);

    expect(() => transfer(db, a.id, b.id, 1_001)).toThrow(WalletError);

    // Nothing moved.
    expect(getBalance(db, a.id)).toBe(1_000);
    expect(getBalance(db, b.id)).toBe(0);
  });

  it("rolls back the debit when the destination does not exist", () => {
    const a = createAccount(db);
    deposit(db, a.id, 1_000);

    expect(() => transfer(db, a.id, "no-such-account", 400)).toThrow(WalletError);

    expect(getBalance(db, a.id)).toBe(1_000);
  });

  it("rejects invalid amounts", () => {
    const a = createAccount(db);
    const b = createAccount(db);
    deposit(db, a.id, 1_000);

    for (const bad of [0, -5, 1.5, "100", null, NaN]) {
      expect(() => transfer(db, a.id, b.id, bad)).toThrow(WalletError);
    }
    expect(getBalance(db, a.id)).toBe(1_000);
  });
});