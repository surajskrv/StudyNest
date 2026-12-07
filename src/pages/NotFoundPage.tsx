import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Flex, Heading, Text } from '@chakra-ui/react';
import { Compass, Home, Search } from 'lucide-react';

export function NotFoundPage() {
    return (
        <Flex
            minH="70vh"
            align="center"
            justify="center"
            px={4}
            py={10}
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
                    bg="var(--bg-tertiary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    align="center"
                    justify="center"
                    color="var(--text-secondary)"
                >
                    <Compass size={22} aria-hidden="true" />
                </Flex>
                <Text fontSize="xs" fontFamily="mono" color="var(--text-secondary)" mb={1}>
                    404
                </Text>
                <Heading size="md" color="var(--text-primary)" mb={2}>
                    Page not found
                </Heading>
                <Text fontSize="sm" color="var(--text-secondary)" mb={5}>
                    This link does not match any StudyNest page. Head back to your library or search YouTube lectures.
                </Text>
                <Flex gap={3} justify="center" wrap="wrap">
                    <RouterLink to="/">
                        <Button
                            size="sm"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            px={4}
                            gap={1.5}
                        >
                            <Home size={14} />
                            Go to Library
                        </Button>
                    </RouterLink>
                    <RouterLink to="/search">
                        <Button
                            size="sm"
                            variant="outline"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _hover={{ bg: 'var(--bg-hover)' }}
                            px={4}
                            gap={1.5}
                        >
                            <Search size={14} />
                            Search YouTube
                        </Button>
                    </RouterLink>
                </Flex>
            </Box>
        </Flex>
    );
}
