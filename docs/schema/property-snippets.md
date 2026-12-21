# Property snippets: add properties through a dialog

Working notes for the branch `develop/property-snippets` (strand A in `ROADMAP.md`, step K1). They may span several
sessions: keep the status list at the bottom up to date. Statements marked _not verified_ come from reading the code and
have not been run.

## Goal

Add a property to a collection without typing YAML by hand. The YAML code editor of `CollectionEditor.svelte` stays the
base and the only source of truth. A dialog collects the values of one property and inserts it as a YAML snippet into
the editor. There is no second view and no second state.

Not part of this branch:

- Regenerating `property-claude-ai.schema.json` (own task, little effort). The editor validates against it. Only
  adjusted as far as the dialog needs it (2026-12-20): `file` and `reference` in the `dataType` enum, `path`, `url` as
  boolean or preview type (the dialog writes `url: image`), and `properties` may be empty (`properties:`). `geopoint` is
  still reported as an error.
- Better autocomplete (IntelliSense) in the editor.
- Editing existing properties (the dialog may be reused for it later, so names must not say "add").

## Flow

1. A highlighted `+` button in the toolbar of `CollectionEditor.svelte` (beside the template button) opens a menu of
   all data types, the same `PopupMenu` as the template menu.
2. The chosen type opens the dialog. The type is fixed there and cannot be changed in the dialog, to keep it simple.
   Changing a type later is done in the code editor.
3. The dialog shows a general description of the data type, the form for its fields and the target path
   (a breadcrumb in the title, e.g. "New content > seo > string"; nothing is added for the root, only property
   identifiers are shown, not structural keys like `properties`).
4. Confirm: the snippet is inserted into the editor and the cursor moves to the new entry. The existing pipeline
   (debounce, `yaml.load`, `onchanged`) does the rest.

## Target level

The level comes from the add bar that was clicked (`EditorHandle.getLevel(path)`), found in the syntax tree of
`@codemirror/lang-yaml`. A property may be added to the mapping of:

- the collection (root)
- `map.properties`
- `set.oneOf.properties`

`array.of` is a single property, not a list. Its own `properties` (map item) or `oneOf.properties` (set item) are
targets too, the level walk descends through `of`.

## Insertion

- Text insertion, not "change the object and dump it again": dumping loses cursor, scroll position, undo steps and
  comments of the session. Insertion is one undo step.
- The new entry goes to the end of the target level. Indentation is taken from the sibling entries. The final order is
  decided by `order` anyway (see `#D6`, sorted in `SchemaStore`).
- The key must be unique on the target level, the dialog checks it against the existing keys.
- `order` is a field of the dialog. It is prefilled with the highest `order` of the siblings plus one, if the siblings
  have `order`. If they have none, it stays empty. An empty field writes no `order`.

## Dialog

- One general description per data type, shown in the dialog: what it is for and what it changes. Not one per field. It
  matters most for the nested types `array`, `map` and `set`. The texts are listed below.
- Fields come from `properties.simple.ts` and are described in a data table (`dataType` to description and fields), not
  in one component per type. Own components only where a field is more than one input, e.g. `enumValues`.
- All relevant fields of a type are part of the dialog, also the ones the app does not use yet (decision of
  2026-12-20, may be revisited).
- First version: keep it simple, improvements later.
- Layout like `SelectCollection`: the `Modal` stands in `CollectionEditor.svelte`, `PropertyEditor.svelte` is only the
  content (a `Toolbar` title, then the form). Inputs sit in a responsive grid (one column on a phone, up to three on a
  desktop, long texts span two) instead of full-width fields. The form is grouped with `Expand`: _General_ (key, name,
  order and the main inputs of the simple types), _Specific_ (hint of the type, multiline and markdown of string, settings of the complex types, only shown if the type
  has some) and _Advanced_ (all checkboxes, column width and the description as text area, collapsed). The section of a
  field is `group` in the data table, checkboxes default to advanced. Booleans are checkboxes: a `flag` field writes its key
  only if it differs from the app's default (`editable` starts checked and writes `editable: false` when unchecked).
- Lists (`acceptedFiles`, `previewProperties`) are comma separated, `enumValues` is one `id` or `id: label` per line.

### Type descriptions

