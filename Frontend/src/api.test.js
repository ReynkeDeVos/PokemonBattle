import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchPokemonById, fetchPokemonPage, fetchRandomPokemon } from './api.js';

const pikachu = {
  id: 25,
  name: { english: 'Pikachu' },
  type: ['Electric'],
  base: { HP: 35, Attack: 55, Defense: 40, 'Sp. Attack': 50, 'Sp. Defense': 50, Speed: 90 },
  sprites: {
    artwork: 'https://img.example/25.png',
    frontGif: 'https://img.example/25-front.gif',
    backGif: 'https://img.example/25-back.gif',
  },
};

test('fetchRandomPokemon and fetchPokemonById call backend routes and validate payload', async (t) => {
  const seenUrls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    seenUrls.push(String(url));
    return Response.json(pikachu);
  });

  const random = await fetchRandomPokemon();
  const byId = await fetchPokemonById(25);

  assert.deepEqual(random, pikachu);
  assert.deepEqual(byId, pikachu);
  assert.ok(seenUrls[0].endsWith('/pokemon/random'));
  assert.ok(seenUrls[1].endsWith('/pokemon/25'));
});

test('fetchPokemonPage forwards search, type, page, and limit query params', async (t) => {
  let requestedUrl = '';
  t.mock.method(globalThis, 'fetch', async (url) => {
    requestedUrl = String(url);
    return Response.json({
      items: [pikachu],
      total: 1,
      rosterTotal: 1011,
      page: 2,
      limit: 24,
      totalPages: 1,
      types: ['Electric'],
    });
  });

  const page = await fetchPokemonPage({ search: '  pika ', type: 'Electric', page: 2, limit: 24 });
  assert.equal(page.items.length, 1);
  assert.ok(requestedUrl.endsWith('/pokemon?page=2&limit=24&search=pika&type=Electric'));
});

test('api forwards server { error } messages and rejects malformed responses', async (t) => {
  const responses = [
    () => Response.json({ error: 'The PokéAPI is down at the moment.' }, { status: 503 }),
    () => new Response('<html>502</html>', { status: 502 }),
    () => Response.json({ id: 25, name: { english: 'Broken' } }),
  ];

  t.mock.method(globalThis, 'fetch', async () => responses.shift()());

  await assert.rejects(() => fetchRandomPokemon(), /The PokéAPI is down at the moment\./);
  await assert.rejects(() => fetchRandomPokemon(), /Could not load the Pokémon/);
  await assert.rejects(() => fetchRandomPokemon(), /Could not load the Pokémon/);
});
