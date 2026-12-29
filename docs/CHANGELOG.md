# Changelog

It describes changes reachable from the `main` branch in the supplied repository bundle. Commit dates are used as release dates where the package version was updated.

From version `0.2.12` onward, the patch component follows the GitHub pull request number where applicable. 

## [0.2.22] - 2026-12-29

### Changed
- The settings show a hint with a reload button when the config in use was changed.
- Table cells whose input would change the value (line breaks, commas in list values) are not editable inline.

### Fixed
- Lists of numbers, URLs and maps and repeated blocks are shown in the table.
- Tags are no longer split at commas, number columns sort by value.
- Saving settings no longer changes the default settings.
- Group rows of the table follow the theme colors.
- HTML in stored values is no longer executed by the table. Markdown cells are rendered and sanitized.

## [0.2.21] - 2026-12-28

### Changed
- Document titles are displayed in subcollection popups, breadcrumbs and templates, using the `showInPreview` property.
- Subcollection popups support paginated loading of large collections.
- Collection identification is based on IDs and paths rather than names.
- Breadcrumbs display document titles and collection IDs with consistent formatting.

### Fixed
- Prevented document titles from wrapping in subcollection popups.
- Restored consistent popup row heights.
- Fixed inline layout of dictionary commands.

## [0.2.20] - 2026-12-28

### Added
- Property descriptions are available in the content editor through an information icon.
- Tag editing is available for list-like property values containing text or numbers.

### Changed
- Table cells support editing for additional property types, including date values.
- Read-only behaviour is applied consistently to fields and nested controls.
- Fixed-choice columns display their configured labels.
- Property schema definitions and property-type handling were simplified.
- The redundant `longDescription` property was removed.

## [0.2.19] - 2026-12-27

### Changed
- Navigation was consolidated into a quarter-circle menu in the application header.
- Authentication actions and application navigation were reorganised around a shared navigation service.
- Related header, settings and styling behaviour was updated.

## [0.2.18] - 2026-12-27

### Added
- URL previews support images, video, audio, YouTube thumbnails and website/file-type indicators.
- File properties can select files through the media dialog and display previews.

### Changed
- Document views were refined for smaller screens.
- Date properties configured for automatic updates are handled in document editing.
- List, map and dictionary fields received editing and layout improvements.
- Table column generation and formatting were refined.
- Media dialog handling and storage URL resolution were improved.

## [0.2.17] - 2026-12-26

### Changed
- Shared development guidelines were extracted into reusable documentation for multiple projects.

## [0.2.15] - 2026-12-26

### Fixed
- Explicit `null` values are now preserved when saving content and schema data; only `undefined` values are omitted.

## [0.2.14] - 2026-12-25

### Changed
- List items use stable keys, improving updates when items are inserted, removed or reordered.
- Dictionary-table and document editing behaviour was refined.

## [0.2.13] - 2026-12-25

### Fixed
- Content fields handle missing values and defaults more consistently.
- List cleanup and content-field updates were refined.

## [0.2.12] - 2026-12-25

### Changed
- Refactored the content document implementation.
- Reorganised content components into clearer areas, fields and views.
- Expanded component tests and reorganised project documentation.

## [0.2.0] - 2026-12-14

### Added
- Number support in collection components.
- GitHub Actions workflow for running Firestore emulator tests in CI.
- Independent emulator test setup and a revised test structure.
- Schema editor support for adding and editing properties through the UI.
- The collection editor received a revised schema definition and access to the content area.

### Changed
- Migrated the application from Svelte 4 to Svelte 5, including component syntax and reactive state handling.
- Replaced remaining Svelte stores with RxJS-based state/services and removed the obsolete store adapter.
- Updated routing to `@keenmate/svelte-spa-router`.
- Integrated the `svelte-tabulator` project into the Fl-CMS workspace.
- Updated authentication, Firestore integration, media handling and UI components for Svelte 5 compatibility.
- Refactored content document components and reorganised the content area.
- Removed unused Tabulator modules.
- Improved the local Firebase emulator setup, including admin-user creation and Firestore rules.

### Fixed
- Schema-store handling of subcollection merges, property updates and property removal.
- Ordering of schema properties when loading.
- Invalid settings handling in tests.

## [0.1.8] - 2026-02-22

### Added
- Optional write access based on the configured `ADMIN` role.
- Bulk editing mode for data sources.
- Selection of multiple table rows and bulk deletion.
- MediaGrid support for content previews.
- Configurable fields for generating document IDs during import.

### Changed
- Table settings are persisted per schema rather than per instance.
- Schema property order and column widths are respected.
- Navigation from document details to subcollections was added.
- Data sources support automatic detection of real-time and paginated loading.
- Paginated data sources append rows while scrolling.
- Import handling was improved with drag-and-drop support and ID generation from names.
- Aggregate columns support custom formatting.
- Tabulator rendering uses its Virtual DOM and no longer relies on the previous infinite-scroll sentinel.
- Data-source handling and tests were substantially improved.
- Object formatting in dynamic maps was refined.
- Markdown conversion support was improved through a ByteMD Turndown plugin.
- Inline editing of string arrays and key-value maps was fixed.
- Table actions and label formatting were refined.

## [0.1.7] - 2026-02-19

### Changed
- YAML became the default format for schema definitions, replacing JSON5.
- The schema editor was updated to use YAML.
- AJV-based schema validation was removed as part of the schema-format change.

## [0.1.6] - 2026-02-14

### Added
- Key-value maps support object values.

## [0.1.5] - 2025-12-14

### Added
- An option to skip property validation where needed.

### Fixed
- A null-reference issue in content handling.

## [0.1.4] - 2025-12-11

### Added
- Project metadata and BSD 3-Clause licensing.

### Changed
- Firestore document writing and merging of parallel subcollections were refined.

## [0.1.3] - 2025-12-09

### Added
- Key-value map editing and support in content handling.
- JSON5 support for schema editing.

### Changed
- Introduced a dedicated content service and refactored document/content handling.

## [0.1.2] - 2025-11-22

### Added
- CodeMirror-based editing for schema/configuration content.

## [0.1.1] - 2025-11-19

### Fixed
- Firebase Storage emulator configuration, including handling of an empty bucket value.
- Initial bundle-size and application styling issues.

## [0.1.0] - 2025-11-17

### Added
- Initial Fl-CMS application: a browser-based CMS for Firebase/Firestore.
- Collection and document browsing/editing, schema editing and schema inference from existing documents.
- Nested subcollection navigation and Firestore-backed schema metadata.
- Firebase Storage media browsing and image selection.
- JSON data import/export, Markdown editing and PWA support.
- Firebase authentication and project configuration in the browser.