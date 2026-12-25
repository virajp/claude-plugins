---
name: change-plan
description: >-
  Turns an ad-hoc change request into a plan folder that /vwf:execute runs
  in a fresh context. Use when the user wants to plan a change with
  no blueprint slice behind it: tooling, docs, CI, a refactor, or a tree the
  blueprint does not describe. Not for a blueprint slice (use plan).
argument-hint: "[what to plan]"
model: opus

user-invocable: true
disable-model-invocation: false
metadata:
  archetype: workflow
  depends-on: [plan-management, backlog]
---

# change-plan

Produce a plan that `/vwf:execute <folder>` can run without a question. That
is the whole bar. The folder holds every decision, ruling, file scope, gate and
consent the run needs. A run that meets a point the folder does not decide
stops and asks the user, and that question is this planner's miss.

This planner sits beside vwf's chain, not inside it. A blueprint slice — a flow
or an entity the product describes — is `/vwf:plan` → `/vwf:execute`. A change
with no slice behind it — tooling, docs, CI, a refactor, a tree the blueprint
does not describe — is `/vwf:change-plan` → `/vwf:execute`. One executor runs
both kinds of folder.

The plan folder is the contract. `index.json` carries everything `/vwf:execute`
reads mechanically, `index.md` the prose a reader needs, and the unit files what
each subagent reads. Nothing lives in conversation.

**The request** is `$ARGUMENTS`. A `Bnn` id in it is always a source id —
`/vwf:backlog next` prints that command with it — and is never dropped for a
weaker match.

## State

| File                                      | Access                          | Owner              |
| ----------------------------------------- | ------------------------------- | ------------------ |
| `docs/memory/decisions/`, `gaps/`         | read; parked, accepted written  | the memory rule    |
| `docs/plans/archived/`                    | read                            | `plan-management`  |
| the backlog, a project on the forge       | read; written through its verb  | `/vwf:backlog`     |
| `docs/plans/index.json`                   | read; written through `add`     | `plan-management`  |
| `docs/plans/<date>-<name>/`               | written; `status` through `add` | this skill         |
| `.config/vwf.yaml`, the commit convention | read                            | the repo           |
| the approval commit and its push          | made per its rules              | `git-rules.md`     |

## Phases

| §   | Phase                             | Gate                           | File                                            | Loads  |
| --- | --------------------------------- | ------------------------------ | ----------------------------------------------- | ------ |
| 1   | Recall, then survey               | auto                           | [recall-survey.md](references/recall-survey.md) | always |
| 2   | Scope check                       | auto; a split is stated        | [scope-check.md](references/scope-check.md)     | always |
| 3   | Interview, one question at a time | user, each item                | [interview.md](references/interview.md)         | always |
| 4   | Gates, after landing, release     | auto; the defaults are stated  | [gates-consent.md](references/gates-consent.md) | always |
| 5   | Present the shape — the hard gate | user: approve, revise, abandon | [shape-gate.md](references/shape-gate.md)       | always |
| 6   | Write the folder                  | auto                           | [write-folder.md](references/write-folder.md)   | always |
| 7   | Self-review                       | user, each blocking gap        | [self-review.md](references/self-review.md)     | always |
| 8   | Hand off                          | auto                           | [hand-off.md](references/hand-off.md)           | always |

| When                                     | File                                        | Loads     |
| ---------------------------------------- | ------------------------------------------- | --------- |
| §4 or §6, the change lands runnable code | [review-unit.md](references/review-unit.md) | sometimes |

## Halt and pause

| ID  | Condition                                                                                            | Action                                                                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | §5 answer is revise or abandon                                                                       | Revise loops back to the section named. Abandon leaves no folder, any parked record, and a one-line note of what was decided, for the next attempt.   |
| H2  | §8 `plan-management add` refuses: `docs/plans/index.md` of the base repo exists, the old plan format | Stop. The folder stays `DRAFT` and uncommitted, and no later step runs. The output is the refusal as `add` printed it.                                |
| H3  | §8 finds something unplanned at the check priority                                                   | Print the next planner command above the launch block. End with the second ending under Output.                                                       |
| H4  | §7 three review rounds in a row do not reduce the blocking gaps                                      | Show the list and ask once, per item 20 of the interview checklist: continue, or accept the open gaps. Hand off with no unread list.                  |
| H5  | §1 finds an index row with blocking gaps (item 2b), and the request does not take them               | Stop before §3. Name each folder and its open gaps, and print the planner command that plans them first. Write nothing.                               |

## Output

After §8's check, list the small gaps that the rulings review settled, when
there are any, per [hand-off.md](references/hand-off.md). Then end in exactly
one of three ways:

- **Nothing unplanned** — end with the launch block below, exactly as written.
- **Something unplanned** — print the unplanned pieces of this request first,
  then the unplanned items at the check priority. Then print the command for
  the next one, `/vwf:change-plan <item>`, or `/vwf:plan <slice>` when the item
  names a blueprint slice, as the next-plan block below. End with the launch
  block, so the user can copy either command. A piece of this request that is
  next goes straight back to §3 instead.
- **The backlog unreadable** — the verb says so. End with the launch block,
  preceded by one line saying the backlog could not be read, so the check did
  not run.

Print every command in its own `text` fence, and every prose line outside the
fences, so each command gets its own copy button.

The next-plan block:

````markdown
Plan the next one:

```text
/vwf:change-plan <item>
```
````

The launch block, with nothing after it:

````markdown
Run in a fresh context — a fresh session, or a session that `all` starts:

```text
/vwf:execute docs/plans/<date>-<name>
```

or let the queue pick the oldest plan that can start:

```text
/vwf:execute next
```

or run every plan that can start, each in its own session:

```text
/vwf:execute all
```
````

## Never

- Write to disk before §5's approve, save a parked record; present the shape
  first — the gate is the user's review.
- Execute a unit, edit a file the plan names, or bump a version; end as Output
  says — the fresh context is the point, and it carries none of this session's
  survey or interview.
- Write a unit prompt that depends on this conversation; put it in the unit file
  — a unit inherits no context.
- Edit the backlog; call `/vwf:backlog` — it owns the project.
- Edit `docs/plans/index.json` or a folder's `status` key; call
  `plan-management add`, the one verb this skill writes them through — every
  later status is `/vwf:execute`'s to call, and the archive move is
  `plan-management`'s.
