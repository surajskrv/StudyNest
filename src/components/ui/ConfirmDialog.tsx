import { Button, Flex, Text, Box } from '@chakra-ui/react';
import { AlertTriangle } from 'lucide-react';
import {
    DialogRoot,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogBody,
    DialogFooter,
    DialogCloseTrigger,
} from './dialog';

interface ConfirmDialogProps {
    open: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    isLoading?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
}

export function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    destructive = false,
    isLoading = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    return (
        <DialogRoot
            open={open}
            onOpenChange={(e) => {
                if (!e.open && !isLoading) {
                    onCancel();
                }
            }}
            role={destructive ? 'alertdialog' : 'dialog'}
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
                    <Flex align="center" gap={2.5}>
                        {destructive && (
                            <Flex
                                align="center"
                                justify="center"
                                w={8}
                                h={8}
                                borderRadius="full"
                                bg="rgba(239, 68, 68, 0.14)"
                                color="var(--red)"
                                flexShrink={0}
                            >
                                <AlertTriangle size={16} />
                            </Flex>
                        )}
                        <DialogTitle color="var(--text-primary)" fontSize="md" fontWeight="600">
                            {title}
                        </DialogTitle>
                    </Flex>
                </DialogHeader>
                <DialogCloseTrigger
                    top={4}
                    right={4}
                    color="var(--text-muted)"
                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                    disabled={isLoading}
                />

                <DialogBody py={2}>
                    <Box pl={destructive ? '42px' : 0}>
                        <Text color="var(--text-secondary)" fontSize="sm" lineHeight="1.5">
                            {description}
                        </Text>
                    </Box>
                </DialogBody>

                <DialogFooter pt={4} pb={1} gap={2.5}>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={onCancel}
                        disabled={isLoading}
                        px={4}
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        bg={destructive ? 'var(--red)' : 'var(--accent)'}
                        color={destructive ? 'white' : 'var(--bg-primary)'}
                        _hover={{
                            bg: destructive ? '#dc2626' : 'var(--accent-hover)',
                        }}
                        onClick={() => void onConfirm()}
                        loading={isLoading}
                        loadingText="Deleting..."
                        px={4}
                        fontWeight="600"
                    >
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </DialogRoot>
    );
}
