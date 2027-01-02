import { push } from '@keenmate/svelte-spa-router';
import { catchError, combineLatest, map, of, startWith } from 'rxjs';
import { appAdapter$ } from '../../stores/app.store';
import { accountUser$, signOutAccount } from './account.service';
import { googleAccountService } from './google-account.service';

const account$ = accountUser$.pipe(startWith(null), catchError(() => of(null)));

/** The sign in of the user as one: the account of LighterCMS and the current project. */
export const session$ = combineLatest([appAdapter$, account$]).pipe(
    map(([project, account]) => ({
        validConfig: project.validConfig,
        authEmulated: project.authEmulated,
        hasAccount: !!account,

        /** Signs in to the account first, its settings tell the project. An emulator works without an account. */
        async signIn(): Promise<void> {
            const emulatorOnly = project.authEmulated && !account;
            if (!emulatorOnly && !account) {
                await googleAccountService.signInToAccount();
            }
            if (await (emulatorOnly ? project.signIn() : googleAccountService.signInToProject())) {
                void push('/');
            }
        },

        async signOut(): Promise<void> {
            try {
                // without a selected project there is nothing to sign out of
                if (project.validConfig) {
                    await project.signOut();
                }
            } finally {
                if (account) {
                    googleAccountService.reset();
                    await signOutAccount();
                }
            }
            void push('/settings');
        },
    })),
);
