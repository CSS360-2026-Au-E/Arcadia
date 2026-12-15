/*
  MBTI (CAT PERSONALITY TEST): THE RULES

  "Which cat are you?" A 16-question personality quiz that gives you a
  four letter type like ENFJ, plus the cat that matches it.

  There are four pairs of letters, and 4 questions for each pair:
    E / I   Social Butterfly vs Cozy Loner    (where you get your energy)
    S / N   Practical Paws vs Dreamy Whiskers (what you notice)
    T / F   Clever Claws vs Soft Heart        (how you decide)
    J / P   Tidy Tail vs Free Spirit          (how you plan)

  Each answer adds 1 point to one letter. With 4 questions a pair can tie
  2 to 2. When that happens, your answer to the LAST question of that pair
  decides it. (The old version gave ties to E, S, T and J, which made
  results lean one way.)

  It also keeps a leaderboard of everyone's newest type, per server.
  Retaking the test replaces your old type on the board.

  This file never talks to Discord, so it can be tested with Mocha.
  The Discord side is src/events/mbtiInteraction.js, and the leaderboard is
  saved to a file by src/games/mbtiSave.js.
*/

// ---------------------------------------------------------------------------
// THE FOUR LETTER PAIRS
// ---------------------------------------------------------------------------
export const AXES = {
  EI: { left: "E", right: "I", leftName: "Social Butterfly", rightName: "Cozy Loner", emoji: "🐈" },
  SN: { left: "S", right: "N", leftName: "Practical Paws", rightName: "Dreamy Whiskers", emoji: "🔭" },
  TF: { left: "T", right: "F", leftName: "Clever Claws", rightName: "Soft Heart", emoji: "💭" },
  JP: { left: "J", right: "P", leftName: "Tidy Tail", rightName: "Free Spirit", emoji: "🧶" },
};

