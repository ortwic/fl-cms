/** Data types the property dialog can create (`geopoint` is not supported by the app, see `properties.simple.ts`). */
export type SnippetDataType =
    | 'string'
    | 'number'
    | 'boolean'
    | 'date'
    | 'url'
    | 'file'
    | 'reference'
    | 'array'
    | 'map'
    | 'dict'
    | 'set';
