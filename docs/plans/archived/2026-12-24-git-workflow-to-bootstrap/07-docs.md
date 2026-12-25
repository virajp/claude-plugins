# U7 — Docs

- **Read first:** `plugins/vwf/assets/git-rules.md`,
  `plugins/vwf/skills/execute/references/update.md`, and each passage below.
- **Lazy-load:** the other owned docs, when docs-sync names them.

## Ruling

- **D1:** "bootstrap owns it: the user-level skill git-workflow and the git:*
  tasks. vwf deletes its skill /vwf:git-workflow, with its references and
  land.mjs."

## Edits

1. Run `vwf:docs-sync` over the run's branch delta, and apply its findings and
   each `DOCS FALSIFIED:` line of the earlier units.
2. **`site/src/content/docs/plugins/vwf.md`** — remove the section
   `### /vwf:git-workflow` and its row in the skill table. In its place, write a
   section `### Git work` that says: who owns the workflow, the two paths, the
   lock, the update between waves, the cleanup and the push under `pr`. Correct each
   link to `#vwfgit-workflow` in the whole site to the new anchor, and each mention
   of `land.mjs`. Correct the sections of `execute`, `plan-management`, `doctor` and
   `handoff`.
3. **`site/src/content/docs/how-to/operate/sessions-and-handoff.md`**,
   **`how-to/operate/ad-hoc-change.md`** and
   **`how-to/greenfield/single-repo.md`** — the same corrections.
4. **`CLAUDE.md`** — the paragraph on planning a change names git-workflow's
   `land.mjs` two times: name bootstrap's `git:land` tasks. The row of `vwf` in the
   plugin table says that vwf calls the user-level skill when present.
5. **`.claude/skills/vwf-plugin/SKILL.md`**,
   **`references/docs-tree.md`** and **`references/skills-and-agents.md`** — the
   skill leaves the inventory; the rules and the queue library are described.
6. **`.claude/skills/skill-kit/references/standard.md`** — its `depends-on` example
   names a skill that exists.
7. **`docs/memory/decisions/2026-12-24-git-workflow-leaves-vwf.md`** — new, per
   `plugins/vwf/assets/memory.md`: the three reversals of `index.md`'s Goal, with
   D2, D4, D5, D8, D10, D12 and D14.

## Verification

- `mise x -- mise run p:site:check`.
- `grep -rn "vwf:git-workflow\|vwfgit-workflow\|land\.mjs" CLAUDE.md readme.md .claude/docs .claude/skills site/src`
  prints only a line that names the queue library
  `plan-management/scripts/lib/land.mjs`, or nothing.

## Guardrails

- Do not edit a file below `plugins/`: a doc claim that the code contradicts is a
  QUESTION.
- The records in `docs/memory/` and `docs/plans/archived/` stay as they are.
- Keep a code span on one line. Do not end a table cell with `*`.

## Commit

`docs: describe the git work of vwf with bootstrap's tasks`
