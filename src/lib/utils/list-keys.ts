import objectHash from 'object-hash';
import { toPlainValue } from './firestore-values';

interface KeyedContent {
    key: number;
    hash: string;
}

const equals = (hash: string) => ((entry: KeyedContent) => entry?.hash === hash);

export interface KeyedItem<T> {
    key: number;
    item: T;
}

export function createListKeys() {
    let previousEntries: KeyedContent[] = [];
    let nextUnusedKey = 0;

    return <T>(items: T[]): KeyedItem<T>[] => {
        const hashes = items.map((item) => objectHash(item ?? null, { replacer: toPlainValue }));
        const unassignedEntries = new Set(previousEntries);
        const assignmentsByPosition: (KeyedContent | undefined)[] = [];

        const assignEntry = (i: number, previousEntry: KeyedContent | undefined) => {
            if (
                !assignmentsByPosition[i] &&
                previousEntry &&
                unassignedEntries.delete(previousEntry)
            ) {
                assignmentsByPosition[i] = previousEntry;
            }
        };

        // Three passes, as a safer match must not lose its entry to a weaker one:
        // same content at the same position (equal items do not swap their keys),
        // then same content elsewhere (moved), then same position (edited).
        hashes.forEach((hash, i) => 
            assignEntry(i, equals(hash)(previousEntries[i]) ? previousEntries[i] : undefined)
        );
        
        hashes.forEach((hash, i) =>
            assignEntry(i, [...unassignedEntries].find(equals(hash)))
        );

        hashes.forEach((_, i) => 
            assignEntry(i, previousEntries[i])
        );

        previousEntries = hashes.map((hash, i) => ({
            key: assignmentsByPosition[i]?.key ?? nextUnusedKey++,
            hash
        }));

        return items.map((item, i) => ({
            key: previousEntries[i].key,
            item
        }));
    };
}
