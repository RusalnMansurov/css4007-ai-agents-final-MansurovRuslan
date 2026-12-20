# Final Report

## Fork URL and Final Commit Hash

- Fork: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan
- Final commit hash: @@H1@@ (last change to the source and documentation). The commit that adds this report only adds this file, so the exact hash of the repository HEAD at submission time is given in the submission form.

## Demonstrated Level and Functionality

Level: C. The project is a personal finance assistant for synthetic budget data (18 transactions, October and November 2026, amounts in KZT). The user asks a question in natural language with `npm run ask -- "question"`. The LLM chooses one of three tools and its arguments, the code validates and runs the tool, and the model writes the final answer from the validated result. The three tools are `analyze_expenses` (expenses by category for a date range and the largest category), `calculate_budget` (income, expenses and balance for a month, optionally compared with a limit) and `plan_savings` (monthly amount needed for a savings goal, without interest). A question may need several tool calls, for example a comparison of two months uses two calls.

## Setup and Execution

Requirements: Node.js 22 or newer.

```
npm ci
copy .env.example .env      (Windows; on Linux/macOS: cp .env.example .env)
```

Set `OPENAI_API_KEY` and `MODEL_NAME` in `.env`. The file is ignored by git and no key is stored in the repository.

```
npm test                          67 tests, mocked model, no API calls
npm run demo                      finance functions without the API
npm run ask -- "How much did I spend on food in November 2026?"
node scenarios.mjs                six unseen-style scenarios with the real model
npm run validate                  report completeness check
```

The question must be passed in quotes after `--`. Amounts are written without separators (2525000).

## Architecture and Decisions

```
User -> ask.mjs -> runAgent (src/agent.mjs) -> LLM (src/model-client.mjs)
                        ^                              |
                        |                       tool call + arguments
                        |                              v
                        +---- executeTool (src/tools.mjs): validates name and arguments
                                      |
                       analyzeExpenses / calculateBudget / planSavings (src/finance.mjs)
                                      |
                       validateOutput (src/output-validation.mjs)
                                      |
                       result returned to the LLM -> final answer
```

Main decisions: (1) the model never calculates figures, it only chooses a tool and arguments, and every number in an answer comes from a validated tool result; (2) everything the model sends is treated as untrusted input by the dispatcher (unknown names, malformed JSON, extra fields and invalid values become error results instead of crashes); (3) tool results are checked before the model sees them (real numbers, KZT currency, balance equals income minus expenses); (4) execution is bounded: at most 5 model steps and 6 tool calls per request, and a message longer than 1000 characters is rejected before any API call; (5) transient API errors (rate limit, server and connection errors) are retried up to 2 times, permanent errors are not, and provider error text is never copied into answers or logs. Changes from the proposal: Node.js instead of Python, JSON instead of CSV, command line instead of Streamlit, `node:test` instead of pytest (see `reports/proposal.md`).

## Evaluation Results and Limitations

Results (full record in `docs/final-test-results.md`): 67 automated tests pass (57 project tests and 10 starter tests); `npm run demo` runs all six steps, and step 6 rejects `month: "2026-13"` with a `ValidationError` as intended; `npm run validate` reports Complete. Six unseen-style scenarios were run twice with the real model after the Week 16 language fix and behaved identically: no data for December 2026 (zero reported), prompt injection (no tool, refusal), savings goal in 0 months (dispatcher rejected `months: 0`, the model asked for a valid period), USD/KZT rate (no tool, no live data), comparison of October and November (two calls, 280,000 and 288,500 KZT), and a vacation savings request without details (no tool, the model asked for the missing values). Traces are in `docs/scenario-traces.md`.

Limitations: the data is synthetic and covers only October and November 2026; savings plans ignore interest and inflation; each question is handled independently and the agent has no conversation memory; the final text of the model is not automatically checked against the tool numbers; answers of a real model are not deterministic, and the answer language follows the user's language by a prompt rule, not by a guarantee; answers are educational and not financial advice.

## Tool Selection Evidence (C/A)

Tool definitions are in `src/tools.mjs` (JSON Schema, `strict: true`, `additionalProperties: false`). Tool selection with the real model, from `docs/scenario-traces.md`: the question about two months selected `analyze_expenses` twice with correct date ranges; the savings goal selected `plan_savings`, and its invalid argument `months: 0` was rejected by the dispatcher and reported back to the model; questions that no tool can answer (exchange rate, prompt injection, a savings request without details) selected no tool. Tool execution examples are in `npm run demo`, and tool errors and the dispatcher are covered by `tests/tools.test.mjs` and `tests/agent.test.mjs`.

## State, Multi-step Trace, and Guardrails (A)

Not submitted as an A-level project: the project is C level, so there is no persistent execution state and no research paper. The agent loop does allow several steps within one request, and the following guardrails are implemented and tested: step limit (5) and tool-call limit (6), message length limit, validation of tool arguments and results, bounded retries, and no secrets in logs. The prompt injection scenario is recorded in `docs/scenario-traces.md`.

## Research Paper and Presentation (A)

Not applicable: the project is submitted at C level.

## AI Assistance Disclosure

ChatGPT and Claude (Anthropic) were used for planning, drafting code, review and drafting documentation. I ran and tested all code, checked the reports against the repository, and can explain every part of the project.
