# FL CMS: Agent working notes

Only what is specific for agents. Everything else is in these files:

| File | Content | Read |
|---|---|---|
| [agent-rules.md](docs/shared/agent-rules.md) | rules for agents, sessions and tokens | always |
| [contributing.md](docs/shared/contributing.md) | branches, commits, pull requests | before changing anything |
| [style-guide.md](docs/shared/style-guide.md) | code, names, files, tests | before changing code or tests |
| [docs/dev/tech-stack.md](docs/dev/tech-stack.md) | Svelte, RxJS, Firebase, checks | before changing code |
| [docs/dev/design-decisions.md](docs/dev/design-decisions.md) | decisions on behaviour and structure | before changing either |
| [docs/dev/backlog.md](docs/dev/backlog.md) | work in progress and open items | when asked what is next or for an item |

## Rules

- The GitHub Action runs the emulator tests only for a pull request against `main` that is not a draft, so open it
  right after the first push.
- The shared rules in `docs/shared/` are changed in
  [dev-guidelines](https://github.com/ortwic/dev-guidelines) only.
