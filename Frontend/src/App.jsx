import { useCallback, useReducer, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { INITIAL_MATCHUP, matchupReducer } from './matchup';
import Arena from './pages/Arena';
import BattleScreen from './pages/BattleScreen';
import Login from './pages/Login';
import Pokedex from './pages/Pokedex';
import { PokemonContext } from './PokemonContext';
import { createRoster, EMPTY_ROSTER } from './roster';

export default function App() {
  const [roster, setRoster] = useState(EMPTY_ROSTER);
  const [matchup, dispatchMatchup] = useReducer(matchupReducer, INITIAL_MATCHUP);
  const [username, setUsername] = useState('Trainer');

  const loadRoster = useCallback((pokemon) => {
    const next = createRoster(pokemon);
    setRoster(next);
    dispatchMatchup({ type: 'init', roster: next });
  }, []);

  const chooseFighter = (side, id) => dispatchMatchup({ type: 'choose', side, id });
  const randomizeFighter = (side) => dispatchMatchup({ type: 'randomize', side, roster });
  const replaceLoser = (winnerSide) => dispatchMatchup({ type: 'replaceLoser', winnerSide, roster });

  return (
    <PokemonContext
      value={{
        username,
        setUsername,
        roster,
        loadRoster,
        matchup,
        chooseFighter,
        randomizeFighter,
        replaceLoser,
      }}>
      <Routes>
        <Route path="/" element={<Login />} />
        {/* Every other page needs the data Login fetches, so a refresh or deep link starts over at Login */}
        {roster.size > 0 && (
          <>
            <Route path="/arena" element={<Arena />} />
            <Route path="/pokedex/:side" element={<Pokedex />} />
            <Route path="/battle" element={<BattleScreen />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </PokemonContext>
  );
}
