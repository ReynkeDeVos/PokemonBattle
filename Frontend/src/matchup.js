export const INITIAL_MATCHUP = { player: null, opponent: null };

const isSide = (side) => side === 'player' || side === 'opponent';

export function matchupReducer(state, action) {
  switch (action.type) {
    case 'init':
      return {
        player: action.roster.randomId(action.roll),
        opponent: action.roster.randomId(action.roll),
      };
    case 'choose':
      return isSide(action.side) ? { ...state, [action.side]: action.id } : state;
    case 'randomize':
      return isSide(action.side) ? { ...state, [action.side]: action.roster.randomId(action.roll) } : state;
    case 'replaceLoser': {
      if (!isSide(action.winnerSide)) return state;
      const loser = action.winnerSide === 'player' ? 'opponent' : 'player';
      return { ...state, [loser]: action.roster.randomId(action.roll) };
    }
    default:
      return state;
  }
}
