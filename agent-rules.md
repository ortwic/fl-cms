# Agent rules

Rules for agents in every project. Also read [contributing.md](contributing.md) before changing anything and
[style-guide.md](style-guide.md) before changing code or tests.

## Rules

- Commits are made and pushed to the feature branch without asking first: the owner reviews them (often on his phone).
  Do not deploy without asking.
- **Several steps (a plan with more than one commit): after every commit, stop and report** what was done and what
  the next step is, then wait for the owner before the next one. Do not chain commits. A single small change is
  committed and pushed without stopping.
- A patch in the chat instead of a commit is for unfinished work.
- Work on items of the backlog only when requested. Delete a finished item there.

## Sessions and tokens

- A fresh checkout is expensive, so do not clone again without need. A session may cover several items.
- Ask before starting if an item will probably use very many tokens (many files, long test runs).
- Read selectively (grep, parts of files), not whole files and not unrelated code.
- Guess effort estimates and ask if not sure.

## Shared rules

- The files in `docs/shared/` of a project are changed in
  [dev-guidelines](https://github.com/ortwic/dev-guidelines) only.
