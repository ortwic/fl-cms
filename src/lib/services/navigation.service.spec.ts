import { describe, it, expect, vi } from 'vitest';
import { NavigationService, pageMenu$, setPageMenu, type NavigationState, type PageMenu } from './navigation.service';

vi.mock('@keenmate/svelte-spa-router', () => ({ push: vi.fn() }));
vi.mock('../stores/media.store', () => ({ toggleTheme: () => {} }));

const settingsMenu: PageMenu = { primary: 'index', secondary: ['media'] };

function menu(state: Partial<NavigationState> & { validConfig?: boolean } = {}) {
    const { validConfig = true, ...rest } = state;
    const navigation = new NavigationService({
        menu: settingsMenu,
        colorScheme: 'dark',
        authentication: { validConfig, authEmulated: false, signIn: vi.fn(), signOut: vi.fn() },
        isLoggedIn: true,
        ...rest,
    });
    return [navigation.primary, ...navigation.secondary].map((item) => item.label);
}

describe('NavigationService', () => {
    it('offers what the page declares, with theme first and sign out last', () => {
        expect(menu()).toEqual(['Index', 'Light theme', 'Media', 'Sign out']);
    });

    it('offers to sign in first', () => {
        expect(menu({ isLoggedIn: false })).toEqual(['Sign in with Google', 'Light theme', 'Media', 'Index']);
    });

    it('leads to the settings without a project', () => {
        const indexMenu: PageMenu = { primary: 'index', secondary: ['settings', 'media'] };

        expect(menu({ menu: indexMenu, validConfig: false, isLoggedIn: false })).toEqual(['Settings', 'Light theme']);
    });

    it('tells that no project is selected, if the page cannot lead to the settings', () => {
        const navigation = new NavigationService({
            menu: settingsMenu, colorScheme: 'dark', authentication: undefined, isLoggedIn: false,
        });

        expect(navigation.primary.label).toBe('No project selected');
        expect(navigation.primary.select).toBeUndefined();
    });

    it('keeps the menu of the next page when the previous one cleans up', () => {
        const next: PageMenu = { primary: 'index', secondary: [] };
        const cleanUp = setPageMenu(settingsMenu);
        const cleanUpNext = setPageMenu(next);
        let current: PageMenu | undefined;
        pageMenu$.subscribe((menu) => current = menu);

        cleanUp();
        expect(current).toBe(next);

        cleanUpNext();
        expect(current).not.toBe(next);
    });
});
