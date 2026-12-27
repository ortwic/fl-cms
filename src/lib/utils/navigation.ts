import { push } from '@keenmate/svelte-spa-router';

// only known while the app keeps running, after a reload or from a bookmark there may be no page to go back to
let isOpenedFromApp = false;

export function rememberSettingsOpened() {
    isOpenedFromApp = true;
}

/** Leaves the settings: back in the history if they were opened within the app, else to the return url. */
export function leaveSettings(returnUrl: string) {
    if (isOpenedFromApp) {
        isOpenedFromApp = false;
        history.back();
    } else {
        push(returnUrl);
    }
}
