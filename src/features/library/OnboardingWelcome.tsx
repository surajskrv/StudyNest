import { Box, Button, Flex, Heading, SimpleGrid, Text } from '@chakra-ui/react';
import {
    BarChart3,
    Link as LinkIcon,
    ListVideo,
    Play,
    Search,
    Sparkles,
    WifiOff,
    X,
} from 'lucide-react';
import { Link as RouterLink } from 'react-router-dom';
import { SAMPLE_PLAYLIST_URL } from './onboardingState';

interface OnboardingWelcomeProps {
    isOnline: boolean;
    isLoadingSample?: boolean;
    onPasteLink: () => void;
    onTrySample: () => void;
    onDismiss: () => void;
}

const STEPS = [
    {
        step: '1',
        title: 'Add',
        description: 'Paste any YouTube video or playlist link, or search educational courses.',
        icon: LinkIcon,
    },
    {
        step: '2',
        title: 'Watch without distractions',
        description: 'No sidebar recommendations, comments, or end-screen clutter.',
        icon: Play,
    },
    {
        step: '3',
        title: 'Track your focus',
        description: 'Log real study time, streaks, and timestamped notes locally.',
        icon: BarChart3,
    },
] as const;

export function OnboardingWelcome({
    isOnline,
    isLoadingSample = false,
    onPasteLink,
    onTrySample,
    onDismiss,
}: OnboardingWelcomeProps) {
    const hasSample = SAMPLE_PLAYLIST_URL.trim().length > 0;

    return (
        <Box
            p={{ base: 5, md: 7 }}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="2xl"
            position="relative"
        >
            <Button
                type="button"
                size="xs"
                variant="ghost"
                position="absolute"
                top={3}
                right={3}
                color="var(--text-secondary)"
                _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                onClick={onDismiss}
                aria-label="Dismiss welcome guide"
                gap={1}
            >
                Skip
                <X size={14} />
            </Button>

            <Flex direction="column" align={{ base: 'flex-start', md: 'center' }} textAlign={{ base: 'left', md: 'center' }} mb={6} pr={{ base: 14, md: 0 }}>
                <Flex
                    align="center"
                    justify="center"
                    w={11}
                    h={11}
                    borderRadius="full"
                    bg="var(--bg-tertiary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    mb={3}
                >
                    <Sparkles size={20} />
                </Flex>
                <Heading size="lg" color="var(--text-primary)" mb={1.5}>
                    Welcome to StudyNest
                </Heading>
                <Text color="var(--text-secondary)" fontSize="sm" maxW="460px">
                    Your distraction-free study space.
                </Text>
            </Flex>

            {!isOnline && (
                <Flex
                    align="center"
                    gap={2.5}
                    p={3}
                    mb={5}
                    borderRadius="lg"
                    bg="rgba(245, 158, 11, 0.12)"
                    borderWidth="1px"
                    borderColor="rgba(245, 158, 11, 0.35)"
                >
                    <WifiOff size={16} color="#fde68a" style={{ flexShrink: 0 }} />
                    <Text fontSize="xs" color="#fde68a" lineHeight="1.5">
                        You&apos;re currently offline. Saved videos, timestamped notes, and local study analytics all work offline once added—connect to the internet to add your first YouTube video or search.
                    </Text>
                </Flex>
            )}

            {/* Primary Actions */}
            <Flex
                justify={{ base: 'stretch', md: 'center' }}
                direction={{ base: 'column', sm: 'row' }}
                gap={2.5}
                wrap="wrap"
                mb={6}
            >
                <Button
                    type="button"
                    size="md"
                    bg="var(--accent)"
                    color="var(--bg-primary)"
                    _hover={{ bg: 'var(--accent-hover)' }}
                    disabled={!isOnline}
                    onClick={onPasteLink}
                    px={4}
                    gap={2}
                    fontWeight="600"
                    title={isOnline ? 'Paste a YouTube link' : 'Connect to the internet to add videos'}
                >
                    <LinkIcon size={15} />
                    Paste a YouTube link
                </Button>

                {isOnline ? (
                    <RouterLink to="/search">
                        <Button
                            type="button"
                            size="md"
                            w={{ base: '100%', sm: 'auto' }}
                            variant="outline"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                            px={4}
                            gap={2}
                        >
                            <Search size={15} />
                            Search study videos
                        </Button>
                    </RouterLink>
                ) : (
                    <Button
                        type="button"
                        size="md"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-secondary)"
                        disabled
                        px={4}
                        gap={2}
                        title="Connect to the internet to search YouTube"
                    >
                        <Search size={15} />
                        Search study videos
                    </Button>
                )}

                {hasSample && (
                    <Button
                        type="button"
                        size="md"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        disabled={!isOnline}
                        loading={isLoadingSample}
                        loadingText="Loading sample..."
                        onClick={onTrySample}
                        px={4}
                        gap={2}
                        title={isOnline ? 'Import a sample study playlist' : 'Connect to the internet to load sample'}
                    >
                        <ListVideo size={15} />
                        Try a sample playlist
                    </Button>
                )}
            </Flex>

            {/* 3-step How It Works row */}
            <SimpleGrid columns={{ base: 1, md: 3 }} gap={3}>
                {STEPS.map(({ step, title, description, icon: Icon }) => (
                    <Box
                        key={step}
                        p={3.5}
                        borderRadius="xl"
                        bg="var(--bg-tertiary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                    >
                        <Flex align="center" gap={2} mb={1.5}>
                            <Flex
                                align="center"
                                justify="center"
                                w={6}
                                h={6}
                                borderRadius="full"
                                bg="var(--bg-active)"
                                color="var(--text-primary)"
                                fontSize="xs"
                                fontWeight="700"
                                flexShrink={0}
                            >
                                <Icon size={13} />
                            </Flex>
                            <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                                {step}. {title}
                            </Text>
                        </Flex>
                        <Text fontSize="xs" color="var(--text-secondary)" lineHeight="1.5">
                            {description}
                        </Text>
                    </Box>
                ))}
            </SimpleGrid>
        </Box>
    );
}
