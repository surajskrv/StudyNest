import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Box,
    Flex,
    Text,
    Input,
    Button,
    SimpleGrid,
    Spinner,
    Badge,
    HStack,
    VStack,
    Heading,
} from '@chakra-ui/react';
import { Search, BookOpen, ListVideo } from 'lucide-react';
import {
    searchEducationalVideos,
    addVideoFromSearch,
    addPlaylistFromSearch,
    type SearchResult,
} from '../services/youtube';
import { db } from '../db/db';
import { FilterPills } from '../components/ui/FilterPills';
import { SearchResultCard } from '../features/search/SearchResultCard';

const SUBJECTS = [
    'Physics',
    'Mathematics',
    'Chemistry',
    'Biology',
    'Computer Science',
    'History',
    'Economics',
    'English Grammar',
    'Organic Chemistry',
    'Calculus',
    'JEE',
    'NEET',
    'UPSC',
];

type SearchFilter = 'medium' | 'long' | 'any' | 'playlist';

export function SearchPage() {
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [filter, setFilter] = useState<SearchFilter>('medium');
    const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
    const [addingId, setAddingId] = useState<string | null>(null);
    const [nextPageToken, setNextPageToken] = useState<string | null>(null);

    const filterOptions = useMemo(
        () => [
            { value: 'medium' as const, label: '4–20 min' },
            { value: 'long' as const, label: '> 20 min' },
            { value: 'any' as const, label: 'Any length' },
            { value: 'playlist' as const, label: 'Playlists', icon: <ListVideo size={12} /> },
        ],
        [],
    );

    const doSearch = useCallback(
        async (searchQuery: string, pageToken?: string, overrideFilter?: SearchFilter) => {
            if (!searchQuery.trim()) return;
            const activeFilter = overrideFilter ?? filter;
            const searchType = activeFilter === 'playlist' ? 'playlist' : 'video';
            const duration = activeFilter === 'playlist' ? undefined : activeFilter;

            setLoading(true);
            setError(null);
            try {
                const data = await searchEducationalVideos(searchQuery, {
                    type: searchType,
                    duration,
                    pageToken,
                });
                setResults((prev) => (pageToken ? [...prev, ...data.results] : data.results));
                setNextPageToken(data.nextPageToken);

                const [existingVideos, existingPlaylists] = await Promise.all([
                    db.videos.toArray(),
                    db.playlists.toArray(),
                ]);
                setAddedIds(
                    new Set([...existingVideos.map((v) => v.id), ...existingPlaylists.map((p) => p.id)]),
                );
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Search failed');
                if (!pageToken) setResults([]);
            } finally {
                setLoading(false);
            }
        },
        [filter],
    );

    const handleSearch = (e?: React.FormEvent) => {
        e?.preventDefault();
        void doSearch(query);
    };

    const handleFilterChange = (nextFilter: SearchFilter) => {
        setFilter(nextFilter);
        if (query.trim().length >= 2) {
            void doSearch(query, undefined, nextFilter);
        }
    };

    const handleSubjectClick = (subject: string) => {
        const q = filter === 'playlist' ? `${subject} full course` : `${subject} lecture OR tutorial OR class`;
        setQuery(q);
        void doSearch(q);
    };

    const handleAdd = async (result: SearchResult) => {
        if (addedIds.has(result.id) || addingId) return;
        setAddingId(result.id);
        try {
            if (result.type === 'playlist') {
                await addPlaylistFromSearch(result);
            } else {
                await addVideoFromSearch(result);
            }
            setAddedIds((prev) => new Set(prev).add(result.id));
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to add to library');
        } finally {
            setAddingId(null);
        }
    };

    return (
        <Box py={{ base: 5, md: 7 }} px={{ base: 3, md: 6 }} maxW="1280px" mx="auto">
            <VStack gap={6} align="stretch">
                <Box>
                    <Flex align="center" gap={2} mb={1}>
                        <BookOpen size={22} color="var(--text-primary)" />
                        <Heading size="lg" color="var(--text-primary)">Study Search</Heading>
                    </Flex>
                    <Text color="var(--text-secondary)" fontSize="sm">
                        Search educational content from YouTube (Education category) without algorithmic distractions.
                    </Text>
                </Box>

                <form onSubmit={handleSearch}>
                    <Flex gap={2} direction={{ base: 'column', sm: 'row' }}>
                        <Box position="relative" flex={1}>
                            <Box position="absolute" left={3} top="50%" transform="translateY(-50%)" zIndex={1}>
                                <Search size={16} color="var(--text-muted)" />
                            </Box>
                            <Input
                                placeholder="Search lectures, topics, exams... (e.g. Class 12 Physics Chapter 1)"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                pl={10}
                                size="lg"
                                bg="var(--bg-secondary)"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                _placeholder={{ color: 'var(--text-muted)' }}
                                _focus={{ borderColor: 'var(--text-secondary)', boxShadow: '0 0 0 1px var(--text-secondary)' }}
                                _hover={{ borderColor: 'var(--border-hover)' }}
                            />
                        </Box>
                        <Button
                            type="submit"
                            size="lg"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            loading={loading}
                            px={6}
                            gap={2}
                        >
                            <Search size={17} />
                            Search
                        </Button>
                    </Flex>

                    <HStack gap={2} mt={3} wrap="wrap">
                        <Text fontSize="xs" color="var(--text-muted)" mr={1}>Filter:</Text>
                        <FilterPills options={filterOptions} value={filter} onChange={handleFilterChange} />
                    </HStack>
                </form>

                <Box>
                    <Text fontSize="xs" fontWeight="600" textTransform="uppercase" letterSpacing="0.04em" mb={2.5} color="var(--text-muted)">
                        Quick subjects
                    </Text>
                    <Flex gap={2} wrap="wrap">
                        {SUBJECTS.map((s) => (
                            <Button
                                key={s}
                                size="xs"
                                variant="outline"
                                borderRadius="full"
                                px={3}
                                bg="var(--bg-secondary)"
                                borderColor="var(--border-color)"
                                color="var(--text-secondary)"
                                _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)', color: 'var(--text-primary)' }}
                                onClick={() => handleSubjectClick(s)}
                            >
                                {s}
                            </Button>
                        ))}
                    </Flex>
                </Box>

                {error && (
                    <Box
                        bg="rgba(239, 68, 68, 0.12)"
                        borderWidth="1px"
                        borderColor="rgba(239, 68, 68, 0.35)"
                        color="#fca5a5"
                        p={3}
                        borderRadius="md"
                        fontSize="sm"
                    >
                        {error}
                    </Box>
                )}

                {loading && results.length === 0 ? (
                    <Flex justify="center" py={12}>
                        <Spinner size="lg" color="var(--text-secondary)" />
                    </Flex>
                ) : results.length > 0 ? (
                    <>
                        <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} gap={4}>
                            {results.map((r) => (
                                <SearchResultCard
                                    key={r.id}
                                    result={r}
                                    isAdded={addedIds.has(r.id)}
                                    isAdding={addingId === r.id}
                                    onAdd={(item) => void handleAdd(item)}
                                    onOpen={(item) =>
                                        navigate(item.type === 'playlist' ? `/playlist/${item.id}` : `/watch/${item.id}`)
                                    }
                                />
                            ))}
                        </SimpleGrid>

                        {nextPageToken && (
                            <Flex justify="center" mt={4}>
                                <Button
                                    variant="outline"
                                    borderColor="var(--border-color)"
                                    color="var(--text-primary)"
                                    _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                                    onClick={() => void doSearch(query, nextPageToken)}
                                    loading={loading}
                                    px={6}
                                >
                                    Load more
                                </Button>
                            </Flex>
                        )}
                    </>
                ) : (
                    !loading &&
                    query && (
                        <Text textAlign="center" color="var(--text-muted)" py={8} fontSize="sm">
                            No results found. Try a different query or subject.
                        </Text>
                    )
                )}

                {!query && !loading && results.length === 0 && (
                    <Box
                        textAlign="center"
                        py={12}
                        px={4}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="xl"
                        color="var(--text-secondary)"
                    >
                        <Text mb={2} fontWeight="500" color="var(--text-primary)">
                            Search for any study topic above
                        </Text>
                        <Text fontSize="sm" color="var(--text-muted)">
                            Results are filtered to YouTube’s{' '}
                            <Badge bg="var(--bg-tertiary)" color="var(--text-primary)" borderWidth="1px" borderColor="var(--border-color)" px={2} py={0.5} borderRadius="md">
                                Education
                            </Badge>{' '}
                            category and prefer longer lectures.
                        </Text>
                    </Box>
                )}
            </VStack>
        </Box>
    );
}
