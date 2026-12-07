import { useContext, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';

import { fetchPokemonPage, fetchPokemonTypes } from '../api';
import PokemonCard from '../components/PokemonCard';
import { PokemonContext } from '../PokemonContext';

const PAGE_SIZE = 36;
const ABOVE_THE_FOLD_CARDS = 12;
const EMPTY_PREFETCH = { filterKey: null, page: 0, promise: null, controller: null };

function startPrefetch(prefetchRef, filterKey, page, search, type) {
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

  const entry = { filterKey, page, promise, controller };
  prefetchRef.current = entry;
  return entry;
}

export default function Pokedex() {
  const { chooseFighter } = useContext(PokemonContext);
  const navigate = useNavigate();
  const { side } = useParams();

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [requestedPage, setRequestedPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [types, setTypes] = useState([]);
  const [feed, setFeed] = useState({
    filterKey: null,
    requestKey: null,
    loadedPage: 0,
    items: [],
    total: 0,
    rosterTotal: 0,
    totalPages: 0,
    error: null,
  });

  const sentinelRef = useRef(null);
  const prefetchRef = useRef(EMPTY_PREFETCH);

  const isValidSide = side === 'player' || side === 'opponent';

  useEffect(() => {
    if (searchTerm === debouncedSearch) return;
    const timer = setTimeout(
      () => {
        setDebouncedSearch(searchTerm);
        setRequestedPage(1);
      },
      searchTerm ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [searchTerm, debouncedSearch]);

  useEffect(() => {
    if (!isValidSide || types.length > 0) return;
    void retryCount;
    const controller = new AbortController();
    fetchPokemonTypes({ signal: controller.signal })
      .then(setTypes)
      .catch(() => {});
    return () => controller.abort();
  }, [isValidSide, retryCount, types.length]);

  const filterKey = `${debouncedSearch}\0${selectedType}`;
  const requestKey = `${filterKey}\0${requestedPage}\0${retryCount}`;

  // Abort and drop prefetches only on filter change, retry, or unmount so page increments reuse them.
  useEffect(() => {
    if (!isValidSide) return;
    return () => {
      prefetchRef.current.controller?.abort();
      prefetchRef.current = EMPTY_PREFETCH;
    };
  }, [isValidSide, filterKey, retryCount]);

  useEffect(() => {
    if (!isValidSide) return;

    let cancelled = false;
    const controller = new AbortController();

    const cached = prefetchRef.current;
    const isCached = cached.filterKey === filterKey && cached.page === requestedPage && cached.promise;
    const requestPromise = isCached
      ? cached.promise
      : fetchPokemonPage({
          search: debouncedSearch,
          type: selectedType,
          page: requestedPage,
          limit: PAGE_SIZE,
          signal: controller.signal,
        })
          .then((data) => ({ ok: true, data }))
          .catch((err) => ({ ok: false, err }));

    requestPromise.then((result) => {
      if (isCached && prefetchRef.current === cached) prefetchRef.current = EMPTY_PREFETCH;
      if (cancelled) return;

      if (!result.ok) {
        setFeed((prev) => {
          const keepLoaded = requestedPage > 1 && prev.filterKey === filterKey;
          return {
            filterKey,
            requestKey,
            loadedPage: keepLoaded ? prev.loadedPage : 0,
            items: keepLoaded ? prev.items : [],
            total: keepLoaded ? prev.total : 0,
            rosterTotal: keepLoaded ? prev.rosterTotal : 0,
            totalPages: keepLoaded ? prev.totalPages : 0,
            error: result.err.message,
          };
        });
        return;
      }

      const { data } = result;
      setFeed((prev) => ({
        filterKey,
        requestKey,
        loadedPage: requestedPage,
        items: requestedPage === 1 || prev.filterKey !== filterKey ? data.items : [...prev.items, ...data.items],
        total: data.total,
        rosterTotal: data.rosterTotal,
        totalPages: data.totalPages,
        error: null,
      }));

      if (requestedPage < data.totalPages) {
        startPrefetch(prefetchRef, filterKey, requestedPage + 1, debouncedSearch, selectedType);
      }
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [isValidSide, debouncedSearch, selectedType, requestedPage, filterKey, requestKey]);

  const loading = feed.requestKey !== requestKey;
  const isInitialLoading = loading && (feed.filterKey !== filterKey || requestedPage === 1);
  const isLoadingMore = loading && !isInitialLoading;
  const hasMore = !isInitialLoading && feed.filterKey === filterKey && feed.loadedPage < feed.totalPages;
  const error = feed.requestKey === requestKey ? feed.error : null;

  useEffect(() => {
    if (!isValidSide || !hasMore || loading || error) return;
    const target = sentinelRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        setRequestedPage((p) => p + 1);
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [isValidSide, hasMore, loading, error]);

  if (!isValidSide) return <Navigate to="/arena" replace />;

  const items = feed.items;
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
    setRequestedPage(1);
  };

  const summary =
    error && items.length === 0
      ? null
      : isInitialLoading && items.length === 0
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
                onChange={(e) => {
                  setSelectedType(e.target.value);
                  setRequestedPage(1);
                }}
                className="select w-full bg-white/90 text-gray-900 sm:w-36">
                <option value="">All Types</option>
                {types.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {summary && <p className="mt-2 text-center text-sm text-white/70 sm:text-left">{summary}</p>}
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
                  <button onClick={() => setRetryCount((c) => c + 1)} className="btn btn-ghost btn-sm mt-2">
                    Try again
                  </button>
                </div>
              ) : (
                hasMore && (
                  <div ref={sentinelRef} className="py-8 text-center text-sm text-white/70">
                    {isLoadingMore ? 'Loading more Pokemon...' : ''}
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
