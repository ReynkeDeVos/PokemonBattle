const API_URL = import.meta.env?.VITE_API_URL ?? 'https://pokemonbattle-5ur0.onrender.com';
const FALLBACK_ERROR = 'Could not load the Pokémon. Please check your connection and try again.';

const isValidPokemon = (p) =>
  Boolean(
    p?.id &&
    p?.name?.english &&
    p?.base &&
    Array.isArray(p?.type) &&
    p?.sprites?.artwork &&
    p?.sprites?.frontGif &&
    p?.sprites?.backGif,
  );

async function requestJson(path, { signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error(FALLBACK_ERROR, { cause: err });
  }

  const data = await res.json().catch(() => null);
  if (typeof data?.error === 'string') throw new Error(data.error);
  if (!res.ok || !data) throw new Error(FALLBACK_ERROR);
  return data;
}

export async function fetchRandomPokemon({ signal } = {}) {
  const data = await requestJson('/pokemon/random', { signal });
  if (!isValidPokemon(data)) throw new Error(FALLBACK_ERROR);
  return data;
}

export async function fetchPokemonById(id, { signal } = {}) {
  const data = await requestJson(`/pokemon/${encodeURIComponent(id)}`, { signal });
  if (!isValidPokemon(data)) throw new Error(FALLBACK_ERROR);
  return data;
}

export async function fetchPokemonPage({ search = '', type = '', page = 1, limit = 24, signal } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search.trim()) params.set('search', search.trim());
  if (type) params.set('type', type);
  const data = await requestJson(`/pokemon?${params}`, { signal });
  if (!Array.isArray(data.items) || !data.items.every(isValidPokemon)) throw new Error(FALLBACK_ERROR);
  return data;
}
