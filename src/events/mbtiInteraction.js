/*
  MBTI (CAT PERSONALITY TEST): THE DISCORD SIDE

  /mbti  starts a private 16-question test. Only the player sees it.
         When they finish, the last question is replaced with their type,
         their cat, and the cat's picture.

  The rules live in src/games/mbti.js.

  Cat pictures go in assets/mbti/, named after the type in lowercase:
  intj.png, enfp.png, and so on (see assets/mbti/README.md). A type with no
  picture yet just shows its emoji, so you can add drawings one at a time.

  Tests live in memory (the `tests` Map below), so restarting the bot clears
  every test in progress. A click on an old button then says to run /mbti
  again. Running /mbti again also throws away your old unfinished test, and
  tests nobody touches for 30 minutes are cleared.
*/
import fs from "fs";
import path from "path";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from "discord.js";
import {
  AXES,
  CATS,
  CHEERS,
  QUESTIONS,
  answer,
  createQuiz,
  currentIndex,
  goBack,
  isDone,
  meter,
  progressBar,
  result,
} from "../games/mbti";

// ---------------------------------------------------------------------------
// THE SLASH COMMAND (registered in ready.js)
// ---------------------------------------------------------------------------
export const mbtiCommand = new SlashCommandBuilder()
  .setName("mbti")
  .setDescription("Which cat are you? Take a 16-question personality test ฅ^•ﻌ•^ฅ");

// ---------------------------------------------------------------------------
// SETTINGS AND SMALL HELPERS
// ---------------------------------------------------------------------------
const ART_FOLDER = path.join(process.cwd(), "assets", "mbti");
const TIMEOUT_MS = 30 * 60 * 1000; // forget unfinished tests after 30 minutes
const INTRO_COLOR = 0xf8bbd0; // soft pink

// tests: player's user ID -> { quiz, timer }
export const tests = new Map();

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// The cat's picture, or null if it hasn't been drawn yet.
function picture(type) {
  const name = `${type.toLowerCase()}.png`;
  const file = path.join(ART_FOLDER, name);
  return fs.existsSync(file) ? new AttachmentBuilder(file, { name }) : null;
}

// Remember a test, and restart its 30 minute timer.
function save(userId, quiz) {
  const old = tests.get(userId);
  if (old) clearTimeout(old.timer);
  const timer = setTimeout(() => tests.delete(userId), TIMEOUT_MS);
  if (timer.unref) timer.unref(); // don't keep the bot (or Mocha) running just for this
  tests.set(userId, { quiz, timer });
}

function forget(userId) {
  const old = tests.get(userId);
  if (old) clearTimeout(old.timer);
  tests.delete(userId);
}

// ---------------------------------------------------------------------------
// THE SCREENS
// Each one returns what to send: { embeds, components, files }
// ---------------------------------------------------------------------------

// Screen 1: the welcome card.
function introScreen() {
  const embed = new EmbedBuilder()
    .setColor(INTRO_COLOR)
    .setTitle("🐾 Which Cat Are You? 🐾")
    .setDescription(
      [
        "₍^. .^₎⟆  *a wild personality test appears!*",
        "",
        "Answer **16 quick questions** about your cat life,",
        "and find out which of **16 cats** matches your vibe.",
        "",
        "🐈 Social Butterfly **or** Cozy Loner",
        "🔭 Practical Paws **or** Dreamy Whiskers",
        "💭 Clever Claws **or** Soft Heart",
        "🧶 Tidy Tail **or** Free Spirit",
        "",
        "There are no wrong answers, just go with your gut! (=^･ω･^=)",
      ].join("\n")
    )
    .setFooter({ text: "Only you can see this test 🤫" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("mbti:start").setLabel("Let's go!").setEmoji("🐾").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("mbti:quit").setLabel("Maybe later").setEmoji("💤").setStyle(ButtonStyle.Secondary)
  );

  return { embeds: [embed], components: [row], files: [] };
}

// Screen 2: one question. `cheer` is a cute line about the last answer.
function questionScreen(quiz, cheer) {
  const index = currentIndex(quiz);
  const question = QUESTIONS[index];
  const axis = AXES[question.axis];

  const embed = new EmbedBuilder()
    .setColor(INTRO_COLOR)
    .setAuthor({ name: `${axis.emoji} ${axis.leftName} or ${axis.rightName}?` })
    .setTitle(`Question ${index + 1} of ${QUESTIONS.length}`)
    .setDescription(
      [
        `## ${question.text}`,
        "",
        `${question.answers[0].emoji} **A.** ${question.answers[0].label}`,
        `${question.answers[1].emoji} **B.** ${question.answers[1].label}`,
        "",
        `${question.kaomoji}`,
      ].join("\n")
    )
    .addFields({ name: "Progress", value: progressBar(index) })
    .setFooter({ text: cheer || "Pick the one that feels most like you!" });

  // The question number is in every custom ID, so a click on an old question
  // (or a double click) can be spotted and ignored.
  const answers = new ActionRowBuilder().addComponents(
    ...question.answers.map((choice, i) =>
      new ButtonBuilder()
        .setCustomId(`mbti:answer:${index}:${i}`)
        .setLabel(`${i === 0 ? "A" : "B"}. ${choice.label}`.slice(0, 80))
        .setEmoji(choice.emoji)
        .setStyle(i === 0 ? ButtonStyle.Primary : ButtonStyle.Success)
    )
  );

  const extras = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`mbti:back:${index}`)
      .setLabel("Go back")
      .setEmoji("⬅️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(index === 0),
    new ButtonBuilder().setCustomId("mbti:quit").setLabel("Quit").setEmoji("🚪").setStyle(ButtonStyle.Secondary)
  );

  return { embeds: [embed], components: [answers, extras], files: [], attachments: [] };
}

