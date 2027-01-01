import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { renderRune } from '../../../tests/render';
import Header from './Header.svelte';
import { setPageMenu } from '../../services/navigation.service';

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('@keenmate/svelte-spa-router', () => ({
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
