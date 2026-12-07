import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchPokemonPage, fetchPokemonTypes, fetchRandomPokemon } from './api.js';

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

test('fetchRandomPokemon and fetchPokemonTypes call backend routes and validate payload', async (t) => {
  const responses = [() => Response.json(pikachu), () => Response.json({ types: ['Dragon', 'Electric'] })];
  const seenUrls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    seenUrls.push(String(url));
    return responses.shift()();
  });

  const random = await fetchRandomPokemon();
  const types = await fetchPokemonTypes();

  assert.deepEqual(random, pikachu);
  assert.deepEqual(types, ['Dragon', 'Electric']);
  assert.ok(seenUrls[0].endsWith('/pokemon/random'));
  assert.ok(seenUrls[1].endsWith('/types'));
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
    });
  });

  const page = await fetchPokemonPage({ search: '  pika ', type: 'Electric', page: 2, limit: 24 });
  assert.equal(page.items.length, 1);
  assert.ok(requestedUrl.endsWith('/pokemon?page=2&limit=24&search=pika&type=Electric'));
});

test('api forwards RFC 9457 detail and legacy error messages, and rejects malformed responses', async (t) => {
  const responses = [
    () =>
      new Response(
        JSON.stringify({
          type: 'about:blank',
          status: 503,
          title: 'Service Unavailable',
          detail: 'The PokéAPI is down at the moment.',
        }),
        { status: 503, headers: { 'Content-Type': 'application/problem+json; charset=utf-8' } },
      ),
    () => Response.json({ error: 'Legacy error message.' }, { status: 503 }),
    () => new Response('<html>502</html>', { status: 502 }),
    () => Response.json({}),
  ];

  t.mock.method(globalThis, 'fetch', async () => responses.shift()());

  await assert.rejects(() => fetchRandomPokemon(), /The PokéAPI is down at the moment\./);
  await assert.rejects(() => fetchRandomPokemon(), /Legacy error message\./);
  await assert.rejects(() => fetchRandomPokemon(), /Could not load the Pokémon/);
  await assert.rejects(() => fetchRandomPokemon(), /Could not load the Pokémon/);
});
