import type { FirebaseApp } from "firebase/app";
import { getFunctions, connectFunctionsEmulator, httpsCallable, type Functions } from "firebase/functions";
import { BehaviorSubject, catchError, combineLatest, firstValueFrom, from, map, of, shareReplay, startWith, switchMap } from "rxjs";
import { EMULATOR_HOSTNAME } from "../utils/app.helper";
import { appAdapter$, currentClientUser$ } from "./app.store";
import { showError, showInfo } from "./notification.store";

const FUNCTIONS_EMULATOR_PORT = 5001;

export type ManagedUser = {
    uid: string;
    email: string | null;
    displayName: string | null;
    disabled: boolean;
    role: string | null;
};

export type UserList = {
    users: ManagedUser[];
    hasMore: boolean;
};

const emulatedFunctions = new WeakSet<Functions>();
const reload = new BehaviorSubject<void>(undefined);

function connect(app: FirebaseApp, isEmulated: boolean): Functions {
    const functions = getFunctions(app);
    if (isEmulated && !emulatedFunctions.has(functions)) {
        connectFunctionsEmulator(functions, EMULATOR_HOSTNAME, FUNCTIONS_EMULATOR_PORT);
        emulatedFunctions.add(functions);
    }
    return functions;
}

const functions$ = combineLatest([appAdapter$, currentClientUser$]).pipe(
    map(([adapter, user]) => adapter.app && user ? connect(adapter.app, adapter.authEmulated) : null),
    shareReplay({ bufferSize: 1, refCount: true }),
);

async function listUsers(functions: Functions): Promise<UserList> {
    const { data } = await httpsCallable<void, UserList>(functions, 'listUsers')();
    return data;
}

/** null while loading or without login */
export const userList$ = combineLatest([functions$, reload]).pipe(
    switchMap(([functions]) => functions
        ? from(listUsers(functions)).pipe(
            startWith(null),
            catchError((error) => {
                showError(`Could not load the users: ${error.message}`, 10);
                return of({ users: [], hasMore: false } as UserList);
            }))
        : of(null)),
    shareReplay({ bufferSize: 1, refCount: true }),
);

export async function setUserRole(uid: string, role: string | null): Promise<void> {
    try {
        const functions = await firstValueFrom(functions$);
        await httpsCallable(functions!, 'setUserRole')({ uid, role });
        showInfo('Role saved. It applies after the next login of the user, or within an hour.');
    } catch (error: any) {
        showError(`Could not set the role: ${error.message}`, 10);
    } finally {
        reload.next();
    }
}
