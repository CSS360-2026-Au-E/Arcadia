import { createGame, games, showGame } from "../games/hangman";
import { watchForIdle } from "../games/hangmanIdle";

// "interactionCreate" runs every time someone uses a slash command.
const event = {
  name: "interactionCreate",
  async execute(interaction) {
    // We only care about the /hangman command.
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== "hangman") return;

    // /hangman quit:True ends the game in this channel.
    // getBoolean gives back null when the option was left out.
    if (interaction.options.getBoolean("quit")) {
      const game = games.get(interaction.channelId);
      if (!game) {
        await interaction.reply({
          content: "There is no hangman game running in this channel.",
          ephemeral: true, // only the person who asked sees this
        });
        return;
      }
      games.delete(interaction.channelId); // free the channel
      await interaction.reply(
        showGame(game) + `\n🏳️ **${interaction.user} ended the game.** The word was **${game.word}**.`
      );
      return;
    }

    // Only one game per channel at a time.
    if (games.has(interaction.channelId)) {
      await interaction.reply({
        content: "A hangman game is already running in this channel. Use `/hangman quit:True` to end it.",
        ephemeral: true, // only the person who asked sees this
      });
      return;
    }

    // Start a new game and remember it for this channel.
    const game = createGame();
    games.set(interaction.channelId, game);

    await interaction.reply(
      "**Hangman!** Type a single letter in this channel to guess.\n" +
        "Know the word? Type `solve` and the word, like `solve pixel`, for bonus points. A wrong word costs a guess.\n" +
        showGame(game)
    );

    // End the game by itself if everyone walks away.
    if (interaction.channel) watchForIdle(interaction.channel, game);
  },
};

export default event;
