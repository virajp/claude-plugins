# Docs Sync (end of every change)

**Stale docs are more harmful than no docs** — a doc that contradicts reality
actively misleads the next reader (human or agent). Every vwf run that changes
reality therefore ends by delegating to /vwf:docs-sync, in the
same worktree and commit flow as the change itself. Docs are never "updated
later", with the one exception below.

## The one exception: a request with several plans

When one request gives two or more plans, the last one corrects the documents
for all of them; when the plans change different repos, the last plan of each
repo corrects the documents of that repo. Each earlier plan still runs
/vwf:docs-sync, in its survey-only mode, and its docs unit writes what the
survey found to `docs-owed.md` in its plan folder. So nothing is lost, and the
last plan corrects each line that is still true. The owned paths of the docs
unit show which case a plan is, per
`${CLAUDE_PLUGIN_ROOT}/skills/execute/references/reconcile.md`. A request with
one plan has no exception.

## When it fires

| Run                          | Reality that changed              | Sync |
| ---------------------------- | --------------------------------- | ---- |
| `execute`                    | landed code, new capabilities     | yes; survey only in an earlier plan of several |
| `architecture` (update mode) | system shape, projects, stacks    | yes  |
| `product` (update mode)      | the product's framing/goals       | yes  |
| `setup`                      | (owns full doc authoring already) | n/a  |
| `blueprint` / `plan`         | only blueprint/plan docs changed  | no   |

`blueprint`/`plan` are exempt because their output *is* documentation of intent,
not reality — the README must describe what the product **does**, and that
changes when code lands, not when a contract is written.

## The procedure

/vwf:docs-sync owns it: scope resolution, the
`docs-sync-surveyor` scan, surgical edits, the
/vwf:readme route for broad README drift, the change-log hook,
and the mandatory report line — which docs were synced, or the explicit
`docs: nothing contradicted`, never a silent skip. Its survey-only mode,
`/vwf:docs-sync --survey [<commit-range>]`, returns every finding and edits
nothing. A calling run passes its own change set and lands the edits in its own
commit flow; a standalone invocation (the same skill, run by the user after
ad-hoc work) scopes itself and commits
`docs:` per `${CLAUDE_PLUGIN_ROOT}/assets/git-rules.md`.
