# Style guide

General rules for code and tests, independent of a project.

**These are guidelines, not laws.** A rule may be broken when that serves KISS better.

The orientation is Clean Code by Robert C. Martin.

## Functions and classes

- A function does one thing. It either delegates or contains logic, not both.
- Functions and classes stay small. High cohesion, loose coupling.
- Keep the cyclomatic complexity low, that is few branches.
- Avoid flags, as parameters as well as component properties: write separate functions or components that share
  their common parts.
- Prefer at most three parameters, otherwise pass an object.
- One exit: put the logic inside the condition instead of returning early, that gives a better overview.
- No side effects that the name does not tell.
- Always curly braces for `if`, `else`, `for` and `while`.
- Readability before brevity. Line breaks can help, especially in object literals.
- Prefer fluent APIs. A named predicate (`items.find(equals(hash))`) can read better than an inline condition.

## Indirection

- Question every indirection and abstraction (component, helper, wrapper, layer): it adds complexity too. Introduce one
  only if its value is clearly higher than that cost. A little repeated markup or a loop alone is no reason. This also
  applies to backlog items that ask for one: raise the doubt before implementing.

## Components

- Keep components dumb: they show data and report changes, the logic lives outside of them.

## Names

- A name reveals the intent and is clear to a new reader: no ambiguous abbreviations.
  - It says what the value really is: a list of hashes is `hashes`, not `contents`.
  - No weasel names which fit anything (`Entry`, `data`, `info`): a type says what it is for (`KeyedContent`).
  - State and collections name their content fully: `unassignedEntries` instead of `free`.
  - Reference and guarantee are part of the name: `previousEntries`, `nextUnusedKey`.
  - A verb names the action, not a metaphor: `assignEntry` instead of `claim`.
  - One concept keeps one word everywhere: `assignEntry`, `unassignedEntries`.
- Functions and handlers are named for what they do (`saveEntry`), not for the event that triggers them
  (`handleClick`).
- Booleans start with `is`, `has` or `can`.
- No magic numbers or strings, use named constants.

## State and errors

- Mutable state is encapsulated, nothing outside writes to it directly.
- A view takes one combined state instead of several separate subscriptions.
- The UI does not modify stored data itself, it shows what comes back from the store. Components report changes through
  callbacks (`on…`).
- A failure shows an error message in the UI, it never fails silently.

## Comments

- Code says what, comments say why, where it is not obvious. In English.
- No commented out and no redundant comments. Good code makes most comments unnecessary.
- A function knows nothing about its callers, neither does its comment.

## Files

- Roughly follow the [Angular style guide](https://angular.dev/style-guide). Keep the existing project structure, and
  prefer few larger files over many small ones.
- Small general functions the framework does not offer are collected in one file per area they extend (e.g. DOM
  events, strings), not one file each.
- Name a file after what it provides, not after who uses it or what kind of thing it is. No `utils`, `helpers`,
  `common`, `misc`, and no caller in the name.
- Be sparing with helpers, they tend to become junk drawers without an owner.
- One concept per file means one cohesive area, not one function. A file with a single function or constant joins
  the file of its area. Before creating a file, check whether one fits already.
- Files in kebab-case, components in PascalCase, tests next to the file with the same name.

## Tests

- Arrange, Act, Assert: every test has these three parts, in this order.
- `*.spec.ts` files are unit tests, `*.test.ts` files are more like integration tests.
- Prefer unit tests, they are faster. Use an integration test when the result depends on what an external service does
  with our call. Mocks are for what our code does with a given response or error.
- No code in production code that exists only for tests: no extra attributes (`data-*`), exports, parameters or
  branches so that a test can find or reach something. Tests work with what the product has: they find elements the
  way a user does (role, label, text) and test through the public interface. If that is not possible, the design is
  the problem, not the test.
- Question every new test: what does it protect that no existing test already does? No clear answer, no test.
- Do not add tests that were not requested or agreed, propose them first.
- A test verifies the intended behaviour, not whatever the code currently does. If the intention of a feature is
  unclear or the current behaviour looks wrong, ask the owner instead of writing a test that locks it in.
- Do not change, merge or remove existing tests or assertions without the owner's OK. Changes to the test environment
  are a separate item.

### Best practices

- Readability and traceability first. Whether e.g. `it.each` is fine depends on the case: use it if the test is as easy
  or easier to read, not just to save lines.
- Test every public method on its own. Being called by another method or used in another test does not count as tested.
- Keep the existing structure. If a test has to be adapted, make the change as small as possible. Restructuring is a
  separate item and agreed first.
- No parallel tests. Check whether a test for the case exists already. If only an aspect is missing, add just that, in
  the style of the file.
- A test does not depend on the order of the tests, on other tests or on their data. This applies to new tests,
  existing ones are only changed on request.
- Compare arrays independent of their order so tests do not become flaky: `expect(actual).to.have.members([...])`
  (chai, same members and same length, `.deep.members` for objects and nested arrays). If a case needs more, write a
  helper instead of sorting inline. Exception: the order is what the test verifies (sorting, paging, appending).
- Data that a test creates itself uses other names than the seed data.
