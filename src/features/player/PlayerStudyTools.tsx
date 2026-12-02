import { Flex, Button, Text } from '@chakra-ui/react';
import { Repeat } from 'lucide-react';
import { formatDuration } from '../../utils/duration';

interface PlayerStudyToolsProps {
    loopA: number | null;
    loopB: number | null;
    onSetLoopA: () => void;
    onSetLoopB: () => void;
    onClearLoop: () => void;
}

export function PlayerStudyTools({
    loopA,
    loopB,
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
}: PlayerStudyToolsProps) {
    return (
        <Flex
            mt={2}
            p={2}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="lg"
            align="center"
            gap={1.5}
            wrap="wrap"
        >
            <Flex align="center" gap={1} color="var(--text-muted)" mr={1}>
                <Repeat size={13} />
                <Text fontSize="xs" fontWeight="500">A–B Loop:</Text>
            </Flex>
            <Button
                size="xs"
                variant="outline"
                borderColor={loopA !== null ? 'var(--accent)' : 'var(--border-color)'}
                color={loopA !== null ? 'var(--text-primary)' : 'var(--text-secondary)'}
                _hover={{ bg: 'var(--bg-hover)' }}
                onClick={onSetLoopA}
                px={2}
                fontFamily="mono"
            >
                {loopA !== null ? `A: ${formatDuration(loopA)}` : 'Set A'}
            </Button>
            <Button
                size="xs"
                variant="outline"
                borderColor={loopB !== null ? 'var(--green)' : 'var(--border-color)'}
                color={loopB !== null ? 'var(--green)' : 'var(--text-secondary)'}
                _hover={{ bg: 'var(--bg-hover)' }}
                onClick={onSetLoopB}
                px={2}
                fontFamily="mono"
            >
                {loopB !== null ? `B: ${formatDuration(loopB)}` : 'Set B'}
            </Button>
            {(loopA !== null || loopB !== null) && (
                <Button
                    size="xs"
                    variant="ghost"
                    color="var(--text-muted)"
                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                    onClick={onClearLoop}
                    px={2}
                >
                    Clear
                </Button>
            )}
        </Flex>
    );
}
