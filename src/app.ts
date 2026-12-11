import express from "express";
import type { Request, Response, NextFunction } from "express";
import type Database from "better-sqlite3";
import { createAccount, deposit, getBalance, transfer, WalletError } from "./wallet";
import type { WalletErrorCode } from "./wallet";

const STATUS: Record<WalletErrorCode, number> = {
  INVALID_AMOUNT: 400,
  SAME_ACCOUNT: 400,
  NOT_FOUND: 404,
  INSUFFICIENT_FUNDS: 422,
};

export function createApp(db: Database.Database) {
  const app = express();
  app.use(express.json());

  app.post("/accounts", (_req, res) => {
    res.status(201).json(createAccount(db));
  });

  app.get("/accounts/:id", (req, res) => {
    const id = String(req.params.id);
    res.json({ id, balance_paise: getBalance(db, id) });
  });

  app.post("/accounts/:id/deposit", (req, res) => {
    const body = req.body ?? {};
    res.json(deposit(db, String(req.params.id), body.amount));
  });

  app.post("/transfers", (req, res) => {
    const { from, to, amount } = req.body ?? {};
    if (typeof from !== "string" || typeof to !== "string") {
      res.status(400).json({ error: { code: "INVALID_REQUEST", message: "from and to must be account ids" } });
      return;
    }
    res.json(transfer(db, from, to, amount));
  });

  // Error handler: turns thrown errors into JSON responses.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof WalletError) {
      res.status(STATUS[err.code]).json({ error: { code: err.code, message: err.message } });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: { code: "INVALID_JSON", message: "Malformed JSON body" } });
      return;
    }
    console.error(err);
    res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong" } });
  });

  return app;
}