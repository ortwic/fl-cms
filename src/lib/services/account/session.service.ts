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

        /** Signs in to the current project, the account is signed in on the settings page. */
        signIn: () => project.signIn(),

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
        },
    })),
);
