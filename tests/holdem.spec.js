import { expect } from "chai";
import {
  act,
  bestHand,
  blindsFor,
  buildPots,
  cashOutAll,
  compareScores,
  createTable,
  currentPlayer,
  join,
  leave,
  potSize,
  raiseLimits,
  score5,
  startHand,
  timeOut,
} from "../src/games/holdem";
import { newDeck } from "../src/games/poker";

// Build cards from text like "A♠", "10♥".
const cards = (...names) => names.map((n) => ({ rank: n.slice(0, -1), suit: n.slice(-1) }));
const name = (...names) => bestHand(cards(...names)).name;

/*
  A deck that deals the hole cards we want, then the board.
  Hole cards go out one at a time around the table, so for players A and B
  the order is A1, B1, A2, B2. "holes" is [[A1, A2], [B1, B2], ...].
*/
function stackedDeck(holes, board) {
  const deck = [];
  for (let round = 0; round < 2; round++) for (const hole of holes) deck.push(...cards(hole[round]));
  deck.push(...cards(...board));
  // Fill up with the rest of a real deck so nothing runs out.
  const used = new Set(deck.map((c) => c.rank + c.suit));
  return [...deck, ...newDeck().filter((c) => !used.has(c.rank + c.suit))];
}

function tableWith(ids, buyIn = 100) {
  const table = createTable(ids[0], buyIn);
  for (const id of ids) join(table, id);
  return table;
}


describe("texas hold'em hands", () => {
  it("names every kind of hand", () => {
    expect(name("10♠", "J♠", "Q♠", "K♠", "A♠", "2♦", "3♣")).to.equal("Royal Flush");
    expect(name("5♥", "6♥", "7♥", "8♥", "9♥", "K♦", "K♣")).to.equal("Straight Flush, 9 high");
    expect(name("9♠", "9♥", "9♦", "9♣", "2♠", "3♦", "4♣")).to.equal("Four 9s");
    expect(name("K♠", "K♥", "K♦", "4♣", "4♠", "2♦", "7♣")).to.equal("Kings full of 4s");
    expect(name("2♦", "7♦", "9♦", "J♦", "K♦", "3♠", "4♣")).to.equal("Flush, King high");
    expect(name("6♠", "7♥", "8♦", "9♣", "10♠", "2♦", "2♣")).to.equal("Straight, 10 high");
    expect(name("Q♠", "Q♥", "Q♦", "4♣", "7♠", "2♦", "9♣")).to.equal("Three Queens");
    expect(name("3♠", "3♥", "8♦", "8♣", "K♠", "2♦", "5♣")).to.equal("Two Pair, 8s and 3s");
    expect(name("J♠", "J♥", "3♦", "6♣", "9♠", "2♦", "4♥")).to.equal("Pair of Jacks");
    expect(name("2♠", "5♥", "8♦", "J♣", "K♠", "3♦", "9♣")).to.equal("King high");
  });

  it("counts A-2-3-4-5 as the lowest straight", () => {
    expect(name("A♠", "2♥", "3♦", "4♣", "5♠", "K♦", "Q♣")).to.equal("Straight, 5 high");
    const wheel = score5(cards("A♠", "2♥", "3♦", "4♣", "5♠"));
    const six = score5(cards("2♠", "3♥", "4♦", "5♣", "6♠"));
    expect(compareScores(six, wheel)).to.be.above(0);
  });

  it("picks the best 5 of 7 cards", () => {
    // A flush on the board plus a pair in the hand: the flush wins.
    const hand = bestHand(cards("2♥", "2♣", "4♥", "7♥", "9♥", "J♥", "2♠"));
    expect(hand.name).to.equal("Flush, Jack high");
    expect(hand.cards).to.have.length(5);
  });

  it("breaks ties with kickers", () => {
    const aceKicker = score5(cards("K♠", "K♥", "A♦", "7♣", "2♠"));
    const queenKicker = score5(cards("K♦", "K♣", "Q♦", "7♥", "2♥"));
    expect(compareScores(aceKicker, queenKicker)).to.be.above(0);
    expect(compareScores(score5(cards("K♠", "K♥", "A♦", "7♣", "2♠")), aceKicker)).to.equal(0);
  });
});

