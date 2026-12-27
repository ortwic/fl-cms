import { push } from '@keenmate/svelte-spa-router';

export function leaveSettings(returnUrl: string) {
    if (history.length) {
        history.back();
    } else {
        push(returnUrl);
    }
}
