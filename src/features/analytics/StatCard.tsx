import type { ReactNode } from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';

interface StatCardProps {
    label: string;
    value: string | number;
    icon: ReactNode;
    accentValue?: boolean;
    subtext?: string;
    subtextTone?: 'positive' | 'negative' | 'neutral';
}

export function StatCard({
    label,
    value,
    icon,
    accentValue = false,
    subtext,
    subtextTone = 'neutral',
}: StatCardProps) {
    const subtextColor =
        subtextTone === 'positive'
            ? '#4ade80'
            : subtextTone === 'negative'
              ? '#fca5a5'
              : 'var(--text-secondary)';

    return (
        <Box p={4} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="xl">
            <Flex align="center" gap={2} color="var(--text-secondary)" mb={1.5}>
                {icon}
                <Text fontSize="xs">{label}</Text>
            </Flex>
            <Text fontSize={{ base: 'xl', md: '2xl' }} fontWeight="700" color={accentValue ? 'var(--accent)' : 'var(--text-primary)'}>
                {value}
            </Text>
            {subtext && (
                <Text fontSize="xs" color={subtextColor} mt={1} fontVariantNumeric="tabular-nums">
                    {subtext}
                </Text>
            )}
        </Box>
    );
}
