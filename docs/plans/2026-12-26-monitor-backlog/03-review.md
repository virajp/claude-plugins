# U3 — Review: the backlog in the monitor

## Scope

U1 and U2, over the branch delta since the branch base, code and security (D11).
Points that need the most attention:

- Only an owner and a name that passed the test of D5, and a whole positive number,
  become part of a command: no other part of a remote URL, no text of an item and no
  error. The copied text is one line with no control character.
- Many sessions make at most one read for each repo in 10 minutes by themselves, also when
  the session that claimed the read dies.
- No timer, view or start of a session waits for GitHub or for the lock of the store.
- The module changes nothing on GitHub.
