import { firstValueFrom, map, of, shareReplay, Observable } from "rxjs";
import type { Collection } from "../../models/schema.type";
import { sortPropertiesByOrder } from "../../utils/content.helper";
import type { DocumentStore } from "./document.service";

export class SchemaStore {
    readonly collections$: Observable<Collection[]>;

    constructor(private store: DocumentStore<Collection>) {
        this.collections$ = this.store.documents$.pipe(
            map((documents) => this.flatNestedCollections(documents)),
            shareReplay({ bufferSize: 1, refCount: true }),
        );
    }

    private flatNestedCollections(documents: Collection[]) {
        function extend(document: Collection, parent?: Collection): Collection[] {
            if (document.subcollections) {
                const pathSegments = Object.freeze(parent?.pathSegments 
                    ? [...parent.pathSegments, document.id] 
                    : [document.id]);
                const path = pathSegments.join('/');
                const extended: Collection = { ...document, path, parent, pathSegments };
                const childs = document.subcollections.flatMap(c => extend(c, extended));
                return [extended, ...childs];
            }
            return [document];
        }

        const model = documents
            .flatMap(c => extend(c))
            .toSorted((a, b) => a.path.localeCompare(b.path))
            .map(withSortedProperties);
        return model;
    }

    async getCollectionAsync(path?: string): Promise<Collection | null> {
        return await firstValueFrom(this.getCollectionFromFullPath(path));
    }

    /**
     * get collection by full path
     * @param path the full path including documentIds
     * @returns the collection or corelated subcollection
     */
    getCollectionFromFullPath(path?: string): Observable<Collection | null> {
        if (path) {
            const evenOnly = <T>(_: T, i: number) => i % 2 === 0;
            const schemaPath = path.split('/').filter(evenOnly);
            return this.getCollectionFromSchemaPath(...schemaPath);
        }
        return of(null);
    }

    /**
     * get collection by schema path
     * @param path the schema path without documentIds
     * @returns the collection or corelated subcollection
     */
    getCollectionFromSchemaPath(...schemaPathSegments: string[]): Observable<Collection | null> {
        function lastNode(document: Collection | null, segments: string[]): Collection | null {
            const id = segments.shift();
            if (id && document?.subcollections) {
                const node = document.subcollections.find(c => c.id === id) ?? null;
                return segments.length ? lastNode(node, segments) : node;
            }
            return document;
        }

        return this.store.getDocument(schemaPathSegments.shift())
            // pass copy of array, otherwise oberservable would fire multiple times
            .pipe(map(d => withSortedProperties(lastNode(d, [...schemaPathSegments]))));
    }

    async createCollections(path: string, mergeDoc = true): Promise<void> {
        function createTree(segments: string[], parentIds: string[]): Collection {
            const id = segments.shift()!;
            const subcollections = segments.length > 0 ? [createTree(segments, [...parentIds, id])] : [];
            return {
                id,
                name: id,
                path: [...parentIds, id].join('/'),
                subcollections
            };
        }

        if (path) {
            const segments = path.toLowerCase().split('/').filter(Boolean);
            const existing = await firstValueFrom(this.store.getDocument(segments[0]));
            const newDoc = createTree(segments, []);
            const document = existing && mergeDoc ? mergeTree(existing, newDoc) : newDoc;
            await this.store.setDocument(document, mergeDoc);
        }
    }

    /**
     * Replaces the properties of the collection at `target.path` with `target.properties`.
     * Properties missing in `target.properties` are removed.
     */
    async updateProperties(target: Collection): Promise<void> {
        if (!target.path?.trim()) {
            throw new Error('document has no path');
        }

        const setProperties = (node: Collection | undefined): void => {
            if (node) {
                const id = segments.shift();
                if (!segments.length && target.id === id) {
                    node.properties = target.properties;
                    assignTitleProperty(node);
                } else if (node.subcollections) {
                    const sub = node.subcollections.find(c => c.id === segments[0]);
                    setProperties(sub);
                }
                if (!node.parent) {
                    // firebase doesn't like undefined values
                    delete node.parent;
                }
            }
        };

        const segments = target.path.split('/');
        const root = await firstValueFrom(this.getCollectionFromSchemaPath(segments[0]));
        if (root) {
            setProperties(root);
            await this.store.setDocument(root, false);
        }
    }

    async removeCollections(path: string): Promise<void> {
        const segments = path.split('/');
        const removeSubcollection = (document: Collection): boolean => {
            if (document.subcollections) {
                const id = segments.shift();
                const index = document.subcollections.findIndex(c => c.id === id);
                if (index > -1) {
                    if (segments.length) {
                        return removeSubcollection(document.subcollections[index]);
                    } 
                    document.subcollections.splice(index, 1);
                    return true;                    
                }
            }
            return false;
        };

        if (segments.length > 1) {
            const root = await firstValueFrom(this.getCollectionFromSchemaPath(segments.shift()!));
            if(root && removeSubcollection(root)) {
                await this.store.setDocument(root, false);
            }
        } else if (segments.length) {
            await this.store.removeDocuments(segments[0]);
        }
    }
}

const TYPICAL_TITLE_PROPERTIES = ['title', 'name', 'label'];

// a title property which still is a text stays, it may have been chosen by hand
function assignTitleProperty(collection: Collection): void {
    const properties = (collection.properties ?? {}) as Record<string, { dataType?: string }>;
    const isText = (key: string) => properties[key]?.dataType === 'string';
    const current = collection.titleProperty as string | undefined;
    const titleProperty = current && isText(current) ? current : TYPICAL_TITLE_PROPERTIES.find(isText);

    // firebase doesn't like undefined values
    if (titleProperty) {
        (collection as { titleProperty?: string }).titleProperty = titleProperty;
    } else {
        delete collection.titleProperty;
    }
}

// Firestore does not keep the key order of maps: restore the sequence of the properties from their `order`
function withSortedProperties<T extends Collection | null>(collection: T): T {
    return collection?.properties ? { ...collection, properties: sortPropertiesByOrder(collection.properties) } : collection;
}

// like deepmerge, but subcollections are matched by id instead of being appended
function mergeTree(target: Collection, source: Collection): Collection {
    const subcollections = [...(target.subcollections ?? [])];
    for (const child of source.subcollections ?? []) {
        const index = subcollections.findIndex((c) => c.id === child.id);
        if (index > -1) {
            subcollections[index] = mergeTree(subcollections[index], child);
        } else {
            subcollections.push(child);
        }
    }
    return { ...target, ...source, subcollections };
}
