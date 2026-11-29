## Week 13 Progress Report

## Completed Work

Turned the finance functions into LLM-callable tools. Defined three tools with strict JSON Schema arguments in `src/tools.mjs` (`analyze_expenses`, `calculate_budget`, `plan_savings`) and wrote a dispatcher (`executeTool`) that does not trust the model: it rejects unknown tool names (including inherited names such as `constructor`), malformed JSON, non-object arguments and unexpected fields, converts snake_case tool arguments to the camelCase functions, runs the function, validates the result with `validateOutput` and always returns `{ ok, result }` or `{ ok: false, error }`. Extended `complete()` in `src/model-client.mjs` to pass tool definitions to the OpenAI Responses API and return the tool calls chosen by the model (`parseResponse`); the API client is now created lazily so tests do not need an API key. Implemented the agent loop in `src/agent.mjs` (`runAgent`): the model chooses a tool, the code executes it, the result is returned to the model as a `function_call_output`, and the model writes the final answer. The loop is bounded by `maxSteps` and `maxToolCalls`, tool errors are passed back to the model instead of crashing, and the execution log contains only tool names and statuses. Added a command-line interface (`npm run ask`) and a manual tool-selection script (`test-tools.mjs`). Wrote 19 new tests (8 dispatcher, 3 response parsing, 8 agent loop with a scripted mock LLM client).

## Important Commits

- Commit hash: a2f93ac
- Description: feat: add LLM tool definitions and validated tool dispatcher with tests
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/a2f93ac

- Commit hash: 739867a
- Description: feat: pass tool definitions to the LLM and return tool calls
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/739867a

- Commit hash: a07162f
- Description: feat: add agent loop that executes LLM-selected tools and returns results to the model
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/a07162f

## Current Functionality

The application answers natural-language questions through `npm run ask -- "question"`. The LLM selects the tool itself; no keyword routing is used. Examples run with the real model: "Which expense category was the largest in November 2026?" selected `analyze_expenses` and the answer gave housing, 150,000 KZT; "Compare my November spending with a 180000 KZT monthly limit" selected `calculate_budget` and the answer gave 288,500 KZT spent, 108,500 KZT over the limit; "I want to save money for a laptop" called no tool and the model asked for the target price, current savings and the number of months instead of inventing values. `npm test` runs 55 tests: 45 project tests and 10 starter utility tests; all pass.

## Problems Encountered

In Week 11 the `tools` parameter of `complete()` was accepted but ignored and `toolCalls` was always empty, so the model could not select tools. The OpenAI client was created when the module was imported, which would make the module fail without an API key (for example in tests). The model returns tool arguments as a JSON string that may be malformed, and the tool names in the schema (snake_case) differ from the function names (camelCase).

## Solutions

Passed the tool definitions to the API and parsed `function_call` items from the response in a separate function that can be tested without the network. Moved client creation into a function that runs on the first request. Put all checks of the model's output (name, JSON, extra fields, values, result consistency) in the dispatcher and covered them with tests, including inherited property names. Used a scripted mock client in the agent tests so the loop, error handling and limits are tested without calling the API.

## What I Learned

How tool calling works: the model only returns a tool name and arguments, the application executes the function and sends the result back with the same call id. Why model output must be validated like any untrusted input, why strict schemas need optional values to be nullable, why the agent loop needs limits on steps and tool calls, and how to test an LLM application with a mocked client.

## Next Week

Complete the end-to-end workflow: improve tool error handling (API failures, retries, clear messages for the user), add a test for an LLM API failure, add a conversation or multi-question session in the command-line interface, improve the execution log, and record example traces for the final report.

AI assistance: ChatGPT and Claude (Anthropic) were used for planning, drafting code and review. I ran and tested all code and can explain it.