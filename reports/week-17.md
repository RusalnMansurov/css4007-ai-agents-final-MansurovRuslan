## Week 17 Progress Report

## Completed Work

Final verification and submission materials. Ran the full test suite from a clean clone: 67 tests pass (57 project tests and 10 starter tests), 0 fail. Ran `npm run demo` and checked that all six steps work, including step 6, where the invalid month `2026-13` is rejected with a `ValidationError`. Ran `npm run validate`. Recorded these results in `docs/final-test-results.md`, with a table of tests per file. Updated the README: the status now shows that the final verification and submission materials are done, the test section points to the recorded run, and the project structure lists the new file. Wrote `reports/final-report.md` (level, setup, architecture and decisions, evaluation results, limitations, tool selection evidence, AI assistance disclosure).

## Important Commits

- Commit hash: @@H1@@
- Description: docs: record final test results and update README for final submission
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/@@H1@@

- Commit hash: @@H2@@
- Description: docs: add final report
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/@@H2@@

## Current Functionality

`npm run ask -- "question"` answers budget questions: the LLM selects one of three tools (`analyze_expenses`, `calculate_budget`, `plan_savings`), the code validates the arguments and the result, and the model writes the answer from the validated result. The execution is bounded (5 model steps, 6 tool calls, 1000 characters per message), transient API errors are retried, and the answer language follows the language of the question. `npm run demo` shows the finance functions without the API.

## Problems Encountered

While trying the assistant I noticed that a second `npm run ask` did not remember the previous question. I also wanted to confirm that the `ValidationError` printed at the end of `npm run demo` is expected and not a failure.

## Solutions

Checked the code and the requirements. Each `ask` call starts a new process and calls `runAgent` with one question, and conversation memory is not required at C level, so this is the designed behavior and it is already listed in the README limitations. The error in step 6 of the demo is intentional: the demo passes `month: "2026-13"`, the finance function rejects it, and the error is caught and printed, which shows that invalid input is rejected. I added both points to `docs/final-test-results.md` so they can be explained during the defense.

## What I Learned

How to prepare a project for final evaluation: verify everything from a clean clone, keep the recorded results in the repository, make the documentation match the real behavior, and state the limits of the design openly. The difference between a process that handles each request independently (the CLI) and an agent that keeps conversation state, and why state is a separate design decision with its own tests.

## Next Week

The project ends this week. Next steps are the demonstration and technical defense on 21-22 December: tests, demo, real questions with `npm run ask`, an API failure with an invalid key, and an unseen request.
