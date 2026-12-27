import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/svelte';
import { renderRune } from '../../../../tests/render';
import Breadcrumb from './Breadcrumb.svelte';

describe('Breadcrumb', () => {
    it('shows a path segment as text', () => {
        const id = '<img src=x onerror=alert(1)>';

        renderRune(Breadcrumb as any, { path: `pages/${encodeURIComponent(id)}` });

        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByText(id)).toBeTruthy();
    });
});
