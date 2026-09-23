const express = require('express');
const bodyParser = require('body-parser');
const http = require('http');

const { decideBlob } = require('./blob-bot');

const app = express();
const port = parseInt((process.env.PORT || 1337), 10);
const Player = require('./Player');

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.post('/', (req, res) => {
  const { action, game_state } = req.body;
  const parsed = game_state ? JSON.parse(game_state) : null;

  switch (action) {
    case 'version':
      res.send(Player.VERSION);
      break;
    case 'bet_request':
      // Blob protocol (YourTableTop croupier): when the croupier relays the raw
      // { G, ctx } state inside game_state.state, answer with { move, args }.
      // Fall back to the classic lean-poker integer protocol otherwise.
      const blobMove = decideBlob(parsed, req.body.game);
      if (blobMove) {
        res.json(blobMove);
        break;
      }
      Player.betRequest(parsed, function (bet) {
        res.json(bet);
      });
      break;
    case 'showdown':
      Player.showdown(parsed);
      res.send('Ok');
      break;
    case 'check':
      res.send('Ok');
      break;
    default:
      res.send('Unknown action');
  }
});

const server = http.createServer(app);
server.listen(port, () => {
  console.log(`Server listening at: localhost:${port}`);
});