# FL CMS: Agent working notes

Open items are numbered (`#n`). Numbers stay stable: finished items are deleted, the others are not renumbered
(history: git).

## Rules

- Push only to the branch `develop/agents`, one commit per item, and attach the same change as a patch in the chat
  until the owner has decided which of the two works better for him. Do not deploy without asking.
- Change only what was requested. Do not change behaviour, no incidental refactoring.
- If a check gets worse than before: stop and report, do not adapt tests.
- Agree larger implementations with the owner before starting.

### Sessions and tokens

- A fresh checkout is expensive. Work through one thematically related block per session (guess: 2-4 items of size
  small or medium, adjust with the owner's feedback). After each item tell the owner briefly how full the context is and whether a
  new session makes sense.
- Ask before starting if an item is size large or will probably use very many tokens.
- Read selectively (grep, parts of files), not whole files and not unrelated code.
- Effort estimates come from the owner. Do not derive them from reading code, ask instead.

## Conventions

- Events are callback props (`onchanged`, `onupdate`, `onselect`, `onclose` …).
  Exception: `bytemd` in `MarkdownEditor.svelte` only offers `on:change`.
- `preventDefault` through the helper in `lib/utils/event.helper.ts`, not inline.
- Buttons without visible text have a `title`.
- State and streams run through RxJS. Derived streams get `shareReplay` (central instances `refCount: false`,
  Firestore listeners `refCount: true`; `currentStorage$` deliberately `true`). `BehaviorSubject` stays private.
- "Add new entry" with an existing ID overwrites fields with defaults by design (creator's responsibility); the button
  of the dialog says so.
- One combined stream per view instead of several subscriptions in the template.
- The UI does not modify stored data itself, it shows what comes back from the store.
- A failure shows an error message in the UI (`showError`), it never fails silently.

## Design decisions

- The schema (`__schema`) lives in the Firestore it is used for, as its own central collection, never somewhere
  external.
- Idea, not decided: further settings (e.g. users, `__user`) as special collections beside the schema.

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

As of 2026-12-16 without emulator: 221 tests pass, 13 failures only in `schema.service.test.ts` and
`document-persistence.test.ts`; `svelte-check` 0 errors, 0 warnings; `vite build` ok.

To check in the browser without emulator: real Firestore SDK with `disableNetwork`, replace `firebase/auth` and
`firebase/storage` with fakes via Vite alias, serve `getCountFromServer` from the cache.

## To verify

- `pnpm test:once` with the emulator.
- With real Firebase: login including redirect back, file upload, create folder, remove in the image dialog,
  show/hide columns, bulk edit, lazy loading of large collections.
- Node version for build and deployment (≥ 22, because of `@keenmate/svelte-spa-router`).

## Open items

Fix only when requested. One aspect per item. Format: `#n | severity | priority | effort — description`. UX, DX and test items have no severity.

- Severity: `data-loss`, `malfunction`, `cosmetic`.
- Priority: `high` now, `medium` when convenient, `low` only on request.
- Effort: `small` one file, up to about 30 min. `medium` several files plus tests. `large` needs a design, agree with
  the owner first. A trailing `?` means not yet confirmed by the owner.

### Bugs

- #2 | malfunction | low | large — Paginated collections (> 250 docs) keep showing the unsaved value after a rejected
  table edit. Solution open.
- #3 | malfunction | low | medium? — Option "Only update same values in bulk edit mode" is not implemented: while checked,
  no table edit is saved. Workaround: uncheck it. Probably obsolete with #4.
- #4 | malfunction | low | large — Redesign of bulk edit: one cell edit is applied to all selected rows. Planned:
  `cellEdited` collects the edited cells into one `Change[]` and calls `updateHandler` once; `Collection.svelte`
  decides between `setDocument` and a Firestore `writeBatch`.
- #7 | malfunction | low | small — "Add collection": errors from `createCollections` are not caught, the user gets no
  message.
- #8 | malfunction | low | small — Failed export or import: the message lacks the error detail.
- #9 | malfunction | low | small — Failed export or import: the message never disappears (`showError` gets the error text
  as duration). Same cause as #8. Workaround: reload.
- #10 | malfunction | low | small? — `DynamicMap`: listeners on "Add element" pile up each time the table is rebuilt.
- #12 | cosmetic | low | small — `Modal`: the close button fires `onclose` twice.
- #14 | malfunction | low | small — `settingsStore.load()` returns the default object itself on empty storage, `save*()`
  mutates it.
- #16 | malfunction | medium | large — The order of the schema elements is not stable: the JSON is loaded from Firestore as
  it is and comes back in a different order each time. Firestore guarantees no order for map fields. Idea: store the
  order explicitly (FireCMS has `propertiesOrder`, check its docs). Needs a migration of existing schemas.

### UX

- #11 | low | to evaluate — Changed config with the same `projectId`: the old Firebase app stays active until reload
  (from the code). Probably won't fix, since changing single settings of a config is rare. Alternative: tell the user
  in the UI.
- #15 | medium | small? — Dark cursor within the bytemd editor is hardly visible in dark mode. Disturbs while working.

### DX

- #13 | low | small? — Snackbar: an expiring timer removes the oldest message, not its own. This is intended, so it is not a
  bug; make that clear in the code.

### Observations

Noticed, but deliberately not fixed. Change nothing for them unless the owner moves one to the bugs.

- #18 — Image selection after a failed save: the old image should be shown again (wanted behaviour). `ImageSelect`
  shows a new selection immediately on purpose and gets no feedback about the save. Whether it jumps back with the
  next realtime snapshot is not verified.

## Missing tests

- #17 | low | medium? — Schema configuration with subcollections nested deeper than two levels is not tested.
- Otherwise none known. Real Firebase and lazy loading in a real browser stay manual checks (see "To verify"), jsdom
  has no layout: see the comments in `collection.component.spec.ts` and `dynamic-map.component.spec.ts`.
