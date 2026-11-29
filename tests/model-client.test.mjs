import { test } from "node:test";
import assert from "node:assert/strict";
import { parseResponse } from "../src/model-client.mjs";

test("parseResponse returns text when the model answers directly", () => {
  const r = parseResponse({
    output_text: "Hello",
    output: [{ type: "message", content: [] }],
  });
  assert.equal(r.text, "Hello");
  assert.deepEqual(r.toolCalls, []);
});

test("parseResponse extracts function calls chosen by the model", () => {
  const item = {
    type: "function_call",
    call_id: "call_1",
    name: "plan_savings",
    arguments: '{"goal_amount":600000,"current_savings":120000,"months":6}',
  };
  const r = parseResponse({ output_text: "", output: [{ type: "reasoning" }, item] });
  assert.deepEqual(r.toolCalls, [
    { id: "call_1", name: "plan_savings", arguments: item.arguments },
  ]);
  assert.equal(r.output.length, 2);
});

test("parseResponse tolerates empty or malformed responses", () => {
  assert.deepEqual(parseResponse({}).toolCalls, []);
  assert.equal(parseResponse(undefined).text, "");
  assert.deepEqual(parseResponse({ output: "oops" }).output, []);
});