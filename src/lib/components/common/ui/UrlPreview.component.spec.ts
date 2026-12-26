import { describe, it, expect } from 'vitest';
import { renderRune } from '../../../../tests/render';
import UrlPreview from './UrlPreview.svelte';

describe('UrlPreview', () => {
    it('renders nothing for a script address', () => {
        renderRune(UrlPreview as any, { url: 'javascript:alert(1)' });

        expect(document.querySelector('figure')).toBeNull();
    });
});
