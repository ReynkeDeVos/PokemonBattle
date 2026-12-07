const API_URL = import.meta.env?.VITE_API_URL ?? 'https://pokemonbattle-5ur0.onrender.com';
const FALLBACK_ERROR = 'Could not load the Pokémon. Please check your connection and try again.';

async function requestJson(path, { signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error(FALLBACK_ERROR, { cause: err });
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      typeof data?.detail === 'string' ? data.detail : typeof data?.error === 'string' ? data.error : FALLBACK_ERROR;
    throw new Error(message);
  }
  if (!data) throw new Error(FALLBACK_ERROR);
  return data;
}

export async function fetchRandomPokemon({ signal } = {}) {
  const data = await requestJson('/pokemon/random', { signal });
  if (!data.id) throw new Error(FALLBACK_ERROR);
  return data;
}

export async function fetchPokemonTypes({ signal } = {}) {
  const data = await requestJson('/types', { signal });
  if (!Array.isArray(data.types)) throw new Error(FALLBACK_ERROR);
  return data.types;
}

export async function fetchPokemonPage({ search = '', type = '', page = 1, limit = 24, signal } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search.trim()) params.set('search', search.trim());
  if (type) params.set('type', type);
  const data = await requestJson(`/pokemon?${params}`, { signal });
  if (!Array.isArray(data.items)) throw new Error(FALLBACK_ERROR);
  return data;
}
