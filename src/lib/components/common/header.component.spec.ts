import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { renderRune } from '../../../tests/render';
import Header from './Header.svelte';

const router = vi.hoisted(() => ({ path: '/page/a', query: '', push: vi.fn() }));

vi.mock('@keenmate/svelte-spa-router', () => ({
    link: () => {},
    location: () => router.path,
    querystring: () => router.query,
    push: router.push,
}));
vi.mock('../../stores/settings.store', async () => {
    const { of } = await import('rxjs');
    return { settingsStore: { settings$: of({ selectedProjectId: 'p' }) } };
});

async function click(role: 'link' | 'button', name: string) {
    await fireEvent.click(screen.getByRole(role, { name }));
}

function showSettings() {
    document.body.innerHTML = '';
    router.path = '/settings';
    router.query = 'return=/page/a';
    renderRune(Header as any, {});
}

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
        router.path = '/page/a';
        router.query = '';
        router.push.mockClear();
        vi.spyOn(history, 'back').mockImplementation(() => {});
    });

    it('goes back in the history when the settings were opened in the app', async () => {
        renderRune(Header as any, {});
        await click('link', 'Settings');
        showSettings();

        await click('button', 'Back');

        expect(history.back).toHaveBeenCalledOnce();
        expect(router.push).not.toHaveBeenCalled();
    });

    it('uses the return url when the settings are the first page', async () => {
        showSettings();

        await click('button', 'Back');

        expect(router.push).toHaveBeenCalledWith('/page/a');
        expect(history.back).not.toHaveBeenCalled();
    });
});
