# How the hangman code works

The bot is a small Node.js program. Discord sends it "events" (someone joined,
someone typed a message, someone used a slash command), and each file in
`src/events/` handles one kind of event. The template loads every file in that
folder automatically, so adding a file there is all it takes to handle a new event.

## The files

| File | What it does |
| --- | --- |
| `src/games/hangman.js` | The rules: pick a word, check a guess, draw the picture. No Discord code. |
| `src/events/ready.js` | Runs once when the bot logs in. Adds `/hangman` to every server the bot is in. |
| `src/events/interactionCreate.js` | Runs when someone uses `/hangman`. Starts a game in that channel, or ends it with `/hangman quit:True`. |
| `src/events/messageCreate.js` | Runs on every message. If a game is running and the message is one letter, it counts as a guess. A message like `solve pixel` tries the whole word. |
| `src/games/hangmanIdle.js` | Ends a game when nobody has guessed for 5 minutes, so the channel is free again. |

## What happens during one game

1. Someone types `/hangman`.
2. `interactionCreate.js` calls `createGame()`, which picks a random word.
   It saves the game in `games`, keyed by the channel.
3. The bot replies with the empty gallows and blanks, like `_ _ _ _ _`.
4. Someone types `e`.
5. `messageCreate.js` finds the game for that channel and calls `guess(game, "e")`.
6. `guess` answers `"hit"`, `"miss"`, `"repeat"`, `"won"` or `"lost"`, and the bot replies to match.
7. On `"won"` or `"lost"` the game is deleted, so the channel can start a new one.

## Ending a game early (added in v2.1)

- **Solve the word.** Type `solve` and the word, like `solve pixel`. `solve()` in `hangman.js` checks it.
  A right word wins. The points are the normal win points (100 + 10 per guess left)
  plus 10 for each letter that was still hidden (`hangmanSolvePoints` in `src/economy/earnings.js`).
  A wrong word costs one guess and is listed under "Wrong words". A word with the wrong
  number of letters is ignored, and the bot says how many letters the word has.
- **Quit.** `/hangman quit:True` ends the game in that channel and shows the word. Nobody gets points.
- **Time out.** Every guess saves the time in `game.lastMove`. When a game starts,
  `watchForIdle()` sets a timer for 5 minutes (`IDLE_MINUTES`). When the timer goes off,
  if someone guessed in the meantime it waits for the rest of their 5 minutes.
  If nobody did, it ends the game and posts the word.

## Try it

- `npm test` runs the checks in `tests/hangman.spec.js` and `tests/hangmanIdle.spec.js`.
- `npm start` runs the bot. Type `/hangman` in your server.
- To add words, edit the `WORDS` list at the top of `src/games/hangman.js`.
