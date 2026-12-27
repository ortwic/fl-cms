import { push } from "@keenmate/svelte-spa-router";
import { EMULATOR_HOSTNAME } from "../utils/app.helper";
import { toggleTheme, type ColorScheme } from "./media.store";
import { showError } from "./notification.store";

export type NavigationItem = {
    label: string;
    icon: string;
    isVisible: boolean;
    isPrimary: boolean;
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

    constructor(private state: NavigationState, private onleave: () => void) {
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

        return [
            {
                label: colorScheme === 'light' ? 'Dark theme' : 'Light theme',
                icon: colorScheme === 'light' ? 'bx-moon' : 'bx-sun',
                isVisible: true,
                isPrimary: false,
                select: toggleTheme,
            },
            {
                label: 'Settings',
                icon: 'bx-cog',
                isVisible: !isSettings,
                isPrimary: !isConfigured || (isLoggedIn && isMain),
                select: () => this.open('/settings'),
            },
            {
                label: 'Media',
                icon: 'bx-folder-open',
                isVisible: isConfigured && !isMedia,
                isPrimary: false,
                select: () => this.open('/media'),
            },
            {
                label: 'Index',
                icon: 'bxs-grid',
                isVisible: isConfigured && !isMain && !isSettings,
                isPrimary: isLoggedIn,
                select: () => this.open('/'),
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
                select: () => this.authenticate(() => authentication!.signIn()),
            },
            {
                label: 'Logout',
                icon: 'bx-log-out',
                isVisible: isLoggedIn,
                isPrimary: false,
                select: () => this.authenticate(() => authentication!.signOut()),
            },
        ];
    }

    private open(path: string) {
        this.onleave();
        push(path);
    }

    private goBack() {
        this.onleave();
        if (history.length > 1) {
            history.back();
        } else {
            push('/');
        }
    }

    private async authenticate(action: () => Promise<void>) {
        this.onleave();
        try {
            await action();
        } catch (error) {
            showError(`${error}`);
        }
    }
}
