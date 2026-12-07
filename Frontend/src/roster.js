// PokéAPI sprite URLs are deterministic per Pokédex id, so no extra request is needed
const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other';

export const artworkUrl = (id) => `${SPRITES}/official-artwork/${id}.png`;
export const frontGifUrl = (id) => `${SPRITES}/showdown/${id}.gif`;
export const backGifUrl = (id) => `${SPRITES}/showdown/back/${id}.gif`;

export function createRoster(pokemon) {
  const list = Array.isArray(pokemon) ? pokemon : [];
  const byIdMap = new Map(list.map((p) => [p.id, p]));
  const types = [...new Set(list.flatMap((p) => p.type))].toSorted();

  return {
    list,
    types,
    size: list.length,
    byId: (id) => byIdMap.get(id),
    randomId: (roll = Math.random) => (list.length ? list[Math.floor(roll() * list.length)].id : null),
    filter: (searchTerm, selectedType) => {
      const query = searchTerm.toLowerCase();
      if (!query && !selectedType) return list;
      return list.filter(
        (p) =>
          (!query || p.name.english.toLowerCase().includes(query)) && (!selectedType || p.type.includes(selectedType)),
      );
    },
  };
}

export const EMPTY_ROSTER = createRoster([]);
