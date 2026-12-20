import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTransactions } from "../src/finance.mjs";
import { runAgent, MAX_MESSAGE_LENGTH, SYSTEM_PROMPT } from "../src/agent.mjs";

const DATA = validateTransactions([
  { date: "2026-11-01", description: "Salary", category: "salary", type: "income", amount: 450000 },
]);

function scripted() {
  const seen = [];
  const complete = async (input) => {
    seen.push(structuredClone(input));
    return { text: "ok", toolCalls: [], output: [{ type: "message" }] };
  };
  return { complete, seen };
}

test("system prompt contains the date passed to the agent", async () => {
  const { complete, seen } = scripted();
  await runAgent("Hi", { complete, transactions: DATA, today: "2026-12-13" });
  assert.equal(seen[0][0].role, "system");
  assert.match(seen[0][0].content, /Today's date is 2026-12-13/);
});

test("system prompt uses the current date by default", async () => {
  const { complete, seen } = scripted();
  await runAgent("Hi", { complete, transactions: DATA });
  assert.match(seen[0][0].content, /Today's date is \d{4}-\d{2}-\d{2}/);
});

test("too long message is rejected before the model is called", async () => {
  const { complete, seen } = scripted();
  await assert.rejects(
    () => runAgent("x".repeat(MAX_MESSAGE_LENGTH + 1), { complete, transactions: DATA }),
    /too long/
  );
  assert.equal(seen.length, 0);
});

test("message at the limit is accepted and the limit can be changed", async () => {
  const { complete } = scripted();
  const ok = await runAgent("x".repeat(MAX_MESSAGE_LENGTH), { complete, transactions: DATA });
  assert.equal(ok.completed, true);
  await assert.rejects(
    () => runAgent("hello", { complete, transactions: DATA, maxMessageLength: 3 }),
    /too long/
  );
});

test("system prompt requires answering in the language of the user", async () => {
  assert.match(SYSTEM_PROMPT, /same language as the user's latest message/);
  const { complete, seen } = scripted();
  await runAgent("Hi", { complete, transactions: DATA, today: "2026-12-20" });
  assert.match(seen[0][0].content, /same language as the user's latest message/);
});