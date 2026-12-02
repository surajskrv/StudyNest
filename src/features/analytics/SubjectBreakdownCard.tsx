import { Box, Flex, Heading, Text } from '@chakra-ui/react';
import { formatDurationHuman } from '../../utils/duration';

export interface SubjectBreakdownItem {
    key: string;
    label: string;
    color: string;
    seconds: number;
    percent: number;
}

export function SubjectBreakdownCard({ items }: { items: SubjectBreakdownItem[] }) {
    if (items.length === 0) return null;

    return (
        <Box
            mb={6}
            p={{ base: 4, md: 5 }}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="xl"
        >
            <Heading size="sm" mb={4} color="var(--text-primary)">Subject Breakdown</Heading>
            <Flex direction="column" gap={3}>
                {items.map((item) => (
                    <Box key={item.key}>
                        <Flex justify="space-between" mb={1.5} fontSize="xs">
                            <Text color="var(--text-primary)" fontWeight="500">{item.label}</Text>
                            <Text color="var(--text-secondary)" fontFamily="mono">
                                {formatDurationHuman(item.seconds)} ({item.percent}%)
                            </Text>
                        </Flex>
                        <Box w="100%" h="6px" bg="var(--bg-tertiary)" borderRadius="full" overflow="hidden">
                            <Box
                                h="100%"
                                w={`${item.percent}%`}
                                bg={item.color}
                                borderRadius="full"
                                transition="width 0.3s ease"
                            />
                        </Box>
                    </Box>
                ))}
            </Flex>
        </Box>
    );
}
