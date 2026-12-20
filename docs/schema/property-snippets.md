# Property snippets: add properties through a dialog

Working notes for the branch `develop/property-snippets` (strand A in `ROADMAP.md`, step K1). They may span several
sessions: keep the status list at the bottom up to date. Statements marked _not verified_ come from reading the code and
have not been run.

## Goal

Add a property to a collection without typing YAML by hand. The YAML code editor of `CollectionEditor.svelte` stays the
base and the only source of truth. A dialog collects the values of one property and inserts it as a YAML snippet into
the editor. There is no second view and no second state.

Not part of this branch:

- Regenerating `property-claude-ai.schema.json` (own task). The editor validates against it, so the types `file`,
  `reference` and `geopoint` are reported as errors until it is regenerated. Step 1 uses only types that are in its
  `dataType` enum.
- Better autocomplete (IntelliSense) in the editor.
- Editing existing properties (the dialog may be reused for it later, so names must not say "add").

## Flow

1. A highlighted `+` button in the toolbar of `CollectionEditor.svelte` (beside the template button) opens a menu of
   all data types, the same `PopupMenu` as the template menu.
2. The chosen type opens the dialog. The type is preselected and can be changed in the dialog.
3. The dialog shows a general description of the data type, the form for its fields and the target path
   ("Adds to: content.oneOf.properties").
4. Confirm: the snippet is inserted into the editor and the cursor moves to the new entry. The existing pipeline
   (debounce, `yaml.load`, `onchanged`) does the rest.

## Target level

The level comes from the cursor position, taken from the syntax tree of `@codemirror/lang-yaml`. A property may be added
to the mapping of:

- the collection (root, also when the cursor is outside any entry)
- `map.properties`
- `set.oneOf.properties`

`array.of` is a single property, not a list, so nothing is added there.

## Insertion

- Text insertion, not "change the object and dump it again": dumping loses cursor, scroll position, undo steps and
  comments of the session. Insertion is one undo step.
- The new entry goes to the end of the target level. Indentation is taken from the sibling entries. The final order is
  decided by `order` anyway (see `#D6`, sorted in `SchemaStore`).
- The key must be unique on the target level, the dialog checks it against the existing keys.
- `order` is a field of the dialog. It is prefilled with the highest `order` of the siblings plus one, if the siblings
  have `order`. If they have none, it stays empty. An empty field writes no `order`.

## Dialog

- One general description per data type: what it is for and what it changes. Not one per field. It matters most for the
  nested types `array`, `map` and `set`. Sources: `properties.simple.ts` (JSDoc), the table of differences in
  `schema-editor.md` (for `url`, `file`, `array`, `set`, `map`) and the FireCMS docs. Texts for `string`, `number`,
  `boolean`, `date` and `reference` still have to be checked against the FireCMS docs.
- Fields come from `properties.simple.ts` and are described in a data table (`dataType` to description and fields), not
  in one component per type. Own components only where a field is more than one input, e.g. `enumValues`.
- All relevant fields of a type are part of the dialog, also the ones the app does not use yet (decision of
  2026-12-20, may be revisited).
- First version: keep it simple, improvements later.

### Nested types

`array`, `map` and `set` are created as an empty shell only:

| Type    | Written by the dialog                                         |
| ------- | ------------------------------------------------------------- |
| `map`   | `properties: {}`                                              |
| `set`   | `oneOf.properties: {}`, optional `typeField` and `valueField` |
| `array` | `of` with one simple type chosen in the dialog                |

Children are added afterwards: put the cursor into the container and use `+` again, the target level follows from the
cursor. An array of maps is written as YAML until the dialog supports it.

### Open: which field affects what

Not every field of the types has the same effect: some change the definition (what a value may be, e.g. `enumValues`,
`storage`), some how a value is edited (`readOnly`, `multiline`, `markdown`), some only how the collection is displayed
(`columnWidth`, `hideFromCollection`). FireCMS does not make this visible. Grouping the fields in the dialog by this
is an idea, not decided, and needs the effect of every field verified first.

A first look with `grep` over the app code (without `firecms_core`, templates and tests): no reference was found for
`hideFromCollection`, `previewAsTag`, `pickOnlySomeKeys`, `spreadChildren`, `previewProperties`, `longDescription`,
`propertyConfig`, `uniqueInArray`, `requiredMessage`, `acceptedFiles`, `maxSize`, `metadata`, `typeField` and
`valueField`. A reference found does not prove an effect, and no reference does not prove there is none (_not
verified_).

## Files (planned)

Few larger files, see "Naming and file layout" in `AGENTS.md`.

- `CollectionEditor.svelte`: `+` button and type menu, opens the dialog.
- `components/schema/PropertyDialog.svelte`: dialog (description, fields, buttons). Split only if it gets too big.
- Data table of the types and fields (description, fields, defaults) as a `.ts` file named after what it provides.
- Snippet creation and target level detection as a factory function, no loose top-level functions. One file, or two if
  it grows. Not created before the file location is confirmed (`#S14`).
- `directives/schemaEditor.ts` and `CodeEditor.svelte`: the `codemirror` action gets a callback that hands out a small
  interface (`insertAtCursor`, target level at the cursor). This is an extension, not a refactoring, no behaviour
  changes.

Tests: none planned yet. A `*.spec.ts` for the snippet creation is a proposal and needs the owner's OK first.

## Later (not in this branch)

- Inline buttons or IntelliSense-like popup menus in the code editor to add a property at the place where the cursor is.
  To be evaluated, builds on the target level detection of this branch (`#D14` in `AGENTS.md`).
- Edit an existing property with the same dialog.
- Form view as a second view (K4 in `ROADMAP.md`), if it is wanted at all.

## Status

- [ ] 1a: Editor interface (`insertAtCursor`, target level) in the `codemirror` action and `CodeEditor.svelte`
- [ ] 1b: `+` button, type menu and dialog for `string`, `number`, `boolean`, `date`, `url` on the root level
- [ ] 2: Target level from the cursor for `map.properties` and `set.oneOf.properties`
- [ ] 3: Container types `map`, `set`, `array`, `enumValues`, and `file` and `reference` (needs the regenerated schema)
