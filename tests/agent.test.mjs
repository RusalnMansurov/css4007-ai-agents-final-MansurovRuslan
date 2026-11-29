import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTransactions } from "../src/finance.mjs";
import { runAgent } from "../src/agent.mjs";

const DATA = validateTransactions([
  { date: "2026-11-01", description: "Salary", category: "salary", type: "income", amount: 450000 },
  { date: "2026-11-03", description: "Rent", category: "housing", type: "expense", amount: 150000 },
]);

const callItem = (id, name, args) => ({
  type: "function_call",
  call_id: id,
  name,
  arguments: JSON.stringify(args),
});
const toolResponse = (...calls) => ({
  text: "",
  toolCalls: calls.map((c) => ({ id: c.call_id, name: c.name, arguments: c.arguments })),
  output: calls,
});
const textResponse = (text) => ({ text, toolCalls: [], output: [{ type: "message" }] });

// Подставной клиент: отдаёт заготовленные ответы и запоминает, что ему отправили
function scripted(responses) {
  const seen = [];
  let i = 0;
  const complete = async (input, tools) => {
    seen.push({ input: structuredClone(input), tools });
    return responses[Math.min(i++, responses.length - 1)];
  };
  return { complete, seen };
}

test("runAgent returns a direct answer when no tool is needed", async () => {
  const { complete, seen } = scripted([textResponse("Hello!")]);
  const r = await runAgent("Hi", { complete, transactions: DATA });
  assert.equal(r.answer, "Hello!");
  assert.equal(r.completed, true);
  assert.deepEqual(r.toolCalls, []);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].tools.length, 3);
});

test("runAgent executes the chosen tool and sends its result back to the model", async () => {
  const call = callItem("c1", "plan_savings", { goal_amount: 600000, current_savings: 120000, months: 6 });
  const { complete, seen } = scripted([toolResponse(call), textResponse("Save 80000 KZT per month.")]);
  const r = await runAgent("How much should I save?", { complete, transactions: DATA });

  assert.equal(r.answer, "Save 80000 KZT per month.");
  assert.equal(r.completed, true);
  assert.deepEqual(r.toolCalls, [{ name: "plan_savings", ok: true }]);
  assert.equal(seen.length, 2);

  const secondInput = seen[1].input;
  assert.ok(secondInput.some((item) => item.type === "function_call" && item.call_id === "c1"));
  const output = secondInput.at(-1);
  assert.equal(output.type, "function_call_output");
  assert.equal(output.call_id, "c1");
  assert.equal(JSON.parse(output.output).result.monthlyRequired, 80000);
});

test("runAgent passes tool errors to the model instead of crashing", async () => {
  const bad = callItem("c1", "calculate_budget", { month: "2026-13", monthly_limit: null });
  const { complete, seen } = scripted([toolResponse(bad), textResponse("Please give a valid month.")]);
  const r = await runAgent("Budget?", { complete, transactions: DATA });

  assert.equal(r.completed, true);
  assert.equal(r.toolCalls[0].ok, false);
  const outcome = JSON.parse(seen[1].input.at(-1).output);
  assert.equal(outcome.ok, false);
  assert.match(outcome.error, /month/);
});

test("runAgent refuses unknown tool names chosen by the model", async () => {
  const evil = callItem("c1", "delete_all_data", {});
  const { complete } = scripted([toolResponse(evil), textResponse("I cannot do that.")]);
  const r = await runAgent("Delete everything", { complete, transactions: DATA });
  assert.equal(r.toolCalls[0].ok, false);
  assert.match(r.toolCalls[0].error, /Unknown tool/);
});

test("runAgent stops after maxSteps when the model keeps calling tools", async () => {
  const call = callItem("c1", "plan_savings", { goal_amount: 1000, current_savings: 0, months: 2 });
  const { complete, seen } = scripted([toolResponse(call)]);
  const r = await runAgent("Loop", { complete, transactions: DATA, maxSteps: 3 });
  assert.equal(r.completed, false);
  assert.equal(r.steps, 3);
  assert.equal(seen.length, 3);
});

test("runAgent enforces the tool call limit", async () => {
  const a = callItem("c1", "plan_savings", { goal_amount: 1000, current_savings: 0, months: 2 });
  const b = callItem("c2", "plan_savings", { goal_amount: 2000, current_savings: 0, months: 2 });
  const { complete, seen } = scripted([toolResponse(a, b), textResponse("Done")]);
  const r = await runAgent("Two calls", { complete, transactions: DATA, maxToolCalls: 1 });
  assert.deepEqual(r.toolCalls.map((c) => c.ok), [true, false]);
  assert.match(r.toolCalls[1].error, /limit/);
  const outputs = seen[1].input.filter((item) => item.type === "function_call_output");
  assert.equal(outputs.length, 2);
});

test("runAgent logs only tool names and statuses, not arguments", async () => {
  const call = callItem("c1", "plan_savings", { goal_amount: 777777, current_savings: 0, months: 2 });
  const { complete } = scripted([toolResponse(call), textResponse("ok")]);
  const r = await runAgent("Log check", { complete, transactions: DATA });
  assert.deepEqual(Object.keys(r.toolCalls[0]), ["name", "ok"]);
  assert.ok(!JSON.stringify(r.toolCalls).includes("777777"));
});

test("runAgent rejects an empty message", async () => {
  await assert.rejects(() => runAgent("   ", { complete: async () => textResponse("x") }), /non-empty/);
  await assert.rejects(() => runAgent(42), /non-empty/);
});