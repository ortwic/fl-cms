/** True for objects with keys (not `null`, not an array), e.g. to check what `yaml.load` returned. */
export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
