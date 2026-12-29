# U4 — The documents

- **Read first:** the section of `/vwf-monitor` in `site/src/content/docs/plugins/vwf.md`, the Hooks section of `CLAUDE.md`, and the module section of `.claude/skills/vwf-plugin/SKILL.md`.

## Ruling

- None of its own.

## Edits

1. **The manual**, `site/src/content/docs/plugins/vwf.md`: the row above the prompt, also in a session with no plan; the summary and the list; where the pane reads, with the three `gh` commands, the 10 minutes, the copy with the texts of the items in the configuration folder of Claude Code, and `gh` as a tool that the counts need. Correct the sentence that the pane writes no file.
2. **`CLAUDE.md`, `readme.md`, `.claude/docs/plugins.md`, `vwf-plugin/SKILL.md` and `references/assets.md`** — each passage on the module that is now untrue or not complete.
3. Run `/vwf:docs-sync` over the branch delta of the run, and correct its findings in the owned files, with each `DOCS FALSIFIED:` line of U1 and U2.
4. **`docs/memory/decisions/2026-12-26-monitor-backlog.md`** — new, per `plugins/vwf/assets/memory.md`: D1 to D10, and what they reverse, as the Goal of `index.md` says it.

## Verification

- `mise x -- mise run p:site:check`.
- `mise x -- mise run code:lint --all`.

## Guardrails

- Describe only what the code does. When the code and a ruling do not agree, return a QUESTION.
- Keep a code span on one line. Do not end a table cell with `*`.

## Commit

`docs: describe the backlog in the monitor`
