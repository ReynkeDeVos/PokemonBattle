// PokéAPI's GraphQL endpoint returns every Pokémon in one request (the REST API would need one per Pokémon)
const QUERY = `{
  pokemon(where: {is_default: {_eq: true}}, order_by: {id: asc}) {
    id
    pokemonspecy { pokemonspeciesnames(where: {language: {name: {_eq: "en"}}}) { name } }
    pokemontypes(order_by: {slot: asc}) { type { name } }
    pokemonstats(order_by: {stat_id: asc}) { base_stat stat { name } }
    pokemonsprites { sprites(path: "other.showdown") }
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

// Reshape PokéAPI's data into the format the frontend already uses
async function fetchPokemon() {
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

  // Only Pokémon with front and back GIFs (the newest ones don't have them yet) can battle
  const roster = data.pokemon
    .filter((p) => {
      const sprites = p.pokemonsprites?.[0]?.sprites;
      const name = p.pokemonspecy?.pokemonspeciesnames?.[0]?.name;
      return Boolean(sprites?.front_default && sprites?.back_default && name);
    })
    .map((p) => ({
      id: p.id,
      name: { english: p.pokemonspecy.pokemonspeciesnames[0].name },
      type: (p.pokemontypes ?? []).filter((t) => t.type?.name).map((t) => capitalize(t.type.name)),
      base: Object.fromEntries(
        (p.pokemonstats ?? []).filter((s) => STATS[s.stat?.name]).map((s) => [STATS[s.stat.name], s.base_stat]),
      ),
    }));

  if (roster.length === 0) throw new Error('PokéAPI returned no playable Pokémon');
  return roster;
}

// Loaded once on first request so the server stays up while PokéAPI is down; concurrent cold-start requests share one fetch
// ponytail: loaded once, so new Pokémon show up after a restart
export function createRosterLoader() {
  let pending;
  return () => {
    pending ??= fetchPokemon().catch((err) => {
      pending = undefined;
      throw err;
    });
    return pending;
  };
}
