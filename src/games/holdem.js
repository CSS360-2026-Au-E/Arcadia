/*
  TEXAS HOLD'EM GAME RULES

  This file only knows the rules of Texas Hold'em. It does not talk to Discord.
  The Discord side is src/events/holdemInteraction.js, and the rules are
  tested in tests/holdem.spec.js.

  How a table works:
    1. Someone starts a table with a buy-in, like 100 dubloons.
    2. Players join (2 to 8). Joining costs the buy-in, and you get that many chips.
    3. Each hand:
         - The dealer button moves one seat to the left.
         - The two players after the dealer pay the small and big blind.
         - Everyone gets 2 secret cards (hole cards).
         - Betting round, then 3 cards on the board (the flop), betting,
           1 more card (the turn), betting, 1 more card (the river), betting.
         - Whoever is left makes the best 5-card hand out of their 2 cards
           and the 5 on the board. Best hand wins the pot.
    4. Between hands you can cash out. Your chips turn back into dubloons.

  Chips only move between players, so the table never makes or loses dubloons.

  A "table" is a plain object:
    {
      hostId: "111",
      buyIn: 100, small: 5, big: 10,      // blinds come from the buy-in
      stage: "lobby",                      // lobby, preflop, flop, turn, river, done
      players: [player, ...],              // in seat order
      dealerSeat: null,                    // seat number of the dealer button
      deck: [card, ...], board: [card, ...],
      currentBet: 0,                       // the bet everyone has to match this round
      minRaise: 10,                        // the smallest raise allowed right now
      turn: -1,                            // index in players of who acts next
      step: 0,                             // goes up on every action, so old buttons stop working
      hand: 0,                             // how many hands have been dealt
      results: null,                       // who won what, after the hand
    }
  A player is:
    { id, seat, stack, hole: [card, card], bet, total, folded, allIn, acted }
    bet   = chips put in this betting round
    total = chips put in this whole hand (used to build side pots)
*/
import { newDeck, rankValue } from "./poker";

export const MIN_BUYIN = 20;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

// The small blind is 1/20 of the buy-in, and the big blind is twice that.
// A 100 dubloon buy-in plays with blinds of 5 and 10.
export function blindsFor(buyIn) {
  const small = Math.max(1, Math.floor(buyIn / 20));
  return { small, big: small * 2 };
}

export function createTable(hostId, buyIn) {
  const { small, big } = blindsFor(buyIn);
  return {
    hostId,
    buyIn,
    small,
    big,
    stage: "lobby",
    players: [],
    nextSeat: 0,
    dealerSeat: null,
    deck: [],
    board: [],
    currentBet: 0,
    minRaise: big,
    turn: -1,
    step: 0,
    hand: 0,
    results: null,
  };
}

export function findPlayer(table, id) {
  return table.players.find((p) => p.id === id);
}

export function inHand(table) {
  return ["preflop", "flop", "turn", "river"].includes(table.stage);
}

// Sit someone down. Gives back "ok", "seated", "full" or "playing".
// Paying the buy-in is the Discord side's job, so do that only after "ok".
export function join(table, id) {
  if (findPlayer(table, id)) return "seated";
  if (table.players.length >= MAX_PLAYERS) return "full";
  if (inHand(table)) return "playing";
  table.players.push({
    id,
    seat: table.nextSeat++,
    stack: table.buyIn,
    hole: [],
    bet: 0,
    total: 0,
    folded: false,
    allIn: false,
    acted: false,
  });
  return "ok";
}

/*
  Stand up and take your chips. Only before the first hand or between hands.
  Gives back how many chips to turn back into dubloons (null if you can't leave now).
  If the host leaves, the next player becomes the host.
*/
export function leave(table, id) {
  const player = findPlayer(table, id);
  if (!player || inHand(table)) return null;
  table.players = table.players.filter((p) => p !== player);
  if (table.hostId === id && table.players.length > 0) table.hostId = table.players[0].id;
  return player.stack;
}

// Everyone's chips, for when the table closes. Empties the table.
export function cashOutAll(table) {
  const chips = table.players.map((p) => ({ id: p.id, chips: p.stack }));
  table.players = [];
  table.stage = "closed";
  return chips;
}

export function canStart(table) {
  return !inHand(table) && table.players.filter((p) => p.stack > 0).length >= MIN_PLAYERS;
}

