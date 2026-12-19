# Which prompt to paste

There are two agents, so there are two prompt folders.

| Agent | First prompt | Then |
|---|---|---|
| Claude (even modules) | `claude/00-bootstrap.md` | `claude/01-M00-scaffold.md`, `claude/02-M02-…`, in order |
| Devin (odd modules) | `devin/00-bootstrap.md`, after M00 is merged | `devin/01-M01-contracts.md`, `devin/02-M03-…`, in order |

Each module prompt is self-contained: what to read, the tests to write first, the steps, the definition of done, the commit message and the pull request flow. `WORK-SPLIT.md` at the top of the pack explains the split.
