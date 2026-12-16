import { expect } from "chai";
import {
  LONGEST_FUSE,
  SHORTEST_FUSE,
  canStart,
  createGame,
  explode,
  fuseSeconds,
  invite,
  inviteList,
  isOver,
  join,
  mentionedIds,
  pass,
  startRound,
  stillWaiting,
  winner,
} from "../src/games/hotpotato";

// Make a game that has already started, with these players.
function gameWith(...players) {
  const game = createGame();
  for (const id of players) join(game, id);
  startRound(game);
  return game;
}

describe("hot potato", () => {
  it("lets people join before it starts", () => {
    const game = createGame();
    expect(join(game, "ana")).to.equal("joined");
    expect(join(game, "ana")).to.equal("already");
    expect(game.players).to.deep.equal(["ana"]);
  });

  it("needs at least 2 players to start", () => {
    const game = createGame();
    join(game, "ana");
    expect(canStart(game)).to.equal(false);
    join(game, "ben");
    expect(canStart(game)).to.equal(true);
  });

  it("closes joining once the game starts", () => {
    const game = gameWith("ana", "ben");
    expect(join(game, "cat")).to.equal("closed");
  });

  it("gives the potato to someone who is playing", () => {
    const game = gameWith("ana", "ben", "cat");
    expect(game.players).to.include(game.holder);
  });

  it("lets the holder pass the potato", () => {
    const game = gameWith("ana", "ben");
    game.holder = "ana";
    expect(pass(game, "ana", "ben")).to.equal("passed");
    expect(game.holder).to.equal("ben");
  });

  it("stops people who don't have the potato from passing it", () => {
    const game = gameWith("ana", "ben", "cat");
    game.holder = "ana";
    expect(pass(game, "ben", "cat")).to.equal("not-holder");
    expect(game.holder).to.equal("ana");
  });

  it("won't pass to yourself or to someone not playing", () => {
    const game = gameWith("ana", "ben");
    game.holder = "ana";
    expect(pass(game, "ana", "ana")).to.equal("self");
    expect(pass(game, "ana", "zoe")).to.equal("not-playing");
    expect(game.holder).to.equal("ana");
  });

  it("knocks out whoever is holding it when it explodes", () => {
    const game = gameWith("ana", "ben", "cat");
    game.holder = "ben";
    expect(explode(game)).to.equal("ben");
    expect(game.players).to.deep.equal(["ana", "cat"]);
    expect(game.out).to.deep.equal(["ben"]);
    expect(isOver(game)).to.equal(false);
  });

  it("can't pass to someone who already exploded", () => {
    const game = gameWith("ana", "ben", "cat");
    game.holder = "ben";
    explode(game);
    startRound(game);
    game.holder = "ana";
    expect(pass(game, "ana", "ben")).to.equal("not-playing");
  });

  it("ends when one player is left, and they win", () => {
    const game = gameWith("ana", "ben");
    game.holder = "ana";
    explode(game);
    expect(isOver(game)).to.equal(true);
    expect(winner(game)).to.equal("ben");
  });

  it("picks a fuse between the shortest and longest times", () => {
    for (let i = 0; i < 100; i++) {
      const seconds = fuseSeconds();
      expect(seconds).to.be.at.least(SHORTEST_FUSE);
      expect(seconds).to.be.at.most(LONGEST_FUSE);
    }
  });

  describe("invite-only games", () => {
    // An invite-only game hosted by Ana, with Ben and Cat invited.
    function invitedGame() {
      const game = createGame();
      invite(game, inviteList("ana", ["ben", "cat"]));
      join(game, "ana");
      return game;
    }

    it("finds every @mentioned ID in the players option", () => {
      expect(mentionedIds("<@111> and <@!222>")).to.deep.equal(["111", "222"]);
      expect(mentionedIds("nobody here")).to.deep.equal([]);
      expect(mentionedIds(null)).to.deep.equal([]);
    });

    it("always invites the host first and removes duplicates", () => {
      expect(inviteList("ana", ["ben", "ana", "ben", "cat"])).to.deep.equal(["ana", "ben", "cat"]);
    });

    it("leaves bots off the invite list", () => {
      expect(inviteList("ana", ["ben", "bot1"], ["bot1"])).to.deep.equal(["ana", "ben"]);
    });

    it("leaves only the host when nobody else was invited", () => {
      expect(inviteList("ana", ["ana"])).to.deep.equal(["ana"]);
    });

    it("lets invited players join", () => {
      const game = invitedGame();
      expect(join(game, "ben")).to.equal("joined");
      expect(game.players).to.deep.equal(["ana", "ben"]);
    });

    it("turns away anyone who wasn't invited", () => {
      const game = invitedGame();
      expect(join(game, "zoe")).to.equal("not-invited");
      expect(game.players).to.deep.equal(["ana"]);
    });

    it("knows which invited players haven't joined yet", () => {
      const game = invitedGame();
      join(game, "ben");
      expect(stillWaiting(game)).to.deep.equal(["cat"]);
    });

    it("can't start if the invited players don't join", () => {
      const game = invitedGame();
      expect(canStart(game)).to.equal(false);
      join(game, "cat");
      expect(canStart(game)).to.equal(true);
    });

    it("keeps open games open to anyone, like v2.0", () => {
      const game = createGame();
      expect(game.invited).to.equal(null);
      expect(join(game, "zoe")).to.equal("joined");
      expect(stillWaiting(game)).to.deep.equal([]);
    });
  });
});
