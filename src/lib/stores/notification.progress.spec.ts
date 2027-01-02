import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCurrentValue } from '../utils/rx.helper';
import { messageStack, showInfo, showProgress } from './notification.store';

const texts = () => getCurrentValue(messageStack.messages$).map((m) => m.message);

describe('showProgress()', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        while (messageStack.pop()) { /* empty the shared stack */ }
    });

    afterEach(() => vi.useRealTimers());

    it('shows the label as long as the task runs, whatever the timers of other messages', async () => {
        let finish: (value: string) => void;
        showInfo('before');

        const result = showProgress('working', () => new Promise<string>((resolve) => finish = resolve));
        vi.advanceTimersByTime(60_000);

        expect(texts()).toEqual(['working']);
        finish!('done');
        await expect(result).resolves.toBe('done');
        expect(texts()).toEqual([]);
    });

    it('removes the label when the task fails', async () => {
        await expect(showProgress('working', async () => { throw new Error('offline'); })).rejects.toThrow('offline');

        expect(texts()).toEqual([]);
    });
});