// The index of the next player after "from" who can still bet. -1 if nobody can.
function nextToAct(table, from) {
  const n = table.players.length;
  for (let step = 1; step <= n; step++) {
    const i = (from + step) % n;
    const p = table.players[i];
    if (!p.folded && !p.allIn) return i;
  }
  return -1;
}

// Move chips from a player's stack into the pot.
function put(player, chips) {
  const amount = Math.min(chips, player.stack);
  player.stack -= amount;
  player.bet += amount;
  player.total += amount;
  if (player.stack === 0) player.allIn = true;
  return amount;
}

export function potSize(table) {
  return table.players.reduce((sum, p) => sum + p.total, 0);
}

/*
  Deal a new hand. Players with no chips left are taken off the table
  first, and their IDs are given back so the Discord side can say so.
  The test can pass its own deck.
*/
export function startHand(table, deck = newDeck()) {
  const busted = table.players.filter((p) => p.stack === 0).map((p) => p.id);
  table.players = table.players.filter((p) => p.stack > 0);
  if (table.players.length < MIN_PLAYERS) return { ok: false, busted };
  if (!findPlayer(table, table.hostId)) table.hostId = table.players[0].id;

  // Move the button to the next seat after the old dealer (or seat 0 for the first hand).
  const seats = table.players.map((p) => p.seat);
  const after = table.dealerSeat === null ? undefined : seats.find((s) => s > table.dealerSeat);
  table.dealerSeat = after ?? seats[0];
  const dealer = seats.indexOf(table.dealerSeat);

  table.hand += 1;
  table.step += 1;
  table.deck = deck;
  table.board = [];
  table.results = null;
  table.stage = "preflop";
  for (const p of table.players) {
    Object.assign(p, { hole: [], bet: 0, total: 0, folded: false, allIn: false, acted: false });
  }
  // Two cards each, one at a time, like a real dealer.
  for (let round = 0; round < 2; round++) {
    for (const p of table.players) p.hole.push(table.deck.shift());
  }

  // Blinds. With only two players, the dealer pays the small blind.
  const n = table.players.length;
  const smallIndex = n === 2 ? dealer : (dealer + 1) % n;
  const bigIndex = (smallIndex + 1) % n;
  put(table.players[smallIndex], table.small);
  put(table.players[bigIndex], table.big);
  table.currentBet = Math.max(...table.players.map((p) => p.bet));
  table.minRaise = table.big;

  // The player after the big blind acts first.
  table.turn = nextToAct(table, bigIndex);
  settle(table);
  return { ok: true, busted };
}

export function dealerIndex(table) {
  return table.players.findIndex((p) => p.seat === table.dealerSeat);
}

export function currentPlayer(table) {
  return inHand(table) ? table.players[table.turn] : undefined;
}

// How many chips the player has to put in to stay in the hand.
export function toCall(table, player) {
  return Math.max(0, Math.min(table.currentBet - player.bet, player.stack));
}

// The smallest total bet a raise can make it, and the biggest (all in).
export function raiseLimits(table, player) {
  const max = player.bet + player.stack;
  const min = Math.min(table.currentBet + table.minRaise, max);
  return { min, max };
}

/*
  The player whose turn it is does something.
    action: "fold", "check", "call", "raise" or "allin"
    amount: for "raise", the total bet to raise TO (not how much more)
  Gives back { ok: true } or { ok: false, error: "why not" }.
*/
export function act(table, id, action, amount = 0) {
  const player = currentPlayer(table);
  if (!player) return { ok: false, error: "No hand is being played." };
  if (player.id !== id) return { ok: false, error: "It's not your turn." };

  const owe = table.currentBet - player.bet;

  if (action === "fold") {
    player.folded = true;
  } else if (action === "check") {
    if (owe > 0) return { ok: false, error: `You can't check, you have to call ${owe} or fold.` };
  } else if (action === "call") {
    put(player, owe);
  } else if (action === "raise" || action === "allin") {
    const { min, max } = raiseLimits(table, player);
    const target = action === "allin" ? max : Math.floor(amount);
    if (!(target > table.currentBet)) {
      if (action === "allin") {
        // All in for less than (or the same as) the bet just calls.
        put(player, player.stack);
      } else {
        return { ok: false, error: `You have to raise to more than ${table.currentBet}.` };
      }
    } else {
      if (target > max) return { ok: false, error: `You only have ${max} in total. Use All in.` };
      if (target < min) return { ok: false, error: `The smallest raise is to ${min}.` };
      const raiseBy = target - table.currentBet;
      put(player, target - player.bet);
      table.currentBet = target;
      // A full raise lets everyone act again. A short all-in doesn't change the minimum.
      if (raiseBy >= table.minRaise) {
        table.minRaise = raiseBy;
        for (const p of table.players) if (p !== player) p.acted = false;
      }
    }
  } else {
    return { ok: false, error: "Unknown action." };
  }

  player.acted = true;
  table.step += 1;
  table.turn = nextToAct(table, table.turn);
  settle(table);
  return { ok: true };
}

