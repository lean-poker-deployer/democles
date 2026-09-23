const { createHoldemBot } = require('@yourtabletop/bots/holdem');

// The lean-poker sandbox trio keeps its classic names; each is seated with a
// different holdem personality so the three demo players still feel distinct.
const PERSONALITY_BY_NAME = {
  'Bluffy the Vampire': 'maniac',
  'Winnie the Pot': 'station',
  'Darth Raiser': 'shark',
};

// One policy instance per seat, kept alive for the match: the bot's rng is
// seeded from the seat, so decisions are deterministic within a match.
const instances = new Map(); // `${match_id}:${player_id}` -> BlobBot

function botFor(matchID, playerID, seatName) {
  const key = `${matchID}:${playerID}`;
  if (!instances.has(key)) {
    instances.set(
      key,
      createHoldemBot(playerID, { personality: PERSONALITY_BY_NAME[seatName] || 'rock' })
    );
  }
  return instances.get(key);
}

// Blob protocol: the croupier relays { G, ctx } verbatim inside game_state.state
// (plus match_id and in_action) and expects { move, args } back. Returns null
// when it is not our seat's turn to move (game over, hand settled, someone else
// to act) — the croupier sees the failed blob and falls back on a safe move.
function decideBlob(gameState) {
  if (!gameState || !gameState.state || !gameState.state.G) return null;
  const { G, ctx } = gameState.state;
  const actor = Number(gameState.in_action);
  if (!G || !ctx || !Number.isInteger(actor) || actor < 0) return null;
  const seatName =
    gameState.players && gameState.players[actor] && gameState.players[actor].name;
  const bot = botFor(gameState.match_id || '?', String(actor), seatName);
  return bot.decide(G, ctx, String(actor));
}

module.exports = { decideBlob };