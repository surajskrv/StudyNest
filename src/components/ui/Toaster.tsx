import {
    Portal,
    Toaster,
    ToastRoot,
    ToastTitle,
    ToastDescription,
    ToastCloseTrigger,
    Box,
    Flex,
} from '@chakra-ui/react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { toaster } from '../../utils/toast';

function ToastStatusIcon({ type }: { type?: string }) {
    if (type === 'success') {
        return <CheckCircle2 size={18} color="var(--green)" />;
    }
    if (type === 'error') {
        return <AlertCircle size={18} color="var(--red)" />;
    }
    if (type === 'warning') {
        return <AlertTriangle size={18} color="#facc15" />;
    }
    return <Info size={18} color="var(--text-secondary)" />;
}

export function AppToaster() {
    return (
        <Portal>
            <Toaster toaster={toaster} insetInline={{ mdDown: '4' }}>
                {(toast) => (
                    <ToastRoot
                        key={toast.id}
                        width={{ base: 'full', sm: 'sm' }}
                        bg="var(--bg-secondary)"
                        color="var(--text-primary)"
                        borderWidth="1px"
                        borderColor={
                            toast.type === 'success'
                                ? 'rgba(34, 197, 94, 0.35)'
                                : toast.type === 'error'
                                  ? 'rgba(239, 68, 68, 0.35)'
                                  : 'var(--border-color)'
                        }
                        borderRadius="lg"
                        boxShadow="0 10px 30px rgba(0, 0, 0, 0.5)"
                        px={4}
                        py={3}
                        css={{
                            '&[data-type=success], &[data-type=error], &[data-type=warning]': {
                                backgroundColor: 'var(--bg-secondary)',
                                color: 'var(--text-primary)',
                            },
                        }}
                    >
                        <Flex align="flex-start" gap={3} w="100%" pr={5}>
                            <Box flexShrink={0} mt="2px">
                                <ToastStatusIcon type={toast.type} />
                            </Box>
                            <Box flex={1} minW={0}>
                                {toast.title && (
                                    <ToastTitle fontSize="sm" fontWeight="600" color="var(--text-primary)">
                                        {toast.title}
                                    </ToastTitle>
                                )}
                                {toast.description && (
                                    <ToastDescription fontSize="xs" color="var(--text-secondary)" mt={0.5}>
                                        {toast.description}
                                    </ToastDescription>
                                )}
                            </Box>
                        </Flex>
                        <ToastCloseTrigger
                            color="var(--text-muted)"
                            _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                        />
                    </ToastRoot>
                )}
            </Toaster>
        </Portal>
    );
}
