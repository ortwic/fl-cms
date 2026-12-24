# FL CMS: Agent working notes

Open items are numbered (`#n`). Numbers stay stable: finished items are deleted, the others are not renumbered
(history: git).

→ [WIP](#wip) | [Backlog](#backlog)

## Rules

Read the [style guide](docs/style-guide.md) before changing code or tests.

- Work on a feature branch `develop/<topic>` created from `main`. A branch is a package of related items, not one branch
  per open item. The owner commits to it as well: fetch before working and never overwrite his commits. Never push to
  `main`. The owner squash merges the PR, the next package starts from `main` again.
- Commits go to the feature branch and are made and pushed without asking first: the owner reviews them (often on
  his phone) and squash merges. Pushing also runs the emulator tests in the GitHub Action. Do not deploy without
  asking.
- **Several steps (a plan with more than one commit): after every commit, stop and report** what was done and what
  the next step is, then wait for the owner before the next one. Do not chain commits. A single small change is
  committed and pushed without stopping.
- Keep commits easy to review: one topic per commit.
- Every PR raises the version in `package.json`: the revision (patch) equals the PR number. The owner decides about
  a higher step, e.g. the minor version once the refactoring of the document view is done.
- Change only what was requested. Do not change behaviour, no incidental refactoring.
- If a check gets worse than before: stop and report, do not adapt tests.
- Larger items (effort L, large refactorings): agree the plan with the owner first, then work in small steps by the
  rules above. A patch in the chat instead of a commit is for unfinished work.

### Tests

- `*.test.ts` runs against the emulator, `*.spec.ts` without it.
- Prefer local tests (`*.spec.ts`), they are faster. Use the emulator (`*.test.ts`) when the result depends on what
  Firebase does with our call: merge, batches, queries and cursors, security rules. Mocks are for what our code does
  with a given response or error.

### Sessions and tokens

- A fresh checkout is expensive, so do not clone again without need. A session may cover several items.
- Ask before starting if an item will probably use very many tokens (many files, long test runs).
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

### Naming and file layout

Roughly follow the [Angular style guide](https://angular.dev/style-guide). Deviations: the project structure stays
as it is (folders by type: `components/`, `stores/`, `utils/`, no reorganisation by feature), and few larger files
are preferred over many small ones.

- Gaps of the framework (small general functions it does not offer, e.g. `preventDefault`) are collected in one file
  per area they extend (DOM events, strings, RxJS), not one file each.
- Existing names that break the [style guide](docs/style-guide.md) are renamed under #S14, not on the side.

## Design decisions

- The schema (`__schema`) lives in the Firestore it is used for, as its own central collection, never somewhere
  external.
- Document view: one field component (`AnyField`) chooses the input by the schema only, a value that does not fit goes
  to the JSON editor. Recursion always goes through it.
- Document view: a field reports its complete new value upwards, the parent only replaces it. The document details
  save only the changed field.
- Document view: the helper id `__id` stays, the Svelte animations need it.
- Document view: nesting must not break the layout.
- Not planned, FireCMS features Fl-CMS does not need: `hideFromCollection`, `disabled`, `clearable`,
  `previewProperties`, `spreadChildren`, `pickOnlySomeKeys`, `expanded`. To discuss: the same for
  `storage.acceptedFiles`, `storage.maxSize`, `storage.fileName`, `storage.metadata`, `previewAsTag`, `email`, `mode` of
  `date` and `disabled` of enum values.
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

## WIP

Next in the queue, in this order, in a new branch after PR #12 is merged. Same format as the open items; a finished item
is deleted.

- #C32 | B | M? | D — Lists (`ListItems`): the key of a card is built from its whole content, so an edited card is built
  anew and loses focus and expanded state. Use `__id` where it exists. Open: a stable key for items without an object,
  e.g. texts. Tests first.
- #C33 | B | S? | F — DX: Clean up `ListItems`: the card exists twice (items with and without a type), `addElement` opens
  the menu and creates blocks and plain values with nested `if`.
- #C34 | C | S? | F — DX: Own components for the "Move up"/"Move down" buttons and the "Add" type menu, used by the
  content area (`Document.svelte`) and `ListItems`. The two lists stay separate, their logic differs.
- #C14 | A | M? | D — A field that is missing in an older document cannot be filled: a map shows "Missing data node", a
  number list, other non-text list or block set loads endlessly. Proposal: a missing field looks like an empty one and
  is saved only when something is entered.
- #C27 | C | M? | E — UX: URLs have no preview and no link to open them.
- #C23 | B | L? | D — UX: Video, audio and other files have no selection and no preview, the upload accepts images only.
- #C24 | C | S? | F — `autoValue: on_update` does not set the value again when a document is changed.
- #C25 | C | S? | F — `defaultValue` is not used for a new block or list item itself, only for the fields of a new map.
- #C13 | B | M? | D — UX: Refactoring of the document view, step 6: layout. Full width, label above the input, a narrow
  indent per level. From the second level on, containers are collapsed and show a short preview. Check in the browser,
  in particular on a phone. Nested values as their own view with breadcrumb are possible later, not part of this.

## Backlog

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
- #C10 | B | M? | V — Analyse the collection view (inline edit, previews) like the document view.
  Known so far: date columns cannot be edited and
  show "undefined" if empty, fixed choices show the id instead of the label, locked fields and references can be
  overwritten, some contents are inserted unfiltered (possible XSS).
- #C11 | C | M? | D — DX: Text lists are tags in detail fields but cards in sections (`LabeledField`). A property of
  the array should decide instead: sortable elements (cards) or a bag of values without order (tags). Prefer an
  existing setting; none found in this repo or in the FireCMS 1.0.5 types, newer FireCMS versions are not checked.
- #C21 | B | M? | D — Locked fields can still be changed: `editable: false` does not reach the fields of a map, list
  items, key-value maps and tags, `readOnly` is ignored in the document view. Without login, list commands and tags
  stay active. One meaning of "locked" is enough: does `editable` or `readOnly` stay?
- #C22 | B | S? | F — Fixed choices (`enumValues`) have no effect on numbers.
- #C17 | B | S? | F — Numbers are saved as text. Other apps then sort, calculate and filter them wrongly.
- #C18 | B | S? | F — Dates in the form are shown in UTC instead of local time and saved as text.
- #C31 | B | S? | F — A list of key-value maps shows the helper id `__id` as an entry of the table.
- #C26 | C | S? | E — UX: Help texts (`description`, `longDescription`) are not shown.
- #C28 | C | L? | E — `validation` (`required`, `unique` etc.) has no effect.
- #C29 | C | L? | D — References have no selection: a text value gets a text input, everything else the JSON editor.

### Schema and definition

Collections and properties. So far mainly the YAML editor, little else.

- #D18 | B | S | F — `storage.storagePath` should be optional: the JSON schema (`property.schema.json`) and the type
  require it. `ImageSelect` copes without it, checked by the owner, already in productive use.
- #D16 | C | M? | D — UX: The type menu of the schema editor has too many entries. Show only the most used data types
  and move the others behind a submenu or a separate popup.
- #D17 | C | S? | E — UX: Edit the settings of a collection (at least `name`) in a dialog opened from the toolbar of the
  schema editor. Very low priority. Depends on #D12, and the subcollection links in `Page.svelte` use `name` as the path
  segment instead of `id`.
- #D12 | C | S | E — `createCollections` resets the name of an existing node to its id when a branch is added. The
  name is not used anywhere yet. Covered by a test marked `it.fails`.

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
- #S14 | C | M? | D — DX: Be sparing with helpers. Many `*.helper.ts` files were added in recent sessions, but helpers
  tend to become junk drawers without a clear owner, which makes it hard to know where logic lives. Open: where the
  logic belongs instead (module of the data it works on, a service, a file named by its purpose) and what to do with
  the existing helper files and how to rename them (see "Naming and file layout"). Examples: `utils/content.helper.ts`
  holds schema property functions (type checks, order, defaults, block sets) and key-value row conversions, its name
  says who uses it, not what it provides. Tiny files to merge: `event.helper.ts`, `id.helper.ts`, `app.helper.ts`,
  `inference.helper.ts`, `string.helper.ts`. Until decided: no new helper file without asking.

- #S13 | C | L? | V — Test: for later. Reconsider the tests the agent added or changed in PR #1 (merged 2026-12-16,
  `70cb049`, 8 `*.spec.ts` files): do they add value, verify the intended behaviour and follow the rules of the [style guide](docs/style-guide.md) under "Tests"?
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
  `collection.component.spec.ts` and `dict-table.component.spec.ts`.
