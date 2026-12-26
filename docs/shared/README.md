# Dev guidelines

Rules shared by all projects. Change them here only. This repository has no code: changes go directly to `main`.

- [style-guide.md](style-guide.md): code, names, files, tests
- [contributing.md](contributing.md): branches, commits, pull requests
- [agent-rules.md](agent-rules.md): working notes for agents
- [tech-stack/](tech-stack): rules per technology (Svelte, RxJS, Firebase, Vitest)

## Use in a project

```sh
# once
git subtree add --prefix docs/shared https://github.com/ortwic/dev-guidelines main --squash
# update
git subtree pull --prefix docs/shared https://github.com/ortwic/dev-guidelines main --squash
```

Rules of a single project (framework, tools, checks) stay in that project and win over these.
