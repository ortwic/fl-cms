# Backlog

What is in work, open and noticed. Items are numbered (`#n`). Numbers stay stable: finished items are deleted, the others
are not renumbered (history: git).

→ [WIP](#wip) | [Feature branches](#feature-branches) | [Backlog](#backlog-1) | [To verify](#to-verify)

## WIP

Next in the queue, in this order, on `develop/list-keys` (PR #14). Same format as the open items; a finished item
is deleted.

- #C24 | C | S? | F — `autoValue: on_update` does not set the value again when a document is changed.
- #C13 | B | M? | D — UX: Refactoring of the document view, step 6: layout. Full width, label above the input, a narrow
  indent per level. From the second level on, containers are collapsed and show a short preview. Check in the browser,
  in particular on a phone. Nested values as their own view with breadcrumb are possible later, not part of this.
- #C32 | C | S? | F — DX: Remove the helper id `__id`: `ListItems` and the content area use keys which exist only in the
  UI (`list-keys.ts`). `__id` is still written to new items. The design decision about it changes with this.

## Feature branches

Planned packages with a branch of their own, after the WIP queue.

### `develop/url-media-preview`

- #C23 | B | L? | D — UX: URLs and files have no preview (includes the former #C27, a plain link to open a URL exists).
  Video, audio and other files have no selection either, the upload accepts images only. Idea: one component
  `UrlPreview` with thumbnails of a fixed size: the image itself, the first frame of a video file, the preview image of
  YouTube, a tile with icon (and player) for audio, a tile with domain for websites (no preview image without a server).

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
  the existing helper files and how to rename them (see the [style guide](../style-guide.md) under "Files").
  Existing names that break it are renamed here, not on the side. Examples: `utils/content.helper.ts`
  holds schema property functions (order, defaults, block sets) and key-value row conversions, its name
  says who uses it, not what it provides. Tiny files to merge: `event.helper.ts`, `id.helper.ts`, `app.helper.ts`,
  `inference.helper.ts`, `string.helper.ts`. Until decided: no new helper file without asking.

- #S15 | C | M? | D — DX: Changelog. Enter finished items there instead of only deleting them, build it initially from
  the git history. Open, to clarify then: when are the major and minor version raised?
- #S13 | C | L? | V — Test: for later. Reconsider the tests the agent added or changed in PR #1 (merged 2026-12-16,
  `70cb049`, 8 `*.spec.ts` files): do they add value, verify the intended behaviour and follow the rules of the [style guide](../style-guide.md) under "Tests"?
  Deliver a change report to the owner first, change nothing before his OK.
- #S16 | C | S? | V — DX: Research what `devOptions.enabled` of `vite-plugin-pwa` (`vite.config.ts`) implies. It was
  `true` since the first PWA commit (`web-apps` `95915ac`), the reason is not documented. Set to `false` in PR #13,
  because the service worker of the dev server serves cached files while testing.

### Observations

Noticed, but deliberately not fixed. Change nothing for them unless the owner moves one to the bugs.

- #C8 — Image selection after a failed save: the old image should be shown again (wanted behaviour). `ImageSelect`
  shows a new selection immediately on purpose and gets no feedback about the save. Whether it jumps back with the
  next realtime snapshot is not verified.
- #C9 — `omitUndefinedFields` (`document.service.ts`) removes `null` as well as `undefined` before saving. So a field
  cannot be set to `null` through `setDocument` or `setDocuments`: with `merge: true` the old value stays, without an
  error message. Possibly intended, so it is left as it is. If it is ever changed, only `undefined` is omitted and the
  recursion needs a `null` guard.
- #C35 — Lists: swapping two identical items is not animated. The data does not change, so the UI keys cannot tell which
  item was moved. It would need the move commands to report the swap to `list-keys.ts`.

## Missing tests

- Known gaps are listed in the areas above with the prefix `Test:`. Otherwise none known. Real Firebase and lazy
  loading in a real browser stay manual checks (see "To verify"), jsdom has no layout: see the comments in
  `collection.component.spec.ts` and `dict-table.component.spec.ts`.

## To verify

- `pnpm test:once` with the emulator.
- With real Firebase: login including redirect back, file upload, create folder, remove in the image dialog,
  show/hide columns, bulk edit, lazy loading of large collections.
- Node version for build and deployment (≥ 22, because of `@keenmate/svelte-spa-router`).
