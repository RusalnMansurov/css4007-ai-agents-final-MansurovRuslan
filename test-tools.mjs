import { complete } from "./src/model-client.mjs";
import { toolDefinitions, executeTool } from "./src/tools.mjs";
import { loadTransactions } from "./src/finance.mjs";

const question =
  process.argv.slice(2).join(" ") ||
  "I want to save 600000 KZT in 6 months and already have 120000 KZT. How much should I save monthly?";

const transactions = await loadTransactions();

try {
  console.log("Question:", question);
  const response = await complete([{ role: "user", content: question }], toolDefinitions);

  if (response.toolCalls.length === 0) {
    console.log("\nThe model did not call a tool. Its text answer:");
    console.log(response.text);
  }

  for (const call of response.toolCalls) {
    console.log("\nModel chose tool:", call.name);
    console.log("Arguments:", call.arguments);
    const outcome = executeTool(transactions, call.name, call.arguments);
    console.log("Execution result:", JSON.stringify(outcome, null, 2));
  }
} catch (error) {
  console.error("Error:", error.message);
}