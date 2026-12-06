## Week 14 Progress Report

## Completed Work

Completed the tool-calling workflow and added tool and API error handling. The agent loop in `src/agent.mjs` now handles failures of the LLM provider without crashing: transient errors (rate limit 429, server errors 5xx, connection errors) are retried with a growing delay (`retryDelayMs * 2^attempt`, at most `maxRetries` retries), permanent errors (invalid API key, missing configuration) are not retried, and `runAgent` returns a result with `completed: false`, a user-friendly message and a short `error` field (`kind` and HTTP status) instead of throwing. Error descriptions never copy the provider's original message, so API keys or request data cannot leak into the output or the log. The tool log is preserved if the model fails after a tool call. `ask.mjs` prints the error kind in the execution log. Wrote 7 new tests with a mocked LLM client that simulate rate limits, server errors, authentication failures, missing configuration, a failure after a tool call, and a message containing a fake secret. Tool errors (unknown tool names, malformed or unexpected arguments, invalid values, exceeded tool call limit) were already returned to the model as `{ ok: false, error }` in Week 13 and are covered by tests.

## Important Commits

- Commit hash: 7f24087
- Description: feat: handle LLM API failures with retries, safe error results and tests
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/7f24087

## Current Functionality

The end-to-end workflow works: `npm run ask -- "question"` sends the question to the LLM, the model selects a tool, the application validates and executes it, the validated result goes back to the model, and the model writes the answer. If the model needs missing information it asks the user instead of guessing. If the API fails, the user receives a clear message and the log shows the error kind. Checked manually with a deliberately invalid API key: the program printed "The API key was rejected by the provider" and `LLM error: authentication` without crashing, and returned to normal operation after restoring the key. `npm test` runs 62 tests: 52 project tests and 10 starter utility tests; all pass.

## Problems Encountered

Before this week any failure of the API (no network, rate limit, invalid key) raised an exception and stopped the program. Retrying every error would be wrong, because an invalid key or a missing setting cannot be fixed by retrying. While testing the invalid key I first used PowerShell commands in the Windows command prompt, so the variable was not set and the test did not check anything.

## Solutions

Separated transient errors from permanent ones in `isTransientError` and limited the number of retries. Moved the error description into `describeLlmError`, which returns only a category and a status code. Injected the delay function (`sleep`) into `runAgent` so tests run instantly. Repeated the manual check with the correct command for the Windows command prompt (`set OPENAI_API_KEY=...`) and confirmed the expected result.

## What I Learned

The difference between transient and permanent errors and why retries use exponential backoff, why an application should return a structured error result instead of throwing, why error messages from external services must not be copied into logs, and how dependency injection (a replaceable `complete` and `sleep`) makes failure scenarios testable without the real API.

## Next Week

Week 15 (reliability and guardrails for all levels): add more tests for unusual inputs and tool failures, validate the final model answer against the tool results, add execution limits per request, record example execution traces, and run a systematic set of unseen-test scenarios (missing information, invalid arguments, a different tool, prompt injection) before the evaluation in Week 16.

AI assistance: ChatGPT and Claude (Anthropic) were used for planning, drafting code and review. I ran and tested all code and can explain it.