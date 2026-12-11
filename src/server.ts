import { openDb } from "./db";
import { createApp } from "./app";

const port = Number(process.env.PORT) || 3000;
createApp(openDb()).listen(port, () => {
  console.log(`Wallet API listening on http://localhost:${port}`);
});700574da-bb84-4591-b8aa-86ae6c4e5a92