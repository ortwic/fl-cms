import { vi } from 'vitest';

/** Browser APIs which jsdom lacks, but Svelte transitions and bindings rely on. */
export function stubDomApis() {
    vi.stubGlobal('ResizeObserver', class {
        observe() {}
        unobserve() {}
        disconnect() {}
    });
    vi.stubGlobal('IntersectionObserver', class {
        observe() {}
        unobserve() {}
        disconnect() {}
    });
    // jsdom does not implement the dialog methods
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
    // desktop landscape, light scheme
    window.matchMedia ??= ((query: string) => ({
        matches: query.includes('landscape'),
        media: query,
        addEventListener() {},
        removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
    Element.prototype.animate = () => ({ cancel() {}, finished: Promise.resolve() }) as unknown as Animation;
    Element.prototype.getAnimations = () => [];
}
