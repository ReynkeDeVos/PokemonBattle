import assert from 'node:assert/strict';
import test from 'node:test';
import { createRoster, EMPTY_ROSTER } from './roster.js';

const sample = [
  { id: 1, name: { english: 'Bulbasaur' }, type: ['Grass', 'Poison'], base: {} },
  { id: 996, name: { english: 'Frigibax' }, type: ['Dragon', 'Ice'], base: {} },
  { id: 1025, name: { english: 'Pecharunt' }, type: ['Poison', 'Ghost'], base: {} },
];

test('createRoster looks up gapped ids, collects sorted types, and picks from the list', () => {
  const roster = createRoster(sample);

  assert.equal(roster.size, 3);
  assert.equal(roster.byId(996)?.name.english, 'Frigibax');
  assert.equal(roster.byId(990), undefined);
  assert.deepEqual(roster.types, ['Dragon', 'Ghost', 'Grass', 'Ice', 'Poison']);
  assert.equal(
    roster.randomId(() => 0),
    1,
  );
  assert.equal(
    roster.randomId(() => 0.5),
    996,
  );
  assert.equal(
    roster.randomId(() => 0.99),
    1025,
  );
});

test('createRoster filters case-insensitively by name and type', () => {
  const roster = createRoster(sample);

  assert.deepEqual(roster.filter('', ''), sample);
  assert.deepEqual(
    roster.filter('frigi', '').map((p) => p.id),
    [996],
  );
  assert.deepEqual(
    roster.filter('', 'Poison').map((p) => p.id),
    [1, 1025],
  );
  assert.deepEqual(
    roster.filter('pech', 'Ghost').map((p) => p.id),
    [1025],
  );
});

test('EMPTY_ROSTER handles lookups and random picks safely', () => {
  assert.equal(EMPTY_ROSTER.size, 0);
  assert.equal(EMPTY_ROSTER.byId(1), undefined);
  assert.equal(EMPTY_ROSTER.randomId(), null);
  assert.deepEqual(EMPTY_ROSTER.types, []);
  assert.deepEqual(EMPTY_ROSTER.filter('a', 'Fire'), []);
});