// ---------------------------------------------------------------------------
// THE 16 QUESTIONS
// Each question has two answers. "letter" is what that answer counts toward.
// Which letter comes first is mixed up on purpose so the pattern isn't obvious.
// Button labels must stay under 80 characters.
// ---------------------------------------------------------------------------
export const QUESTIONS = [
  // E / I
  {
    axis: "EI",
    kaomoji: "(=^･ω･^=)",
    text: "A new cat just moved into your alley. You…",
    answers: [
      { letter: "E", emoji: "👋", label: "Trot right over and sniff hello" },
      { letter: "I", emoji: "🪟", label: "Watch them from the windowsill first" },
    ],
  },
  {
    axis: "SN",
    kaomoji: "ฅ^•ﻌ•^ฅ",
    text: "A mysterious box shows up. What do you care about most?",
    answers: [
      { letter: "S", emoji: "📦", label: "How big it is, and whether I fit" },
      { letter: "N", emoji: "✨", label: "What it could be… a castle? a spaceship?" },
    ],
  },
  {
    axis: "TF",
    kaomoji: "(=①ω①=)",
    text: "A kitten knocks your yarn ball off the table. You…",
    answers: [
      { letter: "F", emoji: "🫶", label: "Check on the kitten first. Are they okay?" },
      { letter: "T", emoji: "📐", label: "Explain gravity so it doesn't happen again" },
    ],
  },
  {
    axis: "JP",
    kaomoji: "≽^•⩊•^≼",
    text: "Dinner time is…",
    answers: [
      { letter: "J", emoji: "⏰", label: "6:00 sharp. I start yelling at 6:01" },
      { letter: "P", emoji: "🍽️", label: "Whenever! I snack all day" },
    ],
  },
  {
    axis: "EI",
    kaomoji: "(^・ω・^ )",
    text: "After a big day of zoomies, you recharge by…",
    answers: [
      { letter: "I", emoji: "📦", label: "Curling up alone in my favorite box" },
      { letter: "E", emoji: "🐾", label: "Joining the big cat cuddle pile" },
    ],
  },
  {
    axis: "SN",
    kaomoji: "(=ↀωↀ=)",
    text: "You're hunting your toy mouse. You…",
    answers: [
      { letter: "N", emoji: "🌀", label: "Try a wild new pounce I just made up" },
      { letter: "S", emoji: "🎯", label: "Use the moves that worked last time" },
    ],
  },
  {
    axis: "TF",
    kaomoji: "(ﾐΦ ﻌ Φﾐ)",
    text: "Picking a sunbeam to nap in, you go with…",
    answers: [
      { letter: "T", emoji: "🌡️", label: "The warmest one, obviously" },
      { letter: "F", emoji: "💞", label: "The one next to my best cat friend" },
    ],
  },
  {
    axis: "JP",
    kaomoji: "( =ω= )..zzZ",
    text: "Your nap schedule is…",
    answers: [
      { letter: "P", emoji: "💤", label: "I nap wherever I happen to flop" },
      { letter: "J", emoji: "🗓️", label: "Same spots, same times, every day" },
    ],
  },
  {
    axis: "EI",
    kaomoji: "ฅ(^◕ᴥ◕^)ฅ",
    text: "At the cat café, you're usually…",
    answers: [
      { letter: "E", emoji: "📣", label: "Meowing hello at every visitor" },
      { letter: "I", emoji: "📚", label: "Napping on the very top shelf" },
    ],
  },
  {
    axis: "SN",
    kaomoji: "₍^. .^₎⟆",
    text: "Daydream time! You're thinking about…",
    answers: [
      { letter: "S", emoji: "🐟", label: "The tuna I'm getting for dinner" },
      { letter: "N", emoji: "🚀", label: "Being a space cat exploring the stars" },
    ],
  },
  {
    axis: "TF",
    kaomoji: "(｡•ㅅ•｡)♡",
    text: "Your friend's hairball photo is getting roasted. You…",
    answers: [
      { letter: "F", emoji: "🛡️", label: "Stand up for them. Feelings matter!" },
      { letter: "T", emoji: "🧐", label: "Admit it honestly wasn't a great photo" },
    ],
  },
  {
    axis: "JP",
    kaomoji: "(=^-ω-^=)",
    text: "Planning a backyard adventure, you…",
    answers: [
      { letter: "J", emoji: "🗺️", label: "Map the route and every snack stop" },
      { letter: "P", emoji: "🦋", label: "Just go, and follow the butterflies" },
    ],
  },
  {
    axis: "EI",
    kaomoji: "≽^-⩊-^≼",
    text: "Your human throws a big party. You…",
    answers: [
      { letter: "I", emoji: "🛏️", label: "Hide under the bed until it's over" },
      { letter: "E", emoji: "🎉", label: "Work the room for head scratches" },
    ],
  },
  {
    axis: "SN",
    kaomoji: "(=^･ｪ･^=)",
    text: "Your favorite bedtime stories are…",
    answers: [
      { letter: "N", emoji: "🌙", label: "Legends about cat gods and nine lives" },
      { letter: "S", emoji: "🏙️", label: "True tales of real alley cats" },
    ],
  },
  {
    axis: "TF",
    kaomoji: "(=｀ω´=)",
    text: "Two cats want the last treat. You settle it by…",
    answers: [
      { letter: "T", emoji: "⚖️", label: "Splitting it evenly. Rules are rules" },
      { letter: "F", emoji: "🍬", label: "Giving it to whoever's had a rough day" },
    ],
  },
  {
    axis: "JP",
    kaomoji: "ฅ(=ↀωↀ=)ฅ",
    text: "Your toy collection is…",
    answers: [
      { letter: "P", emoji: "🌪️", label: "Scattered around the house (on purpose)" },
      { letter: "J", emoji: "🧺", label: "Lined up neatly in my basket" },
    ],
  },
];

// ---------------------------------------------------------------------------
// THE 16 CATS
// Colors are grouped by family so similar types look related:
//   purple = NT thinkers, green = NF dreamers, blue = SJ keepers, gold = SP explorers
// ---------------------------------------------------------------------------
const PURPLE = 0xb39ddb;
const GREEN = 0x9ccc65;
const BLUE = 0x81d4fa;
const GOLD = 0xffcc80;

