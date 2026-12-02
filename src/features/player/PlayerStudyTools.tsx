import { Flex, Button, Text } from '@chakra-ui/react';
import { Repeat, SunMoon } from 'lucide-react';
import { formatDuration } from '../../utils/duration';
import { FilterPills } from '../../components/ui/FilterPills';
import { VIDEO_FILTERS, type VideoFilterKey } from './playerConstants';

interface PlayerStudyToolsProps {
    loopA: number | null;
    loopB: number | null;
    videoFilter: VideoFilterKey;
    onSetLoopA: () => void;
    onSetLoopB: () => void;
    onClearLoop: () => void;
    onSelectFilter: (filter: VideoFilterKey) => void;
}

const FILTER_PILL_OPTIONS = VIDEO_FILTERS.map((f) => ({ value: f.key, label: f.label }));

export function PlayerStudyTools({
    loopA,
    loopB,
    videoFilter,
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
    onSelectFilter,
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
            justify="space-between"
            gap={2}
            wrap="wrap"
        >
            <Flex align="center" gap={1.5} wrap="wrap">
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

            <Flex align="center" gap={1.5} wrap="wrap">
                <Flex align="center" gap={1} color="var(--text-muted)">
                    <SunMoon size={13} />
                    <Text fontSize="xs" fontWeight="500">Filter:</Text>
                </Flex>
                <FilterPills
                    options={FILTER_PILL_OPTIONS}
                    value={videoFilter}
                    onChange={onSelectFilter}
                />
            </Flex>
        </Flex>
    );
}