// Screen 3: the result card, with the cat's picture.
// `forChannel` is the shared copy: it names the player and has no buttons.
export function resultScreen(type, bars, { forChannel = false, userId } = {}) {
  const cat = CATS[type];
  const art = picture(type);

  const stats = bars
    .map((bar) => `\`${bar.left}\` ${meter(bar.leftPercent)} \`${bar.right}\`  ${bar.leftPercent >= 50 ? bar.leftName : bar.rightName}`)
    .join("\n");

  const embed = new EmbedBuilder()
    .setColor(cat.color)
    .setAuthor({ name: forChannel ? "🐾 Cat personality test results 🐾" : "🎉 The results are in! 🎉" })
    .setTitle(`${cat.emoji}  ${type}: ${cat.name}  ${cat.emoji}`)
    .setDescription(
      [
        forChannel && userId ? `<@${userId}> is…` : "You are…",
        `# ${cat.kaomoji}`,
        cat.blurb,
      ].join("\n")
    )
    .addFields(
      { name: "✨ Cat traits", value: cat.traits.map((t) => `• ${t}`).join("\n"), inline: true },
      { name: "📊 Your whisker stats", value: stats || "—" }
    )
    .setFooter({ text: "Just for fun! This isn't a real personality diagnosis 💕" });

  if (art) embed.setImage(`attachment://${art.name}`);

  const components = [];
  if (!forChannel) {
    // The type and the meters ride along in the button, so sharing still works
    // after the test is removed from memory (or the bot restarts).
    const packed = bars.map((bar) => bar.leftPercent).join("-");
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`mbti:share:${type}:${packed}`)
          .setLabel("Show off my cat")
          .setEmoji("📣")
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId("mbti:start").setLabel("Retake").setEmoji("🔄").setStyle(ButtonStyle.Secondary)
      )
    );
  }

  return { embeds: [embed], components, files: art ? [art] : [] };
}

// Shown when a button belongs to a test that isn't running anymore.
const notRunning = {
  content: "(=ΦωΦ=)? That test isn't running anymore (the bot may have restarted). Type `/mbti` to start a new one!",
  ephemeral: true,
};

// ---------------------------------------------------------------------------
// BUTTON HANDLERS
// ---------------------------------------------------------------------------

async function start(interaction) {
  const quiz = createQuiz();
  save(interaction.user.id, quiz);
  await interaction.update(questionScreen(quiz, "Here we go! ฅ^•ﻌ•^ฅ"));
}

async function pickAnswer(interaction, questionIndex, choice) {
  const entry = tests.get(interaction.user.id);
  if (!entry) return interaction.reply(notRunning);

  const { quiz } = entry;
  // An old or double-clicked button: acknowledge it and do nothing.
  if (questionIndex !== currentIndex(quiz) || !answer(quiz, choice)) {
    return interaction.deferUpdate();
  }

  if (isDone(quiz)) {
    const { type, bars } = result(quiz);
    forget(interaction.user.id);
    return interaction.update(resultScreen(type, bars));
  }

  save(interaction.user.id, quiz);
  await interaction.update(questionScreen(quiz, pick(CHEERS)));
}

async function back(interaction, questionIndex) {
  const entry = tests.get(interaction.user.id);
  if (!entry) return interaction.reply(notRunning);

  const { quiz } = entry;
  if (questionIndex !== currentIndex(quiz) || !goBack(quiz)) return interaction.deferUpdate();

  save(interaction.user.id, quiz);
  await interaction.update(questionScreen(quiz, "Rewinding the yarn… 🧶"));
}

async function quit(interaction) {
  forget(interaction.user.id);
  await interaction.update({
    content: "( =ω= )..zzZ  No worries! Type `/mbti` whenever you want to find your cat.",
    embeds: [],
    components: [],
    files: [],
    attachments: [],
  });
}

async function share(interaction, type, packed) {
  if (!CATS[type]) return interaction.deferUpdate();
  const percents = (packed || "").split("-").map(Number);
  const bars = Object.values(AXES).map((axis, i) => ({
    ...axis,
    leftPercent: Number.isFinite(percents[i]) ? percents[i] : 50,
  }));
  // A reply to a button on a private message can still be public.
  await interaction.reply(resultScreen(type, bars, { forChannel: true, userId: interaction.user.id }));
}

// ---------------------------------------------------------------------------
// THE EVENT
// ---------------------------------------------------------------------------
const event = {
  name: "interactionCreate",
  async execute(interaction) {
    try {
      // /mbti: show the welcome card privately. Starting over throws away any old test.
      if (interaction.isChatInputCommand() && interaction.commandName === "mbti") {
        forget(interaction.user.id);
        await interaction.reply({ ...introScreen(), ephemeral: true });
        return;
      }

      // Buttons: "mbti:start", "mbti:answer:<question>:<0 or 1>", "mbti:back:<question>",
      // "mbti:quit", and "mbti:share:<TYPE>:<meters>".
      if (interaction.isButton() && interaction.customId.startsWith("mbti:")) {
        const [, action, a, b] = interaction.customId.split(":");
        if (action === "start") await start(interaction);
        if (action === "answer") await pickAnswer(interaction, Number(a), Number(b));
        if (action === "back") await back(interaction, Number(a));
        if (action === "quit") await quit(interaction);
        if (action === "share") await share(interaction, a, b);
      }
    } catch (error) {
      console.error("MBTI error:", error);
    }
  },
};

export default event;
