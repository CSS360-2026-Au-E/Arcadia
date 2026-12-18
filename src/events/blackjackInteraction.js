/*
  BLACKJACK: THE DISCORD SIDE
    1. Notices /blackjack, takes the bet in dubloons, and deals the cards
    2. Handles the Hit, Stand, Double Down, Split and Insurance buttons
    3. Pays out when the hand is over
  The rules live in src/games/blackjack.js. Dubloons live in src/economy/bank.js.
*/
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, SlashCommandBuilder } from "discord.js";
import {
  MIN_BET,
  OUTCOME_NAMES,
  canDouble,
  canHit,
  canInsure,
  canSplit,
  createGame,
  dealerHasBlackjack,
  declineInsurance,
  doubleCost,
  doubleDown,
  handValue,
  hit,
  insuranceCost,
  insuranceReturn,
  isBust,
  isNatural,
  isOver,
  payout,
  showCard,
  showHand,
  split,
  splitCost,
  stand,
  standAll,
  takeInsurance,
  totalBet,
  valueText,
} from "../games/blackjack";
import { dubloonText, getDubloons, payDubloons, spend } from "../economy/bank";

// The /blackjack command as Discord shows it. ready.js registers it.
export const blackjackCommand = new SlashCommandBuilder()
  .setName("blackjack")
  .setDescription("Bet dubloons on a hand of blackjack against the dealer")
  .addIntegerOption((option) =>
    option
      .setName("bet")
      .setDescription(`How many dubloons to bet (at least ${MIN_BET})`)
      .setRequired(true)
      .setMinValue(MIN_BET)
  );

// Every hand being played right now, keyed by the hand's message ID.
const games = new Map();

// If nobody clicks for this long, the bot stands for them so their bet isn't stuck.
const TIMEOUT_MS = 3 * 60 * 1000;

const quiet = { allowedMentions: { parse: [] } };
const mention = (userId) => `<@${userId}>`;

function button(id, label, style, disabled = false) {
  return new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
}

// The buttons that fit where the hand is: insurance, your turn, or the hand is over.
function buttons(game) {
  const balance = getDubloons(game.playerId);

  if (isOver(game)) {
    return [
      new ActionRowBuilder().addComponents(
        button(`blackjack:again:${game.bet}`, `Play again (${game.bet})`, ButtonStyle.Primary, balance < game.bet),
        button(`blackjack:quit:${game.playerId}`, "Quit", ButtonStyle.Danger)
      ),
    ];
  }

  if (canInsure(game)) {
    const cost = insuranceCost(game);
    return [
      new ActionRowBuilder().addComponents(
        button("blackjack:insure", `Insurance (${cost})`, ButtonStyle.Success, balance < cost),
        button("blackjack:decline", "No insurance", ButtonStyle.Secondary),
        button(`blackjack:quit:${game.playerId}`, "Quit", ButtonStyle.Danger)
      ),
    ];
  }

  // Doubling and splitting cost another bet, so they're off if you can't pay it.
  const canAffordDouble = canDouble(game) && balance >= doubleCost(game);
  const canAffordSplit = canSplit(game) && balance >= splitCost(game);
  return [
    new ActionRowBuilder().addComponents(
      button("blackjack:hit", "Hit", ButtonStyle.Primary, !canHit(game)),
      button("blackjack:stand", "Stand", ButtonStyle.Secondary, !canHit(game)),
      button("blackjack:double", "Double Down", ButtonStyle.Success, !canAffordDouble),
      button("blackjack:split", "Split", ButtonStyle.Success, !canAffordSplit),
      button(`blackjack:quit:${game.playerId}`, "Quit", ButtonStyle.Danger)
    ),
  ];
}

// "`10♠` `7♦` = 17", or "Blackjack!" for a two-card 21, or "25 (bust)".
function handTotalText(hand) {
  if (isNatural(hand)) return "**Blackjack!**";
  if (isBust(hand)) return `${handValue(hand.cards).total} (bust)`;
  return valueText(hand.cards);
}

// One line for one of the player's hands.
function handLine(game, hand, index, over) {
  const many = game.hands.length > 1;
  const label = many ? `Hand ${index + 1}` : "Your hand";
  const marker = !over && many && index === game.active ? "▶ " : "";
  const stake = many || hand.doubled ? ` (${dubloonText(hand.bet)})` : "";
  const result = over ? ` → **${OUTCOME_NAMES[game.results[index]]}**` : "";
  return `${marker}**${label}**${stake}: ${showHand(hand.cards)} = ${handTotalText(hand)}${result}`;
}

// The dealer's cards. The hole card stays hidden until the hand is over.
function dealerLine(game, over) {
  if (!over) return `**Dealer:** ${showCard(game.dealer[0])} \`??\``;
  const total = handValue(game.dealer).total;
  const note = dealerHasBlackjack(game) ? "**Blackjack!**" : total > 21 ? `${total} (bust)` : valueText(game.dealer);
  return `**Dealer:** ${showHand(game.dealer)} = ${note}`;
}

