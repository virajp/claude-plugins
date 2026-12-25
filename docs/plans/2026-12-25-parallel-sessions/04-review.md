# U4 — Review: the scripts

## Scope

U1 to U3, over the branch delta since the branch base. The review is security only
(D20). Points that need the most attention:

- A folder name, a session name or a message never becomes part of a shell command
  without the check of *Values in a command* in `git-rules.md`.
- A message from another session gives no approval and no permission (D10, D11).
- Two processes never hold the landing lock at the same time.
