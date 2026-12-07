import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from './app.js';
import { createRosterLoader } from './roster.js';

function makePokemonRow(id, name, { front = 'f.gif', back = 'b.gif', omitSprites = false, omitName = false } = {}) {
  return {
    id,
    pokemonspecy: {
      pokemonspeciesnames: omitName ? [] : [{ name }],
    },
    pokemontypes: [{ type: { name: 'electric' } }],
    pokemonstats: [
      { stat: { name: 'hp' }, base_stat: 35 },
      { stat: { name: 'attack' }, base_stat: 55 },
      { stat: { name: 'defense' }, base_stat: 40 },
      { stat: { name: 'special-attack' }, base_stat: 50 },
      { stat: { name: 'special-defense' }, base_stat: 50 },
      { stat: { name: 'speed' }, base_stat: 90 },
    ],
    pokemonsprites: omitSprites ? [] : [{ sprites: { front_default: front, back_default: back } }],
  };
}

test('createRosterLoader keeps valid pokemon after id gaps and skips incomplete rows', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      data: {
        pokemon: [
          makePokemonRow(1, 'Bulbasaur'),
          makePokemonRow(2, 'Ivysaur'),
          makePokemonRow(3, 'MissingBack', { back: null }),
          makePokemonRow(4, 'MissingSprites', { omitSprites: true }),
          makePokemonRow(5, 'MissingName', { omitName: true }),
          makePokemonRow(996, 'Frigibax'),
        ],
      },
    }),
  );

  const loadRoster = createRosterLoader();
  const roster = await loadRoster();

  assert.deepEqual(
    roster.map((p) => p.id),
    [1, 2, 996],
  );
  assert.deepEqual(roster[2], {
    id: 996,
    name: { english: 'Frigibax' },
    type: ['Electric'],
    base: { HP: 35, Attack: 55, Defense: 40, 'Sp. Attack': 50, 'Sp. Defense': 50, Speed: 90 },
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
  assert.equal(roster.length, 1);
  assert.equal(roster[0].id, 1);
});

test('createApp serves /pokemon, returns 503 on loader failure, and skips loader on 404 routes', async (t) => {
  let calls = 0;
  let mode = 'ok';
  const app = createApp(async () => {
    calls += 1;
    if (mode === 'fail') throw new Error('upstream down');
    return [{ id: 1, name: { english: 'Bulbasaur' } }];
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

  const ok = await fetch(`${base}/pokemon`);
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), [{ id: 1, name: { english: 'Bulbasaur' } }]);
  assert.equal(calls, 1);

  mode = 'fail';
  const errRes = await fetch(`${base}/pokemon`);
  assert.equal(errRes.status, 503);
  assert.deepEqual(await errRes.json(), { error: 'The PokéAPI is down at the moment. Please try again later.' });
});
