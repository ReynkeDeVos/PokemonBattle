// PokéAPI's GraphQL endpoint returns every Pokémon in one request (the REST API would need one per Pokémon)
const QUERY = `{
  pokemon(where: {is_default: {_eq: true}}, order_by: {id: asc}) {
    id
    pokemonspecy { pokemonspeciesnames(where: {language: {name: {_eq: "en"}}}) { name } }
    pokemontypes(order_by: {slot: asc}) { type { name } }
    pokemonstats(order_by: {stat_id: asc}) { base_stat stat { name } }
    pokemonsprites {
      frontGif: sprites(path: "other.showdown.front_default")
      backGif: sprites(path: "other.showdown.back_default")
      artwork: sprites(path: "other.official-artwork.front_default")
    }
  }
}`;

const STATS = {
  hp: 'HP',
  attack: 'Attack',
  defense: 'Defense',
  'special-attack': 'Sp. Attack',
  'special-defense': 'Sp. Defense',
  speed: 'Speed',
};

const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

function createRoster(list) {
  const byIdMap = new Map(list.map((p) => [p.id, p]));
  const types = [...new Set(list.flatMap((p) => p.type))].toSorted();

  return {
    list,
    types,
    total: list.length,
    byId: (id) => byIdMap.get(id),
    random: (roll = Math.random) => list[Math.floor(roll() * list.length)],
    search: ({ search = '', type = '', page = 1, limit = 24 } = {}) => {
      const query = String(search).trim().toLowerCase();
      const typeFilter = String(type).trim().toLowerCase();
      const parsedPage = Number.parseInt(page, 10);
      const parsedLimit = Number.parseInt(limit, 10);
      const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
      const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 24;

      const filtered =
        !query && !typeFilter
          ? list
          : list.filter(
              (p) =>
                (!query || p.name.english.toLowerCase().includes(query)) &&
                (!typeFilter || p.type.some((t) => t.toLowerCase() === typeFilter)),
            );

      const total = filtered.length;
      const totalPages = Math.ceil(total / safeLimit);
      const start = (safePage - 1) * safeLimit;

      return {
        items: filtered.slice(start, start + safeLimit),
        total,
        rosterTotal: list.length,
        page: safePage,
        limit: safeLimit,
        totalPages,
        types,
      };
    },
  };
}

// Reshape PokéAPI's data into the format the frontend uses
async function fetchRoster() {
  const res = await fetch('https://graphql.pokeapi.co/v1beta2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`PokéAPI HTTP ${res.status}`);

  const { data, errors } = await res.json();
  if (errors?.length) throw new Error(errors[0].message);
  if (!Array.isArray(data?.pokemon)) throw new Error('Unexpected PokéAPI response');

  // Only Pokémon with battle GIFs, artwork, an English name, and all 6 base stats can battle
  const list = data.pokemon
    .map((p) => {
      const sprites = p.pokemonsprites?.[0];
      const name = p.pokemonspecy?.pokemonspeciesnames?.[0]?.name;
      const base = Object.fromEntries(
        (p.pokemonstats ?? []).filter((s) => STATS[s.stat?.name]).map((s) => [STATS[s.stat.name], s.base_stat]),
      );
      if (!sprites?.frontGif || !sprites?.backGif || !sprites?.artwork || !name || Object.keys(base).length !== 6) {
        return null;
      }
      return {
        id: p.id,
        name: { english: name },
        type: (p.pokemontypes ?? []).filter((t) => t.type?.name).map((t) => capitalize(t.type.name)),
        base,
        sprites: {
          artwork: sprites.artwork,
          frontGif: sprites.frontGif,
          backGif: sprites.backGif,
        },
      };
    })
    .filter(Boolean);

  if (list.length === 0) throw new Error('PokéAPI returned no playable Pokémon');
  return createRoster(list);
}

// Loaded once on first request so the server stays up while PokéAPI is down; concurrent cold-start requests share one fetch
// ponytail: loaded once, so new Pokémon show up after a restart
export function createRosterLoader() {
  let pending;
  return () => {
    pending ??= fetchRoster().catch((err) => {
      pending = undefined;
      throw err;
    });
    return pending;
  };
}
