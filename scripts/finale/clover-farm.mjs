// Clover Farm has no ending in the game (games/clover-farm/GDD.md, "How a round ends"): it never calls
// endGame. It sends its Farm Value as GHA_SCORE whenever it changes (`scoring.submit: 'progress'`), and
// ayvago.com records the last one when the player leaves, so there is no result screen to reach here.
export default {
  cases: [],
};
