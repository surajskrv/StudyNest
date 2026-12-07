import { describe, expect, it } from 'vitest';
import { toGridThumbnailUrl } from './thumbnail';

describe('toGridThumbnailUrl', () => {
    it('downgrades high-res YouTube thumbnails to mqdefault while preserving query params', () => {
        expect(toGridThumbnailUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg')).toBe(
            'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
        );
        expect(toGridThumbnailUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg?sqp=-oay')).toBe(
            'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg?sqp=-oay',
        );
        expect(toGridThumbnailUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg')).toBe(
            'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
        );
    });
});
