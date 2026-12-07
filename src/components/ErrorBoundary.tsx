import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { Box, Flex, Heading, Text, Button } from '@chakra-ui/react';
import { AlertTriangle, Check, Copy, Home, RefreshCw, RotateCcw } from 'lucide-react';
import { formatDiagnosticInfo, recordError } from '../services/errorLog';
import { haveResetKeysChanged } from './errorBoundaryUtils';

export interface ErrorFallbackContext {
    error: Error | null;
    message: string;
    componentStack: string;
    reset: () => void;
}

interface ErrorBoundaryProps {
    children: ReactNode;
    resetKeys?: unknown[];
    fallback?: ReactNode | ((context: ErrorFallbackContext) => ReactNode);
    onNavigateHome?: () => void;
    onError?: (error: Error, info: ErrorInfo) => void;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
    message: string;
    componentStack: string;
}

export function CompactErrorFallback({
    label = "This card couldn't be displayed",
    onRetry,
    minH,
}: {
    label?: string;
    onRetry?: () => void;
    minH?: string | number;
}) {
    return (
        <Flex
            direction="column"
            align="center"
            justify="center"
            minH={minH ?? '140px'}
            p={4}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="xl"
            textAlign="center"
            gap={2}
            role="alert"
        >
            <AlertTriangle size={18} color="#f59e0b" aria-hidden="true" />
            <Text fontSize="xs" color="var(--text-secondary)">
                {label}
            </Text>
            {onRetry && (
                <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    _hover={{ bg: 'var(--bg-hover)' }}
                    onClick={onRetry}
                    px={3}
                    gap={1}
                >
                    <RotateCcw size={12} />
                    Try again
                </Button>
            )}
        </Flex>
    );
}

function DefaultErrorFallback({
    error,
    message,
    componentStack,
    reset,
    onNavigateHome,
}: ErrorFallbackContext & { onNavigateHome?: () => void }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        const text = formatDiagnosticInfo({ error, message, componentStack });
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard unavailable
        }
    };

    const handleGoLibrary = () => {
        reset();
        if (onNavigateHome) {
            onNavigateHome();
        } else if (typeof window !== 'undefined') {
            window.location.href = '/';
        }
    };

    return (
        <Flex
            minH="70vh"
            bg="var(--bg-primary)"
            color="var(--text-primary)"
            align="center"
            justify="center"
            p={6}
            role="alert"
        >
            <Box
                maxW="480px"
                w="100%"
                p={6}
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="xl"
                textAlign="center"
            >
                <Flex
                    w="48px"
                    h="48px"
                    mx="auto"
                    mb={4}
                    borderRadius="full"
                    bg="rgba(239, 68, 68, 0.12)"
                    align="center"
                    justify="center"
                >
                    <AlertTriangle size={24} color="#ef4444" aria-hidden="true" />
                </Flex>
                <Heading size="md" mb={2}>Something went wrong</Heading>
                <Text fontSize="sm" color="var(--text-secondary)" mb={5}>
                    {message}
                </Text>
                <Flex gap={2.5} justify="center" wrap="wrap" mb={3}>
                    <Button
                        type="button"
                        size="sm"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={reset}
                        px={4}
                        gap={1.5}
                    >
                        <RotateCcw size={14} />
                        Try again
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)' }}
                        onClick={handleGoLibrary}
                        px={4}
                        gap={1.5}
                    >
                        <Home size={14} />
                        Go to Library
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)' }}
                        onClick={() => window.location.reload()}
                        px={4}
                        gap={1.5}
                    >
                        <RefreshCw size={14} />
                        Reload
                    </Button>
                </Flex>
                <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    color="var(--text-secondary)"
                    _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                    onClick={() => void handleCopy()}
                    gap={1.5}
                    px={3}
                >
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? 'Diagnostic info copied' : 'Copy diagnostic info'}
                </Button>
            </Box>
        </Flex>
    );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = {
            hasError: false,
            error: null,
            message: '',
            componentStack: '',
        };
    }

    static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
        return {
            hasError: true,
            error,
            message: error.message || 'An unexpected error occurred.',
        };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        const componentStack = info.componentStack ?? '';
        this.setState({ componentStack });
        recordError(error, {
            source: 'react-boundary',
            componentStack,
        });
        this.props.onError?.(error, info);
    }

    componentDidUpdate(prevProps: ErrorBoundaryProps): void {
        if (
            this.state.hasError &&
            haveResetKeysChanged(prevProps.resetKeys, this.props.resetKeys)
        ) {
            this.handleReset();
        }
    }

    handleReset = () => {
        this.setState({
            hasError: false,
            error: null,
            message: '',
            componentStack: '',
        });
    };

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        const context: ErrorFallbackContext = {
            error: this.state.error,
            message: this.state.message,
            componentStack: this.state.componentStack,
            reset: this.handleReset,
        };

        if (typeof this.props.fallback === 'function') {
            return this.props.fallback(context);
        }

        if (this.props.fallback !== undefined) {
            return this.props.fallback;
        }

        return (
            <DefaultErrorFallback
                {...context}
                onNavigateHome={this.props.onNavigateHome}
            />
        );
    }
}
