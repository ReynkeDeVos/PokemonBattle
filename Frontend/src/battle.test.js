import assert from 'node:assert/strict';
import test from 'node:test';
import { applyAttack, createBattle, finishTurn } from './battle.js';

const pikachu = {
  id: 25,
  name: { english: 'Pikachu' },
  base: { HP: 35, Attack: 55, Defense: 40, 'Sp. Attack': 50, 'Sp. Defense': 50, Speed: 90 },
};

const slowpoke = {
  id: 79,
  name: { english: 'Slowpoke' },
  base: { HP: 90, Attack: 65, Defense: 65, 'Sp. Attack': 40, 'Sp. Defense': 40, Speed: 15 },
};

test('createBattle picks faster fighter and sends ties to player', () => {
  const playerFaster = createBattle(pikachu, slowpoke);
  assert.equal(playerFaster.turn, 'player');
  assert.equal(playerFaster.log[0].starter, 'Pikachu');

  const opponentFaster = createBattle(slowpoke, pikachu);
  assert.equal(opponentFaster.turn, 'opponent');
  assert.equal(opponentFaster.log[0].starter, 'Pikachu');

  const tie = createBattle(pikachu, { ...pikachu });
  assert.equal(tie.turn, 'player');
});

test('applyAttack uses special rolls (< 0.25), enforces minimum 10 damage, and flips turn when not KO', () => {
  const fighters = { player: pikachu, opponent: slowpoke };
  let battle = createBattle(pikachu, slowpoke);

  // Player attacks with special attack (50) into base defense (65) -> max((50 - 65*2/3)/2, 10) = 10
  battle = applyAttack(battle, fighters, [0.1, 0.8]);
  assert.equal(battle.hp.opponent, 80);
  assert.equal(battle.winnerSide, null);
  assert.equal(battle.turn, 'player');
  assert.equal(battle.log.at(-1).useSpecialAttack, true);
  assert.equal(battle.log.at(-1).useSpecialDefense, false);
  assert.equal(battle.log.at(-1).damage, 10);

  battle = finishTurn(battle);
  assert.equal(battle.turn, 'opponent');
});

test('applyAttack floors HP at 0, sets winnerSide, and finishTurn stops flipping after KO', () => {
  const glass = {
    id: 1,
    name: { english: 'Glass' },
    base: { HP: 15, Attack: 100, Defense: 10, 'Sp. Attack': 100, 'Sp. Defense': 10, Speed: 100 },
  };
  const fighters = { player: glass, opponent: glass };
  const start = createBattle(glass, glass);
  const ko = applyAttack(start, fighters, [0.9, 0.9]);

  assert.equal(ko.hp.opponent, 0);
  assert.equal(ko.winnerSide, 'player');
  assert.equal(ko.log.at(-1).ko, true);
  assert.strictEqual(finishTurn(ko), ko);
  assert.strictEqual(applyAttack(ko, fighters, [0.5, 0.5]), ko);
});
