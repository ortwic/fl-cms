import type { CMSType } from "../packages/firecms_core/types/properties.simple";
import type { Entity } from "./schema.type";

export type Content = Entity & { content: SectionType[] };

/** The property with this key is the content area of a collection, its data type must be `set`. */
export const CONTENT_KEY = 'content' satisfies keyof Content;

/** Reserved name of the helper id which makes equal list items distinct. */
export const HELPER_ID = '__id';

export type SectionType = {
    value: CMSType | null;
    type: string;
    __id?: string | number;
};
