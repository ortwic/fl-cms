# Design decisions

- The schema (`__schema`) lives in the Firestore it is used for, as its own central collection, never somewhere
  external.
- Document view: one field component (`AnyField`) chooses the input by the schema only, a value that does not fit goes
  to the JSON editor. Recursion always goes through it.
- Document view: a field reports its complete new value upwards, the parent only replaces it. The document details
  save only the changed field.
- Documents may be changed outside of Fl-CMS or be older than the schema: tolerant in reading, explicit in writing.
  A missing field is shown like an empty one, only what is entered gets saved, no data is added silently.
- `null` is a value and is saved as such, in content and schema alike. Only `undefined` is omitted, Firestore does
  not accept it.
- Document view: the helper id `__id` stays in new objects and blocks of lists, although the UI keys come from
  `list-keys.ts`. It is not only for the animation: it makes equal items distinct, so that changing their order
  changes the stored data. Items without it (strings, numbers, objects not created in the UI) cannot be told apart,
  swapping equal ones changes neither the stored data nor the view.
- Document view: nesting must not break the layout. Full width, label above the input, a narrow indent per level.
  Containers are open. Only a large container within another one (more than 8 entries) starts collapsed with a
  preview, elements added in the view always start open.
- URLs and files of a document have a preview of a fixed size (`UrlPreview`), decided by the address and then the
  schema. Websites get a tile with their domain, a preview image would need a server. The table shows thumbnails for
  images and YouTube, otherwise an icon with the name, as a link.
- Lists of texts and numbers are tags, with `sortable: true` cards which can be reordered. Lists with fixed choices or
  long texts are always cards.
- The preview of a document shows the values of all top-level text properties with `showInPreview: true`, in their
  `order`. Only this explicit setting counts. The property dialog suggests it for the first top-level text property.
- Breadcrumbs show the title instead of the document id, shortened to a fixed width, the id as tooltip.
- No collection settings for now, so no dialog for them. `titleProperty` of FireCMS is not used.
- A collection is known by `id` and `path` only. `name` is not set, as it cannot be configured.
- Fields are editable unless the schema says `readOnly: true`, which also locks everything inside of them.
- Desktop first: the document view is at most 80rem wide. Values and list cards flow side by side by the size of
  their content, inputs share the free space of their line, running text (markdown, multiline) takes the whole line.
- Navigation is a quarter circle in the top right corner (`Header`), closed only the logo is visible. The mouse opens it
  on hover, touch and keyboard with the logo. The center is the most likely next step: settings without a project, else
  login when logged out, else back on the settings page, index on other pages and settings on the index. Actions which
  are not available or lead to the current page are hidden.
- Back from the settings goes back in the history, without one to the index.
- Numbers are stored as numbers, a cleared number or date as `null`. Text which was saved before is not converted.
- Dates are Firestore timestamps, form and table show them in local time. The YAML export writes them as ISO text, the
  import turns the text of date properties back into timestamps.
- `autoValue: on_update` is set on every change in the document view and in the table, for top-level properties only.
  An import keeps the values of the file.
- Not planned, FireCMS features Fl-CMS does not need: `editable` (`readOnly` says it), `longDescription` (`description` is enough), `hideFromCollection`, `disabled`, `clearable`,
  `previewProperties`, `spreadChildren`, `pickOnlySomeKeys`, `expanded`. To discuss: the same for
  `storage.acceptedFiles`, `storage.maxSize`, `storage.fileName`, `storage.metadata`, `previewAsTag`, `email`, `mode` of
  `date` and `disabled` of enum values.
- Idea, not decided: further settings (e.g. users, `__user`) as special collections beside or within the schema.