describe("texas hold'em table", () => {
  it("sets the blinds from the buy-in", () => {
    expect(blindsFor(100)).to.deep.equal({ small: 5, big: 10 });
    expect(blindsFor(20)).to.deep.equal({ small: 1, big: 2 });
  });

  it("seats up to 8 players, once each", () => {
    const table = createTable("p0", 100);
    expect(join(table, "p0")).to.equal("ok");
    expect(join(table, "p0")).to.equal("seated");
    for (let i = 1; i < 8; i++) expect(join(table, `p${i}`)).to.equal("ok");
    expect(join(table, "p8")).to.equal("full");
  });

  it("refunds the chips when you leave before a hand, and passes on the host", () => {
    const table = tableWith(["a", "b"]);
    expect(leave(table, "a")).to.equal(100);
    expect(table.hostId).to.equal("b");
  });

  it("won't deal with fewer than 2 players", () => {
    const table = tableWith(["a"]);
    expect(startHand(table).ok).to.equal(false);
  });

  it("posts the blinds and lets the dealer act first heads-up", () => {
    const table = tableWith(["a", "b"]);
    startHand(table);
    // Seat 0 (a) is the dealer and the small blind when there are two players.
    expect(table.players[0].bet).to.equal(5);
    expect(table.players[1].bet).to.equal(10);
    expect(currentPlayer(table).id).to.equal("a");
    expect(leave(table, "a")).to.equal(null); // can't leave in the middle of a hand
  });

  it("with 3 players, the player after the big blind goes first", () => {
    const table = tableWith(["a", "b", "c"]);
    startHand(table);
    // a deals, b is small blind, c is big blind, so a acts first.
    expect(table.players.map((p) => p.bet)).to.deep.equal([0, 5, 10]);
    expect(currentPlayer(table).id).to.equal("a");
  });

  it("gives the pot to the last player when everyone else folds", () => {
    const table = tableWith(["a", "b", "c"]);
    startHand(table);
    act(table, "a", "fold");
    act(table, "b", "fold");
    expect(table.stage).to.equal("done");
    expect(table.results.showdown).to.equal(false);
    expect(table.players.map((p) => p.stack)).to.deep.equal([100, 95, 105]);
  });

  it("only lets the player whose turn it is act", () => {
    const table = tableWith(["a", "b"]);
    startHand(table);
    expect(act(table, "b", "call").ok).to.equal(false);
    expect(act(table, "a", "check").ok).to.equal(false); // a owes 5
  });

  it("gives the big blind a chance to raise after everyone calls", () => {
    const table = tableWith(["a", "b", "c"]);
    startHand(table);
    act(table, "a", "call");
    act(table, "b", "call");
    expect(table.stage).to.equal("preflop");
    expect(currentPlayer(table).id).to.equal("c");
    act(table, "c", "check");
    expect(table.stage).to.equal("flop");
    expect(table.board).to.have.length(3);
    // After the flop, the first player after the dealer (b) goes first.
    expect(currentPlayer(table).id).to.equal("b");
  });

  it("deals the flop, turn and river, then pays the best hand", () => {
    const table = tableWith(["a", "b"]);
    startHand(table, stackedDeck([["A♠", "A♥"], ["K♠", "K♥"]], ["2♦", "7♣", "9♠", "J♦", "3♣"]));
    act(table, "a", "call");
    act(table, "b", "check");
    for (const stage of ["flop", "turn", "river"]) {
      expect(table.stage).to.equal(stage);
      act(table, "b", "check");
      act(table, "a", "check");
    }
    expect(table.stage).to.equal("done");
    expect(table.results.showdown).to.equal(true);
    expect(table.results.hands.a).to.equal("Pair of Aces");
    expect(table.players.map((p) => p.stack)).to.deep.equal([110, 90]);
  });

  it("splits the pot on a tie", () => {
    const table = tableWith(["a", "b"]);
    // The board is a straight that both players share.
    startHand(table, stackedDeck([["2♠", "3♥"], ["2♦", "3♣"]], ["10♦", "J♣", "Q♠", "K♦", "A♣"]));
    act(table, "a", "call");
    act(table, "b", "check");
    for (let i = 0; i < 3; i++) {
      act(table, "b", "check");
      act(table, "a", "check");
    }
    expect(table.players.map((p) => p.stack)).to.deep.equal([100, 100]);
  });

  it("checks the size of a raise", () => {
    const table = tableWith(["a", "b"]);
    startHand(table);
    const a = table.players[0];
    expect(raiseLimits(table, a)).to.deep.equal({ min: 20, max: 100 });
    expect(act(table, "a", "raise", 15).ok).to.equal(false);
    expect(act(table, "a", "raise", 500).ok).to.equal(false);
    expect(act(table, "a", "raise", 30).ok).to.equal(true);
    // b now has to raise by at least 20 more: to 50.
    expect(raiseLimits(table, table.players[1]).min).to.equal(50);
  });

  it("runs out the board when everyone is all in", () => {
    const table = tableWith(["a", "b"]);
    startHand(table, stackedDeck([["A♠", "A♥"], ["K♠", "K♥"]], ["2♦", "7♣", "9♠", "J♦", "3♣"]));
    act(table, "a", "allin");
    act(table, "b", "call");
    expect(table.stage).to.equal("done");
    expect(table.board).to.have.length(5);
    expect(table.players.map((p) => p.stack)).to.deep.equal([200, 0]);
    // b is out of chips, so the next hand can't be dealt.
    const next = startHand(table);
    expect(next.ok).to.equal(false);
    expect(next.busted).to.deep.equal(["b"]);
  });

  it("makes a side pot when someone is all in for less", () => {
    const table = createTable("a", 100);
    join(table, "a");
    join(table, "b");
    join(table, "c");
    table.players[0].stack = 30; // a is short
    // a deals. Best hands: a has aces, b has kings, c has queens.
    startHand(table, stackedDeck([["A♠", "A♥"], ["K♠", "K♥"], ["Q♠", "Q♥"]], ["2♦", "7♣", "9♠", "J♦", "3♣"]));
    act(table, "a", "allin"); // 30
    act(table, "b", "raise", 80);
    act(table, "c", "call");
    // b and c still have chips, so they keep betting on the flop.
    expect(table.stage).to.equal("flop");
    act(table, "b", "check");
    act(table, "c", "check");
    act(table, "b", "check");
    act(table, "c", "check");
    act(table, "b", "check");
    act(table, "c", "check");
    expect(table.stage).to.equal("done");
    // Main pot: 30 x 3 = 90 to a. Side pot: 50 x 2 = 100 to b.
    expect(table.results.pots.map((p) => p.amount)).to.deep.equal([90, 100]);
    expect(table.players.map((p) => p.stack)).to.deep.equal([90, 120, 20]);
  });

  it("builds pots so folded chips stay in but can't win", () => {
    const players = [
      { id: "a", total: 50, folded: false },
      { id: "b", total: 100, folded: false },
      { id: "c", total: 100, folded: true },
    ];
    expect(buildPots(players)).to.deep.equal([
      { amount: 150, eligible: ["a", "b"] },
      { amount: 100, eligible: ["b"] },
    ]);
  });

  it("checks or folds for a player who runs out of time", () => {
    const table = tableWith(["a", "b"]);
    startHand(table);
    expect(timeOut(table)).to.deep.equal({ id: "a", action: "fold" });
    expect(table.stage).to.equal("done");
  });

  it("moves the dealer button every hand", () => {
    const table = tableWith(["a", "b", "c"]);
    startHand(table);
    expect(table.dealerSeat).to.equal(0);
    act(table, "a", "fold");
    act(table, "b", "fold");
    startHand(table);
    expect(table.dealerSeat).to.equal(1);
  });

  it("never makes or loses chips over many random hands", () => {
    // Fake random numbers that are the same every run.
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const table = tableWith(["a", "b", "c", "d"]);
    for (let hand = 0; hand < 200 && startHand(table, newDeck(random)).ok; hand++) {
      let guard = 0;
      while (table.stage !== "done" && guard++ < 100) {
        const p = currentPlayer(table);
        const r = random();
        if (r < 0.15) act(table, p.id, "fold");
        else if (r < 0.3) act(table, p.id, "allin");
        else if (r < 0.45) act(table, p.id, "raise", raiseLimits(table, p).min);
        else act(table, p.id, table.currentBet > p.bet ? "call" : "check");
      }
      expect(table.stage).to.equal("done");
      expect(table.players.reduce((sum, p) => sum + p.stack, 0)).to.equal(400);
      expect(potSize(table)).to.be.at.least(0);
    }
    const chips = cashOutAll(table);
    expect(chips.reduce((sum, c) => sum + c.chips, 0)).to.equal(400);
  });
});
