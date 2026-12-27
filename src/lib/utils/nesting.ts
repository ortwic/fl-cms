import { getContext, setContext } from 'svelte';
import type { AnyProperty } from '../packages/firecms_core/types/properties.simple';
import { isLargeContainer } from './content.helper';

const NESTING_DEPTH = Symbol('nesting depth');

/** The number of values around the current place. */
export const getNestingDepth = (): number => getContext<number>(NESTING_DEPTH) ?? 0;

/** Marks everything within the current component as one level deeper. */
export const setNestingDepth = (depth: number) => setContext(NESTING_DEPTH, depth);

/** Large containers within a value start collapsed. */
export function startsOpen(depth: number, property: AnyProperty | undefined, value: unknown): boolean {
    return depth === 0 || !isLargeContainer(property, value);
}
