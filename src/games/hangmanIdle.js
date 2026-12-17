/*
  HANGMAN: ENDING A GAME NOBODY IS PLAYING

  Before this, a hangman game that people walked away from stayed open
  forever, and nobody could start a new one in that channel until the
  bot restarted. Now the bot checks the game after IDLE_MINUTES. If
  nobody has guessed since then, it ends the game and shows the word.
*/

import { IDLE_MS, games, isIdle } from "./hangman";

/*
  channel - the Discord channel the game is in (we only use channel.id and channel.send)
  game    - the game object from createGame()
  idleMs  - how long to wait. Tests pass a tiny number so they finish fast.
*/
export function watchForIdle(channel, game, idleMs = IDLE_MS) {
  async function check() {
    // The game already ended (someone won, lost or quit), so stop checking.
    if (games.get(channel.id) !== game) return;

    // Someone guessed recently. Check again when their time runs out.
    if (!isIdle(game, Date.now(), idleMs)) {
      const timeLeft = game.lastMove + idleMs - Date.now();
      setTimeout(check, timeLeft);
      return;
    }

    // Nobody guessed in time: end the game and free the channel.
    games.delete(channel.id);
    try {
      await channel.send(
        `⏰ **Hangman timed out.** Nobody guessed for a while. The word was **${game.word}**.\n` +
          "Type `/hangman` to start a new game."
      );
    } catch {
      // We can't post in the channel anymore (it was deleted, or we lost access).
    }
  }

  setTimeout(check, idleMs);
}
