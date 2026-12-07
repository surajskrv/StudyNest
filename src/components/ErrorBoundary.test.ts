import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';
import { haveResetKeysChanged } from './errorBoundaryUtils';

describe('ErrorBoundary reset logic', () => {
    it('detects resetKeys changes reliably', () => {
        expect(haveResetKeysChanged(['/watch/a'], ['/watch/a'])).toBe(false);
        expect(haveResetKeysChanged(['/watch/a'], ['/watch/b'])).toBe(true);
        expect(haveResetKeysChanged(['/'], ['/', 'v1'])).toBe(true);
        expect(haveResetKeysChanged(undefined, ['/'])).toBe(true);
        expect(haveResetKeysChanged(undefined, undefined)).toBe(false);
    });

    it('clears error state automatically when resetKeys change in componentDidUpdate', () => {
        const boundarySame = new ErrorBoundary({
            resetKeys: ['/watch/v1'],
            children: null,
        });
        boundarySame.state = {
            hasError: true,
            error: new Error('Boom'),
            message: 'Boom',
            componentStack: '',
        };
        const resetSame = vi.fn();
        boundarySame.handleReset = resetSame;
        boundarySame.componentDidUpdate({ resetKeys: ['/watch/v1'], children: null });
        expect(resetSame).not.toHaveBeenCalled();

        const boundaryChanged = new ErrorBoundary({
            resetKeys: ['/watch/v2'],
            children: null,
        });
        boundaryChanged.state = {
            hasError: true,
            error: new Error('Boom'),
            message: 'Boom',
            componentStack: '',
        };
        const resetChanged = vi.fn();
        boundaryChanged.handleReset = resetChanged;
        boundaryChanged.componentDidUpdate({ resetKeys: ['/watch/v1'], children: null });
        expect(resetChanged).toHaveBeenCalledTimes(1);
    });
});