// The player whose turn it is ran out of time: check if they can, or fold.
export function timeOut(table) {
  const player = currentPlayer(table);
  if (!player) return null;
  const action = table.currentBet > player.bet ? "fold" : "check";
  act(table, player.id, action);
  return { id: player.id, action };
}

// Has everyone who can still bet matched the bet?
function roundOver(table) {
  const canBet = table.players.filter((p) => !p.folded && !p.allIn);
  if (canBet.length === 0) return true;
  // Only one player can still bet, and they've matched everyone else: nobody to bet against.
  if (canBet.length === 1 && canBet[0].bet >= table.currentBet) return true;
  return canBet.every((p) => p.acted && p.bet === table.currentBet);
}

/*
  After every action: end the hand if everyone else folded, move on to the
  next card if the betting round is over, or keep going. If nobody (or only
  one player) can still bet, deal the rest of the board straight away.
*/
function settle(table) {
  while (inHand(table)) {
    const left = table.players.filter((p) => !p.folded);
    if (left.length === 1) {
      finishHand(table);
      return;
    }
    if (!roundOver(table)) return;

    for (const p of table.players) {
      p.bet = 0;
      p.acted = false;
    }
    table.currentBet = 0;
    table.minRaise = table.big;

    if (table.stage === "preflop") {
      table.stage = "flop";
      table.board.push(...table.deck.splice(0, 3));
    } else if (table.stage === "flop") {
      table.stage = "turn";
      table.board.push(table.deck.shift());
    } else if (table.stage === "turn") {
      table.stage = "river";
      table.board.push(table.deck.shift());
    } else {
      finishHand(table);
      return;
    }
    // After the flop, the first player still in after the dealer goes first.
    table.turn = nextToAct(table, dealerIndex(table));
  }
}

/*
  Split the chips into pots. When someone is all in for less than the
  others, they can only win what they could match. Everything above that
  goes into a side pot that only the players who put it in can win.
  Folded players' chips stay in, but they can't win any pot.
*/
export function buildPots(players) {
  const left = new Map(players.map((p) => [p, p.total]));
  const pots = [];
  for (;;) {
    const live = players.filter((p) => !p.folded && left.get(p) > 0);
    const rest = players.filter((p) => left.get(p) > 0);
    if (rest.length === 0) break;
    if (live.length === 0) {
      // Only folded chips are left: they go into the last pot.
      const extra = rest.reduce((sum, p) => sum + left.get(p), 0);
      for (const p of rest) left.set(p, 0);
      if (pots.length) pots[pots.length - 1].amount += extra;
      break;
    }
    const level = Math.min(...live.map((p) => left.get(p)));
    let amount = 0;
    for (const p of rest) {
      const take = Math.min(left.get(p), level);
      amount += take;
      left.set(p, left.get(p) - take);
    }
    const eligible = live.map((p) => p.id);
    const last = pots[pots.length - 1];
    if (last && last.eligible.join() === eligible.join()) last.amount += amount;
    else pots.push({ amount, eligible });
  }
  return pots;
}

// Give out the pots and end the hand.
function finishHand(table) {
  const left = table.players.filter((p) => !p.folded);
  const showdown = left.length > 1;
  const hands = new Map();
  if (showdown) {
    // Not every player got to see all 5 cards if the hand ended early, so deal the rest.
    while (table.board.length < 5) table.board.push(table.deck.shift());
    for (const p of left) hands.set(p.id, bestHand([...p.hole, ...table.board]));
  }

  // Odd chips that don't split evenly go to the first winner after the dealer.
  const dealer = dealerIndex(table);
  const order = table.players.map((_, k) => table.players[(dealer + 1 + k) % table.players.length].id);

  const won = new Map();
  const pots = buildPots(table.players).map((pot) => {
    let winners = pot.eligible;
    if (winners.length > 1) {
      const best = winners.reduce((a, b) => (compareScores(hands.get(b).score, hands.get(a).score) > 0 ? b : a));
      winners = winners.filter((id) => compareScores(hands.get(id).score, hands.get(best).score) === 0);
    }
    winners = order.filter((id) => winners.includes(id));
    const share = Math.floor(pot.amount / winners.length);
    let odd = pot.amount - share * winners.length;
    for (const id of winners) {
      const chips = share + (odd > 0 ? 1 : 0);
      if (odd > 0) odd -= 1;
      won.set(id, (won.get(id) ?? 0) + chips);
    }
    return { amount: pot.amount, winners, hand: showdown ? hands.get(winners[0]).name : null };
  });

  for (const p of table.players) p.stack += won.get(p.id) ?? 0;
  table.results = {
    showdown,
    pots,
    won: Object.fromEntries(won),
    hands: Object.fromEntries([...hands].map(([id, h]) => [id, h.name])),
  };
  table.stage = "done";
  table.turn = -1;
  table.step += 1;
}

