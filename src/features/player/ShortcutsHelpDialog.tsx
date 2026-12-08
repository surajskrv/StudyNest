import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { Keyboard } from 'lucide-react';
import {
    DialogBody,
    DialogCloseTrigger,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogRoot,
    DialogTitle,
} from '../../components/ui/dialog';

interface ShortcutsHelpDialogProps {
    open: boolean;
    onClose: () => void;
}

const SHORTCUTS = [
    { keys: 'Space / K', action: 'Play or pause video' },
    { keys: 'J / ←', action: 'Rewind 10 seconds' },
    { keys: 'L / →', action: 'Forward 10 seconds' },
    { keys: '↑ / ↓', action: 'Increase or decrease volume' },
    { keys: 'M', action: 'Mute or unmute audio' },
    { keys: '[ / ] or , / .', action: 'Decrease or increase playback speed' },
    { keys: '1 / 0', action: 'Reset speed to 1x / Jump to 0:00' },
    { keys: 'A / B', action: 'Set A–B loop start / end' },
    { keys: 'R', action: 'Jump to loop start (A)' },
    { keys: 'Shift + A', action: 'Clear active A–B loop' },
    { keys: 'P / N', action: 'Previous or next chapter' },
    { keys: 'F', action: 'Toggle fullscreen' },
    { keys: 'Shift + F', action: 'Toggle Focus Mode' },
    { keys: 'Esc', action: 'Clear loop, exit Focus Mode, or close dialog' },
    { keys: 'Ctrl / ⌘ + Enter', action: 'Save timestamped note (while typing)' },
    { keys: 'Ctrl / ⌘ + K', action: 'Focus library search (on Library page)' },
    { keys: 'Ctrl / ⌘ + Shift + A', action: 'Add video or playlist (on Library page)' },
    { keys: '?', action: 'Show this keyboard shortcuts list' },
] as const;

export function ShortcutsHelpDialog({ open, onClose }: ShortcutsHelpDialogProps) {
    return (
        <DialogRoot
            open={open}
            onOpenChange={(e) => {
                if (!e.open) onClose();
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
                    <Flex align="center" gap={2}>
                        <Keyboard size={18} color="var(--text-primary)" />
                        <DialogTitle color="var(--text-primary)" fontSize="md" fontWeight="600">
                            Keyboard Shortcuts
                        </DialogTitle>
                    </Flex>
                </DialogHeader>
                <DialogCloseTrigger
                    top={4}
                    right={4}
                    color="var(--text-secondary)"
                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                />

                <DialogBody py={2}>
                    <Flex direction="column" gap={2}>
                        {SHORTCUTS.map((item) => (
                            <Flex
                                key={item.keys}
                                align="center"
                                justify="space-between"
                                gap={3}
                                py={1.5}
                                px={2.5}
                                bg="var(--bg-tertiary)"
                                borderRadius="md"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                            >
                                <Text fontSize="xs" color="var(--text-secondary)">
                                    {item.action}
                                </Text>
                                <Box
                                    px={2}
                                    py={0.5}
                                    borderRadius="sm"
                                    bg="var(--bg-primary)"
                                    borderWidth="1px"
                                    borderColor="var(--border-color)"
                                    flexShrink={0}
                                >
                                    <Text fontSize="2xs" fontFamily="mono" fontWeight="600" color="var(--text-primary)">
                                        {item.keys}
                                    </Text>
                                </Box>
                            </Flex>
                        ))}
                    </Flex>
                </DialogBody>

                <DialogFooter pt={3} pb={1}>
                    <Button
                        size="sm"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={onClose}
                        px={4}
                    >
                        Got it
                    </Button>
                </DialogFooter>
            </DialogContent>
        </DialogRoot>
    );
}
