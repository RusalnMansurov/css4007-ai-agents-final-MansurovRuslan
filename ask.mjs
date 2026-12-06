import { runAgent } from "./src/agent.mjs";

const question = process.argv.slice(2).join(" ");
if (!question) {
  console.log('Usage: npm run ask -- "your question"');
  process.exit(1);
}

try {
  const result = await runAgent(question);
  console.log(result.answer);
  console.log("\n--- Execution log ---");
  console.log(`Steps: ${result.steps}, completed: ${result.completed}`);
    if (result.error) {
    console.log(`LLM error: ${result.error.kind}`);
  }
  for (const call of result.toolCalls) {
    console.log(`Tool: ${call.name}, status: ${call.ok ? "ok" : `error (${call.error})`}`);
  }
} catch (error) {
  console.error("Error:", error.message);
  process.exitCode = 1;
}