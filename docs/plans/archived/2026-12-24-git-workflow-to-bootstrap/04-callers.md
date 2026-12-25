# U4 — The other callers

- **Read first:** in each owned file, the whole section around each hit of
  `grep -n "git-workflow\|land\.mjs\|protected-branch\.md\|worktree"`.
- **Lazy-load:** the four Markdown files of `plugins/vwf/skills/git-workflow/`,
  which U5 deletes in the next wave.

## Ruling

- **D1:** "bootstrap owns it: the user-level skill git-workflow and the git:*
  tasks. vwf deletes its skill /vwf:git-workflow, with its references and
  land.mjs."
- **D2:** "When the session's skill list holds git-workflow, vwf calls it with
  declared preferences. When it does not, vwf follows
  plugins/vwf/assets/git-rules.md. Both paths run the same git:* tasks. vwf
  works whether or not the skill is available, and never asks for it. On each
  call vwf declares that it updates the work branch itself. A caller that
  isolates without a question today declares that and its branch name. Each
  other caller asks the user for the worktree as today, before the call, and
  declares the answer. So the skill makes no direct commit on a core branch
  unless the user refused the worktree."
- **D3:** "Through git:land:open, git:land:close, git:land:abandon and
  git:land:finish, never a direct commit. The queue scripts call them through
  one small library, plan-management/scripts/lib/land.mjs, which only starts the
  task and reads its JSON."
- **D8:** "git:worktree:clean runs after a green landing, at the exit of
  /vwf:execute all, and in /vwf:handoff, with no question. The report names each
  item removed, and each item kept with its reason. /vwf:doctor runs it with
  --dry-run only and shows the rows as information. The exit of all runs it at
  each outcome, also after a stop or a no: a locked worktree always stays."
- **D9:** "By the ports of bootstrap describe --json, as for the present git
  tasks. The minimum bootstrap version stays 7.0.0, because the tasks come with
  the catalog and not with the engine. A missing git:land:* port stops the step
  with the hint of the contract. A missing git:worktree:update or
  git:worktree:clean port prints that hint once, and the run goes on without
  that step."
- **D10:** "The landing of the integration branch in repo.toml decides. Under
  pr, git:worktree:create pushes the branch and each commit is pushed after it
  is made. Under direct-merge or direct-commit the branch stays local until its
  landing. This replaces the rule that vwf never pushes a run branch before the
  landing. vwf still never merges before the landing. The rule holds for each
  vwf skill that works in a worktree, not only for a run. A push that fails is a
  warning: the next commit pushes again, and the landing pushes the branch
  itself. In /vwf:init the user's answer wins: after the answer commit, init
  pushes no commit, also under pr."
- **D13:** "The section The contract of bootstrap in index.md. It is the JSON
  contract of bootstrap's plan 2026-12-24-git-workflow, approved on 2026-12-24.
  When a unit finds a field that the section does not give, it returns a
  QUESTION and does not guess."
- **D14:** "repo.default_branch when it has a value, else develop when
  repo.core_branches has it, else main. It is the rule that the git tasks use,
  so an update, a push and a landing always name the same branch. (Decided by
  the planner.)"

## Edits

`git-rules.md` below is `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`, which U1
writes in this wave. Its H2 headings are: *The two paths*, *Declared
preferences*, *The integration branch*, *Isolate*, *Commit*, *Land*, *A write to
a core branch*, *The lock*, *Update a long run*, *Cleanup*, *Never*.

1. **Each owned Markdown file** — a mention of `/vwf:git-workflow` or
   git-workflow becomes `git-rules.md`, with the section when one step is meant.
   Keep the rule, the commit type and the message around it. Where a caller
   declares preferences, use the words of *Declared preferences*. A caller that
   declares none today asks for the worktree itself, then declares the answer (D2).
   It names the branch as it does today. Where a
   caller says that it never pushes the worktree branch, or keeps it local
   (`product`, `architecture`, `setup`, `migration-and-consent.md`), say D10
   instead: no merge, and a push only under `pr`. Remove
   `git-workflow` from each `depends-on` list.
2. **`change-plan/references/hand-off.md`** and **`plan/SKILL.md`** — the landing
   of the folder uses the tasks, run from the main checkout:
   `git:land:open -- vwf-approve-<name> --into <integration>`, then the edits in the
   `worktree` of its JSON, then
   `git:land:close -- vwf-approve-<name> --into <integration> --message "<the present message>"`,
   and `git:land:finish` after a pull request. Each present rule for `warning`,
   `pr`, `conflict`, `failed` and `unpushed` stays.
3. **`change-plan/references/recall-survey.md`** — the commit types that a repo
   with no convention file takes are named in the text itself: `feat`, `fix`,
   `perf`, `refactor`, `revert`, `test`, `ops`, `docs`, `merge` and `wip`.
4. **`init/references/new-repo.md`** and **`init/SKILL.md`** — where the text finds
   the integration branch, D14. *Commit* still means no push (D10): init declares it
   as the user's word, and says that under `pr` the new branch without those
   commits can be on `origin`. The landing of a new
   repo keeps each present rule. The two eligibility rules that read what
   git-workflow did now read what the landing did.
5. **`handoff/SKILL.md`** — step 3, *Clean up worktrees*, becomes
   `git:worktree:clean` per *Cleanup* (D8). A kept worktree that holds this
   session's work goes under the handoff's Open items with its `reason`. "Do not
   push" stays, with the `pr` exception of *Commit*.
6. **`recall/SKILL.md`** — the worktree of an unmerged branch is made again per
   *Isolate*.
7. **`doctor/SKILL.md`** and **`doctor/references/stack-checks.md`** — add one
   information row to the repo tooling checks: run
   `mise x -- mise run git:worktree:clean -- --dry-run` once from the base repo,
   which covers the members. Show the count of `would-remove` items, each
   `reported` item, and the command that removes the finished ones. It is never
   blocking and never drift. An absent port shows the hint of *The git ports* as a
   degraded row. Doctor never runs the task without `--dry-run`.
8. **`doctor/scripts/lib/membership.mjs`** — the remedy text that names
   `/vwf:git-workflow` says "commits the deletion in the member". Correct
   `scripts/src/doctor-checks.test.ts` only when a case asserts that text.

## Verification

- `mise x -- mise run p:plugins:check` and `mise x -- pnpm vitest run`.
- `grep -n "git-workflow\|land\.mjs\|protected-branch\.md"` over the owned files
  prints nothing, except a mention of the user-level skill that D2 needs.
- Each `git-rules.md` section that is cited is one of the headings listed above.

## Guardrails

- Do not touch `plugins/vwf/skills/plan-management/`: U2 owns it.
- Do not change what a caller commits, or when.
- The start checks of `/vwf:execute` run doctor's script; add nothing there.
- Match the fold width of each file by hand: dprint does not format it.

## Commit

`refactor: route the git work of each skill through the git rules`
