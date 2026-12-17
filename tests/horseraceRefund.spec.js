/*
  HORSE RACE REFUNDS (issue #51)

  Checks that horse race bets go back to the players when a race can't
  finish, like when the bot restarts in the middle of a race.
  Nothing here talks to Discord. The "restart" test uses a fake channel that
  just remembers what the bot tried to post.
*/
import { expect } from "chai";
import fs from "fs";
import os from "os";
import path from "path";
import { BET_SIZE, STARTING_COINS, createGame, placeBet, refundBets } from "../src/games/horserace";

describe("horse race refunds", () => {
  it("gives every bet back and reports what each player got", () => {
    const game = createGame();
    const wallets = new Map();
    placeBet(game, wallets, "ana", 0);
    placeBet(game, wallets, "ana", 3);
    placeBet(game, wallets, "ben", 4);
    expect(wallets.get("ana")).to.equal(STARTING_COINS - 2 * BET_SIZE);

    const refunds = refundBets(game.bets, wallets);

    expect(wallets.get("ana")).to.equal(STARTING_COINS);
    expect(wallets.get("ben")).to.equal(STARTING_COINS);
    expect(refunds).to.deep.equal([
      { userId: "ana", refunded: 2 * BET_SIZE, coins: STARTING_COINS },
      { userId: "ben", refunded: BET_SIZE, coins: STARTING_COINS },
    ]);
  });

  it("refunds nothing when nobody bet", () => {
    const wallets = new Map();
    expect(refundBets(createGame().bets, wallets)).to.deep.equal([]);
    expect(refundBets(undefined, wallets)).to.deep.equal([]);
    expect(wallets.size).to.equal(0);
  });

  it("ignores broken numbers in a saved race instead of handing out free dubloons", () => {
    const wallets = new Map([["ana", 50]]);
    const bets = { ana: [10, -500, 2.5, "99", null], ben: "not a slip" };
    const refunds = refundBets(bets, wallets);
    expect(wallets.get("ana")).to.equal(60); // only the real 10 came back
    expect(wallets.has("ben")).to.equal(false);
    expect(refunds).to.have.length(1);
  });

  describe("after the bot restarts", () => {
    // These are loaded inside before(), after the file paths below are set,
    // so the test never touches the real data/ folder.
    let save;
    let refund;
    let bank;
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "arcadia-refund-"));

    // A fake Discord client. Every message the bot "posts" goes into sent.
    function fakeClient() {
      const sent = [];
      const client = {
        channels: {
          fetch: async (id) => ({ send: async (text) => sent.push({ id, text }) }),
        },
      };
      return { client, sent };
    }

    before(() => {
      process.env.HORSERACE_FILE = path.join(folder, "horserace.json");
      process.env.DUBLOONS_FILE = process.env.DUBLOONS_FILE || path.join(folder, "dubloons.json");
      save = require("../src/games/horseraceSave");
      refund = require("../src/events/horseraceRefund");
      bank = require("../src/economy/bank");
    });

    after(() => {
      delete process.env.HORSERACE_FILE;
    });

    it("refunds every bet on a race that never finished and says so in the channel", async () => {
      const wallets = bank.dubloonWallets("server1");
      const before = { ana: wallets.get("refund-ana"), ben: wallets.get("refund-ben") };

      // Two players bet, and the bet is saved like the bot does after each click.
      const game = createGame();
      placeBet(game, wallets, "refund-ana", 1);
      placeBet(game, wallets, "refund-ana", 1);
      placeBet(game, wallets, "refund-ben", 2);
      save.saveRace("channel1", "server1", game.bets);
      expect(wallets.get("refund-ana")).to.equal(before.ana - 2 * BET_SIZE);

      // "Restart": the race in memory is gone, only the saved file is left.
      const { client, sent } = fakeClient();
      const count = await refund.refundUnfinishedRaces(client);

      expect(count).to.equal(1);
      expect(wallets.get("refund-ana")).to.equal(before.ana);
      expect(wallets.get("refund-ben")).to.equal(before.ben);
      expect(sent).to.have.length(1);
      expect(sent[0].id).to.equal("channel1");
      expect(sent[0].text).to.include("The horse race was interrupted, your bets were refunded");
      expect(sent[0].text).to.include("<@refund-ana> got 20 dubloons back");
    });

    it("never refunds the same race twice", async () => {
      const wallets = bank.dubloonWallets("server1");
      const game = createGame();
      placeBet(game, wallets, "refund-cal", 0);
      save.saveRace("channel2", "server1", game.bets);

      await refund.refundUnfinishedRaces(fakeClient().client);
      const afterFirst = wallets.get("refund-cal");
      const { client, sent } = fakeClient();
      const count = await refund.refundUnfinishedRaces(client);

      expect(count).to.equal(0);
      expect(sent).to.have.length(0);
      expect(wallets.get("refund-cal")).to.equal(afterFirst);
    });

    it("doesn't refund a race that finished and was paid", async () => {
      const wallets = bank.dubloonWallets("server1");
      const game = createGame();
      placeBet(game, wallets, "refund-dee", 0);
      save.saveRace("channel3", "server1", game.bets);
      save.forgetRace("channel3"); // what the bot does after paying out
      const balance = wallets.get("refund-dee");

      const { client, sent } = fakeClient();
      expect(await refund.refundUnfinishedRaces(client)).to.equal(0);
      expect(sent).to.have.length(0);
      expect(wallets.get("refund-dee")).to.equal(balance);
    });

    it("still refunds when the bot can't post in the channel", async () => {
      const wallets = bank.dubloonWallets("server1");
      const game = createGame();
      placeBet(game, wallets, "refund-eve", 4);
      save.saveRace("deleted-channel", "server1", game.bets);
      const afterBet = wallets.get("refund-eve");

      const client = { channels: { fetch: async () => { throw new Error("Unknown Channel"); } } };
      expect(await refund.refundUnfinishedRaces(client)).to.equal(1);
      expect(wallets.get("refund-eve")).to.equal(afterBet + BET_SIZE);
    });

    it("keeps working when the save file is broken", () => {
      fs.writeFileSync(process.env.HORSERACE_FILE, "{ this is not json");
      expect(save.takeUnfinishedRaces()).to.deep.equal([]);
    });
  });
});
