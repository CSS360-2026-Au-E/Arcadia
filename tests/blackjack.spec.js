import { expect } from "chai";
import {
  MAX_HANDS,
  activeHand,
  canDouble,
  canSplit,
  createGame,
  dealerHasBlackjack,
  declineInsurance,
  doubleDown,
  handValue,
  hit,
  insuranceCost,
  isOver,
  newShoe,
  payout,
  showHand,
  split,
  stand,
  standAll,
  takeInsurance,
  totalBet,
  valueText,
} from "../src/games/blackjack";

// Build cards from text like "A♠", "10♥".
const cards = (...names) => names.map((n) => ({ rank: n.slice(0, -1), suit: n.slice(-1) }));

/*
  A shoe is dealt from the front, so write the cards in the order they come out:
  you, dealer (face up), you, dealer (face down), then every card drawn after that.
  Example: shoe("10♠", "9♥", "7♦", "8♣", "5♠") deals you 10♠ and 7♦, shows the
  dealer a 9♥ with an 8♣ face down, and the next card drawn is the 5♠.
*/
const shoe = (...names) => cards(...names);

// A small random number maker, so the "random" tests give the same answer every time.
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe("blackjack", () => {
  describe("counting a hand", () => {
    it("counts number cards, face cards and aces", () => {
      expect(handValue(cards("2♠", "9♥")).total).to.equal(11);
      expect(handValue(cards("K♠", "Q♥")).total).to.equal(20);
      expect(handValue(cards("A♠", "K♥")).total).to.equal(21);
    });

    it("counts an ace as 11 until that would bust, then as 1", () => {
      expect(handValue(cards("A♠", "6♥"))).to.deep.equal({ total: 17, soft: true });
      expect(handValue(cards("A♠", "6♥", "10♦"))).to.deep.equal({ total: 17, soft: false });
      expect(handValue(cards("A♠", "A♥", "9♦"))).to.deep.equal({ total: 21, soft: true });
      expect(handValue(cards("A♠", "A♥", "A♦", "A♣"))).to.deep.equal({ total: 14, soft: true });
      expect(handValue(cards("K♠", "Q♥", "5♦")).total).to.equal(25);
    });

    it("writes totals as text", () => {
      expect(valueText(cards("A♠", "6♥"))).to.equal("soft 17");
      expect(valueText(cards("10♠", "7♥"))).to.equal("17");
      expect(showHand(cards("A♠", "10♥"))).to.equal("`A♠` `10♥`");
    });
  });

  describe("the shoe", () => {
    it("has 6 decks: 312 cards and 24 aces", () => {
      const cardsInShoe = newShoe(seeded(1));
      expect(cardsInShoe).to.have.length(312);
      expect(cardsInShoe.filter((c) => c.rank === "A")).to.have.length(24);
    });

    it("shuffles differently for different random numbers", () => {
      const a = newShoe(seeded(1)).slice(0, 10).map((c) => c.rank + c.suit);
      const b = newShoe(seeded(2)).slice(0, 10).map((c) => c.rank + c.suit);
      expect(a).to.not.deep.equal(b);
    });
  });

  describe("the deal", () => {
    it("deals you, the dealer, you, the dealer", () => {
      const game = createGame("111", 20, shoe("10♠", "9♥", "7♦", "8♣", "2♠"));
      expect(game.hands[0].cards.map((c) => c.rank + c.suit)).to.deep.equal(["10♠", "7♦"]);
      expect(game.dealer.map((c) => c.rank + c.suit)).to.deep.equal(["9♥", "8♣"]);
      expect(game.phase).to.equal("player");
      expect(isOver(game)).to.equal(false);
    });

    it("pays 3 to 2 for a blackjack, and the hand ends right away", () => {
      const game = createGame("111", 20, shoe("A♠", "9♥", "K♦", "7♣"));
      expect(isOver(game)).to.equal(true);
      expect(game.results).to.deep.equal(["blackjack"]);
      expect(payout(game)).to.equal(50); // 20 bet back plus 30 winnings
    });

    it("rounds a blackjack payout down when the bet is odd", () => {
      const game = createGame("111", 15, shoe("A♠", "9♥", "K♦", "7♣"));
      expect(payout(game)).to.equal(37); // 37.5 rounds down
    });

    it("loses right away when the dealer has blackjack (a 10 showing)", () => {
      const game = createGame("111", 20, shoe("9♠", "K♥", "9♦", "A♣"));
      expect(dealerHasBlackjack(game)).to.equal(true);
      expect(isOver(game)).to.equal(true);
      expect(game.results).to.deep.equal(["lose"]);
      expect(payout(game)).to.equal(0);
    });

    it("is a push when you and the dealer both have blackjack", () => {
      const game = createGame("111", 20, shoe("A♠", "K♥", "K♦", "A♣"));
      expect(game.results).to.deep.equal(["push"]);
      expect(payout(game)).to.equal(20);
    });
  });

  describe("insurance", () => {
    it("is offered when the dealer shows an ace, and costs half the bet", () => {
      const game = createGame("111", 20, shoe("10♠", "A♥", "9♦", "5♣"));
      expect(game.phase).to.equal("insurance");
      expect(insuranceCost(game)).to.equal(10);
    });

    it("pays 2 to 1 when the dealer has blackjack, so you break even", () => {
      const game = createGame("111", 20, shoe("10♠", "A♥", "9♦", "K♣"));
      expect(takeInsurance(game)).to.equal(true);
      expect(isOver(game)).to.equal(true);
      expect(game.results).to.deep.equal(["lose"]);
      expect(totalBet(game)).to.equal(30); // 20 bet plus 10 insurance
      expect(payout(game)).to.equal(30); // insurance bet back plus 2 to 1
    });

    it("is lost when the dealer has no blackjack, and the hand goes on", () => {
      const game = createGame("111", 20, shoe("10♠", "A♥", "9♦", "5♣", "3♠"));
      takeInsurance(game);
      expect(game.phase).to.equal("player");
      stand(game); // the dealer has soft 16, draws a 3, and stands on 19
      expect(game.results).to.deep.equal(["push"]); // 19 against 19
      expect(totalBet(game)).to.equal(30);
      expect(payout(game)).to.equal(20); // the bet back, but the insurance is gone
    });

    it("can be turned down", () => {
      const game = createGame("111", 20, shoe("10♠", "A♥", "9♦", "5♣"));
      expect(declineInsurance(game)).to.equal(true);
      expect(game.phase).to.equal("player");
      expect(game.insurance).to.equal(0);
      expect(takeInsurance(game)).to.equal(false); // too late now
    });

    it("lets you win a blackjack against an ace, once the dealer has no blackjack", () => {
      const game = createGame("111", 20, shoe("A♠", "A♥", "K♦", "5♣"));
      expect(game.phase).to.equal("insurance");
      declineInsurance(game);
      expect(game.results).to.deep.equal(["blackjack"]);
    });
  });

  describe("your turn", () => {
    it("busts when you go over 21, and the dealer doesn't draw", () => {
      const game = createGame("111", 20, shoe("10♠", "9♥", "7♦", "8♣", "5♠"));
      expect(hit(game)).to.equal("bust");
      expect(isOver(game)).to.equal(true);
      expect(game.results).to.deep.equal(["bust"]);
      expect(game.dealer).to.have.length(2);
      expect(payout(game)).to.equal(0);
    });

    it("stands by itself when you reach 21", () => {
      const game = createGame("111", 20, shoe("A♠", "9♥", "5♦", "7♣", "5♣", "10♦"));
      expect(hit(game)).to.equal("continue"); // soft 21
      expect(isOver(game)).to.equal(true); // the dealer drew a 10 and busted
      expect(game.results).to.deep.equal(["win"]);
    });

    it("lets the dealer draw to 17 and stand", () => {
      const game = createGame("111", 20, shoe("10♠", "6♥", "9♦", "5♣", "3♠", "4♦", "K♠"));
      stand(game);
      expect(game.dealer.map((c) => c.rank + c.suit)).to.deep.equal(["6♥", "5♣", "3♠", "4♦"]);
      expect(game.results).to.deep.equal(["win"]); // 19 against 18
      expect(payout(game)).to.equal(40);
    });

    it("makes the dealer stand on a soft 17", () => {
      const game = createGame("111", 20, shoe("10♠", "6♥", "8♦", "A♣", "K♠"));
      stand(game);
      expect(game.dealer).to.have.length(2); // soft 17, so no draw
      expect(game.results).to.deep.equal(["win"]); // 18 against 17
    });

    it("pays you when the dealer busts", () => {
      const game = createGame("111", 20, shoe("10♠", "6♥", "7♦", "10♣", "9♠"));
      stand(game);
      expect(handValue(game.dealer).total).to.equal(25);
      expect(game.results).to.deep.equal(["win"]);
    });

    it("is a push on the same total", () => {
      const game = createGame("111", 20, shoe("10♠", "10♥", "8♦", "8♣"));
      stand(game);
      expect(game.results).to.deep.equal(["push"]);
      expect(payout(game)).to.equal(20);
    });

    it("loses to a higher dealer total", () => {
      const game = createGame("111", 20, shoe("10♠", "9♥", "6♦", "8♣"));
      stand(game);
      expect(game.results).to.deep.equal(["lose"]);
    });

    it("can't act once the hand is over", () => {
      const game = createGame("111", 20, shoe("10♠", "9♥", "7♦", "8♣"));
      stand(game);
      expect(hit(game)).to.equal(null);
      expect(stand(game)).to.equal(false);
      expect(doubleDown(game)).to.equal(false);
      expect(split(game)).to.equal(false);
    });

    it("stands for you with standAll (the 3 minute timeout)", () => {
      const game = createGame("111", 20, shoe("10♠", "9♥", "6♦", "8♣"));
      standAll(game);
      expect(isOver(game)).to.equal(true);
      expect(game.results).to.deep.equal(["lose"]); // 16 against 17
    });

    it("turns down insurance for you with standAll", () => {
      const game = createGame("111", 20, shoe("10♠", "A♥", "9♦", "5♣", "K♠"));
      standAll(game);
      expect(isOver(game)).to.equal(true);
      expect(game.insurance).to.equal(0);
    });
  });

  describe("double down", () => {
    it("doubles the bet, takes one card, and stands", () => {
      const game = createGame("111", 20, shoe("5♠", "10♥", "6♦", "7♣", "K♠"));
      expect(canDouble(game)).to.equal(true);
      expect(doubleDown(game)).to.equal(true);
      expect(game.hands[0].bet).to.equal(40);
      expect(game.hands[0].cards).to.have.length(3);
      expect(isOver(game)).to.equal(true);
      expect(game.results).to.deep.equal(["win"]); // 21 against 17
      expect(totalBet(game)).to.equal(40);
      expect(payout(game)).to.equal(80);
    });

    it("loses the doubled bet when it goes wrong", () => {
      const game = createGame("111", 20, shoe("5♠", "10♥", "6♦", "7♣", "2♠"));
      doubleDown(game); // 13 against 17
      expect(game.results).to.deep.equal(["lose"]);
      expect(payout(game)).to.equal(0);
    });

    it("is only allowed on your first two cards", () => {
      const game = createGame("111", 20, shoe("2♠", "10♥", "3♦", "7♣", "2♣"));
      hit(game);
      expect(canDouble(game)).to.equal(false);
      expect(doubleDown(game)).to.equal(false);
      expect(game.hands[0].bet).to.equal(20);
    });
  });

  describe("split", () => {
    it("only splits two cards of the same value", () => {
      expect(canSplit(createGame("111", 20, shoe("8♠", "10♥", "8♦", "7♣")))).to.equal(true);
      expect(canSplit(createGame("111", 20, shoe("10♠", "9♥", "K♦", "7♣")))).to.equal(true); // 10 and K
      expect(canSplit(createGame("111", 20, shoe("10♠", "9♥", "9♦", "7♣")))).to.equal(false);
    });

    it("plays two hands, each with its own bet", () => {
      const game = createGame("111", 20, shoe("8♠", "10♥", "8♦", "7♣", "3♠", "K♣", "10♦"));
      expect(split(game)).to.equal(true);
      expect(game.hands).to.have.length(2);
      expect(game.hands.map((h) => h.bet)).to.deep.equal([20, 20]);
      expect(totalBet(game)).to.equal(40);
      expect(game.hands[0].cards.map((c) => c.rank + c.suit)).to.deep.equal(["8♠", "3♠"]);
      expect(game.hands[1].cards.map((c) => c.rank + c.suit)).to.deep.equal(["8♦", "K♣"]);

      hit(game); // first hand: 8 + 3 + 10 = 21, stands by itself
      expect(activeHand(game).cards[0].rank + activeHand(game).cards[0].suit).to.equal("8♦");
      stand(game); // second hand: 18
      expect(isOver(game)).to.equal(true);
      expect(game.results).to.deep.equal(["win", "win"]); // 21 and 18 against 17
      expect(payout(game)).to.equal(80);
    });

    it("gives split aces one card each, and a 21 there is not blackjack", () => {
      const game = createGame("111", 20, shoe("A♠", "9♥", "A♦", "7♣", "K♣", "5♠", "10♦"));
      split(game);
      expect(isOver(game)).to.equal(true); // both hands stood, the dealer drew a 10 and busted
      expect(game.hands.map((h) => h.cards.length)).to.deep.equal([2, 2]);
      expect(game.results).to.deep.equal(["win", "win"]); // not "blackjack"
      expect(payout(game)).to.equal(80); // 1 to 1 on both hands
    });

    it("lets you double down after a split", () => {
      const game = createGame("111", 20, shoe("8♠", "10♥", "8♦", "7♣", "3♠", "K♣", "8♥", "5♦"));
      split(game);
      expect(canDouble(game)).to.equal(true); // 8 + 3
      doubleDown(game); // 8 + 3 + 8 = 19
      expect(game.hands[0].bet).to.equal(40);
      stand(game); // 18
      expect(totalBet(game)).to.equal(60);
      expect(game.results).to.deep.equal(["win", "win"]); // 19 and 18 against 17
      expect(payout(game)).to.equal(40 * 2 + 20 * 2);
    });

    it("stops at 4 hands", () => {
      const game = createGame(
        "111",
        20,
        shoe("8♠", "10♥", "8♦", "7♣", "8♣", "3♠", "8♥", "9♠", "8♦", "2♠")
      );
      expect(split(game)).to.equal(true); // 2 hands
      expect(split(game)).to.equal(true); // 3 hands
      expect(split(game)).to.equal(true); // 4 hands
      expect(game.hands).to.have.length(MAX_HANDS);
      expect(activeHand(game).cards.map((c) => c.rank)).to.deep.equal(["8", "8"]); // a pair...
      expect(canSplit(game)).to.equal(false); // ...but that's the limit
      expect(split(game)).to.equal(false);
    });
  });

  describe("playing many hands", () => {
    // Play one hand with the strategy you give it, then hand back the game.
    function play(random, strategy) {
      const game = createGame("111", 10, newShoe(random));
      let moves = 0;
      while (!isOver(game)) {
        strategy(game, random);
        if (++moves > 50) throw new Error("the hand never ended");
      }
      return game;
    }

    // Copy the dealer: hit below 17, stand on 17 or more. Never double, split or insure.
    function copyTheDealer(game) {
      if (declineInsurance(game)) return;
      if (handValue(activeHand(game).cards).total < 17) hit(game);
      else stand(game);
    }

    // Do any legal thing at random.
    function anything(game, random) {
      if (game.phase === "insurance") {
        if (random() < 0.5) takeInsurance(game);
        else declineInsurance(game);
        return;
      }
      const roll = random();
      if (roll < 0.15 && canSplit(game)) split(game);
      else if (roll < 0.3 && canDouble(game)) doubleDown(game);
      else if (roll < 0.65) hit(game);
      else stand(game);
    }

    it("always ends with sensible results, whatever you do", () => {
      const random = seeded(42);
      for (let i = 0; i < 3000; i++) {
        const game = play(random, anything);
        expect(game.results).to.have.length(game.hands.length);
        expect(game.hands.length).to.be.at.most(MAX_HANDS);
        const paid = payout(game);
        expect(Number.isInteger(paid)).to.equal(true);
        expect(paid).to.be.at.least(0);
        // The most a game can pay is 2.5x every hand's bet, plus 3x the insurance.
        expect(paid).to.be.at.most(totalBet(game) * 3);
        for (const hand of game.hands) {
          expect(hand.bet === 10 || hand.bet === 20).to.equal(true);
        }
      }
    });

    it("keeps a few dubloons of every 100 bet, so nobody gets rich for free", () => {
      // Copying the dealer is a poor strategy, so the house should win clearly.
      const random = seeded(7);
      let bet = 0;
      let back = 0;
      for (let i = 0; i < 20000; i++) {
        const game = play(random, copyTheDealer);
        bet += totalBet(game);
        back += payout(game);
      }
      const average = back / bet;
      expect(average).to.be.below(1);
      expect(average).to.be.above(0.9); // but not a rip-off either
    });
  });
});
