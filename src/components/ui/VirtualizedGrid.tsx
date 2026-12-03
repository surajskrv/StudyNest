import type { ReactNode } from 'react';
import { Box, SimpleGrid } from '@chakra-ui/react';
import { useWindowVirtualGrid } from '../../hooks/useWindowVirtualGrid';

interface VirtualizedGridProps<T> {
    items: T[];
    getItemKey: (item: T) => string;
    renderItem: (item: T) => ReactNode;
    ariaLabel: string;
    virtualizeThreshold?: number;
}

export function VirtualizedGrid<T>({
    items,
    getItemKey,
    renderItem,
    ariaLabel,
    virtualizeThreshold = 24,
}: VirtualizedGridProps<T>) {
    const shouldVirtualize = items.length > virtualizeThreshold;
    const {
        containerRef,
        setMeasureRowEl,
        columns,
        gap,
        rowStride,
        totalHeight,
        startRow,
        endRow,
    } = useWindowVirtualGrid({
        itemCount: items.length,
        enabled: shouldVirtualize,
    });

    if (!shouldVirtualize) {
        return (
            <SimpleGrid
                columns={{ base: 1, sm: 2, md: 3, lg: 4 }}
                gap={{ base: 3, md: 4 }}
                role="list"
                aria-label={ariaLabel}
            >
                {items.map((item) => (
                    <Box key={getItemKey(item)} role="listitem" minW={0}>
                        {renderItem(item)}
                    </Box>
                ))}
            </SimpleGrid>
        );
    }

    const visibleRows: number[] = [];
    for (let r = startRow; r <= endRow; r++) {
        visibleRows.push(r);
    }

    return (
        <Box
            ref={containerRef}
            position="relative"
            w="100%"
            minH={`${totalHeight}px`}
            role="list"
            aria-label={ariaLabel}
        >
            {visibleRows.map((rowIndex, idx) => {
                const sliceStart = rowIndex * columns;
                const rowItems = items.slice(sliceStart, sliceStart + columns);
                return (
                    <Box
                        key={rowIndex}
                        ref={idx === 0 ? setMeasureRowEl : undefined}
                        position="absolute"
                        top={0}
                        left={0}
                        right={0}
                        transform={`translateY(${rowIndex * rowStride}px)`}
                    >
                        <SimpleGrid columns={columns} gap={`${gap}px`}>
                            {rowItems.map((item) => (
                                <Box key={getItemKey(item)} role="listitem" minW={0}>
                                    {renderItem(item)}
                                </Box>
                            ))}
                        </SimpleGrid>
                    </Box>
                );
            })}
        </Box>
    );
}
