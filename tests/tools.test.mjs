import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTransactions } from "../src/finance.mjs";
import { toolDefinitions, executeTool } from "../src/tools.mjs";

const DATA = validateTransactions([
  { date: "2026-11-01", description: "Salary", category: "salary", type: "income", amount: 450000 },
  { date: "2026-11-03", description: "Rent", category: "housing", type: "expense", amount: 150000 },
  { date: "2026-11-04", description: "Groceries", category: "food", type: "expense", amount: 41000 },
]);

test("tool definitions describe three strict function tools", () => {
  assert.deepEqual(
    toolDefinitions.map((t) => t.name),
    ["analyze_expenses", "calculate_budget", "plan_savings"]
  );
  for (const tool of toolDefinitions) {
    assert.equal(tool.type, "function");
    assert.equal(tool.strict, true);
    assert.equal(tool.parameters.additionalProperties, false);
    assert.deepEqual(
      [...tool.parameters.required].sort(),
      Object.keys(tool.parameters.properties).sort()
    );
  }
});

test("executeTool runs analyze_expenses with JSON string arguments", () => {
  const r = executeTool(
    DATA,
    "analyze_expenses",
    JSON.stringify({ start_date: "2026-11-01", end_date: "2026-11-30" })
  );
  assert.equal(r.ok, true);
  assert.equal(r.result.totalExpenses, 191000);
  assert.equal(r.result.largestCategory, "housing");
});

test("executeTool accepts null for optional arguments", () => {
  const budget = executeTool(DATA, "calculate_budget", { month: "2026-11", monthly_limit: null });
  assert.equal(budget.ok, true);
  assert.equal(budget.result.balance, 259000);
  const expenses = executeTool(DATA, "analyze_expenses", { start_date: null, end_date: null });
  assert.equal(expenses.ok, true);
});

test("executeTool runs plan_savings", () => {
  const r = executeTool(DATA, "plan_savings", {
    goal_amount: 600000,
    current_savings: 120000,
    months: 6,
  });
  assert.equal(r.ok, true);
  assert.equal(r.result.monthlyRequired, 80000);
});

test("executeTool rejects unknown tool names, including inherited ones", () => {
  assert.equal(executeTool(DATA, "delete_all_data", {}).ok, false);
  assert.equal(executeTool(DATA, "constructor", {}).ok, false);
  assert.equal(executeTool(DATA, "toString", {}).ok, false);
});

test("executeTool rejects malformed arguments", () => {
  assert.equal(executeTool(DATA, "plan_savings", "not json").ok, false);
  assert.equal(executeTool(DATA, "plan_savings", "[1,2]").ok, false);
  assert.equal(executeTool(DATA, "plan_savings", null).ok, false);
});

test("executeTool rejects unexpected arguments", () => {
  const r = executeTool(DATA, "calculate_budget", {
    month: "2026-11",
    monthly_limit: null,
    secret: "x",
  });
  assert.equal(r.ok, false);
  assert.match(r.error, /secret/);
});

test("executeTool returns an error result for invalid values", () => {
  assert.equal(executeTool(DATA, "calculate_budget", { month: "2026-13", monthly_limit: null }).ok, false);
  assert.equal(
    executeTool(DATA, "plan_savings", { goal_amount: 1000, current_savings: 0, months: 0 }).ok,
    false
  );
  assert.equal(
    executeTool(DATA, "plan_savings", { goal_amount: "1000", current_savings: 0, months: 2 }).ok,
    false
  );
});