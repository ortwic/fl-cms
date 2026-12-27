import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { renderRune } from '../../../tests/render';
import Header from './Header.svelte';

const router = vi.hoisted(() => ({ path: '/settings', push: vi.fn() }));

vi.mock('@keenmate/svelte-spa-router', () => ({
    location: () => router.path,
    push: router.push,
}));
vi.mock('../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { appAdapter$: of({ validConfig: true }), currentClientUser$: of(null) };
});

vi.mock('../../stores/media.store', async () => {
    const { of } = await import('rxjs');
    return { colorScheme: of('dark'), toggleTheme: () => {} };
});

describe('Header back from the settings', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
        router.path = '/settings';
        router.push.mockClear();
        vi.restoreAllMocks();
        vi.spyOn(history, 'back').mockImplementation(() => {});
    });

    it('goes back in the history', async () => {
        vi.spyOn(history, 'length', 'get').mockReturnValue(2);
        renderRune(Header as any, {});

        await fireEvent.click(screen.getByRole('button', { name: 'Back' }));

        expect(history.back).toHaveBeenCalledOnce();
        expect(router.push).not.toHaveBeenCalled();
    });

    it('leads to the index without a history', async () => {
        vi.spyOn(history, 'length', 'get').mockReturnValue(1);
        renderRune(Header as any, {});

        await fireEvent.click(screen.getByRole('button', { name: 'Back' }));

        expect(router.push).toHaveBeenCalledWith('/');
        expect(history.back).not.toHaveBeenCalled();
    });
});
