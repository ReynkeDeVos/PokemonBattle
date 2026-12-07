import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_MATCHUP, matchupReducer } from './matchup.js';
import { createRoster } from './roster.js';

const roster = createRoster([
  { id: 1, name: { english: 'Bulbasaur' }, type: ['Grass'], base: {} },
  { id: 25, name: { english: 'Pikachu' }, type: ['Electric'], base: {} },
  { id: 996, name: { english: 'Frigibax' }, type: ['Dragon'], base: {} },
]);

test('matchupReducer initializes, chooses, and randomizes sides without leaking bad sides', () => {
  const rolls = [0, 0.99];
  const init = matchupReducer(INITIAL_MATCHUP, { type: 'init', roster, roll: () => rolls.shift() });
  assert.deepEqual(init, { player: 1, opponent: 996 });

  const chosen = matchupReducer(init, { type: 'choose', side: 'opponent', id: 25 });
  assert.deepEqual(chosen, { player: 1, opponent: 25 });

  const ignored = matchupReducer(chosen, { type: 'choose', side: 'spectator', id: 996 });
  assert.strictEqual(ignored, chosen);

  const randomized = matchupReducer(chosen, { type: 'randomize', side: 'player', roster, roll: () => 0.5 });
  assert.deepEqual(randomized, { player: 25, opponent: 25 });
});

test('matchupReducer replaceLoser handles mirror matches by side instead of pokemon id', () => {
  const mirror = { player: 25, opponent: 25 };

  const playerLost = matchupReducer(mirror, { type: 'replaceLoser', winnerSide: 'opponent', roster, roll: () => 0.99 });
  assert.deepEqual(playerLost, { player: 996, opponent: 25 });

  const opponentLost = matchupReducer(mirror, { type: 'replaceLoser', winnerSide: 'player', roster, roll: () => 0 });
  assert.deepEqual(opponentLost, { player: 25, opponent: 1 });
});
