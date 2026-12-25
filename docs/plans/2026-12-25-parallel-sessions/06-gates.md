# U6 — Gates

- **Read first:** nothing before the run.

## Ruling

- **D18:** "Not in this plan: a started session loads the installed vwf, which is the old one until this plan lands. The last plan of the four has it as a gate, with two small plans in a scratch repo. This plan tests the scripts, with two processes that take the lock at the same time."

## Edits

1. Run `mise x -- mise run p:plugins:inventory`, and keep what it writes. No change is the expected result.
2. Run every line of the wave gate.

## Verification

- `mise x -- mise run p:plugins:marketplace -- --check` and `mise x -- mise run p:plugins:inventory -- --check`.
- `claude plugin validate --strict plugins/vwf`.

## Guardrails

- Bump no version.
- Start no Claude session (D18).

## Commit

`ops: refresh the generated plugin files`
