/*
  TEXAS HOLD'EM: THE DISCORD SIDE

  This file:
    1. Notices /holdem and opens a table in the channel
    2. Handles Join, Leave and Start while people sit down (buying in takes dubloons)
    3. Handles Fold, Check/Call, Raise and All in during a hand, plus My cards
       (which shows your two secret cards only to you)
    4. Handles Next hand, Cash out and Close table between hands, and turns
       chips back into dubloons
  The rules live in src/games/holdem.js. Dubloons live in src/economy/bank.js.
*/
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import {
  MAX_PLAYERS,
  MIN_BUYIN,
  MIN_PLAYERS,
  act,
  bestHand,
  canStart,
  cashOutAll,
  createTable,
  currentPlayer,
  dealerIndex,
  findPlayer,
  inHand,
  join,
  leave,
  potSize,
  raiseLimits,
  showCards,
  startHand,
  timeOut,
  toCall,
} from "../games/holdem";
import { dubloonText, getDubloons, payDubloons, spend } from "../economy/bank";

// The /holdem command as Discord shows it. ready.js registers it.
export const holdemCommand = new SlashCommandBuilder()
  .setName("holdem")
  .setDescription("Open a Texas Hold'em table where 2 to 8 players bet dubloons against each other")
  .addIntegerOption((option) =>
    option
      .setName("buyin")
      .setDescription(`How many dubloons each player brings to the table (at least ${MIN_BUYIN})`)
      .setRequired(true)
      .setMinValue(MIN_BUYIN)
  );

// One table per channel, keyed by channel ID.
const tables = new Map();

// How long a player has to act before the bot checks or folds for them.
const TURN_MS = 60 * 1000;
// How long a table can sit with nobody starting a hand before it closes and pays everyone back.
const IDLE_MS = 5 * 60 * 1000;

const quiet = { allowedMentions: { parse: [] } };
const mention = (userId) => `<@${userId}>`;
const chips = (n) => `${n} chip${n === 1 ? "" : "s"}`;

// ---------------------------------------------------------------------------
// What the table message says
// ---------------------------------------------------------------------------

function seatLine(table, player, index) {
  const tags = [];
  if (index === dealerIndex(table) && table.stage !== "lobby") tags.push("🔘 dealer");
  if (player.id === table.hostId) tags.push("host");
  let status = chips(player.stack);
  if (inHand(table)) {
    if (player.folded) status = `~~${status}~~ folded`;
    else if (player.allIn) status += " · **all in**";
    if (player.bet > 0) status += ` · bet ${player.bet}`;
  }
  const arrow = currentPlayer(table) === player ? "👉 " : "";
  return `${arrow}${mention(player.id)}: ${status}${tags.length ? ` (${tags.join(", ")})` : ""}`;
}

function resultLines(table) {
  const { results } = table;
  const lines = [];
  if (results.showdown) {
    for (const p of table.players.filter((p) => !p.folded)) {
      lines.push(`${mention(p.id)} shows ${showCards(p.hole)}: ${results.hands[p.id]}`);
    }
    lines.push("");
  }
  results.pots.forEach((pot, i) => {
    const potName = results.pots.length > 1 ? (i === 0 ? "Main pot" : `Side pot ${i}`) : "The pot";
    const who = pot.winners.map(mention).join(" and ");
    const how = pot.hand ? ` with ${pot.hand}` : pot.winners.length === 1 && !results.showdown ? " (everyone else folded)" : "";
    const split = pot.winners.length > 1 ? " split between " : " goes to ";
    lines.push(`🏆 ${potName} of ${chips(pot.amount)}${split}${who}${how}.`);
  });
  return lines;
}

