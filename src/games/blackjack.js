/*
  BLACKJACK GAME RULES

  This file only knows the rules of blackjack. It does not talk to Discord.
  The Discord side is src/events/blackjackInteraction.js, and the rules are
  tested in tests/blackjack.spec.js.

  How a hand goes, like a casino table:
    1. You bet dubloons. You get 2 cards and the dealer gets 2: one face up,
       one face down (the "hole card").
    2. If the dealer's face-up card is an Ace, you may buy INSURANCE.
    3. If the dealer has blackjack (an Ace and a 10-value card) or you do,
       the hand ends right away.
    4. Otherwise it's your turn. For each hand you can:
         HIT         take one more card
         STAND       keep what you have
         DOUBLE DOWN double your bet, take exactly one more card, then stand
         SPLIT       if your first two cards have the same value, turn them
                     into two hands, each with its own bet
    5. Go over 21 and you BUST: you lose right away.
    6. When you're done, the dealer turns over the hole card and draws until
       reaching 17 or more. The dealer stands on every 17, even a "soft" 17.
    7. Closer to 21 than the dealer wins. A tie is a PUSH: you get your bet back.

  Card values: 2 to 10 are worth their number, J Q K are 10, and an Ace is
  11 unless that would bust the hand, and then it's 1 (see handValue()).

  The table rules (the ones many real casinos use):
    - 6 decks, shuffled fresh for every hand
    - Blackjack (Ace + 10-value card on your first two cards) pays 3 to 2
    - Dealer stands on all 17s
    - You can double down on any first two cards, including after a split
    - You can split up to 4 hands. Cards split if they have the same VALUE,
      so a 10 and a King can be split
    - Split aces get one card each and then stand
    - 21 after a split is just 21, not blackjack, and pays 1 to 1
    - Insurance costs half your bet and pays 2 to 1 if the dealer has blackjack

  A "game" is a plain object:
    {
      playerId: "111",
      bet: 20,                 // the bet you started with
      shoe: [card, ...],       // cards left to deal
      dealer: [card, card],    // dealer[0] is face up, dealer[1] is the hole card
      hands: [hand, ...],      // your hands (more than one after a split)
      active: 0,               // which hand you're playing now
      insurance: 0,            // dubloons bet on insurance (0 if you didn't)
      phase: "player",         // "insurance", "player" or "over"
      results: null,           // when over: one of OUTCOME_PAYS' keys per hand
    }
  A hand is { cards: [card, ...], bet: 20, doubled: false, fromSplit: false, done: false }.
  A card is { rank: "A", suit: "♠" }, the same as in poker.js.

  Money: this file never touches dubloons. It only says how much each action
  costs (insuranceCost, doubleCost, splitCost) and how much comes back
  (payout). The Discord side takes and pays the dubloons.
*/
import { RANKS, SUITS } from "./poker";

// The smallest bet you can make, in dubloons.
export const MIN_BET = 10;

// How many 52-card decks are shuffled together.
export const DECKS = 6;

// The most hands you can have after splitting.
export const MAX_HANDS = 4;

// The dealer draws until reaching this total, then stands.
export const DEALER_STANDS_ON = 17;

/*
  How many times the bet comes back for each result, counting the bet itself.
  Blackjack gets 2.5 (3 to 2), so a 20 bet returns 50. A bet that doesn't
  divide evenly is rounded down: a 15 bet returns 37, not 37.5.
*/
export const OUTCOME_PAYS = {
  blackjack: 2.5,
  win: 2,
  push: 1,
  lose: 0,
  bust: 0,
};

// How each result is written in a message.
export const OUTCOME_NAMES = {
  blackjack: "Blackjack!",
  win: "Win",
  push: "Push",
  lose: "Lose",
  bust: "Bust",
};

// A fresh shoe: "decks" decks shuffled together. "random" is Math.random unless a test passes its own.
export function newShoe(random = Math.random, decks = DECKS) {
  const shoe = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) shoe.push({ rank, suit });
    }
  }
  // Fisher-Yates shuffle: swap each card with a random card at or before it.
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

// What a card is worth on its own. Aces count 11 here; handValue() fixes them if needed.
export function cardValue(card) {
  if (card.rank === "A") return 11;
  if (card.rank === "J" || card.rank === "Q" || card.rank === "K") return 10;
  return Number(card.rank);
}

