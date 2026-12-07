export const INITIAL_MATCHUP = { player: null, opponent: null };

const isSide = (side) => side === 'player' || side === 'opponent';

export function matchupReducer(state, action) {
  switch (action.type) {
    case 'init':
      return { player: action.player, opponent: action.opponent };
    case 'choose':
      return isSide(action.side) ? { ...state, [action.side]: action.pokemon } : state;
    case 'replaceLoser': {
      if (!isSide(action.winnerSide)) return state;
      const loser = action.winnerSide === 'player' ? 'opponent' : 'player';
      return { ...state, [loser]: action.pokemon };
    }
    default:
      return state;
  }
}
