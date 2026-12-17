/*
  HORSE RACE: THE DISCORD SIDE

  This file:
    1. Notices when someone types /horserace and posts the odds board with bet buttons
    2. Takes 10 dubloons from a player each time they click a horse's button
    3. When betting closes, edits the same message over and over with a new
       picture each time, so the horses look like they're galloping
    4. Shows the winner and pays out everyone who bet on it
    5. Saves the bets after every click, and gives them back if the race
       message is deleted. If the bot restarts mid-race,
       src/events/horseraceRefund.js gives them back instead.
  The rules (odds, bets, who wins) live in src/games/horserace.js.
  Bets are dubloons, saved by src/economy/bank.js.
  The picture is drawn in src/games/horseracePicture.js.
*/

import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import {
  BET_SECONDS,
  BET_SIZE,
  HORSES,
  STEP_SECONDS,
  betTotals,
  createGame,
  finishers,
  getCoins,
  leader,
  moveHorses,
  payOut,
  pickWinner,
  placeBet,
  refundBets,
} from "../games/horserace";
import { forgetRace, saveRace } from "../games/horseraceSave";
import { drawRace } from "../games/horseracePicture";
import { dubloonWallets } from "../economy/bank";

// Every race running right now, keyed by channel ID, so each channel
// can only have one race at a time.
const games = new Map();

// Everyone's dubloons. This acts like a Map (wallets.get / wallets.set), but
// it reads and saves the same dubloons as slots, poker and /leaderboard.
const wallets = dubloonWallets();

// ---------------------------------------------------------------------------
// SMALL HELPERS
// ---------------------------------------------------------------------------

// Discord turns <@123456> into a clickable @name.
const mention = (userId) => `<@${userId}>`;

// What the bot says when a race is called off and the bets go back.
export const REFUND_TEXT = "The horse race was interrupted, your bets were refunded.";

// One line per player, like "@Ana got 30 dubloons back (now has 100)."
export function refundLines(refunds) {
  return refunds
    .map((r) => `${mention(r.userId)} got ${r.refunded} dubloons back (now has ${r.coins}).`)
    .join("\n");
}

// setTimeout counts in milliseconds. 1 second = 1000 milliseconds.
const toMs = (seconds) => seconds * 1000;

/*
  Turn the race into a picture Discord can show. "files" sends the new
  picture, and "attachments: []" removes the old one, so the message only
  ever has one picture.
*/
function racePicture(game, winner = null) {
  const png = drawRace(game, game.frame || 0, winner);
  const file = new AttachmentBuilder(png, { name: "horse-race.png" });
  return { files: [file], attachments: [] };
}

// One button per horse, plus a button to check your dubloons.
// The custom ID "horse:2" tells us which horse was clicked.
function betButtons() {
  const horseRow = new ActionRowBuilder();
  HORSES.forEach((horse, i) => {
    horseRow.addComponents(
      new ButtonBuilder()
        .setCustomId(`horse:${i}`)
        .setLabel(`${horse.name} (${horse.odds}x)`)
        .setEmoji(horse.button)
        .setStyle(ButtonStyle.Secondary)
    );
  });
  const coinsRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("horse:coins").setLabel("My dubloons").setEmoji("🪙").setStyle(ButtonStyle.Primary)
  );
  return [horseRow, coinsRow]; // Discord wants a list of rows
}

// The odds board shown while people are betting.
function bettingText(game) {
  const totals = betTotals(game);
  const lines = HORSES.map(
    (horse, i) => `${horse.button} **${horse.name}**: pays ${horse.odds}x, ${totals[i]} dubloons bet`
  );
  return (
    `🏇 **Horse Race!** Betting closes in ${BET_SECONDS} seconds.\n` +
    `Click a horse to bet ${BET_SIZE} dubloons on it. Click again to bet more.\n\n` +
    lines.join("\n")
  );
}

// A private note for one player: their bets and how many dubloons they have left.
function slipText(game, userId) {
  const slip = game.bets[userId] || [];
  const bets = HORSES.map((horse, i) => (slip[i] ? `${slip[i]} on ${horse.name}` : null)).filter(Boolean);
  const betLine = bets.length ? `Your bets: ${bets.join(", ")}.` : "You haven't bet yet.";
  return `${betLine} You have **${getCoins(wallets, userId)}** dubloons left.`;
}

/*
  The race can't go on (its message was deleted), so give every bet back
  and tell the channel. Without this, those dubloons were just gone.
*/
async function cancelRace(channelId, message, game) {
  games.delete(channelId);
  forgetRace(channelId);
  const refunds = refundBets(game.bets, dubloonWallets(game.serverId));
  if (refunds.length === 0) return;
  try {
    await message.channel.send(`🏇 ${REFUND_TEXT}\n${refundLines(refunds)}`);
  } catch {
    // We can't post in the channel either. The dubloons are back anyway.
  }
}

// ---------------------------------------------------------------------------
// THE RACE
// ---------------------------------------------------------------------------

