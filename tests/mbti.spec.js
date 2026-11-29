import { expect } from "chai";
import {
  AXES,
  CATS,
  QUESTIONS,
  answer,
  createQuiz,
  currentIndex,
  goBack,
  isDone,
  meter,
  progressBar,
  result,
  tally,
  typeOf,
} from "../src/games/mbti";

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
});
