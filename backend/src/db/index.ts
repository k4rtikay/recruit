import net from "node:net";
import { drizzle } from "drizzle-orm/neon-serverless";
import { env } from "../config/env.js";

// Node tries each resolved address with a short timeout (250ms by default).
// On hosts without IPv6 routing and with a high round trip to Neon, every
// attempt times out and connections fail intermittently, so allow more time.
net.setDefaultAutoSelectFamilyAttemptTimeout(3000);

// neon-serverless (WebSocket Pool) is required for db.transaction();
// the neon-http driver does not support interactive transactions.
// Node >= 22 provides a global WebSocket, so no `ws` polyfill is needed.
export const db = drizzle(env.DATABASE_URL);
