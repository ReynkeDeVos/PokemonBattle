export function createBattle(playerPokemon, opponentPokemon) {
  const firstSide = playerPokemon.base.Speed >= opponentPokemon.base.Speed ? 'player' : 'opponent';
  const starter = firstSide === 'player' ? playerPokemon : opponentPokemon;
  return {
    hp: { player: playerPokemon.base.HP, opponent: opponentPokemon.base.HP },
    turn: firstSide,
    winnerSide: null,
    log: [{ type: 'start', starter: starter.name.english }],
  };
}

export function applyAttack(battle, fighters, rolls = [Math.random(), Math.random()]) {
  if (battle.winnerSide !== null) return battle;

  const attackerSide = battle.turn;
  const defenderSide = attackerSide === 'player' ? 'opponent' : 'player';
  const attacker = fighters[attackerSide];
  const defender = fighters[defenderSide];

  const useSpecialAttack = rolls[0] < 0.25;
  const useSpecialDefense = rolls[1] < 0.25;
  const attack = useSpecialAttack ? attacker.base['Sp. Attack'] : attacker.base.Attack;
  const defense = useSpecialDefense ? defender.base['Sp. Defense'] : defender.base.Defense;
  const damage = Math.round(Math.max((attack - (defense / 3) * 2) / 2, 10));
  const defenderHP = Math.max(battle.hp[defenderSide] - damage, 0);
  const ko = defenderHP === 0;

  return {
    ...battle,
    hp: { ...battle.hp, [defenderSide]: defenderHP },
    winnerSide: ko ? attackerSide : null,
    log: [
      ...battle.log,
      {
        type: 'attack',
        attacker: attacker.name.english,
        defender: defender.name.english,
        useSpecialAttack,
        attack,
        useSpecialDefense,
        defense,
        damage,
        ko,
      },
    ],
  };
}

export function finishTurn(battle) {
  if (battle.winnerSide !== null) return battle;
  return { ...battle, turn: battle.turn === 'player' ? 'opponent' : 'player' };
}
