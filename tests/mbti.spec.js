import { expect } from "chai";
import {
  AXES,
  CATS,
  QUESTIONS,
  answer,
  boardEntries,
  createBoard,
  createQuiz,
  currentIndex,
  goBack,
  isDone,
  meter,
  progressBar,
  recordResult,
  result,
  splitBar,
  statsText,
  tally,
  typeCounts,
  typeOf,
} from "../src/games/mbti";
import { leaderboardScreen, resultScreen } from "../src/events/mbtiInteraction";

// Answer every question with the answer for `letters` (e.g. "ENFJ").
function answersFor(letters) {
  return QUESTIONS.map((q) => (letters.includes(q.answers[0].letter) ? 0 : 1));
}

function play(choices) {
  const quiz = createQuiz();
  for (const c of choices) answer(quiz, c);
  return quiz;
}

describe("mbti", () => {
  it("has 16 questions, 4 for each letter pair", () => {
    expect(QUESTIONS).to.have.length(16);
    for (const key of Object.keys(AXES)) {
      expect(QUESTIONS.filter((q) => q.axis === key)).to.have.length(4);
    }
  });

  it("gives every question one answer for each side of its pair", () => {
    for (const q of QUESTIONS) {
      const { left, right } = AXES[q.axis];
      expect(q.answers.map((a) => a.letter).sort()).to.deep.equal([left, right].sort());
      for (const a of q.answers) expect(`A. ${a.label}`.length).to.be.at.most(80);
    }
  });

  it("has a cat for all 16 types", () => {
    const types = [];
    for (const a of "EI") for (const b of "SN") for (const c of "TF") for (const d of "JP") types.push(a + b + c + d);
    for (const t of types) {
      expect(CATS[t], t).to.include.keys("name", "emoji", "kaomoji", "color", "blurb", "traits");
    }
    expect(Object.keys(CATS)).to.have.length(16);
  });

  it("can reach every one of the 16 types", () => {
    for (const type of Object.keys(CATS)) {
      expect(result(play(answersFor(type))).type).to.equal(type);
    }
  });

  it("is done after 16 answers and ignores extra ones", () => {
    const quiz = play(answersFor("ISTP"));
    expect(isDone(quiz)).to.equal(true);
    expect(answer(quiz, 0)).to.equal(false);
    expect(quiz.answers).to.have.length(16);
  });

  it("rejects a choice that isn't 0 or 1", () => {
    const quiz = createQuiz();
    expect(answer(quiz, 2)).to.equal(false);
    expect(currentIndex(quiz)).to.equal(0);
  });

  it("goes back one question", () => {
    const quiz = play([0, 1, 0]);
    expect(goBack(quiz)).to.equal(true);
    expect(currentIndex(quiz)).to.equal(2);
    expect(goBack(createQuiz())).to.equal(false);
  });

  it("breaks a 2-2 tie with the last answer in that pair", () => {
    // Build answers where E/I goes I, E, E, I (2-2, last one is I).
    const letters = [];
    let eiCount = 0;
    for (const q of QUESTIONS) {
      if (q.axis === "EI") letters.push(["I", "E", "E", "I"][eiCount++]);
      else letters.push(AXES[q.axis].left);
    }
    expect(tally(letters).E).to.equal(2);
    expect(typeOf(letters)[0]).to.equal("I");
  });

  it("works out the meters as percentages", () => {
    const { bars } = result(play(answersFor("ESTJ")));
    expect(bars.map((b) => b.leftPercent)).to.deep.equal([100, 100, 100, 100]);
  });

  it("draws the progress bar and meters", () => {
    expect(progressBar(0)).to.equal("🧶" + "▫️".repeat(7));
    expect(progressBar(8)).to.equal("🐾".repeat(4) + "🧶" + "▫️".repeat(3));
    expect(progressBar(16)).to.equal("🐾".repeat(8));
    expect(meter(70)).to.equal("▰▰▰▰▰▰▰▱▱▱");
  });

  // --- the whisker stats -------------------------------------------------

  // Answer every question for `letters`, except the E/I questions, which
  // go in the order given (e.g. ["I", "E", "E", "I"] for a 2-2 tie won by I).
  function choicesWithEI(letters, eiOrder) {
    let ei = 0;
    return QUESTIONS.map((q) => {
      const want = q.axis === "EI" ? eiOrder[ei++] : letters.find((l) => q.answers.some((a) => a.letter === l));
      return q.answers[0].letter === want ? 0 : 1;
    });
  }

  it("names the real winner on a tie, not always the left side", () => {
    const { type, bars } = result(play(choicesWithEI(["S", "T", "J"], ["E", "I", "E", "I"])));
    expect(type[0]).to.equal("I");
    expect(bars[0]).to.include({ leftPercent: 50, tie: true, winner: "I", winnerName: "Cozy Loner", winnerCount: 2 });
    expect(statsText(type, bars)).to.include("**Cozy Loner** (I) · tied 2–2");
  });

  it("counts answers for each side", () => {
    const { bars } = result(play(choicesWithEI(["N", "F", "P"], ["I", "I", "E", "I"])));
    expect(bars[0]).to.include({ leftCount: 1, rightCount: 3, winner: "I", winnerCount: 3, tie: false });
    expect(bars[1]).to.include({ leftCount: 0, rightCount: 4, winner: "N" });
  });

  it("colors only the winning side of the split bar", () => {
    const { bars } = result(play(choicesWithEI(["N", "F", "P"], ["I", "I", "E", "I"])));
    expect(splitBar(bars[0], "🟩")).to.equal("⬜⬜" + "🟩".repeat(6));
    expect(splitBar(bars[1], "🟩")).to.equal("🟩".repeat(8));
    const tie = result(play(choicesWithEI(["S", "T", "J"], ["E", "I", "I", "E"]))).bars[0];
    expect(splitBar(tie, "🟦")).to.equal("🟦".repeat(4) + "⬜".repeat(4)); // E won the tie
  });

  it("puts the stats in the result card", () => {
    const { type, bars } = result(play(answersFor("INFP")));
    const card = resultScreen(type, bars).embeds[0].toJSON();
    const stats = card.fields.find((f) => f.name.includes("Whisker stats"));
    expect(stats.value).to.include("**Cozy Loner** (I) · 4 of 4 answers");
    expect(stats.value).to.include("`E` " + "🟩".repeat(8) + " `I`");
  });

  // --- the cat leaderboard -----------------------------------------------

  it("puts a finished test on the board", () => {
    const board = createBoard();
    recordResult(board, "server1", "amy", "ENFP", 1000);
    expect(boardEntries(board, "server1")).to.deep.equal([{ userId: "amy", type: "ENFP", takenAt: 1000, times: 1 }]);
    expect(boardEntries(board, "server2")).to.deep.equal([]);
  });

  it("replaces your old type when you retake the test", () => {
    const board = createBoard();
    recordResult(board, "server1", "amy", "ENFP", 1000);
    recordResult(board, "server1", "amy", "ISTJ", 2000);
    const entries = boardEntries(board, "server1");
    expect(entries).to.have.length(1);
    expect(entries[0]).to.include({ type: "ISTJ", takenAt: 2000, times: 2 });
  });

  it("lists newest results first and counts each type", () => {
    const board = createBoard();
    recordResult(board, "s", "amy", "ENFP", 1000);
    recordResult(board, "s", "ben", "INTJ", 3000);
    recordResult(board, "s", "cat", "ENFP", 2000);
    expect(boardEntries(board, "s").map((e) => e.userId)).to.deep.equal(["ben", "cat", "amy"]);
    expect(typeCounts(board, "s")).to.deep.equal([
      { type: "ENFP", count: 2 },
      { type: "INTJ", count: 1 },
    ]);
  });

  it("ignores results with no server or a made-up type", () => {
    const board = createBoard();
    expect(recordResult(board, null, "amy", "ENFP")).to.equal(null);
    expect(recordResult(board, "s", "amy", "ZZZZ")).to.equal(null);
    expect(board.servers).to.deep.equal({});
  });

  it("draws the leaderboard card", () => {
    const board = createBoard();
    recordResult(board, "s", "amy", "ENFP", 1000);
    recordResult(board, "s", "ben", "INTJ", 3000);
    const card = leaderboardScreen(boardEntries(board, "s"), typeCounts(board, "s"), "amy").embeds[0].toJSON();
    expect(card.fields[0].value).to.include("🥇");
    expect(card.fields[1].value.indexOf("<@ben>")).to.be.below(card.fields[1].value.indexOf("<@amy>"));
    expect(card.fields[1].value).to.include("<@amy> · <t:1:R> ⬅️ you");
    expect(card.footer.text).to.include("You're ENFP");

    const empty = leaderboardScreen([], [], "amy").embeds[0].toJSON();
    expect(empty.description).to.include("Nobody has found their cat yet");
  });
});
