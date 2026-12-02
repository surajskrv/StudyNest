import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Box, Flex, Heading, Text, Button } from '@chakra-ui/react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
    children: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, message: '' };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return {
            hasError: true,
            message: error.message || 'An unexpected error occurred.',
        };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        console.error('Unhandled application error:', error, info.componentStack);
    }

    handleReset = () => {
        this.setState({ hasError: false, message: '' });
    };

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <Flex
                minH="100vh"
                bg="var(--bg-primary)"
                color="var(--text-primary)"
                align="center"
                justify="center"
                p={6}
            >
                <Box
                    maxW="440px"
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
                        <AlertTriangle size={24} color="#ef4444" />
                    </Flex>
                    <Heading size="md" mb={2}>Something went wrong</Heading>
                    <Text fontSize="sm" color="var(--text-secondary)" mb={5}>
                        {this.state.message}
                    </Text>
                    <Flex gap={3} justify="center" wrap="wrap">
                        <Button
                            size="sm"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={this.handleReset}
                            px={4}
                            gap={1.5}
                        >
                            <RotateCcw size={14} />
                            Try Again
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _hover={{ bg: 'var(--bg-hover)' }}
                            onClick={() => {
                                window.location.href = '/';
                            }}
                            px={4}
                            gap={1.5}
                        >
                            <Home size={14} />
                            Back to Library
                        </Button>
                    </Flex>
                </Box>
            </Flex>
        );
    }
}
