# FL CMS: Agent working notes

Open items are numbered (`#n`). Numbers stay stable: finished items are deleted, the others are not renumbered
(history: git).

## Rules

- Push only to the branch `develop/agents`, one commit per item. Deliver either a commit or a patch in the chat, not
  both: patches are for large items or unfinished work where commits would be noise. Do not deploy without asking.
- Change only what was requested. Do not change behaviour, no incidental refactoring.
- If a check gets worse than before: stop and report, do not adapt tests.
- Agree larger implementations with the owner before starting.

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

As of 2026-12-16 without emulator: 229 tests pass, 13 failures only in `schema.service.test.ts` and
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

Agreed plan for #D12, #D7, #D10, #D11, #D9 (owner's OK on 2026-12-16), in this order. Schema service tests run against
the emulator, the owner does not trust a mocked store here. The emulator cannot be started in the cloud session
(download of the JAR is blocked), so results come from the GitHub Action of #D12. Do not start the bug fixes before the
emulator tests have actually run.

- #D12 | A | M | F — Test: make the emulator tests reliable and runnable.
  1. GitHub Action that runs `pnpm test:once` with the emulator on push to `develop/agents`. No deployment.
  2. Clean up `schema.service.test.ts`: one behaviour per test (several act/assert blocks today), no warm-up test that
     must run first (use `beforeAll`), `clearFirestore` in `beforeEach`, no asserts on values read before the last act.
  3. Own project id per test file: `document-persistence.test.ts` uses `fl-cms-test` too and both clear it, while
     vitest runs files in parallel.
  4. Fail with a clear message without emulator (`setupTestEnvironment` returns `null` today).
- #D7 | C | M | F — Test: move the tests for `a/b/c/d` from `schema.service.spec.ts` (mocked store) into
  `schema.service.test.ts` and delete the spec file.
- #D10 | A | S | F — Creating `a/b/e` when `a/b/c/d` exists stores `b` twice: `deepmerge` in `createCollections`
  concatenates arrays. Add a failing emulator test first (expected: one `b` with `c` and `e`). Idea: walk the tree and
  insert only missing nodes. Existing duplicates in stored schemas are not covered.
- #D11 | A | S | F — Saving properties of `x/y/x` writes them to the root `x`: `setProperties` compares only
  `target.id` and matches the first node with that id. Add a failing emulator test first. Idea: assign only when all
  path segments are consumed.
- #D9 | B | S | F — Index: a failing `removeCollections` shows no message, `remove()` in `Index.svelte` has no `catch`
  (verified). Add `try/catch` with `showError` as in `add()`. Tests: rejection of `removeCollections` for a root and a
  subcollection against the emulator, the UI message in `index.component.spec.ts`.
- #D6 | B | L | D — The order of the schema elements is not stable: the JSON is loaded from Firestore as it is and
  comes back in a different order each time. Firestore guarantees no order for map fields. Idea: store the order
  explicitly (FireCMS has `propertiesOrder`, check its docs). Needs a migration of existing schemas.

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

### Observations

Noticed, but deliberately not fixed. Change nothing for them unless the owner moves one to the bugs.

- #C8 — Image selection after a failed save: the old image should be shown again (wanted behaviour). `ImageSelect`
  shows a new selection immediately on purpose and gets no feedback about the save. Whether it jumps back with the
  next realtime snapshot is not verified.

## Missing tests

- Known gaps are listed in the areas above with the prefix `Test:`. Otherwise none known. Real Firebase and lazy
  loading in a real browser stay manual checks (see "To verify"), jsdom has no layout: see the comments in
  `collection.component.spec.ts` and `dynamic-map.component.spec.ts`.
