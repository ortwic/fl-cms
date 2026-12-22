# Property snippets: add and edit properties through a dialog

Concept and behaviour of the feature (branch `develop/property-snippets`, `#D13` and `#D14` in `AGENTS.md`). The
document describes what the feature does, not how it is built. Statements marked _not verified_ have not been checked
in a running app.

## Goal

Add a property to a collection, or change one, without typing YAML by hand. The YAML code editor of the collection
schema stays the base and the only source of truth. A dialog collects the settings of one property and writes them as
YAML text into the editor. There is no second view and no second state: what the dialog produces is what the editor
shows, and the collection is saved as before.

Not part of this feature:

- Regenerating the JSON schema the editor validates against (own task). It was adjusted only as far as the dialog needs
  it: `file` and `reference` as data types, `path`, `url` as boolean or preview type, an empty `properties:`.
  `geopoint` is still reported as an error.
- Better autocomplete in the editor.
- A form view as a second view (K4 in `ROADMAP.md`), if it is wanted at all.

## Flow

1. Small buttons inside the editor, faint until the mouse is over them: a pencil at the end of the key line of every
   property, and an "add" bar below every property (so it is visible between which two properties a new one goes), also
   below an empty `properties:` and in an empty document.
2. The add bar opens a menu of the data types. Types that only differ in a setting are one entry: `basic` (number,
   boolean, date), then `string`, `url`, `file`, `reference`, `array`, `map`, `dict`, `set`.
3. The chosen type opens the dialog. Its title shows where the property goes (e.g. "New content > seo > string",
   nothing for the root, only property names, not structural keys like `properties`).
4. Confirm: the YAML is inserted into the editor at that place as one undo step and the cursor moves to the new entry.
   The collection is validated and saved by the usual means of the editor.

Editing: the pencil opens the same dialog filled with the property. See "Editing".

## Where a property can be added

- the collection (root)
- `map.properties`
- `set.oneOf.properties`
- the item of an array (`of`), see "Nested types"

The level comes from the bar that was clicked, not from the cursor. A property is inserted directly behind the one the
bar belongs to, below its child properties. Not possible: before the first property of a level. A level written as flow
mapping (`properties: {a: ...}`) or as `null` has no bar.

## Insertion

- Text is inserted, the object is not dumped again: dumping would lose comments, cursor, scroll position and undo
  steps. Indentation is taken from the neighbours.
- The key must be unique on the level and is checked in the dialog.
- `order` is prefilled with the highest `order` of the properties on the level plus one, if they have one, and stays
  empty otherwise. An empty field writes nothing. The position in the YAML does not decide the order shown in the app,
  `order` does.
- Empty fields are not written. A setting that is not set is not written either, so a flag never repeats the default.

## Dialog

One general description per data type is shown on top: what it is for and what it changes. The form has three sections
(`Expand`):

- _General_: data type (only where the menu entry has several), key, name, order and the main settings of the type.
- _Specific_: settings of the complex types `string` (multiline, markdown), `file`, `reference`, `dict` and `set`. The
  section is only there if the type has some.
- _Advanced_ (collapsed): description, column width and the switches of the type, `readOnly`, `editable`,
  `hideFromCollection`.

Other rules:

- All relevant settings of a type are offered, also those the app does not use yet (see [property-fields.md](property-fields.md)).
- The fields sit in a responsive grid: one column on a phone, up to three on a desktop, long texts span two.
- Switches have three states: not set (the default of the app applies, nothing is written), on, off. They look like a
  checkbox with a dash, checked and empty.
- Lists (`acceptedFiles`, `previewProperties`, column names of a dict) are entered as tags. `enumValues` are one `id`
  or `id: label` per line.
- Required: the key (not for an item of an array), and the storage path of a file.
- The data type can only be changed within a menu entry (`basic`). The settings of the other fields stay when the type
  is switched: name, order, description, column width and the three switches.

### Type descriptions

Shown in the dialog, in the words of Fl-CMS. `geopoint` is not offered (defined but not supported).

| Type        | Description in the dialog |
| ----------- | ------------------------- |
| `string`    | Text. Single line or multi-line, optionally with a markdown editor, or a fixed choice from a list of values. |
| `number`    | A number. |
| `boolean`   | A yes/no value, shown as a toggle switch. |
| `date`      | A date, or a date with time. It can be set automatically when the entry is created or updated, e.g. for created and updated timestamps. |
| `url`       | A web address, stored as text. Shown as a link, or as a preview of an image, video or audio. |
| `file`      | A file in Cloud Storage, chosen in the media browser. Stores its path, or its download URL if "Store URL" is set. |
| `reference` | A link to a document of another collection. |
| `array`     | A list of values that all have the same type. For different types in one list use `set`. |
| `map`       | A nested object with its own, fixed properties. For arbitrary keys use `dict`. |
| `dict`      | Key-value pairs with arbitrary keys, shown as a table. Unlike a map, it has no fixed properties. |
| `set`       | A list of typed blocks. Every entry has a type and a value, so different kinds of content can be mixed in any order, e.g. text and images in a blog post. |

References: FireCMS [string](https://firecms.co/docs/properties/config/string/),
[number](https://firecms.co/docs/properties/config/number/),
[boolean](https://firecms.co/docs/properties/config/boolean/),
[date](https://firecms.co/docs/properties/config/date/),
[array](https://firecms.co/docs/properties/config/array/),
[map](https://firecms.co/docs/properties/config/map/),
[reference](https://firecms.co/docs/properties/config/reference/) (retrieved 2026-12-20).

### Nested types

`array`, `map` and `set` are created as an empty shell, their content is added afterwards with the add bar in them:

| Type    | Written by the dialog |
| ------- | --------------------- |
| `map`   | `properties:` (key without value) |
| `set`   | `oneOf:` with `properties:` below, optional `typeField` and `valueField` |
| `array` | `of:` (key without value). The add bar below it asks for the type of the item (any type except array) and the dialog fills `of`. There is one item per array. |
| `dict`  | `map` with `keyValue: true`, or the list of column names |

The syntax follows YAML first: no `{}` as a leftover of the JSON editor, neither for an empty collection (the editor
shows an empty document) nor for an empty shell. _Not verified:_ the JSON schema requires an object for `of`, so the
editor probably reports an error for an empty `of:` until the type of the item is chosen.

## Editing

- The pencil opens the dialog with the property. The data type is fixed, except within `basic`. A map with `keyValue`
  true or a list of column names is a `dict`.
- The key can be renamed (not for the item of an array, it has none). Settings without a field and the child properties
  stay as they are. Comments inside the entry are lost.
- Remove deletes the entry with its line break (not offered for the item of an array).
- Types the dialog does not know cannot be edited, an error message points to the code.

## Open

- Check in a browser: look and behaviour of the buttons in the editor, the dialog for every type.
- Not covered by a field: `previewProperties` of a map, `propertiesOrder`, `validation`.
- The inserted property gets the highest `order` also when it is inserted in the middle.
- Tests: the specs of the dialog and of the model are being rewritten.