// ---------------------------------------------------------------------------
// Scoring hands
// ---------------------------------------------------------------------------

export const CATEGORY_NAMES = [
  "High Card",
  "Pair",
  "Two Pair",
  "Three of a Kind",
  "Straight",
  "Flush",
  "Full House",
  "Four of a Kind",
  "Straight Flush",
];

const RANK_WORDS = { 14: "Ace", 13: "King", 12: "Queen", 11: "Jack" };
const one = (v) => RANK_WORDS[v] ?? String(v);
const many = (v) => (RANK_WORDS[v] ? `${RANK_WORDS[v]}s` : `${v}s`);

/*
  Score exactly 5 cards. Gives back a list of numbers: the kind of hand
  first (0 = high card up to 8 = straight flush), then the ranks that break
  ties, most important first. Two scores are compared number by number,
  so [1, 13, 9, 7, 2] (pair of kings) beats [1, 12, 14, 9, 5] (pair of queens).
*/
export function score5(cards) {
  const values = cards.map(rankValue).sort((a, b) => b - a);
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  // Ranks ordered by how many there are, then by how high: a full house of 7s over 2s is [7, 2].
  const byCount = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || b - a);
  const shape = byCount.map((v) => counts.get(v)).join("");

  const flush = cards.every((c) => c.suit === cards[0].suit);
  let straightHigh = 0;
  if (counts.size === 5) {
    if (values[0] - values[4] === 4) straightHigh = values[0];
    else if (values.join() === "14,5,4,3,2") straightHigh = 5; // A-2-3-4-5, the ace is low
  }

  if (straightHigh && flush) return [8, straightHigh];
  if (shape === "41") return [7, ...byCount];
  if (shape === "32") return [6, ...byCount];
  if (flush) return [5, ...values];
  if (straightHigh) return [4, straightHigh];
  if (shape === "311") return [3, ...byCount];
  if (shape === "221") return [2, ...byCount];
  if (shape === "2111") return [1, ...byCount];
  return [0, ...values];
}

// Positive if a is the better hand, negative if b is, 0 for a tie.
export function compareScores(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

// A score as words, like "Pair of Kings" or "Jacks full of 4s".
export function describeScore(score) {
  const [kind, a, b] = score;
  switch (kind) {
    case 8:
      return a === 14 ? "Royal Flush" : `Straight Flush, ${one(a)} high`;
    case 7:
      return `Four ${many(a)}`;
    case 6:
      return `${many(a)} full of ${many(b)}`;
    case 5:
      return `Flush, ${one(a)} high`;
    case 4:
      return `Straight, ${one(a)} high`;
    case 3:
      return `Three ${many(a)}`;
    case 2:
      return `Two Pair, ${many(a)} and ${many(b)}`;
    case 1:
      return `Pair of ${many(a)}`;
    default:
      return `${one(a)} high`;
  }
}

/*
  The best 5-card hand out of 5, 6 or 7 cards. We try every way to pick 5
  (there are only 21 ways out of 7) and keep the best one.
*/
export function bestHand(cards) {
  let best = null;
  const pick = (start, chosen) => {
    if (chosen.length === 5) {
      const score = score5(chosen);
      if (!best || compareScores(score, best.score) > 0) best = { score, cards: [...chosen] };
      return;
    }
    for (let i = start; i < cards.length; i++) {
      chosen.push(cards[i]);
      pick(i + 1, chosen);
      chosen.pop();
    }
  };
  pick(0, []);
  return { ...best, name: describeScore(best.score) };
}

export function showCards(cards) {
  return cards.map((card) => `\`${card.rank}${card.suit}\``).join(" ");
}
