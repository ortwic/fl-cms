# Schema

The schema model is based on [FireCMS](https://firecms.co/docs/collections/): collections with properties, and the
property types described in the [FireCMS property docs](https://firecms.co/docs/properties/). The types were taken over
from FireCMS and adapted, see `src/lib/packages/firecms_core/types/` (`properties.simple.ts` is the reference).

Only a fraction of the FireCMS features is implemented. Advanced features such as validation are not supported yet,
and the `geopoint` type is defined but not supported (comment in `properties.simple.ts`). Everything that is not
defined in `properties.simple.ts` is not part of the LighterCMS schema.

### Differences to FireCMS

Rule of thumb: where FireCMS puts a flag on an existing property, LighterCMS prefers an explicit data type. Properties
overloaded with flags are hard to read and to validate.

| LighterCMS                                | FireCMS                                                    |
| ------------------------------------- | ---------------------------------------------------------- |
| `url` (`UrlProperty`), with `url: boolean \| PreviewType` and `email` | flags `url` and `email` of the `string` property |
| `file` (`FileProperty`), with `storage` and `preview` | flag `storage` of the `string` property      |
| `array` repeats one property type only (`of`) | `array` can also have `oneOf`                      |
| `set` (`BlockSetProperty`), array of typed blocks with `oneOf` | `array` with `oneOf`                        |
| `map` with `keyValue`, can define column definitions | `keyValue` without column definitions |

The schema is stored in the Firestore it is used for, in the collection `__schema`.
