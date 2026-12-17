import { SlashCommandBuilder } from "discord.js";
import { ERAS, GENRES } from "../games/songguess";

import { tictactoeCommand } from "../games/tictactoe";
import { HOLE_CHOICES, MODES } from "../games/minigolf";
import { DUBLOON_COMMANDS } from "../economy/commands";
import { slotsCommand } from "./slotsInteraction";
import { pokerCommand } from "./pokerInteraction";
import { CATCHER_COMMANDS } from "./catcherInteraction";

import { blackjackCommand } from "./blackjackInteraction";
import { holdemCommand } from "./holdemInteraction";

import { mbtiCommand } from "./mbtiInteraction";


// This is the /hangman command as Discord will show it in the "/" menu.
// "quit" is optional. /hangman starts a game, /hangman quit:True ends it.
const hangmanCommand = new SlashCommandBuilder()
  .setName("hangman")
  .setDescription("Start a game of hangman in this channel")
  .addBooleanOption((option) =>
    option.setName("quit").setDescription("End the hangman game running in this channel").setRequired(false)
  );

// Turn { pop: { name: "Pop" }, ... } into the menu Discord shows.
const menu = (choices) =>
  Object.entries(choices).map(([value, choice]) => ({ name: choice.name, value }));

// /songguess makes the player pick a genre and an era first.
const songguessCommand = new SlashCommandBuilder()
  .setName("songguess")
  .setDescription("Guess the song from a clip that gets longer each round")
  .addStringOption((option) =>
    option
      .setName("genre")
      .setDescription("What kind of music")
      .setRequired(true)
      .addChoices(...menu(GENRES))
  )
  .addStringOption((option) =>
    option
      .setName("era")
      .setDescription("Which decade")
      .setRequired(true)
      .addChoices(...menu(ERAS))
  );

// /minigolf makes the host pick a mode, and optionally how many holes.
const minigolfCommand = new SlashCommandBuilder()
  .setName("minigolf")
  .setDescription("Turn-based minigolf for up to 8 players")
  .addStringOption((option) =>
    option
      .setName("mode")
      .setDescription("Sabotage: everyone drops traps. Chaos Cards: everyone plays rule-bending cards.")
      .setRequired(true)
      .addChoices(...menu(MODES))
  )
  .addIntegerOption((option) =>
    option
      .setName("holes")
      .setDescription("How many holes (6 if you skip this)")
      .addChoices(...HOLE_CHOICES.map((n) => ({ name: `${n} holes`, value: n })))
  );

// /hotpotato has one optional option: "players", where the host @mentions
// who's invited. Without it, anyone can type "join".
const hotpotatoCommand = new SlashCommandBuilder()
  .setName("hotpotato")
  .setDescription("Pass the potato before it explodes! Last player standing wins")
  .addStringOption((option) =>
    option
      .setName("players")
      .setDescription("@mention who's playing (leave empty so anyone can join)")
      .setRequired(false)
  );

// /horserace has no options. Players bet by clicking a horse's button.
const horseraceCommand = new SlashCommandBuilder()
  .setName("horserace")
  .setDescription("Bet dubloons on a horse at the odds, then watch the race");

// "ready" runs once, when the bot has logged in to Discord.
const event = {
  name: "ready",
  once: true,
  async execute(client) {
    console.log(`
    ############################################################
    #  Logged in as ${client.user.username}!
    #  Serving ${client.guilds.cache.size} servers.
    #  Serving ${client.users.cache.size} users.
    ############################################################
  `);

    // Tell every server the bot is in which slash commands exist.
    // Doing it per server makes the command show up right away.
    for (const guild of client.guilds.cache.values()) {
      try {

        await guild.commands.set([
          hangmanCommand.toJSON(),
          songguessCommand.toJSON(),
          minigolfCommand.toJSON(),
          hotpotatoCommand.toJSON(),
          tictactoeCommand.toJSON(),
          horseraceCommand.toJSON(),
          slotsCommand.toJSON(),
          pokerCommand.toJSON(),

          blackjackCommand.toJSON(),
          holdemCommand.toJSON(),

          mbtiCommand.toJSON(),

          ...DUBLOON_COMMANDS.map((command) => command.toJSON()),
          ...CATCHER_COMMANDS.map((command) => command.toJSON()),
        ]);
        console.log(
          `Added /hangman, /songguess, /minigolf, /hotpotato, /tictactoe, /horserace, /slots, /poker, /blackjack, /holdem, /mbti, ` +
            `/points, /convert, /leaderboard, /explore, /catventory and /catshop to ${guild.name}`
        );

      } catch (error) {
        console.error(`Could not add commands to ${guild.name}:`, error.message);
      }
    }
  },
};

export default event;
