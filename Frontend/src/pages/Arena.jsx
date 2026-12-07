import { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { fetchRandomPokemon } from '../api';
import Stadium from '../components/Stadium';
import PixelButton from '../components/ui/PixelButton';
import { PokemonContext } from '../PokemonContext';

export default function Arena() {
  const { username, matchup, chooseFighter } = useContext(PokemonContext);
  const navigate = useNavigate();
  const [loadingSide, setLoadingSide] = useState({ player: false, opponent: false });
  const [error, setError] = useState(null);
  const controllersRef = useRef({ player: null, opponent: null });

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.player?.abort();
      controllers.opponent?.abort();
    };
  }, []);

  const randomizeSide = async (side) => {
    controllersRef.current[side]?.abort();
    const controller = new AbortController();
    controllersRef.current[side] = controller;
    setError(null);
    setLoadingSide((prev) => ({ ...prev, [side]: true }));

    try {
      const pokemon = await fetchRandomPokemon({ signal: controller.signal });
      chooseFighter(side, pokemon);
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      if (controllersRef.current[side] === controller) {
        controllersRef.current[side] = null;
        setLoadingSide((prev) => ({ ...prev, [side]: false }));
      }
    }
  };

  const anyLoading = loadingSide.player || loadingSide.opponent;

  return (
    <Stadium
      player={matchup.player}
      opponent={matchup.opponent}
      header={
        <div className="flex flex-col items-center gap-2">
          <h1 className="frosted px-4 py-3 text-center text-3xl font-bold wrap-anywhere text-gray-900">
            Welcome, {username}!
          </h1>
          {error && <p className="frosted px-3 py-1.5 text-sm font-semibold text-red-800">{error}</p>}
        </div>
      }
      playerControls={
        <div className="flex gap-2">
          <button onClick={() => navigate('/pokedex/player')} className="btn btn-primary">
            Choose Pokemon
          </button>
          <button onClick={() => randomizeSide('player')} disabled={loadingSide.player} className="btn btn-secondary">
            {loadingSide.player ? 'Loading...' : 'Random'}
          </button>
        </div>
      }
      opponentControls={
        <div className="flex gap-2">
          <button onClick={() => navigate('/pokedex/opponent')} className="btn btn-primary">
            Choose Opponent
          </button>
          <button
            onClick={() => randomizeSide('opponent')}
            disabled={loadingSide.opponent}
            className="btn btn-secondary">
            {loadingSide.opponent ? 'Loading...' : 'Random'}
          </button>
        </div>
      }
      footer={
        <PixelButton onClick={() => navigate('/battle')} disabled={anyLoading}>
          Fight!
        </PixelButton>
      }
    />
  );
}
