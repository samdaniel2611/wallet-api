import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { openDb } from "../src/db";
import { createApp } from "../src/app";

let app: ReturnType<typeof createApp>;

beforeEach(() => {
  app = createApp(openDb(":memory:"));
});

async function newAccount(balance = 0) {
  const res = await request(app).post("/accounts");
  const id = res.body.id as string;
  if (balance > 0) {
    await request(app).post(`/accounts/${id}/deposit`).send({ amount: balance });
  }
  return id;
}

describe("wallet API", () => {
  it("creates an account and reads its balance", async () => {
    const res = await request(app).post("/accounts");
    expect(res.status).toBe(201);

    const bal = await request(app).get(`/accounts/${res.body.id}`);
    expect(bal.status).toBe(200);
    expect(bal.body.balance_paise).toBe(0);
  });

  it("transfers money and returns both new balances", async () => {
    const a = await newAccount(10_000);
    const b = await newAccount();

    const res = await request(app).post("/transfers").send({ from: a, to: b, amount: 3_000 });

    expect(res.status).toBe(200);
    expect(res.body.from.balance_paise).toBe(7_000);
    expect(res.body.to.balance_paise).toBe(3_000);
  });

  it("refuses insufficient funds with 422 and changes nothing", async () => {
    const a = await newAccount(500);
    const b = await newAccount();

    const res = await request(app).post("/transfers").send({ from: a, to: b, amount: 501 });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect((await request(app).get(`/accounts/${a}`)).body.balance_paise).toBe(500);
    expect((await request(app).get(`/accounts/${b}`)).body.balance_paise).toBe(0);
  });

  it("returns 404 for an unknown account", async () => {
    const res = await request(app).get("/accounts/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 400 for a bad amount, same-account transfer and malformed JSON", async () => {
    const a = await newAccount(1_000);

    const badAmount = await request(app).post(`/accounts/${a}/deposit`).send({ amount: -5 });
    expect(badAmount.status).toBe(400);

    const same = await request(app).post("/transfers").send({ from: a, to: a, amount: 100 });
    expect(same.status).toBe(400);
    expect(same.body.error.code).toBe("SAME_ACCOUNT");

    const badJson = await request(app)
      .post("/transfers")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(badJson.status).toBe(400);
  });
});