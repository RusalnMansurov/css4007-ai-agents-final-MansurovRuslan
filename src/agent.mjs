import { complete as defaultComplete } from "./model-client.mjs";
import { toolDefinitions, executeTool } from "./tools.mjs";
import { loadTransactions } from "./finance.mjs";

export const SYSTEM_PROMPT = `You are an AI Financial Assistant for a personal budget demo that uses synthetic data (transactions from October and November 2026, amounts in KZT).
Rules:
- Never calculate financial figures yourself. Always call a tool and base every number in your answer on the tool result.
- If a tool returns an error, explain it briefly and ask the user for the missing or corrected information.
- If the question needs information the user did not give (for example a savings goal amount), ask for it instead of guessing.
- Answer briefly in the language of the user. Mention amounts in KZT.
- You give educational budgeting information only, not investment, credit or professional financial advice.`;

// Запускает агента: модель выбирает инструменты, код их выполняет,
// результаты возвращаются модели, пока она не даст итоговый ответ.
// Цикл ограничен: не более maxSteps обращений к модели и maxToolCalls вызовов инструментов.
export async function runAgent(message, options = {}) {
  if (typeof message !== "string" || message.trim() === "") {
    throw new Error("message must be a non-empty string");
  }
  const { complete = defaultComplete, maxSteps = 5, maxToolCalls = 6 } = options;
  const transactions = options.transactions ?? (await loadTransactions());

  const input = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: message },
  ];
  const toolLog = []; // только имя и статус, без аргументов

  for (let step = 1; step <= maxSteps; step++) {
    const response = await complete(input, toolDefinitions);

    if (response.toolCalls.length === 0) {
      return { answer: response.text, toolCalls: toolLog, steps: step, completed: true };
    }

    // Модель должна увидеть собственные вызовы, а затем их результаты
    input.push(...response.output);

    for (const call of response.toolCalls) {
      const outcome =
        toolLog.length >= maxToolCalls
          ? { ok: false, error: "Tool call limit reached" }
          : executeTool(transactions, call.name, call.arguments);

      toolLog.push({
        name: call.name,
        ok: outcome.ok,
        ...(outcome.ok ? {} : { error: outcome.error }),
      });
      input.push({
        type: "function_call_output",
        call_id: call.id,
        output: JSON.stringify(outcome),
      });
    }
  }

  return {
    answer: "I could not finish this request within the allowed number of steps.",
    toolCalls: toolLog,
    steps: maxSteps,
    completed: false,
  };
}