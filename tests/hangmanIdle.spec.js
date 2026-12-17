import { expect } from "chai";
import { createGame, games } from "../src/games/hangman";
import { watchForIdle } from "../src/games/hangmanIdle";

// A pretend Discord channel that just remembers what the bot posted.
function fakeChannel(id) {
  return {
    id,
    sent: [],
    async send(text) {
      this.sent.push(text);
    },
  };
}

// Wait a few milliseconds (so the test doesn't have to wait 5 minutes).
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe("hangman idle timeout (v2.1)", () => {
  afterEach(() => games.clear());

  it("ends a game nobody is playing and shows the word", async () => {
    const channel = fakeChannel("idle-1");
    const game = createGame("pixel");
    games.set(channel.id, game);

    watchForIdle(channel, game, 20);
    await wait(60);

    expect(games.has(channel.id)).to.equal(false);
    expect(channel.sent).to.have.length(1);
    expect(channel.sent[0]).to.include("timed out");
    expect(channel.sent[0]).to.include("pixel");
  });

  it("waits longer when someone keeps guessing", async () => {
    const channel = fakeChannel("idle-2");
    const game = createGame("pixel");
    games.set(channel.id, game);

    watchForIdle(channel, game, 50);
    await wait(30);
    game.lastMove = Date.now(); // someone guessed
    await wait(40); // 70ms since start, but only 40ms since the guess

    expect(games.has(channel.id)).to.equal(true);
    expect(channel.sent).to.have.length(0);

    await wait(60);
    expect(games.has(channel.id)).to.equal(false);
  });

  it("does nothing if the game already ended", async () => {
    const channel = fakeChannel("idle-3");
    const game = createGame("pixel");
    games.set(channel.id, game);

    watchForIdle(channel, game, 20);
    games.delete(channel.id); // someone won or quit
    await wait(50);

    expect(channel.sent).to.have.length(0);
  });

  it("does not end a newer game in the same channel", async () => {
    const channel = fakeChannel("idle-4");
    const oldGame = createGame("pixel");
    games.set(channel.id, oldGame);
    watchForIdle(channel, oldGame, 20);

    const newGame = createGame("token");
    games.set(channel.id, newGame); // old game ended, a new one started
    await wait(50);

    expect(games.get(channel.id)).to.equal(newGame);
    expect(channel.sent).to.have.length(0);
  });
});
