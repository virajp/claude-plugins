# U5 — Review: the scripts

## Scope

U1 to U4, over the branch delta since the branch base. The review is security only
(D15). Points that need the most attention:

- `graph <folder>` reads a path from the command line and ids from the index: neither
  reaches a shell, and neither reads outside the repos of the product.
- A long chain or a loop must not make the script run without end.
