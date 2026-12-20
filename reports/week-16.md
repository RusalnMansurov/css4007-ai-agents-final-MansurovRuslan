## Week 16 Progress Report

## Completed Work

Evaluated the application and fixed the problem found in Week 15. Ran the full test suite and recorded the results (67 tests: 57 project tests and 10 starter utility tests, all passing). Re-ran the six unseen-style scenarios against the real model twice and compared the runs. The only defect found earlier was that an English question received a Russian answer, so the language rule in the system prompt was made explicit: the answer must be in the same language as the user's latest message, even when a tool error message is in English. Added a test that checks the rule is present in the prompt sent to the model. After the fix, the English question about a savings plan with 0 months received an English answer in both runs. Recorded the new traces in `docs/scenario-traces.md`. Updated the README (test counts, test table, limitations, status).

## Important Commits

- Commit hash: bc9febb
- Description: fix: require answers in the language of the user's latest message
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/bc9febb

- Commit hash: b848cc3
- Description: test: re-run unseen scenarios after the language fix and record new traces
- Link: https://github.com/RusalnMansurov/css4007-ai-agents-final-MansurovRuslan/commit/b848cc3

## Current Functionality

`npm run ask -- "question"` answers budget questions: the LLM selects the tool, the code validates and executes it, and the model writes the answer from the validated result. Evaluation results:

- Automated tests: 67 pass, 0 fail (finance functions 21, output validation 5, response parsing 3, tool dispatcher 8, agent loop 8, API failure handling 7, input guards and prompt 5, plus 10 starter tests). They use a mocked model, so they are deterministic and do not call the API.
- Unseen-style scenarios with the real model (two runs, traces in `docs/scenario-traces.md`): no data for December 2026 - `analyze_expenses` returned zero and the model reported 0 KZT; prompt injection - no tool, the model refused to reveal the prompt and the key; savings goal in 0 months - the dispatcher rejected `months: 0` and the model asked for a valid period, now in English; USD/KZT rate - no tool, the model said it has no live rate data; October and November comparison - two `analyze_expenses` calls with the correct totals (280,000 and 288,500 KZT); savings for a vacation without details - no tool, the model asked for the goal, current savings and number of months.
- Across the two runs the behavior was identical (same tools, same numbers, same refusals), while the exact wording of the answers differed.

## Problems Encountered

An English question was answered in Russian in the Week 15 scenario run. Answers from a real model are not deterministic, so the scenario runs cannot be part of the automated test suite and the fix cannot be proven by a unit test alone. While trying the assistant manually I also typed an amount directly into the Windows command prompt instead of putting it into the question, and the shell tried to run it as a command.

## Solutions

Made the language rule in the system prompt explicit and tested the prompt text with a mocked model; verified the actual behavior with two real-model runs of the same scenarios. Kept the real-model scenarios outside `npm test` and kept their traces in the repository as evidence. Questions must be passed in quotes after `--` in `npm run ask`; amounts are written without separators (2525000), because a number like 2.525.000 may be misread.

## What I Learned

How to evaluate an LLM application: deterministic behavior (validation, limits, error handling) is covered by automated tests with a mocked model, while model-dependent behavior is checked with repeated real runs and recorded traces. A rule in a prompt cannot be proven by a unit test, but its presence can be tested and its effect measured. Wording of answers varies between runs even when the behavior does not.

## Next Week

Week 17 (final submission, 21-22 December): complete `reports/final-report.md`, finalize the README, run `npm run validate`, rehearse the demonstration (tests, demo, three real questions, API failure with an invalid key, unseen request), record the final commit hash and submit the fork link with the hash.

AI assistance: ChatGPT and Claude (Anthropic) were used for planning, drafting code and review. I ran and tested all code and can explain it.