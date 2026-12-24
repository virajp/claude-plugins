# U8 — Gates

- **Read first:** the section *Before the merge* of `index.md`.

## Ruling

- **D12:** "The run does not merge. The branch waits until bootstrap's
  git-workflow change is on its main branch and adopted on this Mac and in this
  repo. The list Before the merge in index.md is done first. The release waits
  too, and the user is asked before it. Run this plan by its folder, not with
  all: under all, one landing question covers every held plan on the shared
  branch, so its answer must be no until the adoption."

## Edits

1. Run `mise x -- mise run p:plugins:inventory`, and keep what it writes. No change
   is the expected result.
2. Run every line of the wave gate.

## Verification

- `mise x -- mise run p:plugins:marketplace -- --check` and
  `mise x -- mise run p:plugins:inventory -- --check`.
- `mise x -- mise run code:lint --all`, `mise x -- mise run p:plugins:check` and
  `mise x -- pnpm vitest run`.
- `grep -rln "vwf:git-workflow" plugins site/src CLAUDE.md readme.md .claude/docs .claude/skills`
  prints nothing.

## Guardrails

- Bump no version, and do not run `p:plugins:local`: this Mac must keep the
  present vwf until the merge.

## Commit

`ops: refresh the generated plugin files`
