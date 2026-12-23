const { createHoldemBot } = require('@yourtabletop/bots/holdem');
const { createGomokuBot } = require('@yourtabletop/bots/gomoku');
const { createReversiBot } = require('@yourtabletop/bots/reversi');
const { createFourInARowBot } = require('@yourtabletop/bots/four-in-a-row');
const { createGoBot } = require('@yourtabletop/bots/go');
const { createRummyBot } = require('@yourtabletop/bots/rummy');
const { createGermanRummyBot } = require('@yourtabletop/bots/german-rummy');
const { createChessBot } = require('@yourtabletop/bots/chess');
const { createSherpasBot } = require('@yourtabletop/bots/sherpas');

// The lean-poker sandbox trio keeps its classic names; each is seated with a
// different holdem personality so the three demo players still feel distinct.
const PERSONALITY_BY_NAME = {
  'Bluffy the Vampire': 'maniac',
  'Winnie the Pot': 'station',
  'Darth Raiser': 'shark',
};

// Board-game seats get no personality, but vary their (seeded) play so the
// match is not perfectly symmetric.
function seedFor(playerID) {
  const hash = (playerID.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) | 0) % 100000;
  return hash < 0 ? -hash : hash;
}

function botFactoryFor(game) {
  switch (game) {
    case 'gomoku':
      return (playerID, _seatName) =>
        createGomokuBot(playerID, { seed: seedFor(playerID) });
    case 'reversi':
      return createReversiBot;
    case 'four-in-a-row':
      return createFourInARowBot;
    case 'go':
      return createGoBot;
    case 'rummy':
      return createRummyBot;
    case 'german-rummy':
      return createGermanRummyBot;
    case 'chess':
      return createChessBot;
    case 'sherpas':
      // Repack/triangles off by default (matches croupier setupData).
      return (playerID, _seatName) => createSherpasBot(playerID);
    case 'holdem':
      return (playerID, seatName) =>
        createHoldemBot(playerID, { personality: PERSONALITY_BY_NAME[seatName] || 'rock' });
    default:
      // Unknown game: no safe fallback. Returning null lets the caller report
      // "no bot" instead of answering with a holdem-shaped move.
      return null;
  }
}

// One policy instance per seat, game and match, kept alive for the match: the
// bot's rng is seeded from the seat, so decisions are deterministic within a
// match. Keyed by game because the same democles serves every game type.
const instances = new Map(); // `${game}:${match_id}:${player_id}` -> BlobBot

function botFor(game, matchID, playerID, seatName) {
  const key = `${game}:${matchID}:${playerID}`;
  if (!instances.has(key)) {
    const factory = botFactoryFor(game);
    instances.set(key, factory ? factory(playerID, seatName) : null);
  }
  return instances.get(key);
}

// Blob protocol: the croupier relays { G, ctx } verbatim inside game_state.state
// (plus match_id and in_action) and expects { move, args } back. The game name
// travels in the request body (`game`); `game_state.game` is a fallback. Returns
// null when it is not our seat's turn to move (game over, hand settled, someone
// else to act) — the croupier sees the failed blob and falls back on a safe move.
function decideBlob(gameState, gameName) {
  if (!gameState || !gameState.state || !gameState.state.G) return null;
  const { G, ctx } = gameState.state;
  const actor = Number(gameState.in_action);
  if (!G || !ctx || !Number.isInteger(actor) || actor < 0) return null;
  const seatName =
    gameState.players && gameState.players[actor] && gameState.players[actor].name;
  const bot = botFor(gameName || gameState.game || 'holdem', gameState.match_id || '?', String(actor), seatName);
  return bot.decide(G, ctx, String(actor));
}

module.exports = { decideBlob };