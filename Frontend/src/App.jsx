import { useCallback, useReducer, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { INITIAL_MATCHUP, matchupReducer } from './matchup';
import Arena from './pages/Arena';
import BattleScreen from './pages/BattleScreen';
import Login from './pages/Login';
import Pokedex from './pages/Pokedex';
import { PokemonContext } from './PokemonContext';

export default function App() {
  const [matchup, dispatchMatchup] = useReducer(matchupReducer, INITIAL_MATCHUP);
  const [username, setUsername] = useState('Trainer');

  const setInitialMatchup = useCallback((player, opponent) => dispatchMatchup({ type: 'init', player, opponent }), []);
  const chooseFighter = useCallback((side, pokemon) => dispatchMatchup({ type: 'choose', side, pokemon }), []);
  const replaceLoser = useCallback(
    (winnerSide, pokemon) => dispatchMatchup({ type: 'replaceLoser', winnerSide, pokemon }),
    [],
  );

  const ready = Boolean(matchup.player && matchup.opponent);

  return (
    <PokemonContext
      value={{
        username,
        setUsername,
        matchup,
        setInitialMatchup,
        chooseFighter,
        replaceLoser,
      }}>
      <Routes>
        <Route path="/" element={<Login />} />
        {/* Every other page needs the starting fighters Login fetches, so a refresh or deep link starts over at Login */}
        {ready && (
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
