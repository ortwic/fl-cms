# Design decisions

## Document editing

- One field component (`AnyField`) chooses the input by the schema only. A value that does not fit goes to the JSON editor. Recursion always goes through it.
- A field reports its complete new value upwards, the parent only replaces it. The document details save only the changed field.
- Documents may be changed outside of LighterCMS or be older than the schema: tolerant in reading, explicit in writing. A missing field is shown like an empty one; only what is entered gets saved, no data is added silently.

## Data handling

- `null` is a value and is saved as such, in content and schema alike. Only `undefined` is omitted; Firestore does not accept it.
- Numbers are stored as numbers, a cleared number or date as `null`. Previously saved text is not converted.
- Dates are Firestore timestamps. Form and table show them in local time. YAML export writes them as ISO text; import converts date-property text back to timestamps. `autoValue: on_update` is set on every change in the document view and table, but only for top-level properties. Import preserves the values from the file.
- `__id` is retained in newly created objects and blocks where item identity matters, particularly in arrays and maps whose item order can change. It distinguishes equal items so that reordering changes the stored data. **This mechanism has limitations: primitive array values, such as image URLs, cannot carry a `__id`. The schema must be configured to work around this limitation.**

## Document layout

- Nesting must not break the layout: full width, label above the input, a narrow indent per level.
- Containers are open. Only a large container within another one starts collapsed with a preview. Elements added in the view always start open.
- Desktop first: the document view is at most 80rem wide. Values and list cards flow side by side according to their content size, inputs share the free space of their line, running text (Markdown, multiline) takes the whole line.
- Lists of texts and numbers are tags by default. With `sortable: true`, they are reorderable cards. Lists with fixed choices or long texts are always cards.

## Table editing

- Not every field is editable in the table. A cell is only edited inline if its input can hold the value without changing it: no text with line breaks, no list value with a comma. Everything else is edited in the document view.

- Stored values are never read as HTML. Table cells, filter lists, group headers and menus show them as text, Markdown
  goes through the ByteMD processor which sanitizes it. No own escaping or replacing.

## Settings

- Signed in with a LighterCMS account, the known project ids and the selection live in `users/{uid}` of the project `lightercms`, the configs in `projects/{projectId}`. The account has priority, the settings of the browser are neither merged nor changed.
- localStorage is a temporary fallback for visitors without sign in and may be removed. Emulator configs are never saved to the account.
- The account is read once after sign in, without live updates: another device does not switch the current project unnoticed.
- `firebase.json` deploys `firebase/lightercms.rules`. The emulators and the rules of managed projects use `firebase.emulator.json`.
- Users and projects are n:n. A project has one owner (`ownerId`, the first who saves it), only the owner changes its config. Every signed in user can read a config by its id, listing is not possible.
- Projects are not deleted: the owner sets `deletedAt`, so that the references of other users stay valid.
- Members and roles (#I2 to #I6) are not stored yet.

## Media previews

- URLs and files of a document have a fixed-size preview (`UrlPreview`), decided by the address and then the schema. Websites get a tile with their domain; a preview image would need a server.
- The table shows thumbnails for images and YouTube, otherwise an icon with the name, as a link.

## Navigation

- Navigation is a quarter circle in the top right corner (`Header`). When closed, only the logo is visible. The mouse opens it on hover, touch and keyboard with the logo.
- The center action represents the most likely next step: settings without a project, login when logged out, back on the settings page, index on other pages and settings on the index. Actions which are unavailable or lead to the current page are hidden.
- Back from the settings goes back in the history, without one to the index.

## References

- The property data types and their configuration are defined in `src/lib/packages/firecms_core/types/properties.simple.ts`.
- Schema storage and differences to FireCMS are documented in [schema-editor.md](schema-editor.md).

## Open ideas

- Further settings (e.g. users, `__user`) as special collections beside or within the schema.