# Final Test Results

Run on 21 December 2026 on Windows, in the local copy of the repository (clean working tree, up to date with `origin/main`).

| Command | Result |
|---|---|
| `npm test` | 67 tests, 67 passed, 0 failed |
| `npm run demo` | all six steps completed; 18 transactions loaded |
| `npm run validate` | Complete (completeness check only, not a grade) |

## Tests per file

| File | Tests |
|---|---|
| `tests/finance.test.mjs` | 21 |
| `tests/tools.test.mjs` | 8 |
| `tests/agent.test.mjs` | 8 |
| `tests/agent-errors.test.mjs` | 7 |
| `tests/agent-guards.test.mjs` | 5 |
| `tests/output-validation.test.mjs` | 5 |
| `tests/model-client.test.mjs` | 3 |
| `tests/starter.test.mjs` (instructor) | 10 |
| **Total** | **67** |

The project tests use a mocked model and do not call the API.

## Expected behavior to note

- Step 6 of `npm run demo` passes the invalid month `2026-13`. The printed `ValidationError` is intentional: it shows that invalid input is rejected.
- Each `npm run ask` call is independent and does not remember the previous question. Conversation memory is not required at C level and is listed in the README limitations.
