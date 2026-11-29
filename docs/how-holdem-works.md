# How the Texas Hold'em code works

`/holdem` is real multiplayer poker. 2 to 8 people sit at one table in a channel and bet dubloons against each other, not against the bot. It's different from `/poker`, which is single-player video poker (see [how poker works](how-poker-works.md)).

## The files

| File | What it does |
|---|---|
| `src/games/holdem.js` | The rules: seats, blinds, betting rounds, side pots and scoring the best 5 cards out of 7. No Discord. |
| `src/events/holdemInteraction.js` | The Discord side: the `/holdem` command, the table message and all its buttons, the Raise box, and the timers. |
| `tests/holdem.spec.js` | Checks every kind of hand, ties, kickers, blinds, who acts when, raises, all-ins, side pots, timeouts, and that chips are never made or lost. |

## How a table goes

1. Someone types `/holdem buyin:100`. The buy-in comes out of their dubloons, and they get 100 chips. They're the host.
2. Others press **Join**. Each one pays the same buy-in.
3. The host presses **Start** when 2 to 8 players are in.
4. Each hand:
   - The dealer button (🔘) moves one seat. The next two players pay the **small blind** and **big blind**. The blinds are 1/20 and 1/10 of the buy-in, so a 100 buy-in plays 5/10.
   - Everyone gets 2 cards. Press **My cards** to see yours. Only you can see them.
   - Betting goes around the table. On your turn you can **Fold**, **Check** or **Call**, **Raise** (the smallest raise, or type any amount with **Raise…**), or go **All in**.
   - Then 3 cards go on the board (the flop), more betting, 1 card (the turn), betting, 1 card (the river), and a last round of betting.
   - Everyone still in shows their cards. The best 5-card hand made from your 2 cards and the 5 on the board wins the pot. A tie splits it.
5. After a hand: **Next hand** deals again, **Join** lets new people sit down, **Cash out** gives you your chips back as dubloons, and the host can **Close table** to pay everyone out.

If it's your turn and you don't press anything for 60 seconds, the bot checks for you if it can, or folds. If nobody starts a hand for 5 minutes, the table closes and everyone gets their chips back as dubloons. A player who runs out of chips leaves the table.

## Betting rules

- To raise, you have to raise by at least as much as the last raise (or the big blind). `raiseLimits()` gives the smallest and biggest total you can bet.
- A betting round ends when everyone still in has acted and put in the same amount. If everyone raises and calls, the round keeps going.
- Before the flop, the player after the big blind goes first, and the big blind gets the last word. After the flop, the first player after the dealer goes first. With only 2 players, the dealer is the small blind and goes first before the flop.
- If everyone (or everyone but one) is all in, the bot deals the rest of the board right away.

## Side pots

If you go all in for less than the others bet, you can only win what you put in from each player. `buildPots()` cuts the chips into layers. The main pot is what everyone matched. Anything above that is a side pot that only the bigger players can win. Folded players' chips stay in the pots, but they can't win them.

Example: A is all in for 30, and B and C each bet 80. The main pot is 30 × 3 = 90, and A, B or C can win it. The side pot is 50 × 2 = 100, and only B or C can win it.

## Scoring a hand

`score5()` turns 5 cards into a list of numbers. The first number is the kind of hand, from 0 (high card) to 8 (straight flush). The rest are the ranks that break ties, most important first. So a pair of kings with an ace kicker is `[1, 13, 14, 7, 2]`, and it beats a pair of kings with a queen kicker. `compareScores()` compares two lists number by number.

`bestHand()` tries all 21 ways to pick 5 of your 7 cards and keeps the best. `describeScore()` turns the score into words like "Kings full of 4s".

## Dubloons

The buy-in is the only time dubloons leave your balance, and cashing out is the only time they come back. In between, chips only move between players, so the table never creates or destroys dubloons (a test plays 200 random hands to check). Hold'em bets dubloons directly, so it has no exchange rate in `rates.js`.

Tables are kept in memory. If the bot restarts in the middle of a game, the chips on that table are lost, the same as a poker hand that's halfway done.
