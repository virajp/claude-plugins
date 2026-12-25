# U5 — Delete the old skill

- **Read first:** `plugins/vwf/.claude-plugin/plugin.json` and the `keywords` of
  vwf in `.claude-plugin/marketplace.json`.

## Ruling

- **D1:** "bootstrap owns it: the user-level skill git-workflow and the git:*
  tasks. vwf deletes its skill /vwf:git-workflow, with its references and
  land.mjs."
- **D15:** "In a wave of its own, after U1 to U4 are committed, together with
  its test, its keyword and the generated keyword line. A commit hook refuses a
  path that does not exist, so an earlier deletion stops the commits of the
  callers. (Decided by the planner.)"

## Edits

1. Delete the folder `plugins/vwf/skills/git-workflow/` with plain `rm`.
2. Delete `scripts/src/git-land.test.ts` with plain `rm`.
3. **`plugins/vwf/.claude-plugin/plugin.json`** — remove the keyword
   `git-workflow`. Do not change `version`.
4. **`.claude-plugin/marketplace.json`** — remove the same keyword line of the vwf
   entry, and nothing else. The check below proves that it is what the generator
   writes.

## Verification

- `mise x -- mise run p:plugins:marketplace -- --check` and
  `mise x -- mise run p:plugins:check`.
- `mise x -- pnpm vitest run`.
- `grep -rln "vwf:git-workflow\|skills/git-workflow" plugins scripts/src` prints
  nothing.

## Guardrails

- When a file outside the owned paths still names the folder, change nothing:
  return a QUESTION that names it.

## Commit

`refactor!: remove the git-workflow skill of vwf`
