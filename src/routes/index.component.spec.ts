import { vi, describe, it, expect, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/svelte';
import { of } from 'rxjs';

const createCollections = vi.hoisted(() => vi.fn());
const removeCollections = vi.hoisted(() => vi.fn());

vi.mock('../lib/stores/app.store', () => ({ currentClientUser$: of({ uid: 'u' }) }));
vi.mock('../lib/services/project/firestore.helper', () => ({
    createSchemaStore: () => of({ collections$: of([{ id: 'pages', path: 'pages', name: 'pages' }]), createCollections, removeCollections }),
}));
vi.mock('../lib/stores/notification.store', () => ({ showError: vi.fn(), showWarn: vi.fn() }));

import Index from './Index.svelte';
import { showError } from '../lib/stores/notification.store';
import { renderRune } from '../tests/render';

describe('Index: add collection', () => {
    beforeEach(() => {
        // jsdom has no dialog support
        HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
        HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
        createCollections.mockReset();
        vi.mocked(showError).mockClear();
    });

    async function enterName(name: string) {
        const input = screen.getByPlaceholderText('New collection') as HTMLInputElement;
        await fireEvent.input(input, { target: { value: name } });
        await fireEvent.keyDown(input, { key: 'Enter' });
    }

    it('creates the collection', async () => {
        createCollections.mockResolvedValue(undefined);
        renderRune(Index as any, {});

        await enterName('posts');

        await waitFor(() => expect(createCollections).toHaveBeenCalledWith('posts'));
        expect(showError).not.toHaveBeenCalled();
    });

    it('shows an error message when creating the collection fails', async () => {
        createCollections.mockRejectedValue(new Error('Missing or insufficient permissions.'));
        renderRune(Index as any, {});

        await enterName('posts');

        await waitFor(() => expect(showError).toHaveBeenCalledWith('Missing or insufficient permissions.'));
    });

    it('shows an error message when removing a collection fails', async () => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        removeCollections.mockRejectedValue(new Error('Missing or insufficient permissions.'));
        renderRune(Index as any, {});

        await fireEvent.click(screen.getByTitle('delete pages'));

        await waitFor(() => expect(showError).toHaveBeenCalledWith('Missing or insufficient permissions.'));
    });
});
