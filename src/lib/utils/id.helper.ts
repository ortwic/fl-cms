const EPOCH = Date.UTC(2020, 0, 1);

/**
 * Short, not random id that sorts by creation time:
 * milliseconds since 2020-01-01 in base 36 (8 characters until the year 2109).
 */
export function createChronologicalId(date = new Date()): string {
    return (date.getTime() - EPOCH).toString(36);
}
