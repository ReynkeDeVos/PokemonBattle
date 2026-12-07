import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from './app.js';
import { createRosterLoader } from './roster.js';

function makePokemonRow(
  id,
  name,
  {
    types = ['electric'],
    frontGif = `https://img.example/${id}-front.gif`,
    backGif = `https://img.example/${id}-back.gif`,
    artwork = `https://img.example/${id}.png`,
    omitSprites = false,
    omitName = false,
    omitSpeed = false,
  } = {},
) {
  const stats = [
    { stat: { name: 'hp' }, base_stat: 35 },
    { stat: { name: 'attack' }, base_stat: 55 },
    { stat: { name: 'defense' }, base_stat: 40 },
    { stat: { name: 'special-attack' }, base_stat: 50 },
    { stat: { name: 'special-defense' }, base_stat: 50 },
  ];
  if (!omitSpeed) stats.push({ stat: { name: 'speed' }, base_stat: 90 });

  return {
    id,
    pokemonspecy: {
      pokemonspeciesnames: omitName ? [] : [{ name }],
    },
    pokemontypes: types.map((t) => ({ type: { name: t } })),
    pokemonstats: stats,
    pokemonsprites: omitSprites ? [] : [{ frontGif, backGif, artwork }],
  };
}

test('createRosterLoader keeps valid pokemon after gaps, adds sprite URLs, and skips incomplete rows', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      data: {
        pokemon: [
          makePokemonRow(1, 'Bulbasaur', { types: ['grass', 'poison'] }),
          makePokemonRow(2, 'Ivysaur', { types: ['grass', 'poison'] }),
          makePokemonRow(3, 'MissingBack', { backGif: null }),
          makePokemonRow(4, 'MissingArtwork', { artwork: null }),
          makePokemonRow(5, 'MissingSprites', { omitSprites: true }),
          makePokemonRow(6, 'MissingName', { omitName: true }),
          makePokemonRow(7, 'MissingSpeed', { omitSpeed: true }),
          makePokemonRow(996, 'Frigibax', { types: ['dragon', 'ice'] }),
        ],
      },
    }),
  );

  const loadRoster = createRosterLoader();
  const roster = await loadRoster();

  assert.deepEqual(
    roster.list.map((p) => p.id),
    [1, 2, 996],
  );
  assert.deepEqual(roster.types, ['Dragon', 'Grass', 'Ice', 'Poison']);
  assert.deepEqual(roster.byId(996), {
    id: 996,
    name: { english: 'Frigibax' },
    type: ['Dragon', 'Ice'],
    base: { HP: 35, Attack: 55, Defense: 40, 'Sp. Attack': 50, 'Sp. Defense': 50, Speed: 90 },
    sprites: {
      artwork: 'https://img.example/996.png',
      frontGif: 'https://img.example/996-front.gif',
      backGif: 'https://img.example/996-back.gif',
    },
  });
});

test('createRosterLoader deduplicates cold-start requests and caches success', async (t) => {
  let calls = 0;
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });

  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    await gate;
    return Response.json({ data: { pokemon: [makePokemonRow(25, 'Pikachu')] } });
  });

  const loadRoster = createRosterLoader();
  const p1 = loadRoster();
  const p2 = loadRoster();
  const p3 = loadRoster();
  release();

  const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
  assert.equal(calls, 1);
  assert.strictEqual(r1, r2);
  assert.strictEqual(r2, r3);

  const r4 = await loadRoster();
  assert.equal(calls, 1);
  assert.strictEqual(r4, r1);
});

test('createRosterLoader resets cache on HTTP 502, GraphQL errors, or empty roster and retries', async (t) => {
  const responses = [
    () => new Response('<html>Bad Gateway</html>', { status: 502 }),
    () => Response.json({ errors: [{ message: 'rate limited' }] }),
    () => Response.json({ data: { pokemon: [] } }),
    () => Response.json({ data: { pokemon: [makePokemonRow(1, 'Bulbasaur')] } }),
  ];

  t.mock.method(globalThis, 'fetch', async () => responses.shift()());

  const loadRoster = createRosterLoader();
  await assert.rejects(() => loadRoster(), /PokéAPI HTTP 502/);
  await assert.rejects(() => loadRoster(), /rate limited/);
  await assert.rejects(() => loadRoster(), /no playable Pokémon/);

  const roster = await loadRoster();
  assert.equal(roster.total, 1);
  assert.equal(roster.byId(1).name.english, 'Bulbasaur');
});

test('createApp serves filtered/paginated /pokemon, /pokemon/random, /pokemon/:id, and /types', async (t) => {
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (!String(url).includes('pokeapi.co')) return realFetch(url, init);
    return Response.json({
      data: {
        pokemon: [
          makePokemonRow(1, 'Bulbasaur', { types: ['grass', 'poison'] }),
          makePokemonRow(2, 'Ivysaur', { types: ['grass', 'poison'] }),
          makePokemonRow(25, 'Pikachu', { types: ['electric'] }),
          makePokemonRow(996, 'Frigibax', { types: ['dragon', 'ice'] }),
        ],
      },
    });
  });

  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  t.after(() => server.close());

  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  const page1 = await fetch(`${base}/pokemon?limit=2&page=1`).then((r) => r.json());
  assert.deepEqual(
    page1.items.map((p) => p.id),
    [1, 2],
  );
  assert.equal(page1.total, 4);
  assert.equal(page1.rosterTotal, 4);
  assert.equal(page1.totalPages, 2);
  assert.deepEqual(page1.types, ['Dragon', 'Electric', 'Grass', 'Ice', 'Poison']);

  const filtered = await fetch(`${base}/pokemon?search=saur&type=poison&page=1&limit=10`).then((r) => r.json());
  assert.deepEqual(
    filtered.items.map((p) => p.id),
    [1, 2],
  );
  assert.equal(filtered.total, 2);
  assert.equal(filtered.rosterTotal, 4);

  const randomRes = await fetch(`${base}/pokemon/random`);
  assert.equal(randomRes.status, 200);
  const randomPoke = await randomRes.json();
  assert.ok([1, 2, 25, 996].includes(randomPoke.id));
  assert.ok(randomPoke.sprites.frontGif);

  const byIdRes = await fetch(`${base}/pokemon/996`);
  assert.equal(byIdRes.status, 200);
  assert.equal((await byIdRes.json()).name.english, 'Frigibax');

  const missingRes = await fetch(`${base}/pokemon/9999`);
  assert.equal(missingRes.status, 404);

  const badIdRes = await fetch(`${base}/pokemon/pikachu`);
  assert.equal(badIdRes.status, 400);

  const typesRes = await fetch(`${base}/types`);
  assert.equal(typesRes.status, 200);
  assert.deepEqual(await typesRes.json(), { types: ['Dragon', 'Electric', 'Grass', 'Ice', 'Poison'] });
});

test('createApp returns 404 without calling loader on unknown paths and 503 when loader fails', async (t) => {
  let calls = 0;
  const app = createApp(async () => {
    calls += 1;
    throw new Error('upstream down');
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  t.after(() => server.close());

  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  const notFound = await fetch(`${base}/unknown`);
  assert.equal(notFound.status, 404);
  assert.equal(calls, 0);

  for (const path of ['/pokemon', '/pokemon/random', '/pokemon/25', '/types']) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { error: 'The PokéAPI is down at the moment. Please try again later.' });
  }
});
