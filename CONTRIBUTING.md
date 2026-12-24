# Contributing

How we work: branches, commits and pull requests. How code and tests should look is in the
[style guide](docs/style-guide.md), project specific notes are in [docs/tech-stack.md](docs/tech-stack.md).

**These are guidelines, not laws.** A rule may be broken when that serves KISS better.

## Branches

- Work on a feature branch `develop/<topic>` created from `main`. A branch is a package of related items, not one branch
  per item.
- Several people work on a branch: fetch before working and never overwrite the commits of others.
- Never push to `main`.

## Commits

- Keep commits easy to review: one topic per commit.
- Commit only what was requested: no incidental refactoring, no change of behaviour on the side.
- If a check gets worse than before: stop and report, do not adapt tests.

## Pull requests

- Every PR raises the version in `package.json`: the revision (patch) equals the PR number. The owner decides about
  a higher step (minor, major).
- The owner reviews and squash merges. The next package starts from `main` again.

## Larger changes

- Large items (effort L, large refactorings): agree the plan with the owner first, then work in small steps.
