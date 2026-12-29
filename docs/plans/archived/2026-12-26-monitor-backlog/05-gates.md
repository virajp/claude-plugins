# U5 — Generated files, gates and the proof

- **Read first:** D12, and `backlog.ts`.

## Ruling

- **D12:** "No scratch repo and no new project. U5 runs the parser of U1 on the real output of the gh commands for this repo, and compares the counts with the counts by the rule of D1 that jq gives on the same output. The look of the row and of the list needs the user in a restarted session: the report of U5 gives the steps, and they do not hold the landing."

## Edits

1. Run `mise x -- mise run p:plugins:inventory`, and keep what it writes. No change is the expected result.
2. Run each line of the wave gate.
3. Do the proof of D12 and return the two rows of counts. The output of `gh` goes to a temporary file outside the repo, which you delete at the end. When `gh` cannot read the project, return a QUESTION.
4. Give the steps for the user: restart the session, look at the row, open the monitor, open the list, open an item and copy its command.

## Verification

- `mise x -- mise run p:plugins:marketplace -- --check` and `mise x -- mise run p:plugins:inventory -- --check`.
- The two rows of counts are the same.

## Guardrails

- Bump no version, and release nothing.
- Change nothing in the project on GitHub.

## Commit

`ops: refresh the generated plugin files`