function gameText(game) {
  const over = isOver(game);
  const lines = [
    `🃏 **Blackjack**: ${mention(game.playerId)} bet ${dubloonText(game.bet)}`,
    dealerLine(game, over),
    ...game.hands.map((hand, i) => handLine(game, hand, i, over)),
  ];

  if (over) {
    if (game.insurance > 0) {
      lines.push(
        dealerHasBlackjack(game)
          ? `🛡️ Insurance paid ${dubloonText(insuranceReturn(game))}.`
          : `🛡️ The dealer didn't have blackjack, so you lose your ${dubloonText(game.insurance)} insurance.`
      );
    }
    const net = game.paid - totalBet(game);
    const balance = getDubloons(game.playerId);
    const money =
      net > 0
        ? `🎉 You win ${dubloonText(net)}!`
        : net === 0
          ? "🤝 You break even."
          : `😬 You lose ${dubloonText(-net)}.`;
    lines.push("", `${money} You have ${dubloonText(balance)} now.`);
    if (game.quit) lines.push("-# You left the table, so your hand was played out.");
  } else if (canInsure(game)) {
    lines.push(
      "",
      `The dealer is showing an Ace. Buy **insurance** for ${dubloonText(insuranceCost(game))}? It pays 2 to 1 if the dealer has blackjack.`
    );
  } else {
    lines.push("", "Your move: **Hit**, **Stand**, **Double Down** or **Split**.", "-# Blackjack pays 3 to 2. The dealer stands on 17.");
  }
  return lines.join("\n");
}

// Pay out once, when the hand ends.
function finish(game, serverId) {
  if (game.paid !== undefined) return;
  game.paid = payout(game);
  if (game.paid > 0) payDubloons(game.playerId, game.paid, serverId);
}

function notEnough(userId) {
  return {
    content: `You only have ${dubloonText(getDubloons(userId))}. Play games and use \`/convert\` to get more.`,
    ephemeral: true,
  };
}

// Take the bet and deal. Used by /blackjack and by Play again.
async function deal(interaction, bet) {
  const userId = interaction.user.id;
  if (!spend(userId, bet, interaction.guildId)) {
    await interaction.reply(notEnough(userId));
    return;
  }

  const game = createGame(userId, bet);
  // A blackjack on the deal ends the hand before you can click anything.
  if (isOver(game)) finish(game, interaction.guildId);

  await interaction.reply({ content: gameText(game), components: buttons(game), ...quiet });
  if (isOver(game)) return;

  const message = await interaction.fetchReply();
  games.set(message.id, game);

  // Nobody clicked in time: stand for them so their bet isn't stuck.
  setTimeout(async () => {
    if (games.get(message.id) !== game || isOver(game)) return;
    standAll(game);
    finish(game, interaction.guildId);
    games.delete(message.id);
    try {
      await message.edit({ content: gameText(game), components: buttons(game), ...quiet });
    } catch {
      // The message was deleted. The payout already happened.
    }
  }, TIMEOUT_MS);
}

/*
  QUIT
  A hand already on the table can't just vanish: the bet is spent, and giving
  it back would let you walk away from a bad hand. So quitting mid-hand stands
  on everything, the dealer plays, and the hand pays out like normal. Quitting
  after a hand is over (or at the insurance question's end) just closes the table.
  The player's ID is in the button, so it still works once the game is gone.
*/
async function handleQuit(interaction, ownerId) {
  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: "That's not your hand. Start your own with /blackjack!", ephemeral: true });
    return;
  }

  const game = games.get(interaction.message.id);
  if (game && !isOver(game)) {
    standAll(game);
    game.quit = true;
    finish(game, interaction.guildId);
    games.delete(interaction.message.id);
    await interaction.update({ content: gameText(game), components: [], ...quiet });
    return;
  }

  // The hand was already over: just take the buttons away.
  await interaction.update({
    content: `${interaction.message.content}\n-# You left the table. Thanks for playing!`,
    components: [],
    ...quiet,
  });
}

async function handleButton(interaction) {
  const [, action, value] = interaction.customId.split(":");

  if (action === "quit") {
    await handleQuit(interaction, value);
    return;
  }

  if (action === "again") {
    await deal(interaction, Number(value));
    return;
  }

  const game = games.get(interaction.message.id);
  if (!game || isOver(game)) {
    await interaction.reply({ content: "That hand is over. Start a new one with /blackjack.", ephemeral: true });
    return;
  }
  if (interaction.user.id !== game.playerId) {
    await interaction.reply({ content: "That's not your hand. Start your own with /blackjack!", ephemeral: true });
    return;
  }

  const userId = game.playerId;
  const serverId = interaction.guildId;
  const cantDoThat = { content: "You can't do that right now.", ephemeral: true };
  let ok = false;

  // Everything below changes the game before the first "await", so two quick
  // clicks can't both slip through.
  if (action === "insure") {
    if (!canInsure(game)) return interaction.reply(cantDoThat);
    if (!spend(userId, insuranceCost(game), serverId)) return interaction.reply(notEnough(userId));
    ok = takeInsurance(game);
  } else if (action === "decline") {
    ok = declineInsurance(game);
  } else if (action === "hit") {
    ok = hit(game) !== null;
  } else if (action === "stand") {
    ok = stand(game);
  } else if (action === "double") {
    if (!canDouble(game)) return interaction.reply(cantDoThat);
    if (!spend(userId, doubleCost(game), serverId)) return interaction.reply(notEnough(userId));
    ok = doubleDown(game);
  } else if (action === "split") {
    if (!canSplit(game)) return interaction.reply(cantDoThat);
    if (!spend(userId, splitCost(game), serverId)) return interaction.reply(notEnough(userId));
    ok = split(game);
  }

  if (!ok) return interaction.reply(cantDoThat);

  if (isOver(game)) {
    finish(game, serverId);
    games.delete(interaction.message.id);
  }
  await interaction.update({ content: gameText(game), components: buttons(game), ...quiet });
}

const event = {
  name: "interactionCreate",
  async execute(interaction) {
    try {
      if (interaction.isChatInputCommand() && interaction.commandName === "blackjack") {
        await deal(interaction, interaction.options.getInteger("bet"));
      } else if (interaction.isButton() && interaction.customId.startsWith("blackjack:")) {
        await handleButton(interaction);
      }
    } catch (error) {
      console.error("Blackjack error:", error);
    }
  },
};

export default event;
