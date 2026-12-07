import { describe, expect, it } from 'vitest';
import { shouldIgnorePlayerShortcut } from './usePlayerKeyboard';

describe('shouldIgnorePlayerShortcut guard', () => {
    const closedDoc = { querySelector: () => null };
    const openDialogDoc = { querySelector: () => ({}) };

    it('blocks shortcuts when focus is inside inputs, textareas, selects, or contenteditable', () => {
        expect(
            shouldIgnorePlayerShortcut(
                { target: { tagName: 'INPUT' } as unknown as EventTarget, ctrlKey: false, metaKey: false, altKey: false },
                closedDoc,
            ),
        ).toBe(true);

        expect(
            shouldIgnorePlayerShortcut(
                { target: { tagName: 'TEXTAREA' } as unknown as EventTarget, ctrlKey: false, metaKey: false, altKey: false },
                closedDoc,
            ),
        ).toBe(true);

        expect(
            shouldIgnorePlayerShortcut(
                { target: { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget, ctrlKey: false, metaKey: false, altKey: false },
                closedDoc,
            ),
        ).toBe(true);
    });

    it('blocks shortcuts when any modal dialog is open or modifier keys are pressed', () => {
        const divTarget = { tagName: 'DIV', isContentEditable: false } as unknown as EventTarget;
        expect(
            shouldIgnorePlayerShortcut(
                { target: divTarget, ctrlKey: false, metaKey: false, altKey: false },
                openDialogDoc,
            ),
        ).toBe(true);

        expect(
            shouldIgnorePlayerShortcut(
                { target: divTarget, ctrlKey: true, metaKey: false, altKey: false },
                closedDoc,
            ),
        ).toBe(true);

        expect(
            shouldIgnorePlayerShortcut(
                { target: divTarget, ctrlKey: false, metaKey: false, altKey: false },
                closedDoc,
            ),
        ).toBe(false);
    });
});
