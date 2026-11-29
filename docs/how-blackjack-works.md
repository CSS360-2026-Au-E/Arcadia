# How the blackjack code works

`/blackjack` is blackjack against the dealer, played with the rules of a casino table. It's one player against the dealer, betting dubloons (see [how dubloons work](how-dubloons-work.md)).

## The files

| File | What it does |
|---|---|
| `src/games/blackjack.js` | The rules: the shoe, counting hands, hit, stand, double down, split, insurance, the dealer's turn, and the payout. No Discord. |
| `src/events/blackjackInteraction.js` | The Discord side: the `/blackjack` command, the buttons, and taking and paying dubloons. |
| `tests/blackjack.spec.js` | Checks counting, every action, the dealer's rules, insurance, splitting, and that the house wins over thousands of hands. |

## How one hand goes

1. You type `/blackjack bet:20`. The bet comes out of your dubloons right away. The smallest bet is 10.
2. `createGame()` shuffles a 6-deck shoe with `newShoe()` and deals you, the dealer, you, the dealer. You see both of your cards and the dealer's first card. The dealer's second card (the "hole card") stays face down as `??`.
3. If the dealer's first card is an Ace, the bot offers **insurance** (see below).
4. If you or the dealer has blackjack, the hand ends right away. Otherwise it's your turn and you click a button.
5. When you're done, the dealer turns over the hole card and draws until reaching 17 or more. `payout()` pays you, and **Play again** deals a new hand with the same bet.

If you don't click anything for 3 minutes, the bot stands for you so your bet isn't stuck.

## Your buttons

| Button | What it does |
|---|---|
| **Hit** | Take one more card. Go over 21 and you bust. |
| **Stand** | Keep your hand. |
| **Double Down** | Double your bet, take exactly one more card, then stand. Only on your first two cards, and only if you have enough dubloons for a second bet. |
| **Split** | If your first two cards have the same value, turn them into two hands. The second hand gets a second bet the same size as the first. You can split up to 4 hands. |
| **Insurance** / **No insurance** | Only shown when the dealer's first card is an Ace. |

A hand that reaches 21 stands by itself, since there's nothing left to do.

## Counting a hand

2 to 10 are worth their number, J, Q and K are 10, and an Ace is 11 unless that would bust the hand, and then it's 1. `handValue()` starts every Ace at 11 and drops them to 1 one at a time while the hand is over 21. A hand that still has an Ace counted as 11 is called **soft**, like soft 17 for A + 6, because one more card can't bust it.

## The dealer

The dealer has no choices. `playDealer()` draws while the total is under 17 and stands on 17 or more, **including soft 17**. If you busted every hand, the dealer doesn't draw at all.

## The results

| Result | When | Pays | Bet 20, get |
|---|---|---|---|
| **Blackjack** | Ace + 10-value card on your first two cards, and the dealer doesn't have one | 3 to 2 | 50 |
| **Win** | Your total is higher than the dealer's, or the dealer busts | 1 to 1 | 40 |
| **Push** | Same total as the dealer (or you both have blackjack) | your bet back | 20 |
| **Lose** / **Bust** | Lower than the dealer, or over 21 | nothing | 0 |

A blackjack on an odd bet is rounded down. A bet of 15 gets 37 back, not 37.5.

## Insurance

When the dealer's first card is an Ace, the dealer might have blackjack. You can buy **insurance** for half your bet. If the dealer has blackjack, insurance pays 2 to 1. If not, you lose the insurance and play goes on. A bet of 20 costs 10 for insurance and gets 30 back if the dealer has blackjack, which cancels out losing your main bet.

## Splitting and doubling, the details

- Cards split if they have the same **value**, so a 10 and a King can be split.
- **Split aces** get one card each and then stand.
- A 21 made after a split is **not** blackjack. It's an ordinary 21 and pays 1 to 1.
- You can double down after a split.
- `totalBet()` adds up every hand's bet and the insurance, so the bot knows how much you have on the table.

## Why the house wins slowly

The rules above are close to a normal casino table. A player who copies the dealer (hit below 17, never double, split or insure) gets back about 94 dubloons for every 100 bet. Good play gets much closer to even, which is how real blackjack works. A test plays 20,000 hands of copy-the-dealer and checks the player gets back between 90 and 100 of every 100 bet. If you change the rules, run `npm test` to make sure the house still wins.

## Change how it feels

- `MIN_BET` in `blackjack.js` is the smallest bet.
- `DECKS` is how many decks are in the shoe (6).
- `MAX_HANDS` is how many hands you can split into (4).
- `DEALER_STANDS_ON` is where the dealer stops (17). Making the dealer hit soft 17 would make the house a little stronger.
- `OUTCOME_PAYS` is how many times your bet you get back for each result. Raising blackjack to 3 (3 to 1) would make the game very easy to beat, so be careful.

## Try it

- `npm test` runs `tests/blackjack.spec.js`.
- `npm start`, then type `/blackjack bet:10` in your server.
