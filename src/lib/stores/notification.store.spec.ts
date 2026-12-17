import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCurrentValue } from '../utils/rx.helper';
import { createMessageStack, messageStack, showError, showInfo, showWarn } from './notification.store';

const info = (message: string) => ({ message, type: 'info' as const });
const texts = (stack = messageStack) => getCurrentValue(stack.messages$).map((m) => m.message);

describe('createMessageStack()', () => {
    it('puts the newest message first', () => {
        const stack = createMessageStack();

        stack.push(info('a'));
        stack.push(info('b'));

        expect(texts(stack)).toEqual(['b', 'a']);
    });

    it('pops the oldest message (the last in the list) and returns it', () => {
        const stack = createMessageStack();
        stack.push(info('a'));
        stack.push(info('b'));

        expect(stack.pop()).toEqual(info('a'));
        expect(texts(stack)).toEqual(['b']);
    });

    it('returns null and keeps the list when there is nothing to pop', () => {
        const stack = createMessageStack();

        expect(stack.pop()).toBeNull();
        expect(texts(stack)).toEqual([]);
    });
});

describe('showInfo() / showWarn() / showError()', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        while (messageStack.pop()) { /* empty the shared stack */ }
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('shows a message with its type', () => {
        showInfo('i');
        showWarn('w');
        showError('e');

        expect(getCurrentValue(messageStack.messages$)).toEqual([
            { message: 'e', type: 'error' },
            { message: 'w', type: 'warn' },
            { message: 'i', type: 'info' },
        ]);
    });

    it('logs errors to the console', () => {
        showError('broken');

        expect(console.error).toHaveBeenCalledWith('broken');
    });

    it('does not show the same text twice while it is visible', () => {
        showInfo('same');
        showWarn('same');
        showInfo('same');

        expect(texts()).toEqual(['same']);
    });

    it('removes the message after the default 5 seconds', () => {
        showInfo('gone');

        vi.advanceTimersByTime(4999);
        expect(texts()).toEqual(['gone']);

        vi.advanceTimersByTime(1);
        expect(texts()).toEqual([]);
    });

    it('removes the message after a given timeout', () => {
        showInfo('gone', 10);

        vi.advanceTimersByTime(9999);
        expect(texts()).toEqual(['gone']);

        vi.advanceTimersByTime(1);
        expect(texts()).toEqual([]);
    });

    it('keeps the message for good when the timeout is 0', () => {
        showInfo('stays', 0);

        vi.advanceTimersByTime(60_000);

        expect(texts()).toEqual(['stays']);
    });

    it('may show the text again once it was removed', () => {
        showInfo('again');
        vi.advanceTimersByTime(5000);

        showInfo('again');

        expect(texts()).toEqual(['again']);
    });
});
