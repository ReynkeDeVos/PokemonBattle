import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_MATCHUP, matchupReducer } from './matchup.js';

const bulbasaur = { id: 1, name: { english: 'Bulbasaur' } };
const pikachu = { id: 25, name: { english: 'Pikachu' } };
const frigibax = { id: 996, name: { english: 'Frigibax' } };

test('matchupReducer initializes and updates fighter sides while ignoring invalid sides', () => {
  const init = matchupReducer(INITIAL_MATCHUP, { type: 'init', player: bulbasaur, opponent: frigibax });
  assert.deepEqual(init, { player: bulbasaur, opponent: frigibax });

  const chosen = matchupReducer(init, { type: 'choose', side: 'opponent', pokemon: pikachu });
  assert.deepEqual(chosen, { player: bulbasaur, opponent: pikachu });

  const ignored = matchupReducer(chosen, { type: 'choose', side: 'spectator', pokemon: frigibax });
  assert.strictEqual(ignored, chosen);
});

test('matchupReducer replaceLoser handles mirror matches by side instead of pokemon id', () => {
  const mirror = { player: pikachu, opponent: { ...pikachu } };

  const playerLost = matchupReducer(mirror, { type: 'replaceLoser', winnerSide: 'opponent', pokemon: frigibax });
  assert.equal(playerLost.player, frigibax);
  assert.equal(playerLost.opponent.id, 25);

  const opponentLost = matchupReducer(mirror, { type: 'replaceLoser', winnerSide: 'player', pokemon: bulbasaur });
  assert.equal(opponentLost.player.id, 25);
  assert.equal(opponentLost.opponent, bulbasaur);
});
