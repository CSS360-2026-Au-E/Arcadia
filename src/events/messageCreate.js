import { MAX_WRONG, games, guess, hiddenCount, showGame, solve } from "../games/hangman";
import { hangmanPoints, hangmanSolvePoints } from "../economy/earnings";
import { awardPoints } from "../economy/bank";

// "messageCreate" runs every time anyone sends a message the bot can see.
const event = {
  name: "messageCreate",
  async execute(message) {
    // Ignore messages from bots, including our own.
    if (message.author.bot) return;

    // Is there a hangman game in this channel? If not, do nothing.
    const game = games.get(message.channelId);
    if (!game) return;

    const text = message.content.trim();

    // "solve pixel" tries to guess the whole word at once.
    if (text.toLowerCase().startsWith("solve ")) {
      await trySolve(message, game, text.slice("solve ".length));
      return;
    }

    // Otherwise only one-character messages count as guesses,
    // so people can still chat normally during a game.
    if (text.length !== 1) return;

    const result = guess(game, text);

    if (result === "invalid") return; // like "?" or "7"

    if (result === "repeat") {
      await message.reply(`Someone already guessed "${text}".`);
      return;
    }

    if (result === "won") {
      games.delete(message.channelId); // game over, free the channel
      // Whoever typed the last letter earns hangman points (see src/economy/earnings.js).
      const points = hangmanPoints(game, MAX_WRONG);
      awardPoints(message.author.id, "hangman", points, message.guildId);
      await message.reply(
        showGame(game) +
          `\n**${message.author} solved it!** The word was **${game.word}**.` +
          `\n🪙 +${points} hangman points. Use \`/convert\` to turn them into dubloons.`
      );
      return;
    }

    if (result === "lost") {
      games.delete(message.channelId); // game over, free the channel
      await message.reply(showGame(game) + `\n**Game over.** The word was **${game.word}**.`);
      return;
    }

    // Otherwise it was a "hit" or a "miss", so show the updated game.
    const feedback = result === "hit" ? "Yes, that letter is in the word." : "Nope, not in the word.";
    await message.reply(feedback + "\n" + showGame(game));
  },
};

/*
  Someone typed "solve" and a word. Check it and reply.
  A right word wins with bonus points. A wrong word costs one guess.
*/
async function trySolve(message, game, word) {
  // Count the hidden letters BEFORE solving, because solving reveals them all.
  const hiddenLetters = hiddenCount(game);
  const result = solve(game, word);

  if (result === "invalid") return; // like "solve 123", just ignore it

  if (result === "length") {
    await message.reply(`The word has ${game.word.length} letters. Try again.`);
    return;
  }

  if (result === "won") {
    games.delete(message.channelId); // game over, free the channel
    const points = hangmanSolvePoints(game, MAX_WRONG, hiddenLetters);
    awardPoints(message.author.id, "hangman", points, message.guildId);
    await message.reply(
      showGame(game) +
        `\n**${message.author} solved the whole word!** The word was **${game.word}**.` +
        `\n🪙 +${points} hangman points (includes a bonus for ${hiddenLetters} hidden letters). Use \`/convert\` to turn them into dubloons.`
    );
    return;
  }

  if (result === "lost") {
    games.delete(message.channelId); // game over, free the channel
    await message.reply(showGame(game) + `\n**Wrong word, game over.** The word was **${game.word}**.`);
    return;
  }

  // "miss": wrong word, but there are guesses left.
  await message.reply("Nope, that's not the word. That costs a guess.\n" + showGame(game));
}

export default event;
