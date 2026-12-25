# U6 — Generated files, gates and the real test

- **Read first:** D15, and `plugins/vwf/skills/execute/workflows/all.md`.

## Ruling

- **D15:** "The third plan left its real test to this one. U6 does it in a scratch repo: a clone of this repo in a new folder with the name vwf-real-test-<HHMM>, with a local bare clone vwf-real-test-<HHMM>-origin.git beside it as its only remote, both in the temporary folder of the session. The name of the clone is important: log.mjs names the cache folder after it. Before the test, U6 runs all.mjs open and close in the clone, and makes sure that the run file is now below ~/Library/Caches/vwf/vwf-real-test-<HHMM>, else it stops. So the tasks are there. In the clone U6 runs mise trust, pnpm install --frozen-lockfile and pre-commit install, and no setup task, because setup:ai can change the plugins of this Mac. It removes the trust of mise at the end; the trust of Claude Code for the deleted folder stays, and the report says so. In the clone, U6 first empties after_landing of .config/vwf.yaml, because that command would change the vwf of this Mac, and replaces the plans of the index with three small plans, committed on develop: the third has the two others as parents, each has one unit that writes one file, and the first leaves one point open on purpose. U6 then returns a QUESTION: the user accepts the trust prompt of the clone, agrees to mise trust there, and agrees to answer in the parent session. U6 starts the parent with `claude --bg --name vwf-real-test --permission-mode auto` and the setting of the third plan for the worktree, with the prompt /vwf:execute all. The QUESTION before it already gives the user the command `claude attach vwf-real-test`, which takes the name. These must be true: two sessions run at the same time; the third starts after both landed; the question shows in the parent and the answer arrives; an answer that touches a file of the other plan reaches it; two landings do not overlap; no lock and no worktree stay; a question of a background session with nobody attached arrives, and a session that is idle for 15 minutes still gets a message. At the end U6 stops only the sessions of the test, and deletes the clone, the bare clone and the one folder ~/Library/Caches/vwf/vwf-real-test-<HHMM>, by these full names. The test uses the installed vwf, which must be the one of the third plan: U6 finds its path with `claude plugin list --json` and looks for execute/scripts/all.mjs there. When it is not there, the same QUESTION asks the user to run `mise run p:plugins:local` in the main checkout first. The test on the desktop and the look of the graph need the user: the final report gives the steps, and they do not hold the landing. U6 waits two hours at most; a test that is then not complete is a failure. A failure is a gap with its category. U6 corrects one of critical or high in the files of execute that it owns, with a script test that failed before, and the late review of the run covers the change. It does not do the real test again, because the sessions load the installed vwf and not the corrected files. The gap then goes to medium, with the text that the correction is not proved, and the final report gives the steps to repeat the test after the landing. For a critical or high failure that U6 cannot correct, and for a no to the test, it returns a QUESTION: accept the gap, or not. When the user does not accept it, the plan stops with no landing. A no to the test is a gap of the category high."

## Edits

1. Run `mise x -- mise run p:plugins:inventory`, and keep what it writes. No change is the expected result.
2. Run every line of the wave gate.
3. Do the real test of D15. Return its result as one line for each point that must be true. Change a file of `execute` only for a failure of this test, with a test first when it is a script. The commit message is then `fix: correct execute all after the real test`.

## Verification

- `mise x -- mise run p:plugins:marketplace -- --check` and `mise x -- mise run p:plugins:inventory -- --check`.
- `claude plugin validate --strict plugins/vwf`.
- `claude agents --json --all` shows no live session of the scratch repo after the test.

## Guardrails

- Bump no version, and release nothing.
- Stop only the sessions that this test started, by their id.
- The scratch repo has no remote on a forge: use a local bare repo as its origin.

## Commit

`ops: refresh the generated plugin files`
