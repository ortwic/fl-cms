import { vi, describe, it, expect } from 'vitest';
import { screen } from '@testing-library/svelte';
import { renderRune } from '../../../tests/render';
import PropertyEditor from './PropertyEditor.svelte';

vi.mock('../../stores/app.store', async () => {
    const { of } = await import('rxjs');
    return { currentClientUser$: of({ uid: 'u' }), appAdapter$: of({ getFirestore: () => null }) };
});

describe('PropertyEditor', () => {
    it('shows a choice list of texts line by line', () => {
        const property = { dataType: 'string', enumValues: ['draft', 'public'] };

        renderRune(PropertyEditor as any, {
            dataType: 'string', breadcrumb: [], existing: { key: 'status', property },
        });

        expect(screen.getByLabelText<HTMLTextAreaElement>('Choice of values').value).toBe('draft\npublic');
    });
});