export const CATS = {
  INTJ: {
    name: "The Archi-cat",
    emoji: "🧠",
    kaomoji: "(=ↀωↀ=)",
    color: PURPLE,
    blurb: "You've already planned three moves ahead, and the red dot never stood a chance. Quiet, sharp, and a little mysterious.",
    traits: ["Strategic", "Independent", "Secretly a softie"],
  },
  INTP: {
    name: "The Logi-cat",
    emoji: "🔭",
    kaomoji: "(=①ω①=)",
    color: PURPLE,
    blurb: "You've pushed every object off the table just to see what happens. Science! Your brain never stops wondering why.",
    traits: ["Curious", "Inventive", "Lost in thought"],
  },
  ENTJ: {
    name: "The Com-meow-nder",
    emoji: "👑",
    kaomoji: "(=｀ω´=)",
    color: PURPLE,
    blurb: "Every cat on the block knows who's in charge. You lead the crew, set the goals, and somehow always get the best spot.",
    traits: ["Bold", "Driven", "Natural leader"],
  },
  ENTP: {
    name: "The Deba-purr",
    emoji: "⚡",
    kaomoji: "ฅ(=ↀωↀ=)ฅ",
    color: PURPLE,
    blurb: "You opened the treat cabinet by yourself and then argued about whose fault it was. Clever, chaotic, and impossible to stay mad at.",
    traits: ["Witty", "Quick on your paws", "Loves a debate"],
  },
  INFJ: {
    name: "The Advo-cat",
    emoji: "🌙",
    kaomoji: "(=^-ω-^=)",
    color: GREEN,
    blurb: "You stare at empty corners like you know something we don't, and honestly, you probably do. Deep, caring, and wise.",
    traits: ["Insightful", "Gentle", "Quietly determined"],
  },
  INFP: {
    name: "The Meow-dinator",
    emoji: "🌸",
    kaomoji: "(｡•ㅅ•｡)♡",
    color: GREEN,
    blurb: "You spend hours watching the rain and imagining whole worlds. Soft-hearted, creative, and full of big feelings.",
    traits: ["Imaginative", "Kind", "True to yourself"],
  },
  ENFJ: {
    name: "The Purr-tagonist",
    emoji: "💞",
    kaomoji: "ฅ(^◕ᴥ◕^)ฅ",
    color: GREEN,
    blurb: "You make sure every cat in the house feels loved, groomed, and included. The warm heart of any group.",
    traits: ["Encouraging", "Warm", "Brings cats together"],
  },
  ENFP: {
    name: "The Cam-purr-ner",
    emoji: "🌈",
    kaomoji: "≽^•⩊•^≼",
    color: GREEN,
    blurb: "3 a.m. zoomies? That's just you being excited about life! Playful, friendly, and always chasing the next fun thing.",
    traits: ["Enthusiastic", "Creative", "Makes friends anywhere"],
  },
  ISTJ: {
    name: "The Logisti-cat",
    emoji: "📋",
    kaomoji: "(=^･ｪ･^=)",
    color: BLUE,
    blurb: "You know exactly when breakfast is, and you'll remind everyone. Reliable, loyal, and the reason the house runs on time.",
    traits: ["Dependable", "Organized", "Keeps their word"],
  },
  ISFJ: {
    name: "The Purr-fender",
    emoji: "🧸",
    kaomoji: "(^・ω・^ )",
    color: BLUE,
    blurb: "You sit on your human's lap whenever they're sad, without being asked. Caring, patient, and always looking out for others.",
    traits: ["Loyal", "Thoughtful", "Protective"],
  },
  ESTJ: {
    name: "The Execu-cat",
    emoji: "🏠",
    kaomoji: "(=^･ω･^=)",
    color: BLUE,
    blurb: "House rules exist because you made them. You keep everything in order and everyone on schedule, with style.",
    traits: ["Responsible", "Direct", "Gets things done"],
  },
  ESFJ: {
    name: "The Cat-sul",
    emoji: "🍰",
    kaomoji: "ฅ^•ﻌ•^ฅ",
    color: BLUE,
    blurb: "You greet every guest at the door and make sure they feel at home. Friendly, generous, and the best party host around.",
    traits: ["Welcoming", "Supportive", "Social glue"],
  },
  ISTP: {
    name: "The Purr-tuoso",
    emoji: "🔧",
    kaomoji: "(ﾐΦ ﻌ Φﾐ)",
    color: GOLD,
    blurb: "You figured out how to open every door in the house. Calm, handy, and happiest when you're taking things apart.",
    traits: ["Practical", "Cool-headed", "Problem solver"],
  },
  ISFP: {
    name: "The Adven-purr-er",
    emoji: "🎨",
    kaomoji: "( =ω= )..zzZ",
    color: GOLD,
    blurb: "You find the prettiest sunbeam and just exist beautifully in it. Gentle, artsy, and living in the moment.",
    traits: ["Artistic", "Easygoing", "Notices beauty"],
  },
  ESTP: {
    name: "The Entre-purr-neur",
    emoji: "🏃",
    kaomoji: "₍^. .^₎⟆",
    color: GOLD,
    blurb: "You leap first and think later, and somehow you always land on your feet. Daring, fast, and full of energy.",
    traits: ["Adventurous", "Bold", "Lives for action"],
  },
  ESFP: {
    name: "The Enter-tail-ner",
    emoji: "✨",
    kaomoji: "≽^-⩊-^≼",
    color: GOLD,
    blurb: "You sit right in the middle of the video call because the camera loves you. Fun, charming, and the star of every room.",
    traits: ["Playful", "Charming", "Lives in the moment"],
  },
};

