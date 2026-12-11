# Wallet API

A small wallet service: accounts hold a balance in paise, and money moves between them.

## Run it

Requires Node 22 or newer.

```bash
npm install
npm start      # http://localhost:3000 (set PORT to change)
npm test
```

## Endpoints

| Method | Path | Body | Result |
|---|---|---|---|
| POST | /accounts | none | 201, `{ id, balance_paise }` |
| GET | /accounts/:id | none | `{ id, balance_paise }` |
| POST | /accounts/:id/deposit | `{ "amount": 5000 }` | new balance |
| POST | /transfers | `{ "from": "...", "to": "...", "amount": 2500 }` | both new balances |

Errors share one shape: `{ "error": { "code": "...", "message": "..." } }`

| Code | Status |
|---|---|
| INVALID_AMOUNT, SAME_ACCOUNT, INVALID_REQUEST | 400 |
| NOT_FOUND | 404 |
| INSUFFICIENT_FUNDS | 422 |

## Design notes

- Money is stored as integer paise, never floats. Amounts must be positive whole numbers.
- A transfer runs in one SQLite transaction: debit, then credit. If the credit fails, the debit rolls back.
- The debit is a single conditional UPDATE (`... AND balance_paise >= ?`), so the balance check and the subtraction cannot be separated by another request. A `CHECK (balance_paise >= 0)` constraint is a second safety net.
- Business logic lives in `src/wallet.ts`; `src/app.ts` only maps requests and errors to HTTP.
- Assumption: the brief doesn't name an interface, so I built an HTTP API.

## What I'd change with more time

Add idempotency keys to `POST /transfers`. Right now, if a client sends a transfer, the response is lost to a timeout, and the client retries, the money moves twice. With an `Idempotency-Key` header, the server would store the key and its result in a table with a unique constraint, written in the same transaction as the transfer. A retry with the same key would return the original result instead of moving money again. After that, I'd add a concurrency test that fires many transfers at once and asserts the total money across all accounts is unchanged.