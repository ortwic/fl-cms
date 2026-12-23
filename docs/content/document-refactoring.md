# Document view: refactoring

Concept for the structure of the document view. Goal: fix the causes instead of single bugs.

**Guardrail: after the refactoring everything works at least as well as before.** Small steps, one commit each.
Existing tests stay unchanged unless the owner agrees.

## Root causes

1. **Two places decide which input a value gets.** `PropertyMap` follows the schema, `Section` the type of the stored
   value. So `Section` knows no key-value map and behaves differently for dates, numbers, fixed choices and
   `multiline`.
2. **No building block for "one property, one value".** Every level handles label, lock and saving itself, so
   `editable` gets lost on the way down.
3. **Every level merges changes in its own way.** Lists ignore the `merge` flag, so removed keys can come back.
4. **Lists exist twice:** the content area and `SectionCards`.
5. **Item identity is inconsistent.** The content area uses `__id`, `SectionCards` derives its key from the whole item,
   so an edited card is built anew and loses focus and expanded state.

## Target

- One field component decides **by the schema only**. A value that does not fit goes to the JSON editor. Name open,
  e.g. `PropertyField`.
- Three containers below it: map, list (array and set, also the content area) and key-value map. Recursion always goes
  through the field component.
- Every field reports its **complete new value** upwards. Parents only replace it, no merging.
- `__id` stays, the animations need it. It becomes the key of a list item wherever it exists. How items without an
  object, e.g. texts, get a stable key is open.

## Layout

Nesting must not break the layout, in particular on a phone.

- Full width, label above the input, a narrow indent per level.
- From the second level on, containers are collapsed and show a short preview.

Opening nested values as their own view with breadcrumb is possible later, it is not part of this refactoring.

## Steps

1. Tests that protect the current behaviour (see below)
2. Extract the field component from `PropertyMap`
3. Let `Section` use it
4. Pass values upwards in one way
5. Merge the two list implementations
6. Layout

## Proposed tests

Not written yet, to be agreed. Only behaviour that is correct today is covered.

- Detail fields: every data type shows its input.
- Content area: every block type that works today shows its input.
- A change deep inside (map in a list in a block) arrives complete, and the sibling values stay.