// Cute bits the Discord side sprinkles around.
export const CHEERS = [
  "purr-fect choice! ฅ^•ﻌ•^ฅ",
  "noted with my little paw (=^･ω･^=)",
  "mrrp! interesting… (=①ω①=)",
  "the whiskers are tingling ≽^•⩊•^≼",
  "*happy tail swish* (^・ω・^ )",
  "ooh, very cat of you ₍^. .^₎⟆",
];

// ---------------------------------------------------------------------------
// PLAYING THE QUIZ
// ---------------------------------------------------------------------------

// A fresh quiz: no answers yet. answers[i] is the letter picked for question i.
export function createQuiz() {
  return { answers: [] };
}

// Which question is the player on? (0 to 15, or 16 when they're done)
export function currentIndex(quiz) {
  return quiz.answers.length;
}

export function isDone(quiz) {
  return quiz.answers.length >= QUESTIONS.length;
}

// Pick answer 0 or 1 for the current question. Returns false if it doesn't count.
export function answer(quiz, choice) {
  if (isDone(quiz)) return false;
  const question = QUESTIONS[currentIndex(quiz)];
  const picked = question.answers[choice];
  if (!picked) return false;
  quiz.answers.push(picked.letter);
  return true;
}

// Undo the last answer. Returns false if there's nothing to undo.
export function goBack(quiz) {
  if (quiz.answers.length === 0) return false;
  quiz.answers.pop();
  return true;
}

// How many points each letter got, like { E: 3, I: 1, S: 2, ... }
export function tally(answers) {
  const counts = {};
  for (const axis of Object.values(AXES)) {
    counts[axis.left] = 0;
    counts[axis.right] = 0;
  }
  for (const letter of answers) counts[letter] += 1;
  return counts;
}

// The four letter type, like "ENFJ".
export function typeOf(answers) {
  const counts = tally(answers);
  let type = "";
  for (const [key, axis] of Object.entries(AXES)) {
    const left = counts[axis.left];
    const right = counts[axis.right];
    if (left > right) type += axis.left;
    else if (right > left) type += axis.right;
    else type += lastAnswerFor(answers, key) || axis.left; // tie: the last question decides
  }
  return type;
}

// The letter picked on the last answered question of this pair.
function lastAnswerFor(answers, axisKey) {
  for (let i = answers.length - 1; i >= 0; i--) {
    if (QUESTIONS[i].axis === axisKey) return answers[i];
  }
  return null;
}

// Everything the results screen needs.
export function result(quiz) {
  const type = typeOf(quiz.answers);
  const counts = tally(quiz.answers);
  const bars = Object.values(AXES).map((axis) => {
    const total = counts[axis.left] + counts[axis.right] || 1;
    return { ...axis, leftPercent: Math.round((counts[axis.left] / total) * 100) };
  });
  return { type, cat: CATS[type], bars: describeBars(type, bars) };
}

// Adds the facts the stats section shows to each bar: which side won, how many
// answers each side got, and whether it was a tie.
// The winner comes from the TYPE, not from the percent. On a 2 to 2 tie the
// percent is 50 and can't tell you who won (the last answer decides), which is
// why the old stats sometimes named the wrong side.
export function describeBars(type, bars) {
  const perAxis = QUESTIONS.length / Object.keys(AXES).length; // 4
  return bars.map((bar, i) => {
    const leftCount = Math.round((bar.leftPercent / 100) * perAxis);
    const rightCount = perAxis - leftCount;
    const leftWins = type[i] === bar.left;
    return {
      ...bar,
      leftCount,
      rightCount,
      tie: leftCount === rightCount,
      winner: leftWins ? bar.left : bar.right,
      winnerName: leftWins ? bar.leftName : bar.rightName,
      winnerCount: leftWins ? leftCount : rightCount,
      total: perAxis,
    };
  });
}