function tableText(table, note = "") {
  const head = `♠️ **Texas Hold'em** · buy-in ${dubloonText(table.buyIn)} · blinds ${table.small}/${table.big}`;
  const lines = [table.hand > 0 ? `${head} · hand ${table.hand}` : head];

  if (table.stage === "closed") {
    lines.push("", "This table is closed. Everyone's chips went back to them as dubloons.");
    if (note) lines.push(note);
    return lines.join("\n");
  }

  if (inHand(table) || table.stage === "done") {
    const hidden = Array(5 - table.board.length).fill("`??`");
    lines.push("", `**Board:** ${[showCards(table.board), ...hidden].filter(Boolean).join(" ")}`);
    if (inHand(table)) lines.push(`**Pot:** ${chips(potSize(table))}`);
  }

  lines.push("", ...table.players.map((p, i) => seatLine(table, p, i)));

  if (table.stage === "lobby") {
    lines.push(
      "",
      `Press **Join** to buy in for ${dubloonText(table.buyIn)} (${MIN_PLAYERS} to ${MAX_PLAYERS} players).`,
      `The host presses **Start** when everyone's in.`
    );
  } else if (inHand(table)) {
    const p = currentPlayer(table);
    const owe = toCall(table, p);
    lines.push("", `👉 ${mention(p.id)}'s turn${owe > 0 ? `: ${chips(owe)} to call` : ""}.`);
    lines.push("-# Press **My cards** to see your two cards. You have 60 seconds per turn.");
  } else if (table.stage === "done") {
    // Work out the results once, so they stay the same when people cash out afterwards.
    if (table.resultsFor !== table.hand) {
      table.resultsFor = table.hand;
      table.resultText = resultLines(table);
    }
    lines.push("", ...table.resultText);
    lines.push("", "**Next hand** deals again. New players can **Join** now. **Cash out** turns your chips back into dubloons.");
  }
  if (note) lines.push("", note);
  return lines.join("\n");
}

function button(id, label, style = ButtonStyle.Secondary, disabled = false) {
  return new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
}

function buttons(table) {
  if (table.stage === "closed") return [];
  if (table.stage === "lobby") {
    return [
      new ActionRowBuilder().addComponents(
        button("holdem:join", `Join (${table.buyIn})`, ButtonStyle.Success),
        button("holdem:leave", "Leave"),
        button("holdem:start", "Start", ButtonStyle.Primary, !canStart(table))
      ),
    ];
  }
  if (table.stage === "done") {
    return [
      new ActionRowBuilder().addComponents(
        button("holdem:next", "Next hand", ButtonStyle.Primary, !canStart(table)),
        button("holdem:join", `Join (${table.buyIn})`, ButtonStyle.Success, table.players.length >= MAX_PLAYERS),
        button("holdem:cashout", "Cash out"),
        button("holdem:close", "Close table", ButtonStyle.Danger)
      ),
    ];
  }

  // A hand is being played. The labels fit the player whose turn it is.
  const p = currentPlayer(table);
  const owe = toCall(table, p);
  const { min, max } = raiseLimits(table, p);
  const canRaise = max > table.currentBet && min < max;
  const s = table.step; // old buttons carry an old step and are turned away
  const word = table.currentBet === 0 ? "Bet" : "Raise to";
  return [
    new ActionRowBuilder().addComponents(
      button(`holdem:fold:${s}`, "Fold", ButtonStyle.Danger),
      button(`holdem:call:${s}`, owe > 0 ? `Call ${owe}` : "Check", ButtonStyle.Primary),
      button(`holdem:raise:${s}:${min}`, `${word} ${min}`, ButtonStyle.Secondary, !canRaise),
      button(`holdem:custom:${s}`, `${table.currentBet === 0 ? "Bet" : "Raise"}…`, ButtonStyle.Secondary, !canRaise),
      button(`holdem:allin:${s}`, `All in (${max})`, ButtonStyle.Success)
    ),
    new ActionRowBuilder().addComponents(button("holdem:cards", "My cards 🂠")),
  ];
}

// ---------------------------------------------------------------------------
// Keeping the message and timers up to date
// ---------------------------------------------------------------------------

async function refresh(table, note = "") {
  table.lastNote = note;
  try {
    await table.message.edit({ content: tableText(table, note), components: buttons(table), ...quiet });
  } catch (error) {
    console.error("Hold'em: could not update the table message:", error.message);
  }
  scheduleTimers(table);
}

function clearTimers(table) {
  clearTimeout(table.turnTimer);
  clearTimeout(table.idleTimer);
}

// Restart the turn timer (during a hand) or the idle timer (in the lobby or between hands).
function scheduleTimers(table) {
  clearTimers(table);
  if (table.stage === "closed") return;
  if (inHand(table)) {
    const step = table.step;
    table.turnTimer = setTimeout(async () => {
      if (table.step !== step || !inHand(table)) return;
      const timed = timeOut(table);
      const what = timed.action === "fold" ? "folded" : "checked";
      await refresh(table, `⏰ ${mention(timed.id)} ran out of time and ${what}.`);
    }, TURN_MS);
  } else {
    table.idleTimer = setTimeout(async () => {
      if (inHand(table) || table.stage === "closed") return;
      await closeTable(table, "⏰ Nobody started a hand for 5 minutes, so the table closed.");
    }, IDLE_MS);
  }
}