/*
  The best total for a list of cards. Gives back { total, soft }.
  Every Ace starts as 11. While the hand is over 21, one Ace drops to 1.
  "soft" means an Ace is still counted as 11, so one more card can't bust it:
  A + 6 is a soft 17.
*/
export function handValue(cards) {
  let total = cards.reduce((sum, card) => sum + cardValue(card), 0);
  let elevenAces = cards.filter((card) => card.rank === "A").length;
  while (total > 21 && elevenAces > 0) {
    total -= 10;
    elevenAces--;
  }
  return { total, soft: elevenAces > 0 };
}

// A total as text: "17" or "soft 17".
export function valueText(cards) {
  const { total, soft } = handValue(cards);
  return soft && total < 21 ? `soft ${total}` : String(total);
}

// Blackjack is 21 on your first two cards. A 21 you made by splitting doesn't count.
export function isNatural(hand) {
  return !hand.fromSplit && hand.cards.length === 2 && handValue(hand.cards).total === 21;
}

export function isBust(hand) {
  return handValue(hand.cards).total > 21;
}

export function dealerHasBlackjack(game) {
  return game.dealer.length === 2 && handValue(game.dealer).total === 21;
}

function newHand(cards, bet, fromSplit = false) {
  return { cards, bet, doubled: false, fromSplit, done: false };
}

// Take the next card from the shoe. If the shoe ever runs out, shuffle a new one.
function drawCard(game) {
  if (game.shoe.length === 0) game.shoe = newShoe();
  return game.shoe.shift();
}

/*
  Start a hand: deal you, the dealer, you, the dealer (in that order, the way
  a casino table does). The test can pass its own shoe.
  The hand might already be over: if the dealer shows a 10 or an Ace and has
  blackjack, or you have blackjack, there's nothing to play.
*/
export function createGame(playerId, bet, shoe = newShoe()) {
  const game = {
    playerId,
    bet,
    shoe,
    dealer: [],
    hands: [],
    active: 0,
    insurance: 0,
    phase: "player",
    results: null,
  };

  const first = drawCard(game);
  const faceUp = drawCard(game);
  const second = drawCard(game);
  const holeCard = drawCard(game);
  game.hands.push(newHand([first, second], bet));
  game.dealer = [faceUp, holeCard];

  // With an Ace showing, the dealer waits for the insurance answer before peeking.
  if (faceUp.rank === "A") game.phase = "insurance";
  else peek(game);
  return game;
}

export function isOver(game) {
  return game.phase === "over";
}

// The dealer checks the hole card for blackjack. If there's a blackjack, the hand is over.
function peek(game) {
  if (dealerHasBlackjack(game) || isNatural(game.hands[0])) settle(game);
  else game.phase = "player";
}

// ---------------------------------------------------------------------------
// INSURANCE
// ---------------------------------------------------------------------------

// Insurance costs half the bet, rounded down.
export function insuranceCost(game) {
  return Math.floor(game.bet / 2);
}

export function canInsure(game) {
  return game.phase === "insurance";
}

// Buy insurance. It pays 2 to 1 if the dealer has blackjack and is lost if not.
export function takeInsurance(game) {
  if (!canInsure(game)) return false;
  game.insurance = insuranceCost(game);
  peek(game);
  return true;
}

export function declineInsurance(game) {
  if (!canInsure(game)) return false;
  peek(game);
  return true;
}

// ---------------------------------------------------------------------------
// YOUR TURN
// ---------------------------------------------------------------------------

// The hand you're playing right now, or null if it isn't your turn.
export function activeHand(game) {
  return game.phase === "player" ? game.hands[game.active] : null;
}

// Skip hands that are finished. When none are left, the dealer plays.
function advance(game) {
  while (game.active < game.hands.length && game.hands[game.active].done) game.active++;
  if (game.active >= game.hands.length) playDealer(game);
}

export function canHit(game) {
  const hand = activeHand(game);
  return hand !== null && !hand.done;
}

// Take a card. Gives back "bust" or "continue". 21 stands for you (no reason to hit it).
export function hit(game) {
  if (!canHit(game)) return null;
  const hand = activeHand(game);
  hand.cards.push(drawCard(game));
  const total = handValue(hand.cards).total;
  if (total >= 21) hand.done = true;
  advance(game);
  return total > 21 ? "bust" : "continue";
}

export function stand(game) {
  if (!canHit(game)) return false;
  activeHand(game).done = true;
  advance(game);
  return true;
}