// ---------------------------------------------------------------------------
// LITTLE DRAWINGS FOR THE MESSAGE
// ---------------------------------------------------------------------------

// Paw prints for progress: 🐾🐾🐾🧶▫️▫️▫️▫️ (8 slots, 2 questions each)
export function progressBar(done, total = QUESTIONS.length, slots = 8) {
  const filled = Math.floor((done / total) * slots);
  if (filled >= slots) return "🐾".repeat(slots);
  return "🐾".repeat(filled) + "🧶" + "▫️".repeat(slots - filled - 1);
}

// A meter for one letter pair: E ▰▰▰▰▰▰▰▱▱▱ I
export function meter(leftPercent, width = 10) {
  const filled = Math.round((leftPercent / 100) * width);
  return "▰".repeat(filled) + "▱".repeat(width - filled);
}

// The square color for each cat family (matches the card colors above).
export const FAMILY_SQUARES = { [PURPLE]: "🟪", [GREEN]: "🟩", [BLUE]: "🟦", [GOLD]: "🟨" };

// A split bar for one letter pair. Each answer is 2 squares, so 4 answers = 8.
// The left letter's answers sit on the left, the right letter's on the right,
// and only the winning side is colored in:
//   I won 3 to 1:  ⬜⬜🟪🟪🟪🟪🟪🟪
//   E won 3 to 1:  🟪🟪🟪🟪🟪🟪⬜⬜
export function splitBar(bar, square = "🟪", empty = "⬜") {
  const perAnswer = 2;
  const left = bar.leftCount * perAnswer;
  const right = bar.rightCount * perAnswer;
  if (bar.winner === bar.left) return square.repeat(left) + empty.repeat(right);
  return empty.repeat(left) + square.repeat(right);
}

// The whole "whisker stats" section, two lines per letter pair:
//   🐈 **Cozy Loner** (I) · 3 of 4 answers
//   `E` ⬜⬜🟪🟪🟪🟪🟪🟪 `I`
export function statsText(type, bars) {
  const square = FAMILY_SQUARES[CATS[type].color] || "🟪";
  return bars
    .map((bar) => {
      let headline = `${bar.emoji} **${bar.winnerName}** (${bar.winner}) · ${bar.winnerCount} of ${bar.total} answers`;
      if (bar.tie) headline = `${bar.emoji} **${bar.winnerName}** (${bar.winner}) · tied ${bar.winnerCount}–${bar.winnerCount}, your last answer broke it`;
      return `${headline}\n\`${bar.left}\` ${splitBar(bar, square)} \`${bar.right}\``;
    })
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// THE CAT LEADERBOARD
// Everyone's newest type, per server. Taking the test again replaces your old
// type. The board is a plain object so it can be saved as JSON:
//   { servers: { "<server id>": { "<user id>": { type, takenAt, times } } } }
// src/games/mbtiSave.js keeps the real one and saves it to a file.
// ---------------------------------------------------------------------------
export function createBoard() {
  return { servers: {} };
}

// Save someone's newest result. Returns their entry.
export function recordResult(board, serverId, userId, type, takenAt = Date.now()) {
  if (!serverId || !CATS[type]) return null;
  if (!board.servers[serverId]) board.servers[serverId] = {};
  const old = board.servers[serverId][userId];
  const entry = { type, takenAt, times: old ? old.times + 1 : 1 };
  board.servers[serverId][userId] = entry;
  return entry;
}

// Everyone on this server, newest result first: [{ userId, type, takenAt, times }]
export function boardEntries(board, serverId) {
  const server = board.servers[serverId] || {};
  return Object.entries(server)
    .map(([userId, entry]) => ({ userId, ...entry }))
    .sort((a, b) => b.takenAt - a.takenAt);
}

// How many people got each type, most common first: [{ type, count }]
// Types with the same count stay in the order the cats are listed above.
export function typeCounts(board, serverId) {
  const counts = {};
  for (const entry of boardEntries(board, serverId)) {
    counts[entry.type] = (counts[entry.type] || 0) + 1;
  }
  const order = Object.keys(CATS);
  return Object.entries(counts)
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || order.indexOf(a.type) - order.indexOf(b.type));
}