// Pay everyone their chips back as dubloons and close the table.
async function closeTable(table, note) {
  clearTimers(table);
  const paid = cashOutAll(table);
  for (const { id, chips: amount } of paid) {
    if (amount > 0) payDubloons(id, amount, table.serverId);
  }
  tables.delete(table.channelId);
  const summary = paid.map(({ id, chips: amount }) => `${mention(id)} got ${dubloonText(amount)}`).join(", ");
  await refresh(table, [note, summary].filter(Boolean).join("\n"));
}

// ---------------------------------------------------------------------------
// Slash command and buttons
// ---------------------------------------------------------------------------

async function openTable(interaction) {
  const existing = tables.get(interaction.channelId);
  if (existing) {
    await interaction.reply({
      content: `There's already a Hold'em table in this channel: ${existing.message.url}`,
      ephemeral: true,
    });
    return;
  }

  const buyIn = interaction.options.getInteger("buyin");
  const userId = interaction.user.id;
  if (!spend(userId, buyIn, interaction.guildId)) {
    await interaction.reply({
      content: `The buy-in is ${dubloonText(buyIn)}, and you only have ${dubloonText(getDubloons(userId))}. Play games and use \`/convert\` to get more.`,
      ephemeral: true,
    });
    return;
  }

  const table = createTable(userId, buyIn);
  join(table, userId);
  table.channelId = interaction.channelId;
  table.serverId = interaction.guildId;
  tables.set(interaction.channelId, table);

  await interaction.reply({ content: tableText(table), components: buttons(table), ...quiet });
  table.message = await interaction.fetchReply();
  scheduleTimers(table);
}

async function sayPrivately(interaction, content) {
  await interaction.reply({ content, ephemeral: true });
}

async function dealNext(interaction, table) {
  const { ok, busted } = startHand(table);
  const out = busted.length ? `💸 ${busted.map(mention).join(", ")} ran out of chips and left the table.` : "";
  if (!ok) {
    await interaction.deferUpdate();
    await closeTable(table, [out, "Not enough players with chips left, so the table closed."].filter(Boolean).join("\n"));
    return;
  }
  await interaction.update({ content: tableText(table, out), components: buttons(table), ...quiet });
  scheduleTimers(table);
}

async function handleLobbyOrBreak(interaction, table, action) {
  const userId = interaction.user.id;
  const seated = findPlayer(table, userId);

  if (action === "join") {
    if (table.stage !== "lobby" && table.stage !== "done") return sayPrivately(interaction, "Wait for this hand to end, then join.");
    if (seated) return sayPrivately(interaction, "You're already at the table.");
    const answer = join(table, userId);
    if (answer === "full") return sayPrivately(interaction, `The table is full (${MAX_PLAYERS} players).`);
    if (!spend(userId, table.buyIn, interaction.guildId)) {
      leave(table, userId);
      return sayPrivately(
        interaction,
        `The buy-in is ${dubloonText(table.buyIn)}, and you only have ${dubloonText(getDubloons(userId))}.`
      );
    }
  } else if (action === "leave" || action === "cashout") {
    if (!seated) return sayPrivately(interaction, "You're not at this table.");
    const back = leave(table, userId);
    if (back === null) return sayPrivately(interaction, "You can cash out once this hand is over.");
    if (back > 0) payDubloons(userId, back, interaction.guildId);
    if (table.players.length === 0) {
      await interaction.deferUpdate();
      await closeTable(table, `${mention(userId)} cashed out ${dubloonText(back)}.`);
      return;
    }
    await interaction.update({ content: tableText(table, `${mention(userId)} cashed out ${dubloonText(back)}.`), components: buttons(table), ...quiet });
    scheduleTimers(table);
    return;
  } else if (action === "start" || action === "next") {
    if (!seated) return sayPrivately(interaction, "Only players at the table can deal.");
    if (action === "start" && userId !== table.hostId) return sayPrivately(interaction, "Only the host can start the game.");
    if (!canStart(table)) return sayPrivately(interaction, `You need at least ${MIN_PLAYERS} players with chips.`);
    await dealNext(interaction, table);
    return;
  } else if (action === "close") {
    if (userId !== table.hostId) return sayPrivately(interaction, "Only the host can close the table.");
    await interaction.deferUpdate();
    await closeTable(table, `${mention(userId)} closed the table.`);
    return;
  }

  await interaction.update({ content: tableText(table), components: buttons(table), ...quiet });
  scheduleTimers(table);
}

