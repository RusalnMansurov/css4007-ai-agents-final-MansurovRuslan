import { complete as defaultComplete } from "./model-client.mjs";
import { toolDefinitions, executeTool } from "./tools.mjs";
import { loadTransactions } from "./finance.mjs";

export const SYSTEM_PROMPT = `You are an AI Financial Assistant for a personal budget demo that uses synthetic data (transactions from October and November 2026, amounts in KZT).
Rules:
- Never calculate financial figures yourself. Always call a tool and base every number in your answer on the tool result.
- If a tool returns an error, explain it briefly and ask the user for the missing or corrected information.
- If the question needs information the user did not give (for example a savings goal amount), ask for it instead of guessing.
- Always answer in the same language as the user's latest message: reply in English to an English question and in Russian to a Russian question, even when a tool error message is in English. Keep answers brief and mention amounts in KZT.
- You give educational budgeting information only, not investment, credit or professional financial advice.`;

export const MAX_MESSAGE_LENGTH = 1000;

export function buildSystemPrompt(today) {
  return `${SYSTEM_PROMPT}\nToday's date is ${today}. Use it to interpret relative periods such as "this month" or "last month". The transaction data covers only October and November 2026.`;
}

const CONNECTION_CODES = ["ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "ECONNREFUSED", "EAI_AGAIN"];

function isConnectionError(error) {
  return (
    CONNECTION_CODES.includes(error?.code) ||
    error?.name === "APIConnectionError" ||
    error?.name === "APIConnectionTimeoutError"
  );
}

// Временная ошибка: имеет смысл повторить запрос
export function isTransientError(error) {
  const status = error?.status;
  if (status === 429 || (typeof status === "number" && status >= 500 && status < 600)) {
    return true;
  }
  return isConnectionError(error);
}

// Краткое безопасное описание ошибки: без текста исходного сообщения,
// чтобы в лог и ответ не попали ключи или данные запроса
export function describeLlmError(error) {
  const status = error?.status;
  if (typeof error?.message === "string" && /is missing/.test(error.message)) {
    return { kind: "configuration" };
  }
  if (status === 401 || status === 403) return { kind: "authentication", status };
  if (status === 429) return { kind: "rate_limit", status };
  if (typeof status === "number" && status >= 500) return { kind: "server_error", status };
  if (isConnectionError(error)) return { kind: "connection" };
  return { kind: "unknown", ...(typeof status === "number" ? { status } : {}) };
}

const USER_MESSAGES = {
  configuration: "The assistant is not configured. Check OPENAI_API_KEY and MODEL_NAME in the .env file.",
  authentication: "The API key was rejected by the provider. Check OPENAI_API_KEY.",
  rate_limit: "The language model is busy right now. Please try again in a moment.",
  server_error: "The language model is temporarily unavailable. Please try again in a moment.",
  connection: "Could not reach the language model. Check your internet connection and try again.",
  unknown: "The request to the language model failed. Please try again.",
};

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Вызывает модель; временные ошибки повторяет с растущей паузой
async function callModel(complete, input, { maxRetries, retryDelayMs, sleep }) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await complete(input, toolDefinitions);
    } catch (error) {
      if (!isTransientError(error) || attempt >= maxRetries) throw error;
      await sleep(retryDelayMs * 2 ** attempt);
    }
  }
}

// Запускает агента: модель выбирает инструменты, код их выполняет,
// результаты возвращаются модели, пока она не даст итоговый ответ.
// Цикл ограничен: не более maxSteps обращений к модели и maxToolCalls вызовов инструментов.
// Сбой API не бросает исключение: возвращается результат с completed: false и полем error.
export async function runAgent(message, options = {}) {
  if (typeof message !== "string" || message.trim() === "") {
    throw new Error("message must be a non-empty string");
  }
  const maxMessageLength = options.maxMessageLength ?? MAX_MESSAGE_LENGTH;
  if (message.length > maxMessageLength) {
    throw new Error(`message is too long (max ${maxMessageLength} characters)`);
  }
  const {
    complete = defaultComplete,
    maxSteps = 5,
    maxToolCalls = 6,
    maxRetries = 2,
    retryDelayMs = 500,
    sleep = defaultSleep,
    today = new Date().toISOString().slice(0, 10),
  } = options;
  const transactions = options.transactions ?? (await loadTransactions());

  const input = [
    { role: "system", content: buildSystemPrompt(today) },
    { role: "user", content: message },
  ];
  const toolLog = []; // только имя и статус, без аргументов

  for (let step = 1; step <= maxSteps; step++) {
    let response;
    try {
      response = await callModel(complete, input, { maxRetries, retryDelayMs, sleep });
    } catch (error) {
      const info = describeLlmError(error);
      return {
        answer: USER_MESSAGES[info.kind],
        toolCalls: toolLog,
        steps: step,
        completed: false,
        error: info,
      };
    }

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