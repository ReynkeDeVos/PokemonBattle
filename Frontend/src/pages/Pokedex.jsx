import { useContext, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';

import { fetchPokemonPage, fetchPokemonTypes } from '../api';
import PokemonCard from '../components/PokemonCard';
import { PokemonContext } from '../PokemonContext';

const PAGE_SIZE = 24;

export default function Pokedex() {
  const { chooseFighter } = useContext(PokemonContext);
  const navigate = useNavigate();
  const { side } = useParams();

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [types, setTypes] = useState({ retry: 0, list: [] });
  const [response, setResponse] = useState({ key: null, data: null, error: null });

  const isValidSide = side === 'player' || side === 'opponent';

  useEffect(() => {
    if (searchTerm === debouncedSearch) return;
    const timer = setTimeout(
      () => {
        setDebouncedSearch(searchTerm);
        setPage(1);
      },
      searchTerm ? 250 : 0,
    );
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

  const requestKey = `${debouncedSearch}\0${selectedType}\0${page}\0${retryCount}`;

  useEffect(() => {
    if (!isValidSide) return;

    const controller = new AbortController();
    fetchPokemonPage({
      search: debouncedSearch,
      type: selectedType,
      page,
      limit: PAGE_SIZE,
      signal: controller.signal,
    })
      .then((data) => setResponse({ key: requestKey, data, error: null }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResponse({ key: requestKey, data: null, error: err.message });
      });

    return () => controller.abort();
  }, [isValidSide, debouncedSearch, selectedType, page, requestKey]);

  if (!isValidSide) return <Navigate to="/arena" replace />;

  const loading = response.key !== requestKey;
  const data = response.data;
  const error = response.key === requestKey ? response.error : null;
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const rosterTotal = data?.rosterTotal ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const isSelectingPlayer = side === 'player';

  const handleCardClick = (pokemon) => {
    chooseFighter(side, pokemon);
    navigate('/arena');
  };

  const changePage = (nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setSelectedType('');
    setPage(1);
  };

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
                  setPage(1);
                }}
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

          <p className="mt-2 text-center text-sm text-white/70 sm:text-left">
            {loading && !data
              ? 'Loading Pokemon...'
              : `Showing ${items.length} of ${total} matching Pokemon (${rosterTotal} total)`}
          </p>
        </header>

        <main>
          {error ? (
            <div className="flex flex-col items-center justify-center py-12 text-white">
              <p className="text-lg text-red-300">{error}</p>
              <button onClick={() => setRetryCount((c) => c + 1)} className="btn btn-ghost mt-4">
                Try again
              </button>
            </div>
          ) : loading && items.length === 0 ? (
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
                className={`flex flex-wrap justify-center gap-4 transition-opacity sm:gap-6 ${loading ? 'opacity-60' : 'opacity-100'}`}>
                {items.map((pokemon) => (
                  <button
                    type="button"
                    key={pokemon.id}
                    aria-label={`Choose ${pokemon.name.english}`}
                    className="group w-[calc(50%-0.5rem)] cursor-pointer sm:w-auto"
                    onClick={() => handleCardClick(pokemon)}>
                    <PokemonCard pokemon={pokemon} size="sm" />
                  </button>
                ))}
              </div>

              {totalPages > 1 && (
                <nav aria-label="Pokedex pages" className="mt-8 flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => changePage(page - 1)}
                    disabled={page <= 1 || loading}
                    className="btn btn-sm sm:btn-md">
                    ← Previous
                  </button>
                  <span className="text-sm font-medium text-white/80 sm:text-base">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => changePage(page + 1)}
                    disabled={page >= totalPages || loading}
                    className="btn btn-sm sm:btn-md">
                    Next →
                  </button>
                </nav>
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
