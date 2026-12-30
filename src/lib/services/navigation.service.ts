import { push } from "@keenmate/svelte-spa-router";
import { EMULATOR_HOSTNAME } from "../utils/app.helper";
import { toggleTheme, type ColorScheme } from "../stores/media.store";
import { showError } from "../stores/notification.store";
import { googleAccountService } from "./account/google-account.service";

export type NavigationItem = {
    label: string;
    icon: string;
    isVisible: boolean;
    isPrimary: boolean;
    isToggle?: boolean;
    select: () => void;
};

type Authentication = {
    readonly validConfig: boolean;
    readonly authEmulated: boolean;
    signIn(): Promise<void>;
    signOut(): Promise<void>;
};

export type NavigationState = {
    path: string;
    colorScheme: ColorScheme;
    authentication: Authentication | undefined;
    isLoggedIn: boolean;
};

export class NavigationService {
    private readonly items: NavigationItem[];

    constructor(private state: NavigationState) {
        this.items = this.createItems().filter(item => item.isVisible);
    }

    /** The most likely next step */
    get primary(): NavigationItem | undefined {
        return this.items.find(item => item.isPrimary);
    }

    get secondary(): NavigationItem[] {
        return this.items.filter(item => item !== this.primary);
    }

    private createItems(): NavigationItem[] {
        const { path, colorScheme, authentication, isLoggedIn } = this.state;
        const section = path.split('/').filter(Boolean).at(0);
        const isMain = !section || section === 'page';
        const isSettings = section === 'settings';
        const isMedia = section === 'media';
        const isConfigured = !!authentication?.validConfig;

        // TODO those flags isVisible, isPrimary, isToggle are a bit confusing. Is there a smarter way to organize those cases?
        // Like theme will be never primary and always be visible and the only toggle. 
        // It might be a better approach if routes can setup the primary actions and childrens for navigation from a pool of routes
        // beside defaults like theme and settings. So no detection for the current page is needed then either.
        return [
            {
                label: colorScheme === 'light' ? 'Dark theme' : 'Light theme',
                icon: colorScheme === 'light' ? 'bx-moon' : 'bx-sun',
                isVisible: true,
                isPrimary: false,
                isToggle: true,
                select: toggleTheme,
            },
            {
                label: 'Settings',
                icon: 'bx-cog',
                isVisible: !isSettings,
                isPrimary: !isConfigured || (isLoggedIn && isMain),
                select: () => push('/settings'),
            },
            {
                label: 'Media',
                icon: 'bx-folder-open',
                isVisible: isConfigured && !isMedia,
                isPrimary: false,
                select: () => push('/media'),
            },
            {
                label: 'Index',
                icon: 'bxs-grid',
                isVisible: isConfigured && !isMain && !isSettings,
                isPrimary: isLoggedIn,
                select: () => push('/'),
            },
            {
                label: 'Back',
                icon: 'bx-arrow-back',
                isVisible: isConfigured && isSettings,
                isPrimary: isLoggedIn,
                select: () => this.goBack(),
            },
            {
                label: authentication?.authEmulated ? `Login ${EMULATOR_HOSTNAME}` : 'Login with Google',
                icon: 'bx-log-in',
                isVisible: isConfigured && !isLoggedIn,
                isPrimary: true,
                // TODO which sign in? Always sign in for the project?
                select: () => this.safeExec(() => authentication!.signIn()),
            },
            {
                label: 'Logout',
                icon: 'bx-log-out',
                isVisible: isLoggedIn,
                isPrimary: false,
                select: () => {
                    // TODO which sign out is the proper one?
                    try {
                        googleAccountService.signOut();
                    } catch {
                        this.safeExec(() => authentication!.signOut());
                    }
                },
            },
        ];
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
