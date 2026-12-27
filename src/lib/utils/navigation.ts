import { push } from '@keenmate/svelte-spa-router';

// only known while the app keeps running, after a reload or from a bookmark there may be no page to go back to
let openedFromApp = false;

export function rememberSettingsOpened() {
    openedFromApp = true;
}

/** Leaves the settings: back in the history if they were opened within the app, else to the return url. */
export function leaveSettings(returnUrl: string) {
    if (openedFromApp) {
        openedFromApp = false;
        history.back();
    } else {
        push(returnUrl);
    }
}