async function showMyCards(interaction, table) {
  const player = findPlayer(table, interaction.user.id);
  if (!player || player.hole.length === 0) return sayPrivately(interaction, "You don't have cards in this hand.");
  const lines = [`Your cards: ${showCards(player.hole)}`];
  if (table.board.length >= 3) lines.push(`Best hand right now: **${bestHand([...player.hole, ...table.board]).name}**`);
  if (player.folded) lines.push("-# You folded this hand.");
  return sayPrivately(interaction, lines.join("\n"));
}

// Fold, Check/Call, Raise, All in. "step" makes sure the button is from the latest message.
async function handleTurn(interaction, table, action, step, amount) {
  if (!inHand(table)) return sayPrivately(interaction, "No hand is being played right now.");
  if (Number(step) !== table.step) return sayPrivately(interaction, "Those buttons are old. Use the ones on the table now.");
  const player = currentPlayer(table);
  if (player.id !== interaction.user.id) {
    const seated = findPlayer(table, interaction.user.id);
    return sayPrivately(interaction, seated ? `It's ${mention(player.id)}'s turn.` : "You're not in this hand.");
  }

  if (action === "custom") {
    const { min, max } = raiseLimits(table, player);
    const modal = new ModalBuilder()
      .setCustomId(`holdem:raisemodal:${table.step}`)
      .setTitle(table.currentBet === 0 ? "Bet" : "Raise")
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId("amount")
            .setLabel(`Total bet, from ${min} to ${max}`)
            .setStyle(TextInputStyle.Short)
            .setPlaceholder(String(min))
            .setRequired(true)
        )
      );
    await interaction.showModal(modal);
    return;
  }

  const kind = action === "call" ? (toCall(table, player) > 0 ? "call" : "check") : action;
  const owe = toCall(table, player);
  const wasBet = table.currentBet === 0;
  const result = act(table, player.id, kind, amount);
  if (!result.ok) return sayPrivately(interaction, result.error);

  const did = {
    fold: "folded",
    check: "checked",
    call: `called ${owe}`,
    raise: `${wasBet ? "bet" : "raised to"} ${amount}`,
    allin: "went all in",
  }[kind];
  await interaction.update({ content: tableText(table, `${mention(player.id)} ${did}.`), components: buttons(table), ...quiet });
  scheduleTimers(table);
}

async function handleButton(interaction) {
  const [, action, step, amount] = interaction.customId.split(":");
  const table = tables.get(interaction.channelId);
  if (!table || table.message?.id !== interaction.message.id) {
    await sayPrivately(interaction, "That table is closed. Open a new one with /holdem.");
    return;
  }
  if (action === "cards") return showMyCards(interaction, table);
  if (["fold", "call", "raise", "custom", "allin"].includes(action)) {
    return handleTurn(interaction, table, action, step, Number(amount));
  }
  return handleLobbyOrBreak(interaction, table, action);
}

// Someone typed an amount into the Raise box.
async function handleRaiseModal(interaction) {
  const [, , step] = interaction.customId.split(":");
  const table = tables.get(interaction.channelId);
  if (!table || !inHand(table) || Number(step) !== table.step) {
    await sayPrivately(interaction, "Too late, the table has moved on.");
    return;
  }
  const player = currentPlayer(table);
  if (player.id !== interaction.user.id) return sayPrivately(interaction, "It's not your turn anymore.");

  const amount = Number(interaction.fields.getTextInputValue("amount").replace(/[^0-9]/g, ""));
  const { max } = raiseLimits(table, player);
  const kind = amount >= max ? "allin" : "raise";
  const wasBet = table.currentBet === 0;
  const result = act(table, player.id, kind, amount);
  if (!result.ok) return sayPrivately(interaction, result.error);

  const did = kind === "allin" ? "went all in" : `${wasBet ? "bet" : "raised to"} ${amount}`;
  await interaction.deferUpdate();
  await refresh(table, `${mention(player.id)} ${did}.`);
}

const event = {
  name: "interactionCreate",
  async execute(interaction) {
    try {
      if (interaction.isChatInputCommand() && interaction.commandName === "holdem") {
        await openTable(interaction);
      } else if (interaction.isButton() && interaction.customId.startsWith("holdem:")) {
        await handleButton(interaction);
      } else if (interaction.isModalSubmit() && interaction.customId.startsWith("holdem:raisemodal:")) {
        await handleRaiseModal(interaction);
      }
    } catch (error) {
      console.error("Hold'em error:", error);
    }
  },
};

export default event;
