import { useState, useEffect, useCallback, useRef } from 'react';

interface UseWindowVirtualGridOptions {
    itemCount: number;
    enabled: boolean;
    overscanRows?: number;
}

interface LayoutMetrics {
    viewportWidth: number;
    viewportHeight: number;
    scrollY: number;
    containerTop: number;
    containerWidth: number;
}

function readMetrics(container: HTMLDivElement | null): LayoutMetrics {
    if (typeof window === 'undefined') {
        return {
            viewportWidth: 1280,
            viewportHeight: 800,
            scrollY: 0,
            containerTop: 0,
            containerWidth: 1200,
        };
    }

    const rect = container?.getBoundingClientRect();
    return {
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        scrollY: window.scrollY,
        containerTop: rect ? rect.top + window.scrollY : 0,
        containerWidth: rect ? rect.width : Math.min(1280, window.innerWidth - 32),
    };
}

export function getResponsiveColumns(viewportWidth: number): number {
    if (viewportWidth >= 1024) return 4;
    if (viewportWidth >= 768) return 3;
    if (viewportWidth >= 480) return 2;
    return 1;
}

export function useWindowVirtualGrid({
    itemCount,
    enabled,
    overscanRows = 2,
}: UseWindowVirtualGridOptions) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [measureRowEl, setMeasureRowEl] = useState<HTMLDivElement | null>(null);
    const [measuredRowHeight, setMeasuredRowHeight] = useState(0);
    const [metrics, setMetrics] = useState<LayoutMetrics>(() => readMetrics(null));

    const updateMetrics = useCallback(() => {
        setMetrics(readMetrics(containerRef.current));
    }, []);

    useEffect(() => {
        if (!enabled) return;

        let rafId: number | null = null;
        const scheduleUpdate = () => {
            if (rafId !== null) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = null;
                updateMetrics();
            });
        };

        scheduleUpdate();
        window.addEventListener('scroll', scheduleUpdate, { passive: true });
        window.addEventListener('resize', scheduleUpdate, { passive: true });

        const containerEl = containerRef.current;
        const containerObserver =
            containerEl && typeof ResizeObserver !== 'undefined'
                ? new ResizeObserver(scheduleUpdate)
                : null;
        if (containerEl && containerObserver) {
            containerObserver.observe(containerEl);
        }

        return () => {
            if (rafId !== null) window.cancelAnimationFrame(rafId);
            window.removeEventListener('scroll', scheduleUpdate);
            window.removeEventListener('resize', scheduleUpdate);
            containerObserver?.disconnect();
        };
    }, [enabled, itemCount, updateMetrics]);

    useEffect(() => {
        if (!enabled || !measureRowEl || typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (!entry) return;
            const height = Math.ceil(entry.contentRect.height);
            if (height > 0) {
                setMeasuredRowHeight((prev) => (Math.abs(prev - height) > 1 ? height : prev));
            }
        });
        observer.observe(measureRowEl);
        return () => observer.disconnect();
    }, [enabled, measureRowEl]);

    const columns = getResponsiveColumns(metrics.viewportWidth);
    const gap = metrics.viewportWidth >= 768 ? 16 : 12;
    const colWidth =
        metrics.containerWidth > 0
            ? (metrics.containerWidth - gap * (columns - 1)) / columns
            : 280;
    const estimatedRowHeight = Math.ceil((colWidth * 9) / 16 + 158);
    const rowHeight = measuredRowHeight > 0 ? measuredRowHeight : estimatedRowHeight;
    const rowStride = rowHeight + gap;

    const totalRows = Math.ceil(itemCount / columns);
    const totalHeight = totalRows > 0 ? Math.max(0, totalRows * rowStride - gap) : 0;

    const visibleTop = Math.max(0, metrics.scrollY - metrics.containerTop);
    const visibleBottom = Math.max(
        0,
        metrics.scrollY + metrics.viewportHeight - metrics.containerTop,
    );

    const startRow =
        totalRows > 0 ? Math.max(0, Math.floor(visibleTop / rowStride) - overscanRows) : 0;
    const endRow =
        totalRows > 0
            ? Math.min(totalRows - 1, Math.ceil(visibleBottom / rowStride) + overscanRows)
            : -1;

    return {
        containerRef,
        setMeasureRowEl,
        columns,
        gap,
        rowStride,
        totalRows,
        totalHeight,
        startRow,
        endRow,
    };
}
