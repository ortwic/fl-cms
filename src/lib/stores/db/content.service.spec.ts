import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { messageStack } from '../notification.store';
import { ContentService } from './content.service';

function createService(setDocument: () => Promise<boolean>) {
    const store = { getDocument: () => of(null), setDocument: vi.fn(setDocument) };
    const service = new ContentService(store as never, { name: 'Pages', properties: {} } as never, 'a');
    return { service, store };
}

/** `update` does not wait for the save, so the message has to be awaited. */
function nextMessage() {
    return vi.waitFor(() => {
        const message = messageStack.pop();
        expect(message).toBeTruthy();
        return message!;
    });
}

describe('ContentService.update', () => {
    beforeEach(() => {
        while (messageStack.pop());
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('reports a successful save', async () => {
        const { service, store } = createService(() => Promise.resolve(true));

        service.update({ id: 'a' } as never, { data: { image: 'new.png' }, merge: true });

        const message = await nextMessage();
        expect(store.setDocument).toHaveBeenCalledWith({ id: 'a', image: 'new.png' }, true);
        expect(message.type).toBe('info');
    });

    it('shows an error message when the save fails', async () => {
        const { service } = createService(() => Promise.reject(new Error('Missing or insufficient permissions.')));

        service.update({ id: 'a' } as never, { data: { image: 'new.png' }, merge: true });

        const message = await nextMessage();
        expect(message.type).toBe('error');
        expect(message.message).toContain('Pages');
        expect(message.message).toContain('Missing or insufficient permissions.');
    });
});

describe('ContentService.update with an on_update date', () => {
    it('saves the date of the change', async () => {
        const store = { getDocument: () => of(null), setDocument: vi.fn(() => Promise.resolve(true)) };
        const schema = { name: 'Pages', properties: { changed: { dataType: 'date', autoValue: 'on_update' } } };
        const service = new ContentService(store as never, schema as never, 'a');

        service.update({ id: 'a' } as never, { data: { image: 'new.png' }, merge: true });

        await vi.waitFor(() => expect(store.setDocument).toHaveBeenCalledWith(
            { id: 'a', image: 'new.png', changed: expect.stringMatching(/Z$/) }, true));
    });
});
