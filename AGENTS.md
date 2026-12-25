# FL CMS: Agent working notes

Only what is specific for agents. Everything else is in these files:

| File | Content | Read |
|---|---|---|
| [CONTRIBUTING.md](docs/CONTRIBUTING.md) | branches, commits, pull requests | before changing anything |
| [docs/style-guide.md](docs/style-guide.md) | code, names, files, tests | before changing code or tests |
| [docs/dev/tech-stack.md](docs/dev/tech-stack.md) | Svelte, RxJS, Firebase, checks | before changing code |
| [docs/dev/design-decisions.md](docs/dev/design-decisions.md) | decisions on behaviour and structure | before changing either |
| [docs/dev/backlog.md](docs/dev/backlog.md) | work in progress and open items | when asked what is next or for an item |

## Rules

- Commits are made and pushed to the feature branch without asking first: the owner reviews them (often on his phone).
  The GitHub Action runs the emulator tests only for a pull request against `main` that is
  not a draft, so open it right after the first push. Do not deploy without asking.
- **Several steps (a plan with more than one commit): after every commit, stop and report** what was done and what
  the next step is, then wait for the owner before the next one. Do not chain commits. A single small change is
  committed and pushed without stopping.
- A patch in the chat instead of a commit is for unfinished work.
- Work on items of the [backlog](docs/dev/backlog.md) only when requested. Delete a finished item there.

### Sessions and tokens

- A fresh checkout is expensive, so do not clone again without need. A session may cover several items.
- Ask before starting if an item will probably use very many tokens (many files, long test runs).
- Read selectively (grep, parts of files), not whole files and not unrelated code.
- Guess effort estimates and ask if not sure.

