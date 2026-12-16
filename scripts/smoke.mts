import "dotenv/config";
import { callModel } from "../lib/nexus.ts";
const r = await callModel({ purpose: "spike", messages: [{ role: "user", content: "Reply with the single word: pong" }] });
console.log(r.model, r.raw, r.error, JSON.stringify(r.log));
