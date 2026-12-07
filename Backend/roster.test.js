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

test('createApp serves filtered/paginated /pokemon, /pokemon/random, /pokemon/:id, /types, and RFC 9457 errors', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      data: {
        pokemon: [
          makePokemonRow(1, 'Bulbasaur', { types: ['grass', 'poison'] }),
          makePokemonRow(2, 'Ivysaur', { types: ['grass', 'poison'] }),
          makePokemonRow(25, 'Pikachu', { types: ['electric'] }),
          makePokemonRow(996, 'Frigibax', { types: ['dragon', 'ice'] }),
        ],
      },
    }),
  );

  const app = createApp();

  const page1Res = await app.request('/pokemon?limit=2&page=1');
  assert.equal(page1Res.status, 200);
  assert.equal(page1Res.headers.get('access-control-allow-origin'), '*');
  const page1 = await page1Res.json();
  assert.deepEqual(
    page1.items.map((p) => p.id),
    [1, 2],
  );
  assert.equal(page1.total, 4);
  assert.equal(page1.rosterTotal, 4);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.types, undefined);

  const filtered = await app.request('/pokemon?search=saur&type=poison&page=1&limit=10').then((r) => r.json());
  assert.deepEqual(
    filtered.items.map((p) => p.id),
    [1, 2],
  );
  assert.equal(filtered.total, 2);
  assert.equal(filtered.rosterTotal, 4);

  const randomRes = await app.request('/pokemon/random');
  assert.equal(randomRes.status, 200);
  const randomPoke = await randomRes.json();
  assert.ok([1, 2, 25, 996].includes(randomPoke.id));
  assert.ok(randomPoke.sprites.frontGif);

  const byIdRes = await app.request('/pokemon/996');
  assert.equal(byIdRes.status, 200);
  assert.equal((await byIdRes.json()).name.english, 'Frigibax');

  const missingRes = await app.request('/pokemon/9999');
  assert.equal(missingRes.status, 404);
  assert.match(missingRes.headers.get('content-type') ?? '', /^application\/problem\+json/);
  assert.deepEqual(await missingRes.json(), {
    type: 'about:blank',
    status: 404,
    title: 'Not Found',
    detail: 'Pokémon not found',
    instance: '/pokemon/9999',
  });

  const badIdRes = await app.request('/pokemon/pikachu');
  assert.equal(badIdRes.status, 400);
  assert.match(badIdRes.headers.get('content-type') ?? '', /^application\/problem\+json/);
  assert.deepEqual(await badIdRes.json(), {
    type: 'about:blank',
    status: 400,
    title: 'Bad Request',
    detail: 'Invalid Pokémon id',
    instance: '/pokemon/pikachu',
  });

  const typesRes = await app.request('/types');
  assert.equal(typesRes.status, 200);
  assert.deepEqual(await typesRes.json(), { types: ['Dragon', 'Electric', 'Grass', 'Ice', 'Poison'] });
});

test('createApp returns RFC 9457 404 on unknown paths, 503 when loader fails, and 500 on handler errors', async () => {
  let calls = 0;
  let mode = 'fail';
  const app = createApp(async () => {
    calls += 1;
    if (mode === 'fail') throw new Error('upstream down');
    return {
      search: () => {
        throw new Error('bug inside search');
      },
      random: () => ({}),
      byId: () => null,
      types: [],
    };
  });

  const notFound = await app.request('/unknown');
  assert.equal(notFound.status, 404);
  assert.equal(calls, 0);
  assert.equal(notFound.headers.get('access-control-allow-origin'), '*');
  assert.match(notFound.headers.get('content-type') ?? '', /^application\/problem\+json/);
  assert.deepEqual(await notFound.json(), {
    type: 'about:blank',
    status: 404,
    title: 'Not Found',
    detail: 'Route not found',
    instance: '/unknown',
  });

  for (const path of ['/pokemon', '/pokemon/random', '/pokemon/25', '/types']) {
    const res = await app.request(path);
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.match(res.headers.get('content-type') ?? '', /^application\/problem\+json/);
    assert.deepEqual(await res.json(), {
      type: 'about:blank',
      status: 503,
      title: 'Service Unavailable',
      detail: 'The PokéAPI is down at the moment. Please try again later.',
      instance: path,
    });
  }

  mode = 'ok';
  const internalErr = await app.request('/pokemon');
  assert.equal(internalErr.status, 500);
  assert.match(internalErr.headers.get('content-type') ?? '', /^application\/problem\+json/);
  assert.deepEqual(await internalErr.json(), {
    type: 'about:blank',
    status: 500,
    title: 'Internal Server Error',
    detail: 'An unexpected error occurred',
    instance: '/pokemon',
  });
});
