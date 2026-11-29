# Release notes

## v2.0 (sprint 2)

Arcadia now has money. Win games to earn points, turn them into dubloons, and spend them on new games.

### New games

- `/horserace`: bet dubloons on a horse and watch the race. (am-pngg)
- `/explore`, `/catventory` and `/catshop`: CATcher. Find wild cats, catch them, and collect them. Cat treats make a catch more likely. (cpukarma)
- `/slots`: a three-reel slot machine that bets dubloons. (abhip1008)
- `/poker`: video poker (Jacks or Better). Hold the cards you want and draw the rest. (abhip1008)
- `/blackjack`: blackjack against the dealer with dubloon bets. You can hit, stand, double down, split and take insurance. (ovjason)
- `/holdem`: multiplayer Texas Hold'em. 2 to 8 players buy in with dubloons and play against each other, with blinds, raises, all-ins and side pots. Your two cards are shown only to you. Cash out any time between hands. (abhip1008)
- `/mbti`: "Which cat are you?" A private 16-question personality test with cat-themed questions, a paw-print progress bar, and **Go back** and **Quit** buttons. You get a four letter type like ENFJ and one of 16 cats, each with its own drawing. **Show off my cat** posts your result in the channel. (Aidan)

### Dubloons

- Every game gives its own points for a win. `/convert` turns them into dubloons at each game's exchange rate, `/points` shows what you have, and `/leaderboard` ranks the server. New players start with 100 dubloons, and dubloons are saved to `data/dubloons.json` so they survive a restart. (abhip1008)
- Each game owner set their game's rate in `src/economy/rates.js`: hangman 100 points = 10 dubloons, hot potato 10 points = 1 dubloon, tic tac toe 100 points = 1 dubloon, CATcher 1 mewroon = 1 dubloon, and the personality quiz 100 points = 1 dubloon. Horse race, slots, poker and Hold'em bet dubloons directly. (abhip1008)
- Hot Potato pays dubloons: 30 for the winner and 10 for everyone else who played. (cpukarma)
- `/horserace` bets dubloons instead of its own coins, and refuses bets on horses that aren't in the race. (am-pngg, abhip1008)

### Other changes

- `CODE_ANALYSIS.md`: code analysis report (complexity, unit tests, coverage, threat model, fuzzing). (everyone)
- `ARCHITECTURE.md`: how the bot is built and how to add a game. (everyone)
- `sbom/`: software bill of materials for this release, made with syft, in SPDX and CycloneDX format.
- New docs: how dubloons, slots, poker, blackjack, horse race, CATcher and the personality test work.
- Art for CATcher cats is in `assets/catcher/`, and the personality test's cat drawings are in `assets/mbti/` (see `assets/mbti/README.md`).
- New tests for tic tac toe edge cases, the horse race (including a fuzzer), the rates, CATcher, blackjack and the personality test.

## v1.0 (sprint 1)

The first full version of Arcadia: five games you can play in any Discord server the bot is in.

### Games

- `/hangman`: guess the secret word one letter at a time. (am-pngg)
- `/songguess`: pick a genre and an era, then name the song from a clip that gets longer each time you skip. (abhip1008)
- `/minigolf`: turn-based minigolf for 1 to 8 players with two modes, Sabotage (everyone hides a trap before each hole) and Chaos Cards (cards that bend the rules). 3, 6 or 9 holes. (abhip1008)
- `/hotpotato`: pass the potato by @mentioning someone before the secret timer runs out. (cpukarma)
- `/tictactoe`: play against the bot on easy, medium or hard. (ovjason)

### Other changes

- New members get a welcome message in `#general`.
- Each game has a "how the code works" page in `docs/`.
- The tic tac toe tests now use chai like the rest of the tests, so `npm test` passes (77 tests).

### Running it

See "Run the bot yourself" in the README. The bot needs the **Attach Files** permission for song clips and minigolf pictures.
