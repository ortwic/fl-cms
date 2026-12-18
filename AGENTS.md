# FL CMS: Agent working notes

Open items are numbered (`#n`). Numbers stay stable: finished items are deleted, the others are not renumbered
(history: git).

→ [Open items](#open-items)

## Rules

- Work on a feature branch `develop/<topic>` created from `main`. A branch is a package of related items, not one branch
  per open item. The owner commits to it as well: fetch before working and never overwrite his commits. Never push to
  `main`. The owner squash merges the PR, the next package starts from `main` again.
- Deliver either a commit or a patch in the chat, not both: patches are for large items or unfinished work where
  commits would be noise. Do not deploy without asking.
- Keep commits easy to review and avoid commit noise, usually one commit at a time. Use judgement whether to show the
  diff before committing: typically yes for changes to logic, existing tests or anything with room for discussion,
  not needed for small, obvious or already agreed changes.
- Change only what was requested. Do not change behaviour, no incidental refactoring.
- If a check gets worse than before: stop and report, do not adapt tests.
- Agree larger implementations with the owner before starting.

### Tests

- Question every new test: what does it protect that no existing test already does? No clear answer, no test.
- Do not add tests that were not requested or agreed, propose them first.
- A test verifies the intended behaviour, not whatever the code currently does. If the intention of a feature is
  unclear or the current behaviour looks wrong, ask the owner instead of writing a test that locks it in.
- Do not change, merge or remove existing tests or assertions without the owner's OK. Changes to the test environment
  are a separate item.

Best practices:

- Readability and traceability first. Whether e.g. `it.each` is fine depends on the case: use it if the test is as easy
  or easier to read, not just to save lines.
- Test every public method on its own. Being called by another method or used in another test does not count as tested.
- Keep the existing structure. If a test has to be adapted, make the change as small as possible. Restructuring is a
  separate item and agreed first.
- No parallel tests. Check whether a test for the case exists already. If only an aspect is missing, add just that, in
  the style of the file.
- A test does not depend on the order of the tests, on other tests or on their data. This applies to new tests,
  existing ones are only changed on request.
- Data that a test creates itself uses other names than the seed data.
- `*.test.ts` runs against the emulator, `*.spec.ts` without it.
- Prefer local tests (`*.spec.ts`), they are faster. Use the emulator (`*.test.ts`) when the result depends on what
  Firebase does with our call: merge, batches, queries and cursors, security rules. Mocks are for what our code does
  with a given response or error.

### Sessions and tokens

- A fresh checkout is expensive. Work through one area (or a related part of it) per session (guess: 2-4 items of size
  S or M, adjust with the owner's feedback). After each item tell the owner briefly how full the context is and whether a
  new session makes sense.
- Ask before starting if an item is size L or will probably use very many tokens.
- Read selectively (grep, parts of files), not whole files and not unrelated code.
- Guess effort estimates and ask if not sure.

## Conventions

- Events are callback props (`onchanged`, `onupdate`, `onselect`, `onclose` …).
  Exception: `bytemd` in `MarkdownEditor.svelte` only offers `on:change`.
- `preventDefault` through the helper in `lib/utils/event.helper.ts`, not inline.
- State and streams run through RxJS. Derived streams get `shareReplay` (central instances `refCount: false`,
  Firestore listeners `refCount: true`; `currentStorage$` deliberately `true`). `BehaviorSubject` stays private.
- One combined stream per view instead of several subscriptions in the template.
- The UI does not modify stored data itself, it shows what comes back from the store.
- A failure shows an error message in the UI (`showError`), it never fails silently.

## Design decisions

- The schema (`__schema`) lives in the Firestore it is used for, as its own central collection, never somewhere
  external.
- Idea, not decided: further settings (e.g. users, `__user`) as special collections beside or within the schema.

## Pitfalls

- A component is only in runes mode once it uses a rune itself.
- Objects for Firestore, CodeMirror or Tabulator: `$state.raw` instead of `$state` (proxies).
- `$store` subscribes only when read; a stream must not write component state.
- `$effect` and `onMount` run in declaration order; `$effect.pre` runs before both.
- A successful build proves nothing about runtime behaviour.

## Checks

    pnpm install          # also after applying a patch that touches a package.json
    pnpm test:once        # needs the Firestore emulator
    pnpm vite build
    pnpm check

Tests in `*.test.ts` run against the emulator, tests in `*.spec.ts` run without it.

As of 2026-12-16 without emulator: 224 tests pass, 13 failures only in `schema.service.test.ts` and
`document-persistence.test.ts`; `svelte-check` 0 errors, 0 warnings; `vite build` ok.

To check in the browser without emulator: real Firestore SDK with `disableNetwork`, replace `firebase/auth` and
`firebase/storage` with fakes via Vite alias, serve `getCountFromServer` from the cache.

## To verify

- `pnpm test:once` with the emulator.
- With real Firebase: login including redirect back, file upload, create folder, remove in the image dialog,
  show/hide columns, bulk edit, lazy loading of large collections.
- Node version for build and deployment (≥ 22, because of `@keenmate/svelte-spa-router`).

## Open items

Fix only when requested. One aspect per item. Format: `#n | priority | effort | next step — description`.
Items are grouped by area and sorted by priority, then effort, so the first item of an area comes first.
`UX:`, `DX:` and `Test:` in front of a description name the kind, no prefix means a bug.

- Priority: `A` critical or blocking, `B` usually has a workaround, `C` cosmetic.
- Effort: `S` one file, up to about 30 min. `M` several files plus tests. `L` needs a design, agree with the owner
  first. A trailing `?` means not yet confirmed by the owner.
- Next step: `F` fix directly, the cause is known. `D` design or decision with the owner first. `V` verify or
  reproduce first, then report. `E` evaluate with the owner whether it is worth doing, it may become won't fix.

### Content

Documents and table: editing, import and export, bulk edit, media browser, markdown editor.

- #C2 | B | L | D — Paginated collections (> 250 docs) keep showing the unsaved value after a rejected table edit.
  Solution open.
- #C3 | B | M? | E — Option "Only update same values in bulk edit mode" is not implemented: while checked, no table
  edit is saved. Workaround: uncheck it. Probably obsolete with #4.
- #C4 | B | L | D — Redesign of bulk edit: one cell edit is applied to all selected rows. Planned: `cellEdited`
  collects the edited cells into one `Change[]` and calls `updateHandler` once; `Collection.svelte` decides between
  `setDocument` and a Firestore `writeBatch`.

### Schema and definition

Collections and properties. So far mainly the YAML editor, little else.

- #D9 | B | S? | V — Index: removing a collection has no `catch` around `removeCollections`, so a failure may give no
  message. Not verified that `removeCollections` throws.
- #D10 | B | S | F — `updateProperties` writes into the root collection when the same id appears on several levels
  (e.g. `shops/products/shops`): `schema.service.ts` (`setProperties`) only compares `target.id` with the next path
  segment, not the level. Found in the test review, not fixed there.
- #D11 | B | M | D — `createCollections('shops/products')` followed by `createCollections('shops/products/reviews')`
  duplicates `products` and `reviews` cannot be found: `deepmerge` (`schema.service.ts`) appends arrays, so
  `subcollections` are not merged by id. Found in the test review, not fixed there.
- #D6 | B | L | D — The order of the schema elements is not stable: the JSON is loaded from Firestore as it is and
  comes back in a different order each time. Firestore guarantees no order for map fields. Idea: store the order
  explicitly (FireCMS has `propertiesOrder`, check its docs). Needs a migration of existing schemas.
- #D12 | C | S | E — `createCollections` resets the name of an existing node to its id when a branch is added. The
  name is not used anywhere yet. Covered by a test marked `it.fails`.
- #D7 | C | M? | F — Test: Schema configuration with subcollections nested deeper than two levels is not tested.

### Interop and users

Firebase config, login, roles.

- #I1 | C | S? | E — UX: Changed config with the same `projectId`: the old Firebase app stays active until reload
  (from the code). Probably won't fix, since changing single settings of a config is rare. Alternative: tell the user
  in the UI.

### Shared

UI components, settings, notifications.

- #S5 | B | S | V — `settingsStore.load()` returns the default object itself on empty storage, `save*()` mutates it.
- #S3 | C | S? | E — DX: Snackbar: an expiring timer removes the oldest message, not its own. This may be intended, so
  it is not a bug; maybe reevaluate later.

- #S13 | C | L? | V — Test: for later. Reconsider the tests the agent added or changed in PR #1 (merged 2026-12-16,
  `70cb049`, 8 `*.spec.ts` files): do they add value, verify the intended behaviour and follow the rules under "Tests"?
  Deliver a change report to the owner first, change nothing before his OK.

### Observations

Noticed, but deliberately not fixed. Change nothing for them unless the owner moves one to the bugs.

- #C8 — Image selection after a failed save: the old image should be shown again (wanted behaviour). `ImageSelect`
  shows a new selection immediately on purpose and gets no feedback about the save. Whether it jumps back with the
  next realtime snapshot is not verified.
- #C9 — `omitUndefinedFields` (`document.service.ts`) removes `null` as well as `undefined` before saving. So a field
  cannot be set to `null` through `setDocument` or `setDocuments`: with `merge: true` the old value stays, without an
  error message. Possibly intended, so it is left as it is. If it is ever changed, only `undefined` is omitted and the
  recursion needs a `null` guard.

## Missing tests

- Known gaps are listed in the areas above with the prefix `Test:`. Otherwise none known. Real Firebase and lazy
  loading in a real browser stay manual checks (see "To verify"), jsdom has no layout: see the comments in
  `collection.component.spec.ts` and `dynamic-map.component.spec.ts`.
