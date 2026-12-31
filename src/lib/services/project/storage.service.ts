import type { FirebaseStorage, StorageReference } from "firebase/storage";
import { ref, listAll, getDownloadURL, uploadBytes, deleteObject } from "firebase/storage";
import { BehaviorSubject, catchError, from, map, Observable, of, shareReplay, Subscription, switchMap } from "rxjs";
import { appAdapter$ } from "../../stores/app.store";
import type { StorageItem } from "../../models/storage.type";
import { showError } from "../../stores/notification.store";
import { isRelativeUrl } from "../../utils/string.helper";

// Subscribers share one StorageService. With refCount it is discarded after the last unsubscribe
// (like the former derived store), so that its items$ cache never outlives the view using it.
export const currentStorage$ = appAdapter$.pipe(
    map((app) => new StorageService(app.getStorage())),
    shareReplay({ bufferSize: 1, refCount: true }),
);

/** The address of a stored value: a path in the storage is resolved, without a file it is empty. */
export function resolveFileUrl$(value: string): Observable<string> {
    return isRelativeUrl(value)
        ? currentStorage$.pipe(
            switchMap((service) => service.getFileUrl(value)),
            catchError((error) => {
                showError(`Unable to load file '${value}': ${error.message}`);
                return of('');
            })
        )
        : of(value);
}

// Firebase Storage can't create empty folders
const dummyFile = { name: '.init' } as File;

function toStorageItem(ref: StorageReference | null, type: 'folder' | 'file'): StorageItem {
    return ref ? {
        type,
        name: ref.name,
        bucket: ref.bucket,
        path: ref.fullPath,
        parent: toStorageItem(ref.parent, 'folder')
    } : { } as StorageItem;
}

export class StorageService {
    private readonly itemSubject = new BehaviorSubject<StorageItem[]>([]);
    private currentFolder = '';
    private currentSub: Subscription | null = null;
    readonly items$ = this.itemSubject.asObservable();

    constructor(private storage: FirebaseStorage | null) {
    }

    /** A project without a storage bucket has no media. */
    get missingBucket(): boolean {
        return !!this.storage && !this.storage.app.options.storageBucket;
    }

    listAll(path: string): Observable<StorageItem[]> {
        const desc = <T extends StorageItem>(a: T, b: T) => b.type.localeCompare(a.type);
        if (this.storage && !this.missingBucket) {
            this.currentFolder = path;
            this.currentSub?.unsubscribe();
            
            const storage = this.storage;
            // async, because ref() throws right away without a storage bucket
            this.currentSub = from((async () => listAll(ref(storage, path)))()).pipe(
                map((result) => ([
                    ...result.prefixes.map(i => toStorageItem(i, 'folder')),
                    ...result.items
                        .filter(i => i.name !== dummyFile.name)
                        .map(i => toStorageItem(i, 'file'))
                ])),
                map((items) => items.toSorted(desc)),
                catchError((err) => {
                    showError(err.message);
                    return of([]);
                })
            ).subscribe(items => this.itemSubject.next(items));
        }
        return this.items$;
    }

    private reload() {
        return this.listAll(this.currentFolder);
    }

    async getFileUrl(path: string): Promise<string> {
        if (this.storage && path) {
            const fileRef = ref(this.storage, path);
            return await getDownloadURL(fileRef);
        }
        return "";
    }

    async createFolder(path: string, name: string) {
        if (this.storage) {
            try {
                const fileRef = ref(this.storage, `${path}/${name}/${dummyFile.name}`);
                const snapshot = await uploadBytes(fileRef, dummyFile);
                const folder: StorageItem = { 
                    name, 
                    type: 'folder',
                    path: `${path}/${name}`,
                    parent: { path, type: 'folder' } as StorageItem, 
                    bucket: snapshot.ref.bucket
                };
                this.reload();
            } catch (error: any) {
                showError(error.message);
            }
        }
    }

    async uploadFile(path: string, file: File): Promise<StorageItem | null> {
        if (this.storage) {
            try {
                const fileRef = ref(this.storage, `${path}/${file.name}`);
                const snapshot = await uploadBytes(fileRef, file);
                const item = toStorageItem(snapshot.ref, 'file');
                this.reload();
                return item;
            } catch (error: any) {
                showError(error.message);
            }
        }
        return null;
    }

    async deleteFile(path: string): Promise<void> {
        if (this.storage) {
            try {
                const fileRef = ref(this.storage, path);
                await deleteObject(fileRef);
                this.reload();
            } catch (error: any) {
                showError(error.message);
            }
        }
    }
}

