import { Timestamp } from 'firebase/firestore';
import { catchError, combineLatest, map, Observable, of, shareReplay, startWith, switchMap } from 'rxjs';
import { appAdapter$ } from '../../stores/app.store';
import { DocumentStore } from './document.service';
import { SchemaStore } from './schema.service';
import { showError } from '../../stores/notification.store';
import { readDocumentTitle } from '../../utils/content.helper';
import type { Collection, Entity } from '../../models/schema.type';

export const SCHEMA_DEFAULT_NAME = '__schema';

export const currentFirestore$ = appAdapter$.pipe(
    map((app) => app.getFirestore()),
    shareReplay({ bufferSize: 1, refCount: true }),
);

export function createSchemaStore(name = SCHEMA_DEFAULT_NAME): Observable<SchemaStore> {
    return currentFirestore$.pipe(
        map((store) => new SchemaStore(new DocumentStore<Collection>(store, name))),
        shareReplay({ bufferSize: 1, refCount: true }),
    );
}

export function createDocumentStore<T extends Entity>(path: Observable<string | undefined> | string | undefined): Observable<DocumentStore<T>> {
    const path$ = path instanceof Observable ? path : of(path);
    return combineLatest([currentFirestore$, path$]).pipe(
        map(([store, path]) => new DocumentStore<T>(store, path))
    );
}

/** The titles of the documents in a path, at the position of their id. Empty for collections and unnamed documents. */
export function createPathTitles(path: string): Observable<string[]> {
    const schemaStore$ = createSchemaStore();
    const segments = path.split('/').filter(Boolean);

    const createTitle = (collectionPath: string, id: string) => combineLatest([
        schemaStore$.pipe(switchMap((store) => store.getCollectionFromFullPath(collectionPath))),
        createDocumentStore(collectionPath).pipe(switchMap((store) => store.getDocument(id))),
    ]).pipe(
        map(([collection, document]) => readDocumentTitle(collection?.properties, document ?? {})),
        catchError((error) => {
            showError(`Cannot read the title of "${collectionPath}/${id}": ${error.message}`);
            return of('');
        }),
        startWith(''),
    );

    const titles = segments.map((segment, index) => index % 2
        ? createTitle(segments.slice(0, index).join('/'), segment)
        : of(''));
    return titles.length ? combineLatest(titles) : of([]);
}

export function timestampToIsoDate<T>(value: T): string | T {
    if (value && typeof value === 'object' && 'seconds' in value && 'nanoseconds' in value) {
        const ts = new Timestamp(Number(value.seconds), Number(value.nanoseconds));
        return ts.toDate().toISOString();
    }
    return value;
}
