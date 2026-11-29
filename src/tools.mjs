import {
  ValidationError,
  analyzeExpenses,
  calculateBudget,
  planSavings,
} from "./finance.mjs";
import { validateOutput } from "./output-validation.mjs";

// Схемы аргументов, которые видит LLM (формат function tools OpenAI).
// strict: true требует перечислить все поля в required; необязательные поля
// допускают null.
export const toolDefinitions = [
  {
    type: "function",
    name: "analyze_expenses",
    description:
      "Summarize expenses by category for an optional date range and find the largest category. Amounts are in KZT.",
    strict: true,
    parameters: {
      type: "object",
      properties: {
        start_date: {
          type: ["string", "null"],
          description: "Start date in YYYY-MM-DD format, or null for no lower bound.",
        },
        end_date: {
          type: ["string", "null"],
          description: "End date in YYYY-MM-DD format, or null for no upper bound.",
        },
      },
      required: ["start_date", "end_date"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "calculate_budget",
    description:
      "Calculate income, expenses and balance for one month, and compare spending with an optional monthly limit in KZT.",
    strict: true,
    parameters: {
      type: "object",
      properties: {
        month: {
          type: "string",
          description: "Month in YYYY-MM format.",
        },
        monthly_limit: {
          type: ["number", "null"],
          description: "Spending limit in KZT, or null if the user gave no limit.",
        },
      },
      required: ["month", "monthly_limit"],
      additionalProperties: false,
    },
  },
  {
    type: "function",
    name: "plan_savings",
    description:
      "Calculate how much to save each month to reach a savings goal, without interest. Amounts are in KZT.",
    strict: true,
    parameters: {
      type: "object",
      properties: {
        goal_amount: { type: "number", description: "Target amount in KZT." },
        current_savings: {
          type: "number",
          description: "Amount already saved in KZT (0 if none).",
        },
        months: { type: "integer", description: "Number of months until the deadline." },
      },
      required: ["goal_amount", "current_savings", "months"],
      additionalProperties: false,
    },
  },
];

// Имя инструмента -> допустимые аргументы, вызов функции и имя для validateOutput
const registry = {
  analyze_expenses: {
    allowedArgs: ["start_date", "end_date"],
    outputCheck: "analyzeExpenses",
    run: (transactions, a) =>
      analyzeExpenses(transactions, { startDate: a.start_date, endDate: a.end_date }),
  },
  calculate_budget: {
    allowedArgs: ["month", "monthly_limit"],
    outputCheck: "calculateBudget",
    run: (transactions, a) =>
      calculateBudget(transactions, { month: a.month, monthlyLimit: a.monthly_limit }),
  },
  plan_savings: {
    allowedArgs: ["goal_amount", "current_savings", "months"],
    outputCheck: "planSavings",
    run: (_transactions, a) =>
      planSavings({
        goalAmount: a.goal_amount,
        currentSavings: a.current_savings,
        months: a.months,
      }),
  },
};

// Выполняет вызов инструмента, выбранный моделью. Не доверяет ни имени,
// ни аргументам: всё проверяется до вызова функции.
// Возвращает { ok: true, result } или { ok: false, error }.
export function executeTool(transactions, name, rawArguments) {
  if (!Object.hasOwn(registry, name)) {
    return { ok: false, error: `Unknown tool: ${name}` };
  }
  const tool = registry[name];

  let args = rawArguments;
  if (typeof rawArguments === "string") {
    try {
      args = JSON.parse(rawArguments === "" ? "{}" : rawArguments);
    } catch {
      return { ok: false, error: "Tool arguments are not valid JSON" };
    }
  }
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    return { ok: false, error: "Tool arguments must be a JSON object" };
  }
  const unexpected = Object.keys(args).filter((k) => !tool.allowedArgs.includes(k));
  if (unexpected.length > 0) {
    return { ok: false, error: `Unexpected arguments: ${unexpected.join(", ")}` };
  }

  try {
    const result = tool.run(transactions, args);
    validateOutput(tool.outputCheck, result);
    return { ok: true, result };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}