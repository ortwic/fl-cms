/** Wraps an event handler so that the default action of the event is suppressed. */
export function preventDefault<E extends Event>(handler: (event: E) => void): (event: E) => void {
    return (event) => {
        event.preventDefault();
        handler(event);
    };
}

/**
 * Focuses a field of a dialog once the dialog is fully shown. Unlike `autofocus` it waits for the end of the
 * opening transition and does not scroll.
 */
export function focusWhenDialogShown(node: HTMLElement) {
    const dialog = node.closest('dialog');
    const focus = (event: TransitionEvent) => {
        // the transitions of the content bubble up to the dialog, too
        if (event.target === dialog && event.propertyName === 'transform') {
            node.focus({ preventScroll: true });
            dialog?.removeEventListener('transitionend', focus);
        }
    };
    dialog?.addEventListener('transitionend', focus);
    return { destroy: () => dialog?.removeEventListener('transitionend', focus) };
}
