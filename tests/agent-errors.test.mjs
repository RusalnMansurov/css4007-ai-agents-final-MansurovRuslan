import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTransactions } from "../src/finance.mjs";
import { runAgent, isTransientError, describeLlmError } from "../src/agent.mjs";

const DATA = validateTransactions([
  { date: "2026-11-01", description: "Salary", category: "salary", type: "income", amount: 450000 },
]);

const apiError = (status, message = "boom") => Object.assign(new Error(message), { status });
const textResponse = (text) => ({ text, toolCalls: [], output: [{ type: "message" }] });
const savingsCall = {
  type: "function_call",
  call_id: "c1",
  name: "plan_savings",
  arguments: JSON.stringify({ goal_amount: 1000, current_savings: 0, months: 2 }),
};
const toolResponse = {
  text: "",
  toolCalls: [{ id: "c1", name: "plan_savings", arguments: savingsCall.arguments }],
  output: [savingsCall],
};

test("isTransientError separates retryable errors from permanent ones", () => {
  assert.equal(isTransientError(apiError(429)), true);
  assert.equal(isTransientError(apiError(503)), true);
  assert.equal(isTransientError(Object.assign(new Error("x"), { code: "ECONNRESET" })), true);
  assert.equal(isTransientError(apiError(401)), false);
  assert.equal(isTransientError(apiError(400)), false);
  assert.equal(isTransientError(new Error("OPENAI_API_KEY is missing")), false);
});

test("runAgent retries a transient error with growing delays and then succeeds", async () => {
  let calls = 0;
  const delays = [];
  const complete = async () => {
    calls++;
    if (calls < 3) throw apiError(503);
    return textResponse("Recovered");
  };
  const r = await runAgent("Hi", {
    complete,
    transactions: DATA,
    retryDelayMs: 100,
    sleep: async (ms) => delays.push(ms),
  });
  assert.equal(r.answer, "Recovered");
  assert.equal(r.completed, true);
  assert.equal(calls, 3);
  assert.deepEqual(delays, [100, 200]);
});

test("runAgent gives up after maxRetries and returns an error result instead of throwing", async () => {
  let calls = 0;
  const complete = async () => {
    calls++;
    throw apiError(429);
  };
  const r = await runAgent("Hi", { complete, transactions: DATA, maxRetries: 2, sleep: async () => {} });
  assert.equal(calls, 3);
  assert.equal(r.completed, false);
  assert.deepEqual(r.error, { kind: "rate_limit", status: 429 });
  assert.match(r.answer, /try again/);
});

test("runAgent does not retry permanent errors", async () => {
  let calls = 0;
  const complete = async () => {
    calls++;
    throw apiError(401);
  };
  const r = await runAgent("Hi", { complete, transactions: DATA, sleep: async () => {} });
  assert.equal(calls, 1);
  assert.equal(r.error.kind, "authentication");
});

test("runAgent reports missing configuration clearly", async () => {
  const complete = async () => {
    throw new Error("OPENAI_API_KEY is missing");
  };
  const r = await runAgent("Hi", { complete, transactions: DATA });
  assert.equal(r.completed, false);
  assert.deepEqual(r.error, { kind: "configuration" });
  assert.match(r.answer, /\.env/);
});

test("runAgent keeps the tool log when the model fails after a tool call", async () => {
  let calls = 0;
  const complete = async () => {
    calls++;
    if (calls === 1) return toolResponse;
    throw apiError(500);
  };
  const r = await runAgent("Hi", { complete, transactions: DATA, maxRetries: 0 });
  assert.equal(r.completed, false);
  assert.deepEqual(r.toolCalls, [{ name: "plan_savings", ok: true }]);
  assert.equal(r.error.kind, "server_error");
});

test("error results do not leak the original error message", async () => {
  const complete = async () => {
    throw apiError(500, "Incorrect API key provided: sk-secret-123");
  };
  const r = await runAgent("Hi", { complete, transactions: DATA, maxRetries: 0 });
  assert.ok(!JSON.stringify(r).includes("sk-secret"));
  assert.equal(describeLlmError(apiError(500, "sk-secret")).kind, "server_error");
});