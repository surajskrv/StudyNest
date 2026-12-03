import { Box, Button, Flex, SimpleGrid, Text } from '@chakra-ui/react';
import { ArrowLeft, BookmarkCheck, ChevronRight, Clock, Target } from 'lucide-react';
import {
    DialogBody,
    DialogCloseTrigger,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogRoot,
    DialogTitle,
} from '../../components/ui/dialog';
import { formatDuration, formatDurationHuman } from '../../utils/duration';

interface SessionSummaryDialogProps {
    open: boolean;
    videoTitle: string;
    sessionSeconds: number;
    todayFocusedSeconds: number;
    dailyGoalMinutes: number;
    notesCount: number;
    hasNext: boolean;
    backLabel: string;
    onStay: () => void;
    onLeave: () => void;
    onNextVideo?: () => void;
}

export function SessionSummaryDialog({
    open,
    videoTitle,
    sessionSeconds,
    todayFocusedSeconds,
    dailyGoalMinutes,
    notesCount,
    hasNext,
    backLabel,
    onStay,
    onLeave,
    onNextVideo,
}: SessionSummaryDialogProps) {
    const todayLabel =
        todayFocusedSeconds < 60
            ? `${todayFocusedSeconds}s`
            : formatDurationHuman(todayFocusedSeconds);
    const goalSeconds = dailyGoalMinutes * 60;
    const goalPercent =
        goalSeconds > 0 ? Math.min(100, Math.round((todayFocusedSeconds / goalSeconds) * 100)) : 0;

    return (
        <DialogRoot
            open={open}
            onOpenChange={(e) => {
                if (!e.open) onStay();
            }}
            placement="center"
            size="sm"
        >
            <DialogContent
                bg="var(--bg-secondary)"
                borderColor="var(--border-color)"
                borderWidth="1px"
                borderRadius="xl"
                boxShadow="xl"
                p={4}
            >
                <DialogHeader pt={1} pb={2} pr={8}>
                    <DialogTitle color="var(--text-primary)" fontSize="md" fontWeight="600">
                        Session Summary
                    </DialogTitle>
                </DialogHeader>
                <DialogCloseTrigger
                    top={4}
                    right={4}
                    color="var(--text-muted)"
                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                />

                <DialogBody py={2}>
                    <Text fontSize="xs" color="var(--text-secondary)" lineClamp={1} mb={3}>
                        {videoTitle}
                    </Text>

                    <SimpleGrid columns={notesCount > 0 ? 3 : 2} gap={2.5} mb={3}>
                        <Box
                            p={3}
                            bg="var(--bg-tertiary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="lg"
                        >
                            <Flex align="center" gap={1.5} color="var(--text-muted)" mb={1}>
                                <Clock size={12} />
                                <Text fontSize="2xs" fontWeight="500">
                                    This Session
                                </Text>
                            </Flex>
                            <Text fontSize="md" fontWeight="700" fontFamily="mono" color="var(--text-primary)">
                                {formatDuration(sessionSeconds)}
                            </Text>
                        </Box>

                        <Box
                            p={3}
                            bg="var(--bg-tertiary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="lg"
                        >
                            <Flex align="center" gap={1.5} color="var(--text-muted)" mb={1}>
                                <Target size={12} />
                                <Text fontSize="2xs" fontWeight="500">
                                    Today
                                </Text>
                            </Flex>
                            <Text fontSize="md" fontWeight="700" fontFamily="mono" color="var(--text-primary)">
                                {todayLabel}
                            </Text>
                        </Box>

                        {notesCount > 0 && (
                            <Box
                                p={3}
                                bg="var(--bg-tertiary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                borderRadius="lg"
                            >
                                <Flex align="center" gap={1.5} color="var(--text-muted)" mb={1}>
                                    <BookmarkCheck size={12} />
                                    <Text fontSize="2xs" fontWeight="500">
                                        Notes
                                    </Text>
                                </Flex>
                                <Text
                                    fontSize="md"
                                    fontWeight="700"
                                    fontFamily="mono"
                                    color="var(--text-primary)"
                                >
                                    {notesCount}
                                </Text>
                            </Box>
                        )}
                    </SimpleGrid>

                    {dailyGoalMinutes > 0 && (
                        <Box
                            p={3}
                            bg="var(--bg-tertiary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="lg"
                        >
                            <Flex justify="space-between" align="center" mb={1.5}>
                                <Text fontSize="xs" color="var(--text-secondary)">
                                    Daily goal ({dailyGoalMinutes}m)
                                </Text>
                                <Text
                                    fontSize="xs"
                                    fontFamily="mono"
                                    color={goalPercent >= 100 ? 'var(--green)' : 'var(--text-primary)'}
                                    fontWeight="600"
                                >
                                    {goalPercent}%
                                </Text>
                            </Flex>
                            <Box w="100%" h="5px" bg="var(--bg-active)" borderRadius="full" overflow="hidden">
                                <Box
                                    h="100%"
                                    bg={goalPercent >= 100 ? 'var(--green)' : 'var(--accent)'}
                                    w={`${goalPercent}%`}
                                    borderRadius="full"
                                />
                            </Box>
                        </Box>
                    )}
                </DialogBody>

                <DialogFooter pt={3} pb={1} gap={2} flexWrap="wrap">
                    <Button
                        size="sm"
                        variant="ghost"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={onStay}
                        px={3}
                    >
                        Stay here
                    </Button>
                    {hasNext && onNextVideo && (
                        <Button
                            size="sm"
                            variant="outline"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _hover={{ bg: 'var(--bg-hover)' }}
                            onClick={onNextVideo}
                            px={3}
                            gap={1}
                        >
                            Next video
                            <ChevronRight size={14} />
                        </Button>
                    )}
                    <Button
                        size="sm"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={onLeave}
                        px={4}
                        gap={1.5}
                        fontWeight="600"
                    >
                        <ArrowLeft size={14} />
                        {backLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </DialogRoot>
    );
}
