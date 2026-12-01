import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Flex,
  Text,
  Input,
  Button,
  SimpleGrid,
  Image,
  Spinner,
  Badge,
  HStack,
  VStack,
  Heading,
} from '@chakra-ui/react';
import { Search, Plus, Check, BookOpen, Play } from 'lucide-react';
import {
  searchEducationalVideos,
  addVideoFromSearch,
  type SearchResult,
} from '../services/youtube';
import { db } from '../db/db';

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

const DURATION_OPTIONS: { value: 'medium' | 'long' | 'any'; label: string }[] = [
  { value: 'medium', label: '4–20 min' },
  { value: 'long', label: '> 20 min' },
  { value: 'any', label: 'Any length' },
];

export function SearchPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState<'medium' | 'long' | 'any'>('medium');
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [addingId, setAddingId] = useState<string | null>(null);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);

  const doSearch = useCallback(
    async (searchQuery: string, pageToken?: string) => {
      if (!searchQuery.trim()) return;
      setLoading(true);
      setError(null);
      try {
        const data = await searchEducationalVideos(searchQuery, {
          duration,
          pageToken,
        });
        if (pageToken) {
          setResults((prev) => [...prev, ...data.results]);
        } else {
          setResults(data.results);
        }
        setNextPageToken(data.nextPageToken);

        // Mark already-in-library videos
        const existing = await db.videos.toArray();
        const ids = new Set(existing.map((v) => v.id));
        setAddedIds(ids);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search failed');
        if (!pageToken) setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [duration],
  );

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    void doSearch(query);
  };

  const handleSubjectClick = (subject: string) => {
    const q = `${subject} lecture OR tutorial OR class`;
    setQuery(q);
    void doSearch(q);
  };

  const handleAdd = async (result: SearchResult) => {
    if (addedIds.has(result.id) || addingId) return;
    setAddingId(result.id);
    try {
      await addVideoFromSearch(result);
      setAddedIds((prev) => new Set(prev).add(result.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add video');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <Box py={{ base: 5, md: 8 }} px={{ base: 3, md: 6 }} maxW="1200px" mx="auto">
      <VStack gap={6} align="stretch">
        {/* Header */}
        <Box>
          <Flex align="center" gap={2} mb={1}>
            <BookOpen size={22} color="var(--text-primary)" />
            <Heading size="lg" color="var(--text-primary)">
              Study Search
            </Heading>
          </Flex>
          <Text color="var(--text-secondary)" fontSize="sm">
            Search educational content from YouTube (Education category) without algorithmic distractions.
          </Text>
        </Box>

        {/* Search form */}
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

          {/* Duration pill toggles */}
          <HStack gap={2} mt={3} wrap="wrap">
            <Text fontSize="xs" color="var(--text-muted)" mr={1}>
              Duration:
            </Text>
            {DURATION_OPTIONS.map((opt) => {
              const active = duration === opt.value;
              return (
                <Button
                  key={opt.value}
                  type="button"
                  size="xs"
                  borderRadius="full"
                  px={3}
                  bg={active ? 'var(--accent)' : 'var(--bg-secondary)'}
                  color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                  borderWidth="1px"
                  borderColor={active ? 'var(--accent)' : 'var(--border-color)'}
                  _hover={{
                    bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)',
                    color: active ? 'var(--bg-primary)' : 'var(--text-primary)',
                  }}
                  onClick={() => setDuration(opt.value)}
                >
                  {opt.label}
                </Button>
              );
            })}
          </HStack>
        </form>

        {/* Quick subjects */}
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

        {/* Results */}
        {loading && results.length === 0 ? (
          <Flex justify="center" py={12}>
            <Spinner size="lg" color="var(--text-secondary)" />
          </Flex>
        ) : results.length > 0 ? (
          <>
            <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} gap={4}>
              {results.map((r) => {
                const isAdded = addedIds.has(r.id);
                const isAdding = addingId === r.id;
                return (
                  <Box
                    key={r.id}
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    borderRadius="lg"
                    overflow="hidden"
                    bg="var(--bg-secondary)"
                    _hover={{ transform: 'translateY(-2px)', borderColor: 'var(--border-hover)', boxShadow: 'lg' }}
                    transition="all 0.2s"
                  >
                    <Image
                      src={r.thumbnailUrl}
                      alt={r.title}
                      w="100%"
                      aspectRatio={16 / 9}
                      objectFit="cover"
                    />
                    <Box p={3}>
                      <Text
                        fontWeight="600"
                        fontSize="sm"
                        color="var(--text-primary)"
                        lineClamp={2}
                        minH="2.5em"
                        mb={1}
                      >
                        {r.title}
                      </Text>
                      <Text fontSize="xs" color="var(--text-secondary)" mb={3} lineClamp={1}>
                        {r.channelName}
                      </Text>
                      {isAdded ? (
                        <Flex gap={2}>
                          <Button
                            size="sm"
                            flex={1}
                            bg="rgba(34, 197, 94, 0.15)"
                            color="var(--green)"
                            borderWidth="1px"
                            borderColor="rgba(34, 197, 94, 0.3)"
                            disabled
                            gap={1.5}
                          >
                            <Check size={15} /> Added
                          </Button>
                          <Button
                            size="sm"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => navigate(`/watch/${r.id}`)}
                            px={3}
                            gap={1}
                          >
                            <Play size={14} /> Watch
                          </Button>
                        </Flex>
                      ) : (
                        <Button
                          size="sm"
                          width="100%"
                          variant="outline"
                          borderColor="var(--border-color)"
                          color="var(--text-primary)"
                          _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                          onClick={() => void handleAdd(r)}
                          disabled={isAdding}
                          loading={isAdding}
                          gap={1.5}
                        >
                          <Plus size={15} /> Add to Library
                        </Button>
                      )}
                    </Box>
                  </Box>
                );
              })}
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
              <Badge
                bg="var(--bg-tertiary)"
                color="var(--text-primary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                px={2}
                py={0.5}
                borderRadius="md"
              >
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
