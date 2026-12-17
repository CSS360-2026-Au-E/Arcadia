# How the horse race code works

Horse race is a betting game for any number of players, like betting at a real racetrack. Five horses race in a picture the bot draws. Each horse has odds, and bets on the winner pay out at those odds. Like the other games, the rules are kept separate from the Discord code.

## The files

| File                                 | What it does                                                                                        |
|--------------------------------------|-----------------------------------------------------------------------------------------------------|
| `src/games/horserace.js`             | The rules: the horses and their odds, bets, moving the horses, and paying out.                      |
| `src/games/horseracePicture.js`      | Draws the race as a PNG picture: the track, horses and jockeys, dust clouds and the winner's ribbon. |
| `src/events/horseraceInteraction.js` | The Discord side: the `/horserace` command, the bet buttons, and a new picture each step.           |
| `src/games/horseraceSave.js`         | Saves each race's bets to `data/horserace.json` until the race finishes, so they can be refunded.   |
| `src/events/horseraceRefund.js`      | When the bot starts, gives back every bet on a race that never finished and posts about it.         |
| `src/events/ready.js`                | Adds `/horserace` to every server the bot is in, along with the other commands.                     |
| `tests/horserace.spec.js`            | Checks betting, not betting more than you have, galloping, the finish line, payouts and the picture. |
| `tests/horseraceRefund.spec.js`      | Places bets, "restarts" by reading the saved races again, and checks everyone got their bets back.  |

## What happens during one race

1. Someone types `/horserace`. The bot posts the odds board, a picture of the horses at the gate, and one button per horse. The race is saved in `games`, keyed by the channel ID, so each channel has one race at a time.
2. For 25 seconds, players click horses to bet. Each click calls `placeBet()`, which takes 10 dubloons from the player. You can click the same horse again to bet more, or bet on several horses. The **My dubloons** button shows your bets and dubloons privately.
3. When betting closes, the buttons are removed and the race starts.
4. Every 2 seconds, `moveHorses()` moves each horse forward. The bot edits the same message with a new picture from `drawRace()`, and a line saying who is in front.
5. When a horse crosses the finish line, `pickWinner()` picks the winner. If more than one horse crossed on the same step, it picks one of them at random (a photo finish).
6. `payOut()` pays everyone who bet on the winner: their bet times the horse's odds. The bot lists every bettor, what they won, and their new dubloon total.

## If a race gets interrupted (v2.1)

Bets come out of your dubloons as soon as you click, but the race itself only lives in the bot's memory. Before v2.1, if the bot restarted mid-race (a crash, or the Codespace going to sleep), the race was gone and so were the bets.

Now, after every bet, `saveRace()` writes that channel's bets to `data/horserace.json`. When the race finishes and pays out, `forgetRace()` removes it. So any race still in the file when the bot starts must have been interrupted. When the bot logs in, `src/events/horseraceRefund.js` takes every race out of the file, gives each player back everything they bet with `refundBets()`, and posts "The horse race was interrupted, your bets were refunded." in that channel with how much each player got back. The file is emptied first, so a race can never be refunded twice.

The same refund happens if someone deletes the race message while the race is running, since the bot has nowhere left to show the race.

## Odds and speed

Each horse in `HORSES` has an `odds` number and a `speed` number.

- **Odds** are how many times your bet you get back if that horse wins. Bet 10 dubloons on a horse that pays 4x and you get 40 back.
- **Speed** is the chance of an extra step each turn. Every step, `gallop()` rolls 0, 1 or 2, then adds 1 more if the horse gets a burst of speed. Faster horses get more bursts, so they win more often.

The odds were picked to match how often each horse really wins. Thunderbolt wins about 1 race in 3, and Long Shot Larry about 1 in 13. The odds pay a little less than that on purpose, just like a real racetrack, so the house wins over time.

## Dubloons

Bets are dubloons, the same ones slots, poker and `/leaderboard` use (see [how dubloons work](how-dubloons-work.md)). The rules in `horserace.js` still talk about a `wallets` Map, so they're easy to test with a plain Map. The bot passes `dubloonWallets()` from `src/economy/bank.js` instead, which works like a Map but reads and saves each player's dubloons, so they survive a restart. If you don't have 10 dubloons, `placeBet()` says `"broke"` and the bot tells you to play games and `/convert` your points.

## How the picture works

`drawRace()` in `src/games/horseracePicture.js` colors the picture one dot at a time, then saves it as a PNG. It uses Node's built-in `zlib`, like the minigolf picture, so there is nothing extra to install.

Everything is made from five shapes: rectangles, circles, ovals, lines and triangles.

- **Track:** stripes of light and dark dirt, white rails between the lanes, and a checkered finish post.
- **Horse:** an oval body, a thick line for the neck, a small oval head with a triangle ear, lines for the legs and tail, and a white saddle cloth with the horse's number.
- **Running legs:** each step, `frame` goes up by 1, and the legs switch between stretched out and tucked under. That flip is what makes the horses look like they're galloping.
- **Jockey:** an oval shirt and a circle helmet in that horse's color, with an arm holding the reins.
- **Dust cloud:** see-through circles behind any horse that just got a burst of speed.
- **Winner:** a gold rosette with red ribbons.

Each step, the bot edits the message with a new picture and removes the old one. Discord only lets a bot edit a message about 5 times every 5 seconds, so `STEP_SECONDS` should stay at 1 or more.

## Change how it feels

The settings at the top of `src/games/horserace.js` control the game:

- `HORSES`: names, button emoji, odds and speed. Discord allows 5 buttons in a row, so keep it at 5 horses or fewer.
- `TRACK_LENGTH`: a longer track makes a longer race.
- `BET_SECONDS`: how long betting stays open.
- `BET_SIZE`: how many dubloons one click bets.

## Try it

- `npm test` runs the checks in `tests/horserace.spec.js`.
- `npm start` runs the bot. Type `/horserace` in your server.
