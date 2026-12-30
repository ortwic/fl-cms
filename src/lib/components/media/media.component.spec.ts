import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/svelte';
import { of } from 'rxjs';
import { stubDomApis } from '../../../tests/dom.stubs';

const deleteFile = vi.hoisted(() => vi.fn());
const items = [
    { type: 'folder', name: 'photos', bucket: 'b', path: 'photos', parent: {} },
    { type: 'file', name: 'cat.png', bucket: 'b', path: 'photos/cat.png', parent: {} },
];

vi.mock('../../stores/app.store', () => ({ currentClientUser$: of({ uid: 'u' }) }));
vi.mock('../../services/project/storage.service', () => ({
    currentStorage$: of({
        listAll: () => of(items),
        getFileUrl: async (path: string) => `https://files.example/${path}`,
        deleteFile,
    }),
}));
vi.mock('bytemd', async () => ({
    Editor: (await import('../../../tests/stubs/BytemdEditor.svelte')).default,
    Viewer: (await import('../../../tests/stubs/BytemdEditor.svelte')).default,
}));

import MediaBrowser from './MediaBrowser.svelte';
import MediaDialog from './MediaDialog.svelte';
import MarkdownEditor from '../common/ui/MarkdownEditor.svelte';
import { renderRune } from '../../../tests/render';

beforeEach(() => {
    document.body.dataset.inserted = '';
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});

describe('MediaBrowser', () => {
    it('shows the listed items after loading and hides the loader', async () => {
        renderRune(MediaBrowser as any, {});

        expect(await screen.findByText('photos')).toBeInTheDocument();
        expect(screen.getByText('cat.png')).toBeInTheDocument();
        await waitFor(() => expect(document.querySelector('#loader')).toBeNull());
    });

    it('reports the selected file with the resolved url', async () => {
        const selected = vi.fn();
        renderRune(MediaBrowser as any, { onfileselect: selected });

        await fireEvent.click(await screen.findByText('cat.png'));

        await waitFor(() => expect(selected).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://files.example/photos/cat.png' })));
    });
});

describe('MediaBrowser actions', () => {
    beforeAll(stubDomApis);

    const toggleView = () => fireEvent.click(screen.getByTitle(/Toggle to/));

    it.each(['list', 'grid'])('previews a file and can open the same one again (%s view)', async (view) => {
        renderRune(MediaBrowser as any, {});
        await screen.findByText('cat.png');
        if (view === 'grid') {
            await toggleView();
        }
        const previewButton = () => document.querySelector('i.bx-search')!.closest('button')!;
        const openDialogs = () => document.querySelectorAll('dialog[open] img');

        await fireEvent.click(previewButton());
        await waitFor(() => expect(openDialogs()).toHaveLength(1));
        await fireEvent.keyDown(openDialogs()[0].closest('dialog')!, { key: 'Escape' });
        await waitFor(() => expect(openDialogs()).toHaveLength(0));
        await fireEvent.click(previewButton());

        await waitFor(() => expect(openDialogs()).toHaveLength(1));
    });

    it.each(['list', 'grid'])('deletes a file after confirmation (%s view)', async (view) => {
        vi.spyOn(window, 'confirm').mockReturnValue(true);
        deleteFile.mockClear();
        renderRune(MediaBrowser as any, {});
        await screen.findByText('cat.png');
        if (view === 'grid') {
            await toggleView();
        }

        await fireEvent.click(document.querySelector('.content-64 i.bx-trash')!.closest('button')!);

        expect(deleteFile).toHaveBeenCalledWith('photos/cat.png');
        vi.mocked(window.confirm).mockRestore();
    });
});

describe('MarkdownEditor image selection', () => {
    it('inserts the selected image path and closes the dialog', async () => {
        renderRune(MarkdownEditor, { value: 'x', mediaPath: '' });

        await fireEvent.click(screen.getByText('insert image'));
        await fireEvent.click(await screen.findByText('cat.png'));

        await waitFor(() => expect(document.body.dataset.inserted).toBe('![image](/photos/cat.png)'));
        await waitFor(() => expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false));
    });

    it('inserts nothing when the dialog is closed without selection', async () => {
        renderRune(MarkdownEditor, { value: 'x' });

        await fireEvent.click(screen.getByText('insert image'));
        await screen.findByText('cat.png');
        await fireEvent.keyDown(document.querySelector('dialog')!, { key: 'Escape' });

        await waitFor(() => expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false));
        // lets the handler of the resolved selection run
        await new Promise((resolve) => setTimeout(resolve));
        expect(document.body.dataset.inserted).toBe('');
    });
});

describe('MediaDialog url field', () => {
    beforeAll(stubDomApis);

    const current = 'https://files.example/photos/cat.png';

    function openDialog() {
        const handlers = { onurl: vi.fn(), onremove: vi.fn(), onselect: vi.fn() };
        renderRune(MediaDialog as any, { open: true, path: 'photos', value: current, ...handlers });
        return handlers;
    }

    async function pressKeyIn(field: HTMLElement, key: string, text?: string) {
        if (text !== undefined) {
            await fireEvent.input(field, { target: { value: text } });
        }
        await fireEvent.keyUp(field, { key });
    }

    it('takes over the edited url on Enter without removing the image', async () => {
        const { onurl, onremove } = openDialog();

        await pressKeyIn(screen.getByTitle('Image URL'), 'Enter', ' https://files.example/dog.png\n');

        expect(onurl).toHaveBeenCalledWith('https://files.example/dog.png');
        expect(onremove).not.toHaveBeenCalled();
    });

    it('does nothing on Enter while the url is unchanged', async () => {
        const { onurl, onremove } = openDialog();

        await pressKeyIn(screen.getByTitle('Image URL'), 'Enter');

        expect(onurl).not.toHaveBeenCalled();
        expect(onremove).not.toHaveBeenCalled();
    });

    it('does nothing on Enter while the url is empty', async () => {
        const { onurl, onremove } = openDialog();

        await pressKeyIn(screen.getByTitle('Image URL'), 'Enter', '  ');

        expect(onurl).not.toHaveBeenCalled();
        expect(onremove).not.toHaveBeenCalled();
    });

    it('ignores other keys', async () => {
        const { onurl } = openDialog();

        await pressKeyIn(screen.getByTitle('Image URL'), 'a', 'https://files.example/dog.png');

        expect(onurl).not.toHaveBeenCalled();
    });

    it('removes the image only with the remove button', async () => {
        const { onremove } = openDialog();

        await fireEvent.click(screen.getByTitle('Remove'));

        expect(onremove).toHaveBeenCalledTimes(1);
    });
});
