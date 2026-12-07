import { describe, expect, it, vi } from 'vitest';
import { initGlobalErrorCapture } from '../services/errorLog';
import { initChunkLoadRecovery } from '../services/chunkRecovery';
import { initializePlaylistAutoSync } from '../services/playlistAutoSync';

describe('listener & timer lifecycle balance across 20 mount/unmount cycles', () => {
    it('leaves zero dangling listeners when mounting and unmounting services 20 times', () => {
        const addedWindow = new Map<string, number>();
        const addedDoc = new Map<string, number>();

        const origWindow = globalThis.window;
        const origDocument = globalThis.document;

        const winMock = {
            location: { pathname: '/', href: 'https://studynest.app/' },
            addEventListener: vi.fn((type: string) => {
                addedWindow.set(type, (addedWindow.get(type) ?? 0) + 1);
            }),
            removeEventListener: vi.fn((type: string) => {
                addedWindow.set(type, (addedWindow.get(type) ?? 0) - 1);
            }),
            setTimeout: globalThis.setTimeout.bind(globalThis),
            clearTimeout: globalThis.clearTimeout.bind(globalThis),
            setInterval: globalThis.setInterval.bind(globalThis),
            clearInterval: globalThis.clearInterval.bind(globalThis),
        };

        const docMock = {
            visibilityState: 'visible',
            addEventListener: vi.fn((type: string) => {
                addedDoc.set(type, (addedDoc.get(type) ?? 0) + 1);
            }),
            removeEventListener: vi.fn((type: string) => {
                addedDoc.set(type, (addedDoc.get(type) ?? 0) - 1);
            }),
        };

        Object.defineProperty(globalThis, 'window', { value: winMock, configurable: true });
        Object.defineProperty(globalThis, 'document', { value: docMock, configurable: true });

        try {
            for (let i = 0; i < 20; i++) {
                const u1 = initGlobalErrorCapture();
                const u2 = initChunkLoadRecovery();
                const u3 = initializePlaylistAutoSync();
                u1();
                u2();
                u3();
            }

            for (const count of addedWindow.values()) {
                expect(count).toBe(0);
            }
            for (const count of addedDoc.values()) {
                expect(count).toBe(0);
            }
        } finally {
            Object.defineProperty(globalThis, 'window', { value: origWindow, configurable: true });
            Object.defineProperty(globalThis, 'document', { value: origDocument, configurable: true });
        }
    });
});
