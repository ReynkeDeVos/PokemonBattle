import { useContext } from 'react';
import { useNavigate } from 'react-router';

import Stadium from '../components/Stadium';
import PixelButton from '../components/ui/PixelButton';
import { PokemonContext } from '../PokemonContext';

export default function Arena() {
  const { username, matchup, randomizeFighter } = useContext(PokemonContext);
  const navigate = useNavigate();

  return (
    <Stadium
      playerId={matchup.player}
      opponentId={matchup.opponent}
      header={
        <h1 className="frosted px-4 py-3 text-center text-3xl font-bold wrap-anywhere text-gray-900">
          Welcome, {username}!
        </h1>
      }
      playerControls={
        <div className="flex gap-2">
          <button onClick={() => navigate('/pokedex/player')} className="btn btn-primary">
            Choose Pokemon
          </button>
          <button onClick={() => randomizeFighter('player')} className="btn btn-secondary">
            Random
          </button>
        </div>
      }
      opponentControls={
        <div className="flex gap-2">
          <button onClick={() => navigate('/pokedex/opponent')} className="btn btn-primary">
            Choose Opponent
          </button>
          <button onClick={() => randomizeFighter('opponent')} className="btn btn-secondary">
            Random
          </button>
        </div>
      }
      footer={<PixelButton onClick={() => navigate('/battle')}>Fight!</PixelButton>}
    />
  );
}
