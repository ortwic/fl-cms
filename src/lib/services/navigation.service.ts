import { push } from "@keenmate/svelte-spa-router";
import { BehaviorSubject } from "rxjs";
import { EMULATOR_HOSTNAME } from "../utils/app.helper";
import { toggleTheme, type ColorScheme } from "../stores/media.store";
import { showError } from "../stores/notification.store";

/** Returned by an action after which the menu stays open. */
export const KEEP_OPEN = 'keep-open';

export type NavigationItem = {
    label: string;
    icon: string;
    /** Missing if the step is not possible */
    select?: () => void | typeof KEEP_OPEN;
};

// the order of the pool is the order in the menu
const POOL = ['settings', 'media', 'index', 'back'] as const;

export type ActionId = typeof POOL[number];

/** What a page offers beside theme and sign in, which are part of every menu. */
export type PageMenu = {
    primary: ActionId;
    secondary: ActionId[];
};

const DEFAULT_MENU: PageMenu = { primary: 'index', secondary: ['settings', 'media'] };
const pageMenu = new BehaviorSubject<PageMenu>(DEFAULT_MENU);

export const pageMenu$ = pageMenu.asObservable();

/** @returns the cleanup, which keeps a menu set by another page in the meantime */
export function setPageMenu(menu: PageMenu): () => void {
    pageMenu.next(menu);
    return () => {
        if (pageMenu.value === menu) {
            pageMenu.next(DEFAULT_MENU);
        }
    };
}

/** What the menu needs to know about the sign in, implemented by the session service. */
type Authentication = {
    readonly validConfig: boolean;
    readonly authEmulated: boolean;
    readonly hasAccount?: boolean;
    signIn(): Promise<void>;
    signOut(): Promise<void>;
};

export type NavigationState = {
    menu: PageMenu;
    colorScheme: ColorScheme;
    authentication: Authentication | undefined;
    isLoggedIn: boolean;
};

export class NavigationService {
    constructor(private state: NavigationState) {}

    /** The most likely next step */
    get primary(): NavigationItem {
        if (!this.isConfigured) {
            return this.offers('settings')
                ? this.action('settings')
                : { label: 'No project selected', icon: 'bx-block' };
        }
        return this.state.isLoggedIn ? this.action(this.state.menu.primary) : this.signIn();
    }

    get secondary(): NavigationItem[] {
        const { isLoggedIn, authentication } = this.state;
        // without a project only the settings lead somewhere, and they are the primary step then
        const actions = this.isConfigured
            ? POOL.filter(id => this.offers(id) && !(isLoggedIn && id === this.state.menu.primary))
            : [];
        const signOut = isLoggedIn || authentication?.hasAccount ? [this.signOut()] : [];

        return [this.theme(), ...actions.map(id => this.action(id)), ...signOut];
    }

    private get isConfigured(): boolean {
        return !!this.state.authentication?.validConfig;
    }

    private offers(id: ActionId): boolean {
        const { primary, secondary } = this.state.menu;
        return id === primary || secondary.includes(id);
    }

    private action(id: ActionId): NavigationItem {
        switch (id) {
            case 'settings':
                return { label: 'Settings', icon: 'bx-cog', select: () => void push('/settings') };
            case 'media':
                return { label: 'Media', icon: 'bx-folder-open', select: () => void push('/media') };
            case 'index':
                return { label: 'Index', icon: 'bxs-grid', select: () => void push('/') };
            case 'back':
                return { label: 'Back', icon: 'bx-arrow-back', select: () => this.goBack() };
        }
    }

    private theme(): NavigationItem {
        const isLight = this.state.colorScheme === 'light';
        return {
            label: isLight ? 'Dark theme' : 'Light theme',
            icon: isLight ? 'bx-moon' : 'bx-sun',
            select: () => {
                toggleTheme();
                return KEEP_OPEN;
            },
        };
    }

    private signIn(): NavigationItem {
        const { authentication } = this.state;
        return {
            label: authentication?.authEmulated ? `Sign in ${EMULATOR_HOSTNAME}` : 'Sign in with Google',
            icon: 'bx-log-in',
            select: () => void this.safeExec(() => authentication!.signIn()),
        };
    }

    private signOut(): NavigationItem {
        const { authentication } = this.state;
        return { label: 'Sign out', icon: 'bx-log-out', select: () => void this.safeExec(() => authentication!.signOut()) };
    }

    private goBack() {
        if (history.length > 1) {
            history.back();
        } else {
            push('/');
        }
    }

    private async safeExec(action: () => Promise<void>) {
        try {
            await action();
        } catch (error) {
            showError(`${error}`);
        }
    }
}