// You can double down on any hand that still has just its first two cards.
export function canDouble(game) {
  const hand = activeHand(game);
  return hand !== null && !hand.done && hand.cards.length === 2;
}

// What doubling costs: the same as the hand's bet.
export function doubleCost(game) {
  return activeHand(game)?.bet ?? 0;
}

// Double the bet, take exactly one card, and stand.
export function doubleDown(game) {
  if (!canDouble(game)) return false;
  const hand = activeHand(game);
  hand.bet *= 2;
  hand.doubled = true;
  hand.cards.push(drawCard(game));
  hand.done = true;
  advance(game);
  return true;
}

// You can split two cards of the same value (10 and K count), up to MAX_HANDS hands.
export function canSplit(game) {
  const hand = activeHand(game);
  if (hand === null || hand.done || hand.cards.length !== 2) return false;
  if (game.hands.length >= MAX_HANDS) return false;
  return cardValue(hand.cards[0]) === cardValue(hand.cards[1]);
}

// What splitting costs: a second bet the same size as the hand's bet.
export function splitCost(game) {
  return activeHand(game)?.bet ?? 0;
}

/*
  Turn one hand into two. Each card becomes the start of its own hand and
  gets a new second card. Split aces get just that one card and stand.
  A hand that lands on 21 stands by itself.
*/
export function split(game) {
  if (!canSplit(game)) return false;
  const hand = activeHand(game);
  const [a, b] = hand.cards;
  const left = newHand([a, drawCard(game)], hand.bet, true);
  const right = newHand([b, drawCard(game)], hand.bet, true);
  game.hands.splice(game.active, 1, left, right);

  for (const h of [left, right]) {
    if (a.rank === "A" || handValue(h.cards).total === 21) h.done = true;
  }
  advance(game);
  return true;
}

// Stand on everything that's left. The Discord side uses this when you go quiet.
export function standAll(game) {
  if (canInsure(game)) declineInsurance(game);
  while (activeHand(game) !== null) stand(game);
}

// ---------------------------------------------------------------------------
// THE DEALER AND THE RESULT
// ---------------------------------------------------------------------------

// The dealer reveals the hole card and draws to 17. If you busted every hand, there's nothing to beat.
function playDealer(game) {
  const live = game.hands.some((hand) => !isBust(hand));
  if (live) {
    while (handValue(game.dealer).total < DEALER_STANDS_ON) game.dealer.push(drawCard(game));
  }
  settle(game);
}

// Work out how each hand did against the dealer, and end the game.
function settle(game) {
  const dealerTotal = handValue(game.dealer).total;
  const dealerBlackjack = dealerHasBlackjack(game);

  game.results = game.hands.map((hand) => {
    const total = handValue(hand.cards).total;
    const natural = isNatural(hand);
    if (total > 21) return "bust";
    if (dealerBlackjack) return natural ? "push" : "lose";
    if (natural) return "blackjack";
    if (dealerTotal > 21 || total > dealerTotal) return "win";
    if (total === dealerTotal) return "push";
    return "lose";
  });
  game.phase = "over";
}

// ---------------------------------------------------------------------------
// MONEY
// ---------------------------------------------------------------------------

// Everything you put on the table: every hand's bet (doubles and splits included) plus insurance.
export function totalBet(game) {
  return game.hands.reduce((sum, hand) => sum + hand.bet, 0) + game.insurance;
}

// What insurance gives back: 3x (your insurance bet and 2 to 1 on top) if the dealer had blackjack.
export function insuranceReturn(game) {
  return dealerHasBlackjack(game) ? game.insurance * 3 : 0;
}

// What one hand gives back, counting its bet.
export function handReturn(hand, outcome) {
  if (outcome === "blackjack") return Math.floor((hand.bet * 5) / 2);
  return hand.bet * OUTCOME_PAYS[outcome];
}

// How many dubloons the player gets back in total. 0 until the hand is over.
export function payout(game) {
  if (!isOver(game)) return 0;
  const hands = game.hands.reduce((sum, hand, i) => sum + handReturn(hand, game.results[i]), 0);
  return hands + insuranceReturn(game);
}

// ---------------------------------------------------------------------------
// TEXT
// ---------------------------------------------------------------------------

// A card as text, like "A♠".
export function showCard(card) {
  return `\`${card.rank}${card.suit}\``;
}

// A hand as text, like "`A♠` `K♠` `4♦`".
export function showHand(cards) {
  return cards.map(showCard).join(" ");
}