Texts for the dialog, in the words of Fl-CMS, derived from the sources named in the last column. They go into the data
table of the types as they are. `geopoint` is not offered (defined but not supported, see `properties.simple.ts`).

| Type        | Description in the dialog                                                                                   | Source |
| ----------- | ----------------------------------------------------------------------------------------------------------- | ------ |
| `string`    | Text. Single line or multi-line, optionally with a markdown editor, or a fixed choice from a list of values. | FireCMS string: "the most versatile field type" (text fields, dropdowns, markdown). In Fl-CMS, links and files are own types. |
| `number`    | A number.                                                                                                   | FireCMS number. Its `enumValues` are not evaluated by the app, so they are not mentioned (see `property-fields.md`). |
| `boolean`   | A yes/no value, shown as a toggle switch.                                                                   | FireCMS boolean: "rendered as toggle switches". |
| `date`      | A date, or a date with time. It can be set automatically when the entry is created or updated, e.g. for created and updated timestamps. | FireCMS date: `mode`, `autoValue`. |
| `url`       | A web address, stored as text. Shown as a link, or as a preview of an image, video or audio.                | `UrlProperty` in `properties.simple.ts`, difference table in `schema-editor.md`, `url` flag of the FireCMS string. |
| `file`      | A file in Cloud Storage, chosen in the media browser. Stores its path, or its download URL if `storeUrl` is set. | `FileProperty` and `StorageConfig` in `properties.simple.ts`, difference table in `schema-editor.md`. |
| `array`     | A list of values that all have the same type. For different types in one list use `set`.                    | `ArrayProperty` in `properties.simple.ts` ("repeats a property of exactly one type"), FireCMS array. |
| `map`       | A nested object with its own properties, or a free key-value table with arbitrary keys (`keyValue`).        | FireCMS map: "child properties as at the entity level", `keyValue`. |
| `dict`      | Key-value pairs with arbitrary keys. Written as a `map` with `keyValue`: `true`, or a list of column names. A separate data type is only planned. | `keyValue` of `PropertyMap.svelte` and `DynamicMap.svelte`. |
| `set`       | A list of typed blocks. Every entry has a type and a value, so different kinds of content can be mixed in any order, e.g. text and images in a blog post. | `BlockSetProperty` in `properties.simple.ts` ("array of typed objects"), FireCMS array `oneOf`. |
| `reference` | A link to a document of another collection (`path`).                                                        | FireCMS reference (meta description). Whether the app supports it was not checked. |

For `array`, `map` and `set` the dialog also tells how it goes on: the container is created empty, its content is added
with `+` while the cursor is inside it.

