# Backlog

What is in work, open and noticed. Items are numbered (`#n`). Numbers stay stable: finished items are deleted, the others
are not renumbered (history: git).

→ [WIP](#wip) | [Backlog](#backlog-1) | [To verify](#to-verify)

## WIP

- #I7: Persist user settings to lightercms firestore and keep login session. Current localstorage implementation will be a deprecated fallback which will still work if no user is signed in for now.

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
- #C28 | C | L? | E — `validation` (`required`, `unique` etc.) has no effect.

### Schema and definition

Collections and properties. So far mainly the YAML editor, little else.

- #D16 | C | M? | D — UX: The type menu of the schema editor has too many entries. Show only the most used data types
  and move the others behind a submenu or a separate popup.
- #D17 | C | M? | D — DX: Replace the code copied from FireCMS in `src/lib/packages` with own code.
  - Keep `properties.simple.ts`: move it out of `packages`, with a comment naming the FireCMS file it is derived from.
    Remove everything else, the few types still needed become own ones.
  - Write the test first, then an own inference which is at least as good. It still covers `validation`, `email` (not
    written to the schema) and `acceptedFiles`.
  - Open: drop the guess which sets `readOnly: true` for texts of 28 characters without spaces (taken as user ids)?
  - Open: also detect choices, URLs and files for fields inside maps (not done today) and drop the key-value detection,
    which has no effect?
  - Branch from `main` after #29 is merged, no version bump.

### Interop and users

Firebase config, login, roles.

LighterCMS is the central place for managing projects and their users. Nothing has to be deployed per configured
project. A first attempt with functions per project was dropped (PR #23).

- #I8 | B | M? | D — UX: "Connect with Google" is only technically working. Design the button properly and require the
  consent first, as a checkbox: "By signing in you agree to our Terms and Conditions and our Privacy policy", each
  linked. LighterCMS needs its own pages for both, FireCMS shows the pattern with
  [terms](https://firecms.co/policy/terms_conditions) and [privacy](https://firecms.co/policy/privacy_policy).
- #I2 | B | L? | V — List the users of the selected project and assign roles, replacing `scripts/set-admin.mjs`. Likely
  the same mechanism as #I7. To verify: the
  [Identity Toolkit API](https://docs.cloud.google.com/identity-platform/docs/reference/rest/v1/projects.accounts/query)
  with a Google token (needs IAM permission in the project). Alternative: central functions of LighterCMS, the project
  grants their service account access.
- #I3 | C | L? | D — Permissions per area (users, schema, media, content), roles only as bundles of them. Open: which
  areas are needed.
- #I4 | C | M? | D — Activation of the user management per project. Only enforceable by something LighterCMS controls.
- #I5 | C | L? | D — Invite contributors to a project by e-mail. Sending own mails needs a server.
- #I6 | C | L? | E — Where central data lives (clients, their projects, activation, permissions). A client can have
  several projects, a single content manager may need none of it.

### Shared

UI components, settings, notifications.

- #S3 | C | S? | E — DX: Snackbar: an expiring timer removes the oldest message, not its own. This may be intended, so
  it is not a bug; maybe reevaluate later.
- #S14 | C | M? | D — DX: Be sparing with helpers. Many `*.helper.ts` files were added in recent sessions, but helpers
  tend to become junk drawers without a clear owner, which makes it hard to know where logic lives. Open: where the
  logic belongs instead (module of the data it works on, a service, a file named by its purpose) and what to do with
  the existing helper files and how to rename them (see the [style guide](../shared/style-guide.md) under "Files").
  Existing names that break it are renamed here, not on the side. Examples: `utils/content.helper.ts`
  holds schema property functions (order, defaults, block sets) and key-value row conversions, its name
  says who uses it, not what it provides. Tiny files to merge: `event.helper.ts`, `id.helper.ts`, `app.helper.ts`,
  `inference.helper.ts`, `string.helper.ts`. Until decided: no new helper file without asking.
- #S16 | C | S? | V — DX: Research what `devOptions.enabled` of `vite-plugin-pwa` (`vite.config.ts`) implies. It was
  `true` since the first PWA commit (`web-apps` `95915ac`), the reason is not documented. Set to `false` in PR #13,
  because the service worker of the dev server serves cached files while testing.

### Observations

Noticed, but deliberately not fixed. Change nothing for them unless the owner moves one to the bugs.

- #C37 — YouTube thumbnails are built from the address of the link (`url-preview.ts`). No official guarantee for this
  image address or the link formats is known, so it may break. Fallback: an unknown format is treated like any other
  address, an image which does not load becomes a tile with the domain.
