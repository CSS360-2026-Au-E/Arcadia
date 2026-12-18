# Release notes

## v2.1 (sprint 3)

### New games

- `/holdem`: multiplayer Texas Hold'em. 2 to 8 players buy in with dubloons and play against each other, with blinds, raises, all-ins and side pots. Your two cards are shown only to you (press **My cards**). Cash out any time between hands. (abhip1008)

### Updates

- `/hangman` can be solved, quit, and times out. Type `solve pixel` to guess the whole word: a right word wins 10 bonus points for every letter still hidden, and a wrong word costs one guess. `/hangman quit:True` ends the game in the channel and shows the word. A game with no guesses for 5 minutes ends by itself, so an abandoned game no longer blocks the channel until the bot restarts. This was found while preparing the v2.0 demo. (am-pngg)
- `/hotpotato` can be invite-only: `/hotpotato players:@Ana @Ben` lets only invited players join. The lobby shows ✅ for joined and ⏳ for waiting, and anyone else who types `join` is turned away. Plain `/hotpotato` still works for everyone. This came from classmate feedback after the v2.0 demo. (cpukarma)
- `/tictactoe` and `/blackjack` have a Quit button to end a game early. (ovjason)
- `/mbti` has a Leaderboard button on the welcome and result cards. It shows each member's newest type and the most common cats, and it updates when someone retakes the test. The whisker stats now show the winning side, the answer count and a split bar, and ties no longer name the wrong side. (kristinebaldoza)

### Fixes

- `/horserace` gives your bets back if the race gets interrupted. Bets are saved until the race finishes, so if the bot restarts mid-race it refunds everyone when it starts again and posts "The horse race was interrupted, your bets were refunded." in that channel. Deleting the race message mid-race refunds the bets too. Before, those dubloons were just gone. (am-pngg, issue #51)
- The startup message lists every command once. Before, two command lists were glued together, so the bot printed an error after adding its commands. (abhip1008)

### Other changes

- New doc: how Texas Hold'em works (`docs/how-holdem-works.md`).
- 22 new tests for Hold'em (hand ranking, blinds, betting rounds, side pots).
- `sbom/` updated for v2.1.
- 9 new tests for invite-only Hot Potato games.
- 9 new tests for the MBTI leaderboard and whisker stats.
- 12 new tests for hangman solving, quitting and the idle timeout (`tests/hangman.spec.js`, `tests/hangmanIdle.spec.js`).
- 8 new tests for horse race refunds, including a "restart" that reads the saved races back (`tests/horseraceRefund.spec.js`).

## v2.0 (sprint 2)

Arcadia now has money. Win games to earn points, turn them into dubloons, and spend them on new games.

### New games

- `/horserace`: bet dubloons on a horse and watch the race. (am-pngg)
- `/explore`, `/catventory` and `/catshop`: CATcher. Find wild cats, catch them, and collect them. Cat treats make a catch more likely. (cpukarma)
- `/slots`: a three-reel slot machine that bets dubloons. (abhip1008)
- `/poker`: video poker (Jacks or Better). Hold the cards you want and draw the rest. (abhip1008)
- `/blackjack`: blackjack against the dealer with casino rules: hit, stand, double down, split and insurance. Bets dubloons. (ovjason)
- `/mbti`: "Which cat are you?" A private 16-question personality test with cat-themed questions, a paw-print progress bar, and **Go back** and **Quit** buttons. You get a four letter type like ENFJ and one of 16 cats, each with its own drawing. **Show off my cat** posts your result in the channel. (kristinebaldoza)

### Dubloons

- Every game gives its own points for a win. `/convert` turns them into dubloons at each game's exchange rate, `/points` shows what you have, and `/leaderboard` ranks the server. New players start with 100 dubloons, and dubloons are saved to `data/dubloons.json` so they survive a restart. (abhip1008)
- Each game owner set their game's rate in `src/economy/rates.js`: hangman 100 points = 10 dubloons, hot potato 10 points = 1 dubloon, tic tac toe 100 points = 1 dubloon, CATcher 1 mewroon = 1 dubloon, and the personality quiz 100 points = 1 dubloon. Horse race, slots and poker bet dubloons directly. (abhip1008)
- Hot Potato pays dubloons: 30 for the winner and 10 for everyone else who played. (cpukarma)
- `/horserace` bets dubloons instead of its own coins, and refuses bets on horses that aren't in the race. (am-pngg, abhip1008)

### Other changes

- `CODE_ANALYSIS.md`: code analysis report (complexity, unit tests, coverage, threat model, fuzzing). (everyone)
- `ARCHITECTURE.md`: how the bot is built and how to add a game. (everyone)
- `sbom/`: software bill of materials for this release, made with syft, in SPDX and CycloneDX format.
- New docs: how dubloons, slots, poker, horse race, CATcher and the personality test work.
- Art for CATcher cats is in `assets/catcher/`, and the personality test's cat drawings are in `assets/mbti/` (see `assets/mbti/README.md`).
- New tests for blackjack, tic tac toe edge cases, the horse race (including a fuzzer), the rates, CATcher and the personality test.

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
