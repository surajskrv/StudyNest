import { useEffect, type ReactNode } from 'react';
import { Box, Flex, IconButton, Portal, Text } from '@chakra-ui/react';
import { X } from 'lucide-react';

interface MobileBottomSheetProps {
    open: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
}

export function MobileBottomSheet({ open, title, onClose, children }: MobileBottomSheetProps) {
    useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
            }
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open, onClose]);

    if (!open) return null;

    return (
        <Portal>
            <Box
                position="fixed"
                inset={0}
                bg="rgba(0, 0, 0, 0.65)"
                backdropFilter="blur(4px)"
                zIndex={40}
                onClick={onClose}
            />
            <Flex
                position="fixed"
                left={0}
                right={0}
                bottom={0}
                maxH="82vh"
                bg="var(--bg-secondary)"
                borderTopWidth="1px"
                borderColor="var(--border-color)"
                borderTopRadius="2xl"
                boxShadow="0 -10px 40px rgba(0, 0, 0, 0.6)"
                zIndex={41}
                direction="column"
                overflow="hidden"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onClick={(e) => e.stopPropagation()}
            >
                <Box
                    w="36px"
                    h="4px"
                    borderRadius="full"
                    bg="var(--border-hover)"
                    mx="auto"
                    mt={2.5}
                    mb={1}
                    flexShrink={0}
                />
                <Flex
                    align="center"
                    justify="space-between"
                    px={4}
                    py={2}
                    borderBottomWidth="1px"
                    borderColor="var(--border-color)"
                    flexShrink={0}
                >
                    <Text fontSize="md" fontWeight="700" color="var(--text-primary)">
                        {title}
                    </Text>
                    <IconButton
                        aria-label={`Close ${title}`}
                        size="sm"
                        variant="ghost"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={onClose}
                    >
                        <X size={18} />
                    </IconButton>
                </Flex>
                <Box flex={1} overflowY="auto" p={3} pb={6}>
                    {children}
                </Box>
            </Flex>
        </Portal>
    );
}
