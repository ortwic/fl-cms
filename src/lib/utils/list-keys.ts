import objectHash from 'object-hash';

interface Entry {
    key: number;
    content: string;
}

export interface KeyedItem<T> {
    key: number;
    item: T;
}

/**
 * Keys for the items of one list. They exist only in the UI, the data needs no id.
 * The list comes back from the store as new values, so every call assigns the keys of the previous call again:
 * unchanged content keeps its key, also at another position, changed content takes over the key of its position.
 */
export function createListKeys() {
    let previous: Entry[] = [];
    let nextKey = 0;

    return <T>(items: T[]): KeyedItem<T>[] => {
        // independent of the order of the fields, the store does not preserve it
        const contents = items.map((item) => objectHash(item ?? null));
        const free = new Set(previous);
        const found: (Entry | undefined)[] = [];
        const claim = (position: number, entry: Entry | undefined) => {
            if (!found[position] && entry && free.delete(entry)) {
                found[position] = entry;
            }
        };

        // unchanged at its position first, so that equal items do not swap their keys
        contents.forEach((content, i) => claim(i, previous[i]?.content === content ? previous[i] : undefined));
        contents.forEach((content, i) => claim(i, [...free].find((entry) => entry.content === content)));
        contents.forEach((_, i) => claim(i, previous[i]));

        previous = contents.map((content, i) => ({ key: found[i]?.key ?? nextKey++, content }));
        return items.map((item, i) => ({ key: previous[i].key, item }));
    };
}
