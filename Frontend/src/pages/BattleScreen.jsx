import { useContext, useEffect, useRef, useState } from 'react';
import Confetti from 'react-confetti';
import { Navigate, useNavigate } from 'react-router';

import { fetchRandomPokemon } from '../api';
import Arrow from '../assets/icons/arrow.avif';
import Winner from '../assets/images/Winner.avif';
import { applyAttack, createBattle, finishTurn } from '../battle';
import Stadium from '../components/Stadium';
import HPBar from '../components/ui/HPBar';
import PixelButton from '../components/ui/PixelButton';
import { PokemonContext } from '../PokemonContext';

export default function BattleScreen() {
  const { matchup, replaceLoser } = useContext(PokemonContext);
  const playerPokemon = matchup.player;
  const opponentPokemon = matchup.opponent;

  if (!playerPokemon || !opponentPokemon) return <Navigate to="/arena" replace />;

  return (
    <BattleView
      key={`${playerPokemon.id}-${opponentPokemon.id}`}
      playerPokemon={playerPokemon}
      opponentPokemon={opponentPokemon}
      replaceLoser={replaceLoser}
    />
  );
}

function BattleView({ playerPokemon, opponentPokemon, replaceLoser }) {
  const navigate = useNavigate();
  const fighters = { player: playerPokemon, opponent: opponentPokemon };
  const [battle, setBattle] = useState(() => createBattle(playerPokemon, opponentPokemon));
  const [isAttacking, setIsAttacking] = useState(false);
  const [returning, setReturning] = useState(false);
  const [returnError, setReturnError] = useState(null);
  const logRef = useRef(null);
  const timersRef = useRef([]);
  const returnControllerRef = useRef(null);

  const winner = battle.winnerSide ? fighters[battle.winnerSide] : null;

  // Keep the newest log entry in view
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [battle.log]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      returnControllerRef.current?.abort();
    };
  }, []);

  const handleFight = () => {
    setIsAttacking(true);

    // The hit lands when the attacker reaches the defender, halfway through the lunge (index.css)
    timersRef.current.push(
      setTimeout(() => setBattle((prev) => applyAttack(prev, fighters)), 350),
      setTimeout(() => {
        setBattle((prev) => finishTurn(prev));
        setIsAttacking(false);
      }, 800),
    );
  };

  const returnToArena = async () => {
    returnControllerRef.current?.abort();
    const controller = new AbortController();
    returnControllerRef.current = controller;
    setReturnError(null);
    setReturning(true);

    try {
      const challenger = await fetchRandomPokemon({ signal: controller.signal });
      replaceLoser(battle.winnerSide, challenger);
      navigate('/arena');
    } catch (err) {
      if (err.name !== 'AbortError') setReturnError(err.message);
    } finally {
      if (returnControllerRef.current === controller) {
        returnControllerRef.current = null;
        setReturning(false);
      }
    }
  };

  const hud = (side, hp, maxHP) => (
    <>
      <img
        src={Arrow}
        alt={side === 'player' ? 'Your turn' : "Opponent's turn"}
        className={`size-20 transition-opacity duration-300 ${battle.turn === side ? 'opacity-100' : 'opacity-0'}`}
      />
      <HPBar currentHP={hp} maxHP={maxHP} />
    </>
  );

  return (
    <>
      <Stadium
        player={playerPokemon}
        opponent={opponentPokemon}
        battle
        attacker={isAttacking ? battle.turn : null}
        playerHud={hud('player', battle.hp.player, playerPokemon.base.HP)}
        opponentHud={hud('opponent', battle.hp.opponent, opponentPokemon.base.HP)}
        header={
          <div
            ref={logRef}
            className="frosted h-36 w-sm max-w-full overflow-y-auto px-3 py-2 text-gray-900 portrait:h-24">
            <h3 className="mb-1 text-sm font-bold">Battle Log</h3>
            {battle.log.map((entry, index) => (
              <LogEntry key={index} entry={entry} />
            ))}
          </div>
        }
        footer={
          <PixelButton onClick={handleFight} disabled={isAttacking || winner !== null}>
            Attack!
          </PixelButton>
        }
      />

      {winner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Confetti width={window.innerWidth} height={window.innerHeight} />
          <div className="frosted animate-slide-up p-10 text-center text-gray-900">
            <img src={Winner} alt="Winner" className="mx-auto mb-4 h-auto w-48" />
            <h2 className="text-2xl font-bold">{winner.name.english} Wins!</h2>
            <img src={winner.sprites.frontGif} alt={winner.name.english} className="mx-auto my-4 h-36 w-auto" />
            {returnError && <p className="mt-2 text-sm font-semibold text-red-800">{returnError}</p>}
            <button onClick={returnToArena} disabled={returning} className="btn btn-primary mt-4">
              {returning ? 'Finding challenger...' : 'Back to Arena'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function LogEntry({ entry }) {
  if (entry.type === 'start') {
    return <p className="text-xs">{entry.starter} is faster and attacks first!</p>;
  }
  return (
    <>
      <p className="text-xs">
        {entry.attacker} uses {entry.useSpecialAttack ? 'Special Attack' : 'Base Attack'} (<b>{entry.attack}</b>)
      </p>
      <p className="text-xs">
        {entry.defender} uses {entry.useSpecialDefense ? 'Special Defense' : 'Base Defense'} (<b>{entry.defense}</b>)
      </p>
      <p className="text-xs">
        {entry.attacker} deals <b>{entry.damage}</b> damage!
      </p>
      <p className="text-xs">───────────</p>
      {entry.ko && (
        <p className="text-xs">
          <b>{entry.attacker}</b> wins the battle!
        </p>
      )}
    </>
  );
}
