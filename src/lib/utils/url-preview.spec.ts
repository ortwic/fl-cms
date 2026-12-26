import { describe, it, expect } from 'vitest';
import { isLoadable, kindOf } from './url-preview';

describe('kindOf', () => {
    it.each([
        ['image', 'https://host.test/o/images%2Fcat.png?alt=media'],
        ['video', 'https://host.test/clip.webm'],
        ['audio', 'https://host.test/song.mp3'],
        ['file', 'https://host.test/report.pdf'],
        ['youtube', 'https://youtu.be/dQw4w9WgXcQ'],
        ['website', 'https://host.test/about'],
    ])('detects %s from %s', (expected, url) => {
        const kind = kindOf(url, 'website' as never);

        expect(kind).toBe(expected);
    });
});

describe('isLoadable', () => {
    it.each(['javascript:alert(1)', 'data:text/html,<p>', 'docs/a.pdf', ''])('rejects "%s"', (url) => {
        const loadable = isLoadable(url);

        expect(loadable).toBe(false);
    });
});