/*
  Move the horses one step, redraw the picture, and wait for the next step.
  runStep calling itself (after a short wait) is what makes the race keep going.
*/
async function runStep(channelId, message, game) {
  // Safety check: stop if this race was removed while we were waiting.
  if (games.get(channelId) !== game) return;

  const oldLeader = leader(game);
  moveHorses(game);
  game.frame = (game.frame || 0) + 1;

  // Nobody has crossed the finish line yet: redraw and go again.
  if (finishers(game).length === 0) {
    const front = HORSES[leader(game)].name;
    const call = leader(game) !== oldLeader ? `**${front}** takes the lead!` : `**${front}** is out in front.`;
    try {
      await message.edit({ content: `🏇 And they're off! ${call}`, ...racePicture(game) });
    } catch {
      // The message was deleted, so there's nothing to show the race on.
      await cancelRace(channelId, message, game);
      return;
    }
    setTimeout(() => runStep(channelId, message, game), toMs(STEP_SECONDS));
    return;
  }

  // Someone crossed the line! Pick the winner and pay out.
  games.delete(channelId);
  const photoFinish = finishers(game).length > 1;
  const winner = pickWinner(game);
  const results = payOut(game, wallets, winner);
  // The race is over and paid, so it no longer needs a refund after a restart.
  forgetRace(channelId);

  let text = `🏆 **${HORSES[winner].button} ${HORSES[winner].name} wins!**`;
  if (photoFinish) text += " (photo finish!)";
  text += ` Bets on it pay ${HORSES[winner].odds}x.\n\n`;

  if (results.length === 0) {
    text += "Nobody bet on this race.";
  } else {
    // Biggest winners first. .sort() puts the list in order.
    results.sort((a, b) => b.won - a.won);
    text += results
      .map((r) => {
        const result = r.won > 0 ? `won **${r.won}**` : "lost it all";
        return `${mention(r.userId)} bet ${r.bet}, ${result}. Now has ${r.coins} dubloons.`;
      })
      .join("\n");
  }

  try {
    await message.edit({ content: text, ...racePicture(game, winner) });
  } catch {
    // The message was deleted. Nothing more to do.
  }
}

// Called when betting time is up. Takes the buttons away and starts racing.
async function startRace(channelId, message, game) {
  if (games.get(channelId) !== game) return;
  try {
    // components: [] removes the buttons so nobody can bet anymore.
    await message.edit({ content: "🏇 **Betting is closed!** The horses are in the gate...", components: [] });
  } catch {
    await cancelRace(channelId, message, game);
    return;
  }
  setTimeout(() => runStep(channelId, message, game), toMs(STEP_SECONDS));
}

// ---------------------------------------------------------------------------
// WHAT HAPPENS WHEN SOMEONE TYPES /horserace OR CLICKS A BUTTON
// ---------------------------------------------------------------------------

async function startGame(interaction) {
  // Only one race per channel at a time.
  if (games.has(interaction.channelId)) {
    await interaction.reply({
      content: "A horse race is already running in this channel.",
      ephemeral: true, // only the person who typed the command sees this
    });
    return;
  }

  const game = createGame();
  // Remember the server, so refunds go to this server's /leaderboard too.
  game.serverId = interaction.guildId;
  games.set(interaction.channelId, game);

  // The "..." copies the picture's files into this message.
  await interaction.reply({ content: bettingText(game), components: betButtons(), ...racePicture(game) });

  // Remember the race message so we can edit it, and so clicks on
  // an old race message don't count for this one.
  const message = await interaction.fetchReply();
  game.messageId = message.id;

  setTimeout(() => startRace(interaction.channelId, message, game), toMs(BET_SECONDS));
}

async function handleButton(interaction) {
  const game = games.get(interaction.channelId);
  if (!game || game.messageId !== interaction.message.id) {
    await interaction.reply({ content: "That race is over. Start a new one with /horserace.", ephemeral: true });
    return;
  }

  // "My dubloons" just shows the player their own bets and dubloons, privately.
  if (interaction.customId === "horse:coins") {
    await interaction.reply({ content: slipText(game, interaction.user.id), ephemeral: true });
    return;
  }

  // "horse:2" -> split at ":" -> ["horse", "2"] -> take "2" -> turn it into the number 2
  const horse = Number(interaction.customId.split(":")[1]);
  // Passing the server ID puts the bettor on this server's /leaderboard.
  const status = placeBet(game, dubloonWallets(interaction.guildId), interaction.user.id, horse);
  if (status === "closed") {
    await interaction.reply({ content: "Too late, the race already started!", ephemeral: true });
    return;
  }
  if (status === "invalid") {
    await interaction.reply({ content: "That horse isn't in this race.", ephemeral: true });
    return;
  }
  if (status === "broke") {
    await interaction.reply({
      content: `You need ${BET_SIZE} dubloons to bet. Play games and use \`/convert\` to get more.`,
      ephemeral: true,
    });
    return;
  }

  // Save the bets to a file, so they can be refunded if the bot restarts mid-race.
  saveRace(interaction.channelId, interaction.guildId, game.bets);

  // update() redraws the odds board with the new totals.
  // followUp() then sends a private note that only the clicker sees.
  await interaction.update({ content: bettingText(game), components: betButtons() });
  await interaction.followUp({
    content: `You bet ${BET_SIZE} on **${HORSES[horse].name}**. ${slipText(game, interaction.user.id)}`,
    ephemeral: true,
  });
}

/*
  Every file in src/events/ is loaded automatically when the bot starts.
  "interactionCreate" fires for every slash command and every button click,
  so the first job is to ignore anything that isn't part of the horse race.
*/
const event = {
  name: "interactionCreate",
  async execute(interaction) {
    try {
      if (interaction.isChatInputCommand() && interaction.commandName === "horserace") {
        await startGame(interaction);
      } else if (interaction.isButton() && interaction.customId.startsWith("horse:")) {
        await handleButton(interaction);
      }
    } catch (error) {
      console.error("Horse race error:", error);
    }
  },
};

export default event;