FireCMS pages used (retrieved 2026-12-20): [string](https://firecms.co/docs/properties/config/string/),
[number](https://firecms.co/docs/properties/config/number/),
[boolean](https://firecms.co/docs/properties/config/boolean/),
[date](https://firecms.co/docs/properties/config/date/),
[array](https://firecms.co/docs/properties/config/array/),
[map](https://firecms.co/docs/properties/config/map/),
[reference](https://firecms.co/docs/properties/config/reference/).

### Nested types

`array`, `map` and `set` are created as an empty shell only:

| Type    | Written by the dialog                                                          |
| ------- | ------------------------------------------------------------------------------ |
| `map`   | `properties:` (key without value)                                              |
| `set`   | `oneOf:` with `properties:` below, optional `typeField` and `valueField`       |
| `array` | `of` with the item type chosen in the dialog (any type except array), plus `storage.storagePath` for files, `properties:` or `oneOf:` for map or set items |
| `dict`  | `map` with `keyValue: true`, or the list of column names (field "Column names") |

The syntax follows YAML first (decision of 2026-12-20): no `{}` as a leftover of the JSON editor, neither for an empty
collection (the editor shows an empty document) nor for the empty shell of a container. _Not verified:_ whether the
editor schema accepts a key without value for `properties`, check it with step 3.

Children are added afterwards: put the cursor into the container and use `+` again, the target level follows from the
cursor. For an array of maps or sets, put the cursor into the item and use `+`.

### Which field affects what

Which fields of the types the app evaluates at all, and which not, is listed in
[property-fields.md](property-fields.md). The dialog shows all relevant fields of a type for now. Thinning the schema is
a later, separate task and not decided, so removing a field from the dialog later is one line in its data table.

## Files (planned)

Few larger files, see "Naming and file layout" in `AGENTS.md`.

- `CollectionEditor.svelte`: `+` button and type menu, the `Modal` and the insertion into the editor.
- `components/schema/PropertyEditor.svelte`: content of the dialog (description, fields, buttons). Split only if it
  gets too big.
- `schema/property-snippets.ts`: data table of the types (`propertyTypes`: description and fields) and the factory
  `createPropertySnippets` (read siblings, initial values, key check, text and range to insert). Location agreed
  2026-12-20, it sits beside `predefined-collections.ts`. The level lookup stays in `directives/schemaLevels.ts`, as it
  works on the editor's syntax tree.
- `directives/schemaEditor.ts` and `CodeEditor.svelte`: the `codemirror` action gets a callback (`onReady`, prop
  `onready` of `CodeEditor`) that hands out a small interface `EditorHandle` (`getLevel`, `getEntry`, `getText`, `insert`). This is
  an extension, not a refactoring, no behaviour changes.

Tests: `schema/property-snippets.spec.ts` (data table and snippet creation) and
`components/schema/property-editor.component.spec.ts` (dialog through `CollectionEditor` with the real editor). About
70% coverage of the new code is enough (owner, 2026-12-20), no need for 100%.

## Later (not in this branch)

- Form view as a second view (K4 in `ROADMAP.md`), if it is wanted at all.

## Buttons inside the editor

Implemented 2026-12-21 (step 1f, `#D14`), the toolbar buttons are gone. Decision of the owner: widgets, no tooltip.
Inline widget `EditWidget` (pencil at the end of the key line of every property) and block widget `AddWidget` ("Add
property" bar below the last entry of every level, also below an empty `properties:` and in an empty document), both in
`directives/schemaWidgets.ts`, provided by a `StateField`. The levels and entries come from `directives/schemaLevels.ts`
(`listLevels`, `findLevel`, `findEntry`), the same code as the cursor detection. A click hands over the level and key,
the cursor does not matter: `EditorHandle.getLevel/getEntry`. Edit: `PropertyEditor` with `existing`, the type is fixed
(a map with `keyValue` true or a column list is a `dict`), the key can be renamed, settings without a field and the child properties
stay (`createUpdate`), comments inside the entry are lost. Remove button in the dialog deletes the entry with its line
break. Not covered: a level written as `properties: null` or as flow mapping has no bar, types the dialog does not know
cannot be edited (error message). The text below is the research that led to this.

Researched from the CodeMirror docs only. It is possible with CodeMirror 6:

| Mechanism | What it is | Fits |
| --- | --- | --- |
| Inline widget (`Decoration.widget`, `WidgetType.toDOM()`) | any DOM element at a text position | edit button at the end of the key line of a property |
| Block widget (`Decoration.widget` with `block: true`) | a line of its own between text lines | "+ add property" bar below the last entry of a level |
| Gutter marker (`gutter()`, `GutterMarker`, `domEventHandlers`) | clickable marker in the margin | alternative for edit, does not touch the text |
| Tooltip (`showTooltip`, `hoverTooltip`) | popup with DOM at a position | context menu at the cursor |

Notes from the docs:

- The editor ignores events inside a widget by default (`ignoreEvent()`). The docs example handles clicks in a
  `mousedown` handler of the plugin and maps the target to a position with `view.posAtDOM()`. A listener on the button
  itself in `toDOM()` should work as well, to be verified in a prototype.
- Block widgets change the vertical layout, so they must be provided directly: a `StateField` with
  `provide: EditorView.decorations.from(field)`, not through a `ViewPlugin`. The set is rebuilt on every document change.
- Gutter clicks work with `domEventHandlers` (`mousedown`). "Add below" is hard to express there, a marker belongs to an
  existing line.
- The docs do not say explicitly that buttons in tooltips work, they only mention controls for the `end` option of
  `hoverTooltip`. The editor already uses `hoverTooltip` for the schema hints.

Idea: the widgets take the level from the widget that was clicked, not from the cursor (the cursor detection
`getTargetLevel` belonged to the toolbar button and was removed with it). Editing replaces the text range of the entry
(`EditorHandle.insert(text, range)` can replace a range): the dialog fills its form from the parsed entry and writes the
new snippet over the old range. Comments inside that entry are lost.

Open points:

- How robust the syntax tree of `@codemirror/lang-yaml` is while typing, when the YAML is invalid for a moment. The
  widgets must not jump or vanish.
- Whether the syntax tree is complete for the whole document, not only the visible part, for larger schemas (not
  verified).
- Order of work: "+ add below" first, because it does not need the editing of an entry.

Sources: [Decoration example](https://codemirror.net/examples/decoration/),
[Gutter example](https://codemirror.net/examples/gutter/), [Tooltip example](https://codemirror.net/examples/tooltip/).

## Status

- [x] 1a: Editor interface in the `codemirror` action and `CodeEditor.svelte`. `EditorHandle.getTargetLevel()` (removed after 1f, the
      level now comes from the clicked widget) returned path, indent, insert range and `empty` (`{}`, key without value, empty document) for the cursor, falls back to the
      level around if a mapping cannot be appended to. `EditorHandle.insert(text, range?)` replaces a range (default the
      selection) in one undo step and puts the cursor on the first character. Checked with a throwaway probe test
      (root, `set.oneOf.properties`, nested `map.properties`, `{}`, empty value, empty document, non-empty flow
      mapping), not kept. Used by the dialog since 1b.
- [x] 1b: `+` button, type menu and dialog for `string`, `number`, `boolean`, `date`, `url`. Fields: `name`, `order`,
      `description`, `defaultValue` (not for `date`), the fields of the type and `readOnly`, `editable`,
      `columnWidth`, `hideFromCollection`. Because the target level comes from the cursor, nested levels already work
      (covered by `property-editor.component.spec.ts`), so step 2 is mostly done: what remains is checking it by hand
      in the browser.
- [x] 1c (review of 2026-12-20): modal in `CollectionEditor.svelte`, `PropertyEditor.svelte` only content, responsive
      grid layout, checkboxes for booleans. All types are offered now: also `file`, `reference`, `array`, `map`, `set`
      and `enumValues` for `string`, so most of step 3 is done. The first version had a bug: `url: image` and an empty
      `properties:` are not valid for the editor schema, which is fixed in the schema (see "Not part of this branch").
      Every snippet of every type, filled and minimal, passes the real editor linter (throwaway probe, not kept, the
      component spec mocks the linter). Local specs 268 green, `pnpm check` and `vite build` ok, emulator tests not
      run. Not checked in a real browser.
- [x] 1d (review of 2026-12-20): `PropertyDialog.svelte` renamed to `PropertyEditor.svelte` (it may edit existing
      properties later), form grouped into General, Specific and Advanced with `Expand`. The booleans stay two-state
      checkboxes for now, a tri-state control (unset, yes, no) is a possible later improvement.
- [x] 1e (review of 2026-12-21): new `dict` type (first called `table`), breadcrumb title, array items of every type, nested adding through
      `of`, multiline and markdown of string under Specific. Local specs 286 green, check and build ok, emulator tests
      not run, not checked in a real browser.
- [x] 1f (`#D14`): edit buttons and add bars inside the editor, edit mode and remove in `PropertyEditor`, toolbar buttons
      removed. Local specs 297 green, check and build ok. Not checked in a real browser (look of the buttons, clicks
      with a real mouse), emulator tests not run.
- [x] 1g (review of 2026-12-21): `table` renamed to `dict`, `keyValue` may be a list of column names (field and editor
      schema), the type menu groups the types (`typeGroups`): `basic` (number, boolean, date; data type chosen in
      the dialog, also changeable when editing) first, then `string`, `url`, `file`, `reference`, `array`, `map`,
      `dict`, `set`. Only types without child properties may be grouped, `string` stays alone because of `enumValues`.
      The item (`of`) of an array has its own edit button and opens the same dialog without key, so every setting
      and every type of the item (except array, which the app does not allow) is reachable. Local specs 311 green,
      check and build ok, not checked in a real browser, emulator tests not run.
- [ ] 2: Target level from the add bar for `map.properties` and `set.oneOf.properties`
- [ ] 3: Remaining: `previewProperties` of a map, `propertiesOrder`
      and `validation` have no field. Schema regeneration (see above) is open.
