import { expect } from "chai";
import {
  MAX_WRONG,
  createGame,
  guess,
  isWon,
  hiddenWord,
  WORDS,
  wrongLetters,
  IDLE_MS,
  hiddenCount,
  isIdle,
  showGame,
  solve,
} from "../src/games/hangman";
import { HANGMAN_SOLVE_BONUS, hangmanSolvePoints } from "../src/economy/earnings";

describe("hangman", () => {
  it("starts with every letter hidden", () => {
    const game = createGame("pixel");
    expect(hiddenWord(game)).to.equal("_ _ _ _ _");
  });

  it("picks a random word from the word list", () => {
    expect(WORDS).to.include(createGame().word);
  });

  it("reveals every copy of a correct letter", () => {
    const game = createGame("puzzle");
    expect(guess(game, "z")).to.equal("hit");
    expect(hiddenWord(game)).to.equal("_ _ z z _ _");
  });

  it("is case insensitive", () => {
    const game = createGame("pixel");
    expect(guess(game, "P")).to.equal("hit");
  });

  it("counts wrong guesses and lists them", () => {
    const game = createGame("pixel");
    expect(guess(game, "z")).to.equal("miss");
    expect(game.wrong).to.equal(1);
    expect(wrongLetters(game)).to.deep.equal(["z"]);
  });

  it("does not count repeats or non letters", () => {
    const game = createGame("pixel");
    guess(game, "z");
    expect(guess(game, "z")).to.equal("repeat");
    expect(guess(game, "7")).to.equal("invalid");
    expect(guess(game, "ab")).to.equal("invalid");
    expect(game.wrong).to.equal(1);
  });

  it("is won when every letter is found", () => {
    const game = createGame("ninja");
    guess(game, "n");
    guess(game, "i");
    guess(game, "j");
    expect(guess(game, "a")).to.equal("won");
    expect(isWon(game)).to.equal(true);
  });

  it(`is lost after ${MAX_WRONG} wrong guesses`, () => {
    const game = createGame("pixel");
    const misses = ["a", "b", "c", "d", "f", "g"];
    const outcomes = misses.map((letter) => guess(game, letter));
    expect(outcomes.pop()).to.equal("lost");
    expect(outcomes.every((o) => o === "miss")).to.equal(true);
  });
});

// v2.1: solving the whole word, and noticing when nobody is playing.
describe("hangman solve and idle (v2.1)", () => {
  it("wins when the whole word is right, in any case", () => {
    const game = createGame("pixel");
    expect(solve(game, " PIXEL ")).to.equal("won");
    expect(hiddenWord(game)).to.equal("p i x e l");
    expect(isWon(game)).to.equal(true);
  });

  it("costs one wrong guess for a wrong word", () => {
    const game = createGame("pixel");
    expect(solve(game, "token")).to.equal("miss");
    expect(game.wrong).to.equal(1);
    expect(showGame(game)).to.include("Wrong words: token");
  });

  it("loses when a wrong word uses the last guess", () => {
    const game = createGame("pixel");
    game.wrong = MAX_WRONG - 1;
    expect(solve(game, "token")).to.equal("lost");
  });

  it("ignores words with the wrong length or with non-letters", () => {
    const game = createGame("pixel");
    expect(solve(game, "pix")).to.equal("length");
    expect(solve(game, "p1xel")).to.equal("invalid");
    expect(solve(game, "")).to.equal("invalid");
    expect(game.wrong).to.equal(0);
  });

  it("counts hidden letters", () => {
    const game = createGame("puzzle");
    expect(hiddenCount(game)).to.equal(6);
    guess(game, "z");
    expect(hiddenCount(game)).to.equal(4);
  });

  it("gives a bonus for each hidden letter when you solve early", () => {
    const game = createGame("pixel");
    guess(game, "p"); // 4 letters still hidden, no wrong guesses
    expect(hangmanSolvePoints(game, MAX_WRONG, hiddenCount(game))).to.equal(160 + 4 * HANGMAN_SOLVE_BONUS);
  });

  it("is idle only after IDLE_MS with no guesses", () => {
    const game = createGame("pixel");
    expect(isIdle(game, game.lastMove + IDLE_MS - 1)).to.equal(false);
    expect(isIdle(game, game.lastMove + IDLE_MS)).to.equal(true);
  });

  it("a guess resets the idle clock", () => {
    const game = createGame("pixel");
    game.lastMove = 0; // pretend the game started long ago
    expect(isIdle(game)).to.equal(true);
    guess(game, "p");
    expect(isIdle(game)).to.equal(false);
  });
});
