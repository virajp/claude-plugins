# U2 — The plan queue on the git:land tasks

- **Read first:** every owned file, top to bottom, before editing.
- **Lazy-load:** `plugins/vwf/skills/doctor/scripts/lib/bootstrap.mjs`.

## Ruling

- **D1:** "bootstrap owns it: the user-level skill git-workflow and the git:*
  tasks. vwf deletes its skill /vwf:git-workflow, with its references and
  land.mjs."
- **D3:** "Through git:land:open, git:land:close, git:land:abandon and
  git:land:finish, never a direct commit. The queue scripts call them through
  one small library, plan-management/scripts/lib/land.mjs, which only starts the
  task and reads its JSON."
- **D4:** "A run locks its worktree with git worktree lock and the reason `vwf:
  <branch>` as soon as it exists. The lock stays until the landing is green: the
  merge runs with the worktree locked, and only the removal after it unlocks. A
  paused, blocked or stopped run, and a run that does not merge, keeps the
  lock."
- **D9:** "By the ports of bootstrap describe --json, as for the present git
  tasks. The minimum bootstrap version stays 7.0.0, because the tasks come with
  the catalog and not with the engine. A missing git:land:* port stops the step
  with the hint of the contract. A missing git:worktree:update or
  git:worktree:clean port prints that hint once, and the run goes on without
  that step."
- **D13:** "The section The contract of bootstrap in index.md. It is the JSON
  contract of bootstrap's plan 2026-12-24-git-workflow, approved on 2026-12-24.
  When a unit finds a field that the section does not give, it returns a
  QUESTION and does not guess."
- **D16:** "Security only, because all units are edit units. The correctness of
  the scripts is proved by the tests of U2 and judged by the wave review against
  each unit file. (Decided by the planner.)"

## Edits

1. **`plugins/vwf/skills/plan-management/scripts/lib/land.mjs`** — new, small,
   with no dependency. It exports:
   - `LandError`, and `worktreeDir(repo)` with the present behaviour;
   - `open({ repo, into, name })` — runs `git:land:open` with `repo` as the
     working directory, and returns its object. Exit 2, or output that is not one
     JSON object, throws a `LandError` with the last 20 lines of stderr, which name
     a worktree that stays;
   - `close({ repo, name, into, message })` — runs `git:land:close` and returns
     the object of exit 0 or 1. Exit 2, or output that is not one JSON object,
     returns `{ landed: false, kind: "failed", reason }` with the end of stderr;
   - `abandon({ repo, name })` — runs `git:land:abandon` and returns its object
     for exit 0. Exit 1 (`abandoned` false) and exit 2 throw a `LandError` with the
     reason.

   Start each task as the present library does: `spawnSync("mise", ["run", <task>,
   "--", ...args], { cwd, encoding, maxBuffer })`, an argument array and never a
   shell. Read stdout alone as the JSON, and stderr alone as the reason. When mise
   finds no such task, the error or the `failed` reason is the present hint, word
   for word: "the repo has no bootstrap git task for this step: run
   `bootstrap migrate`". `name` and `into` come from a folder name and an option,
   so refuse a value that starts with `-` with a `LandError`.
2. **`plugins/vwf/skills/plan-management/scripts/lib/queue.mjs`** — import from
   `./land.mjs`. `landClaim` calls `close` and `abandon` with the repo and the
   branch name, and edits in `opened.worktree`. The results that `claim` returns do
   not change: `lost`, `failed`, `member-failed`, `pr` with `url`, `branch`,
   `repo` and `reason`, `unpushed`, `warning`. Correct the header comment and the
   comment of `landClaim`.
3. **`plugins/vwf/skills/plan-management/scripts/plan.mjs`** and
   **`plugins/vwf/skills/execute/scripts/start.mjs`** — comments, and the message
   of `start.mjs` that names `land.mjs`: it becomes "land it by hand with the
   git:land tasks". No behaviour changes.
4. **`plugins/vwf/skills/plan-management/SKILL.md`** and
   **`references/plan-index.md`** — each mention of git-workflow, of
   `protected-branch.md` and of `land.mjs` becomes the matching `git:land:*` task,
   and cites *A write to a core branch* or *The integration branch* of
   `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`. `open` still takes the repo by its
   working directory: write each command as run in the main checkout of `<base>`.
   `close`, `abandon` and `finish` take the branch name. In `unclaim`:
   - the liveness check also reads the `locked` line of
     `git worktree list --porcelain` and prints the reason;
   - the lines the user runs to prove that the run is gone become
     `git worktree unlock <path>` and then
     `mise x -- mise run git:worktree:delete -- <branch>`. The verb still removes
     nothing itself.
5. **`scripts/src/plan-queue.test.ts`** and **`execute-start.test.ts`** — the
   stub tasks become `git/land/{open,close,abandon}`, which print the JSON of the
   contract on stdout and noise on stderr. Keep every present case that tests vwf's
   own mapping. Add cases for: `close` with exit 2 and empty stdout; stdout that is
   not JSON; a missing task; a `conflict` on the contested file and on another
   file; `kind: "pr"` with `url` `null`; `unpushed`; a warning of `open` joined with
   one of `close`; a member repo; a name that starts with `-`; an `abandon`
   that is refused. The tests must also prove that a failed claim never reads as
   claimed, and that a lost claim never reads as failed. Remove the cases
   that test only what the tasks now do.

## Verification

- `mise x -- pnpm vitest run`.
- `grep -rn "vwf:git-workflow\|protected-branch\.md\|vwfLandBase\|Vwf-Land" plugins/vwf/skills/plan-management plugins/vwf/skills/execute/scripts scripts/src`
  prints only lines of `scripts/src/git-land.test.ts`, which U5 deletes.
- `node plugins/vwf/skills/plan-management/scripts/plan.mjs validate docs/plans/index.json`
  prints `valid`.

## Guardrails

- Do not touch the Markdown of `plugins/vwf/skills/execute/`: U3 owns it.
- Do not delete `plugins/vwf/skills/git-workflow/`: U5 does it.
- No value reaches a shell, and no malformed output hides a claim.
- A failed landing is never tried again by the script; keep that.
- The script starts no `git push`, `git merge` or `git worktree` command itself.

## Commit

`refactor: land the plan queue through the git:land tasks of bootstrap`
