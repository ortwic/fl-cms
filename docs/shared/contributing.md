# Contributing

How we work: branches, commits and pull requests. How code and tests should look is in the
[style guide](style-guide.md).

**These are guidelines, not laws.** A rule may be broken when that serves KISS better.

## Branches

- Work on a feature branch `features/<topic>` created from the integration branch of the project (`develop` if there
  is one, otherwise `main`). A branch is a package of related items, not one branch per item.
- Several people work on a branch: fetch before working and never overwrite the commits of others.
- Never push to `main`.

## Commits

- Keep commits easy to review: one topic per commit.
- Commit only what was requested: no incidental refactoring, no change of behaviour on the side.
- If a check gets worse than before: stop and report, do not adapt tests.

## Pull requests

- Every PR raises the version in `package.json`: the revision (patch) equals the PR number. The owner decides about
  a higher step (minor, major).
- The owner reviews and squash merges. Exception: a PR which contains a `git subtree` add or pull is not squashed,
  otherwise later pulls can fail.
- The next package starts from the integration branch again.

## Larger changes

- Large items (effort L, large refactorings): agree the plan with the owner first, then work in small steps.
