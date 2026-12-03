import type { ReactNode } from 'react';
import { Flex, Button, Text } from '@chakra-ui/react';

interface FilterPillOption<T extends string> {
    value: T;
    label: string;
    count?: number;
    icon?: ReactNode;
}

interface FilterPillsProps<T extends string> {
    options: FilterPillOption<T>[];
    value: T;
    onChange: (value: T) => void;
    justify?: 'flex-start' | 'center' | 'flex-end';
}

export function FilterPills<T extends string>({
    options,
    value,
    onChange,
    justify = 'flex-start',
}: FilterPillsProps<T>) {
    return (
        <Flex
            gap={2}
            wrap={{ base: 'nowrap', sm: 'wrap' }}
            justify={{ base: 'flex-start', sm: justify }}
            overflowX={{ base: 'auto', sm: 'visible' }}
            pb={{ base: 1, sm: 0 }}
            w="100%"
            css={{
                '&::-webkit-scrollbar': { display: 'none' },
                scrollbarWidth: 'none',
            }}
        >
            {options.map((opt) => {
                const isActive = value === opt.value;
                return (
                    <Button
                        key={opt.value}
                        type="button"
                        size="xs"
                        minH={{ base: '34px', sm: '28px' }}
                        flexShrink={0}
                        borderRadius="full"
                        px={3.5}
                        bg={isActive ? 'var(--accent)' : 'var(--bg-secondary)'}
                        color={isActive ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                        borderWidth="1px"
                        borderColor={isActive ? 'var(--accent)' : 'var(--border-color)'}
                        _hover={{
                            bg: isActive ? 'var(--accent-hover)' : 'var(--bg-hover)',
                            color: isActive ? 'var(--bg-primary)' : 'var(--text-primary)',
                        }}
                        onClick={() => onChange(opt.value)}
                        gap={1.5}
                    >
                        {opt.icon}
                        <Text>{opt.label}</Text>
                        {typeof opt.count === 'number' && (
                            <Text fontSize="2xs" opacity={0.75} fontFamily="mono">
                                {opt.count}
                            </Text>
                        )}
                    </Button>
                );
            })}
        </Flex>
    );
}
