import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';

import { fetchPokemonPage, fetchPokemonTypes } from '../api';
import PokemonCard from '../components/PokemonCard';
import { PokemonContext } from '../PokemonContext';

const PAGE_SIZE = 36;
const ABOVE_THE_FOLD_CARDS = 12;
const EMPTY_PREFETCH = { key: null, page: 0, promise: null, controller: null };

export default function Pokedex() {
  const { chooseFighter } = useContext(PokemonContext);
  const navigate = useNavigate();
  const { side } = useParams();

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [types, setTypes] = useState({ retry: 0, list: [] });
  const [feed, setFeed] = useState({
    key: null,
    items: [],
    page: 0,
    total: 0,
    rosterTotal: 0,
    totalPages: 0,
    error: null,
    loadingMore: false,
  });

  const sentinelRef = useRef(null);
  const activeKeyRef = useRef(null);
  const loadingMoreRef = useRef(false);
  const prefetchRef = useRef(EMPTY_PREFETCH);

  const isValidSide = side === 'player' || side === 'opponent';

  useEffect(() => {
    if (searchTerm === debouncedSearch) return;
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), searchTerm ? 250 : 0);
    return () => clearTimeout(timer);
  }, [searchTerm, debouncedSearch]);

  useEffect(() => {
    if (!isValidSide) return;
    const controller = new AbortController();
    fetchPokemonTypes({ signal: controller.signal })
      .then((list) => setTypes({ retry: retryCount, list }))
      .catch(() => {});
    return () => controller.abort();
  }, [isValidSide, retryCount]);

  const queryKey = `${debouncedSearch}\0${selectedType}\0${retryCount}`;

  const startPageFetch = useCallback((key, page, search, type) => {
    prefetchRef.current.controller?.abort();
    const controller = new AbortController();
    const promise = fetchPokemonPage({
      search,
      type,
      page,
      limit: PAGE_SIZE,
      signal: controller.signal,
    })
      .then((data) => ({ ok: true, data }))
      .catch((err) => {
        if (prefetchRef.current.controller === controller) prefetchRef.current = EMPTY_PREFETCH;
        return { ok: false, err };
      });

    const entry = { key, page, promise, controller };
    prefetchRef.current = entry;
    return entry;
  }, []);

  useEffect(() => {
    if (!isValidSide) return;

    activeKeyRef.current = queryKey;
    loadingMoreRef.current = false;
    prefetchRef.current.controller?.abort();
    prefetchRef.current = EMPTY_PREFETCH;

    const controller = new AbortController();
    fetchPokemonPage({
      search: debouncedSearch,
      type: selectedType,
      page: 1,
      limit: PAGE_SIZE,
      signal: controller.signal,
    })
      .then((data) => {
        if (activeKeyRef.current !== queryKey) return;
        setFeed({
          key: queryKey,
          items: data.items,
          page: 1,
          total: data.total,
          rosterTotal: data.rosterTotal,
          totalPages: data.totalPages,
          error: null,
          loadingMore: false,
        });
        if (data.totalPages >= 2) startPageFetch(queryKey, 2, debouncedSearch, selectedType);
      })
      .catch((err) => {
        if (err.name === 'AbortError' || activeKeyRef.current !== queryKey) return;
        setFeed({
          key: queryKey,
          items: [],
          page: 0,
          total: 0,
          rosterTotal: 0,
          totalPages: 0,
          error: err.message,
          loadingMore: false,
        });
      });

    return () => {
      activeKeyRef.current = null;
      controller.abort();
      prefetchRef.current.controller?.abort();
    };
  }, [isValidSide, debouncedSearch, selectedType, queryKey, startPageFetch]);

  const isInitialLoading = feed.key !== queryKey;
  const hasMore = feed.key === queryKey && feed.page < feed.totalPages;
  const currentPage = feed.key === queryKey ? feed.page : 0;

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMoreRef.current || activeKeyRef.current !== queryKey) return;

    const nextPage = currentPage + 1;
    loadingMoreRef.current = true;
    setFeed((prev) => (prev.key === queryKey ? { ...prev, loadingMore: true, error: null } : prev));

    const cached = prefetchRef.current;
    const request =
      cached.key === queryKey && cached.page === nextPage && cached.promise
        ? cached
        : startPageFetch(queryKey, nextPage, debouncedSearch, selectedType);

    try {
      const result = await request.promise;
      if (prefetchRef.current === request) prefetchRef.current = EMPTY_PREFETCH;
      if (activeKeyRef.current !== queryKey) return;

      if (!result.ok) {
        setFeed((prev) => (prev.key === queryKey ? { ...prev, loadingMore: false, error: result.err.message } : prev));
        return;
      }

      const { data } = result;
      setFeed((prev) =>
        prev.key === queryKey
          ? {
              ...prev,
              items: [...prev.items, ...data.items],
              page: nextPage,
              total: data.total,
              rosterTotal: data.rosterTotal,
              totalPages: data.totalPages,
              error: null,
              loadingMore: false,
            }
          : prev,
      );

      if (nextPage + 1 <= data.totalPages) {
        startPageFetch(queryKey, nextPage + 1, debouncedSearch, selectedType);
      }
    } finally {
      if (activeKeyRef.current === queryKey) loadingMoreRef.current = false;
    }
  }, [hasMore, queryKey, currentPage, debouncedSearch, selectedType, startPageFetch]);

  useEffect(() => {
    if (!isValidSide || !hasMore || feed.error || feed.loadingMore) return;
    const target = sentinelRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [isValidSide, hasMore, feed.error, feed.loadingMore, loadMore]);

  if (!isValidSide) return <Navigate to="/arena" replace />;

  const items = feed.items;
  const error = feed.key === queryKey ? feed.error : null;
  const total = feed.total;
  const rosterTotal = feed.rosterTotal;
  const isSelectingPlayer = side === 'player';

  const handleCardClick = (pokemon) => {
    chooseFighter(side, pokemon);
    navigate('/arena');
  };

  const clearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setSelectedType('');
  };

  const summary =
    isInitialLoading && items.length === 0
      ? 'Loading Pokemon...'
      : total === rosterTotal
        ? `Showing ${items.length} of ${rosterTotal} Pokemon`
        : `Showing ${items.length} of ${total} matching Pokemon (${rosterTotal} total)`;

  return (
    <div className="min-h-screen bg-slate-800 p-4">
      <div className="mx-auto max-w-7xl">
        <header className="mb-4 sm:mb-6">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-4">
              <button onClick={() => navigate('/arena')} className="btn btn-ghost btn-sm sm:btn-md text-white">
                ← Back
              </button>
              <h1 className="text-xl font-bold text-white drop-shadow-lg sm:text-2xl md:text-3xl">
                {isSelectingPlayer ? 'Choose Your Pokemon' : 'Choose Opponent'}
              </h1>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <input
                type="text"
                placeholder="Search Pokemon..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input w-full bg-white/90 text-gray-900 placeholder:text-gray-500 sm:w-48 md:w-64"
              />
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="select w-full bg-white/90 text-gray-900 sm:w-36">
                <option value="">All Types</option>
                {types.list.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="mt-2 text-center text-sm text-white/70 sm:text-left">{summary}</p>
        </header>

        <main>
          {error && items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-white">
              <p className="text-lg text-red-300">{error}</p>
              <button onClick={() => setRetryCount((c) => c + 1)} className="btn btn-ghost mt-4">
                Try again
              </button>
            </div>
          ) : isInitialLoading && items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-white/80">
              <p className="text-lg">Loading Pokemon...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-white">
              <p className="text-lg">No Pokemon found matching your criteria</p>
              <button onClick={clearFilters} className="btn btn-ghost mt-4">
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div
                className={`flex flex-wrap justify-center gap-4 transition-opacity sm:gap-6 ${isInitialLoading ? 'opacity-60' : 'opacity-100'}`}>
                {items.map((pokemon, index) => {
                  const belowFold = index >= ABOVE_THE_FOLD_CARDS;
                  return (
                    <button
                      type="button"
                      key={pokemon.id}
                      aria-label={`Choose ${pokemon.name.english}`}
                      className={`group w-[calc(50%-0.5rem)] cursor-pointer sm:w-auto ${belowFold ? 'pokedex-card-deferred' : ''}`}
                      onClick={() => handleCardClick(pokemon)}>
                      <PokemonCard pokemon={pokemon} size="sm" lazy={belowFold} />
                    </button>
                  );
                })}
              </div>

              {error ? (
                <div className="flex flex-col items-center justify-center py-8 text-white">
                  <p className="text-sm text-red-300 sm:text-base">{error}</p>
                  <button onClick={loadMore} className="btn btn-ghost btn-sm mt-2">
                    Try again
                  </button>
                </div>
              ) : (
                hasMore && (
                  <div ref={sentinelRef} className="py-8 text-center text-sm text-white/70">
                    {feed.loadingMore ? 'Loading more Pokemon...' : ''}
                  </div>
                )
              )}
            </>
          )}
        </main>

        <ScrollToTopButton />
      </div>
    </div>
  );
}

function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = () => setIsVisible(window.scrollY > 300);
    window.addEventListener('scroll', toggleVisibility);
    return () => window.removeEventListener('scroll', toggleVisibility);
  }, []);

  if (!isVisible) return null;

  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed right-4 bottom-4 z-50 flex size-12 cursor-pointer items-center justify-center rounded-full bg-slate-700 text-white shadow-lg transition-transform hover:scale-110 hover:bg-slate-600 active:scale-95 sm:size-14"
      aria-label="Scroll to top">
      <span className="text-xl sm:text-2xl">↑</span>
    </button>
  );
}
