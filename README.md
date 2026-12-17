# Arcadia

A Discord bot that turns your server into an arcade of quick minigames.
CSS 360, Group 4.

## Games

| Command | Players | How to play | Status |
| --- | --- | --- | --- |
| `/hangman` | 1+ | Guess the secret word by typing one letter at a time in the channel. Six wrong guesses and you lose. Type `solve <word>` to guess the whole word for bonus points, or `/hangman quit:True` to end the game. A game nobody touches for 5 minutes ends by itself. | Playable |
| `/songguess` | 1+ | Pick a genre and an era (or General), then name the song from a tiny clip. Type `skip` for a longer clip: 0.1, 1, 2, 4, 8, then 16 seconds. | Playable |
| `/minigolf` | 1 to 8 | Turn-based minigolf. Pick **Sabotage** (everyone secretly drops a trap before each hole) or **Chaos Cards** (play cards that bend the rules). Aim with buttons; the bot posts a picture after every shot. 6 holes unless you pick 3 or 9. | Playable |
| `/hotpotato` | 2+ | Type join to get in, or start an invite-only game with /hotpotato players: @Ana @Ben so only invited players can join. Then pass the potato by **@mentioning** another player. A secret timer is running, and whoever holds it when it explodes is out. Last player standing wins. | Playable |
| `/tictactoe` | 1 | Play tic tac toe against the bot. Pick easy, medium or hard (hard if you skip it), then click a square to place your X. | Playable |
| `/horserace` | 1+ | Bet dubloons on five horses at racetrack odds (2x for the favorite up to 10x for the long shot), then watch them race. Winning bets pay out at the odds. If the bot restarts mid-race, everyone's bets are refunded. | Playable |
| `/slots` | 1 | Bet dubloons on a three-reel slot machine. Three sevens pay 100x. | Playable |
| `/poker` | 1 | Video poker (Jacks or Better). Bet dubloons, get 5 cards, hold the ones you like and draw new ones. A royal flush pays 250x. | Playable |
| `/holdem` | 2 to 8 | Texas Hold'em against other players. Everyone buys in with dubloons, gets 2 secret cards (press **My cards**), and bets through the flop, turn and river. Best hand wins the pot. Cash out between hands. | Playable |
| `/explore` | 1+ | **CATcher:** a wild cat appears in a random mood (sleepy, calm or angry). Anyone can try to catch it with pspsps or the cat's favorite treat; the explorer can skip it for a new cat. Catching earns **mewroons**, which buy treats in `/catshop` and convert to dubloons 1:1. See your cats, treats and mewroons with `/catventory`. | Playable |
| `/blackjack` | 1 | Blackjack against the dealer with casino rules. Bet dubloons (10 or more), then hit, stand, double down or split. | Playable |
| Personality test (`/mbti`) | 1 | Answer 16 cat-themed questions and find out which cat you are, with a four letter type like ENFJ. | Playable |

## Dubloons

Every game gives its own points when you win. Type `/convert` to turn them into dubloons, which you can bet on `/slots`, `/poker`, `/holdem` and `/horserace`. New players start with 100.

| Command | What it does |
| --- | --- |
| `/points` | Your dubloons and your points in each game (only you see it). |
| `/convert` | Turn your game points into dubloons, all games or just one. |
| `/leaderboard` | The richest players in this server. |

Each game's exchange rate (like 100 points = 10 dubloons) is set by that game's owner in `src/economy/rates.js`. See [how dubloons work](docs/how-dubloons-work.md#set-your-games-exchange-rate).

New members get a welcome message in `#general` that points them to the games.

What changed in each version: [release notes](CHANGELOG.md).

How the code works, file by file: [hangman](docs/how-hangman-works.md), [song guesser](docs/how-songguess-works.md), [minigolf](docs/how-minigolf-works.md), [hot potato](docs/how-hotpotato-works.md), [tic tac toe](docs/how-tictactoe-works.md), [horse race](docs/how-horserace-works.md), [slots](docs/how-slots-work.md), [poker](docs/how-poker-works.md), [Texas Hold'em](docs/how-holdem-works.md), [dubloons](docs/how-dubloons-work.md).

## The big idea

Arcadia will run a circuit of short minigames, like Mario Party inside Discord.
Someone starts a session, players join, and the bot picks games that fit how many
people are playing and how much time they have. Points carry across the circuit
and the top scorer wins.

Planned games: Quick Draw, Emoji Decode, Lowest Unique Number, Smuggler,
Majority Rules and Team Tug.

## Run the bot yourself

You need a GitHub account and a Discord account. Everything runs in the cloud
in a GitHub Codespace, so nothing is installed on your computer.

1. **Open a Codespace.** On this repo's page click **Code**, then **Codespaces**,
   then **Create codespace on main**. (Do this on your own fork for a personal test bot.)
2. **Make your settings file.** In the terminal at the bottom, run:
   ```
   cp -n .env-sample .env
   ```
3. **Create a Discord app.** Go to the
   [Discord Developer Portal](https://discord.com/developers/applications) and
   click **New Application**.
4. **Get the token.** Open the **Bot** tab and click **Reset Token**, then **Copy**.
   On the same page, turn on all three **Privileged Gateway Intents** and save.
5. **Paste the token.** Run `code .env` in the terminal. Replace
   `put-your-token-here` with your token and save. Never share the token or
   commit it. `.env` is ignored by git, so it stays on your Codespace.
6. **Invite the bot.** Copy the **Application ID** from **General Information**
   and open this link with your ID in it:
   ```
   https://discord.com/oauth2/authorize?client_id=YOUR_APPLICATION_ID&scope=bot+applications.commands&permissions=101440
   ```
   Pick your server and click **Authorize**.
7. **Start it.** Run:
   ```
   npm start
   ```
   It works when you see `Logged in as <your bot>!` and `Added /hangman, /songguess, /minigolf, /hotpotato, /tictactoe, /horserace, /slots, /poker, /mbti, /points, /convert and /leaderboard to <your server>`.
   Keep the terminal open. Closing it, or the Codespace going to sleep, takes the bot offline.
8. **Play.** Type `/hangman`, `/songguess`, `/minigolf`, `/hotpotato`, `/tictactoe`, `/horserace`, `/slots`, `/poker`, `/holdem` or `/mbti` in your server.

Your server needs a text channel named `general` for the welcome message. To use
a different channel, change `CHANNEL_NAME` in `.env`.

## Run the tests

```
npm test
```

## Troubleshooting

| What you see | Fix |
| --- | --- |
| `An invalid token was provided` | Reset the token in the portal and paste the new one into `.env`. |
| `Used disallowed intents` | Turn on all three Privileged Gateway Intents in the **Bot** tab. |
| `/hangman` does not show up | Stop the bot with Ctrl+C and run `npm start` again. If it still says it could not add the command, invite the bot again with the link in step 6. |
| `/songguess` says it couldn't find songs | Try a different genre or era. Some mixes, like 70s K-Pop, have no playlists. If every choice fails, the bot can't reach Deezer. |
| Song clips don't show up | Give the bot the **Attach Files** permission, or invite it again with the link in step 6. |
| Minigolf pictures don't show up | Same as song clips: the bot needs the **Attach Files** permission. |
| Typing letters does nothing | Turn on the **Message Content** intent in the **Bot** tab. |

## Credits

Built on the GitHub Education
[memebot_discord](https://github.com/github-education-resources/memebot_discord) template.
