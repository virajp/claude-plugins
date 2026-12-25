# U7 — Gates

- **Read first:** nothing before the run.

## Ruling

- None of its own.

## Edits

1. Run `mise x -- mise run p:plugins:inventory`, and keep what it writes. No change is the expected result.
2. Run every line of the wave gate.

## Verification

- `mise x -- mise run p:plugins:marketplace -- --check` and `mise x -- mise run p:plugins:inventory -- --check`.
- `mise x -- mise run code:lint --all`, `mise x -- mise run p:plugins:check` and `mise x -- pnpm vitest run`.

## Guardrails

- Bump no version.

## Commit

`ops: refresh the generated plugin files`
