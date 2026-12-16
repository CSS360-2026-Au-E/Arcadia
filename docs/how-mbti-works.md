# How the personality test code works

`/mbti` is a private, 16-question "Which cat are you?" test. It gives you a four letter type like ENFJ and the cat that matches it. It doesn't use points or dubloons.

## The files

| File | What it does |
|---|---|
| `src/games/mbti.js` | The rules: the 16 questions, the 16 cats, scoring, and the progress bar and meters. No Discord. |
| `src/games/mbtiSave.js` | Keeps the cat leaderboard and saves it to `data/mbti.json` (or `MBTI_FILE` in `.env`). |
| `src/events/mbtiInteraction.js` | The Discord side: the `/mbti` command, the welcome card, the question and result cards, the leaderboard card, and every button. |
| `assets/mbti/` | One drawing per type, named like `enfj.png`. |
| `tests/mbti.spec.js` | Checks the questions, the scoring, ties, the stats, the leaderboard, and that all 16 types can come up. |

## How one test goes

1. You type `/mbti`. The bot replies with a welcome card only you can see. Any unfinished test of yours is thrown away.
2. **Let's go!** shows question 1. Your test is saved in the `tests` Map under your user ID.
3. Each **A** or **B** click adds one letter and shows the next question. **Go back** undoes the last answer, and **Quit** ends the test.
4. After question 16, `result()` works out your type, and the bot replaces the question with your result card and your cat's drawing. Your type goes on this server's leaderboard, and your test is removed from memory.
5. **Show off my cat** posts a copy of the card in the channel. **Retake** starts over. **Leaderboard** shows the cat leaderboard.

## The whisker stats

Each letter pair gets two lines: the side you landed on with how many of its 4 answers you gave, then a bar of 8 squares (2 per answer). Your left-letter answers sit on the left, your right-letter answers on the right, and only the winning side is colored, in your cat family's color (🟪 NT, 🟩 NF, 🟦 SJ, 🟨 SP).

The winner comes from your type, not from the percent. On a 2 to 2 tie the percent is 50 and can't say who won, so the old stats always named the left side even when your last answer gave it to the right. Ties now say "tied 2–2, your last answer broke it".

## The cat leaderboard

The **Leaderboard** button (on the welcome card and the result card) shows a private card with:

- **Most common cats**: the top 5 types in this server and how many members got each.
- **Everyone's cat**: each member's newest type, most recent first, with when they took it (up to 25 people).

Taking the test again replaces your old type and moves you to the top of the list. The board is per server and is saved to `data/mbti.json`, so it survives a restart.

## Scoring

There are 4 questions for each letter pair (E/I, S/N, T/F, J/P), and each answer is one point. The letter with more points wins. A 2 to 2 tie goes to your answer on the last question of that pair.

## Things to know

- Every button carries its question number, so old clicks and double clicks are ignored.
- Tests live in memory. A bot restart clears them, and an old button then says to type `/mbti` again. Tests nobody touches for 30 minutes are cleared too.
- If a type has no drawing yet, its card shows the cat's emoji instead.
- This test is just for fun and isn't a real personality diagnosis. The card says so.

## Add or change a question

Edit `QUESTIONS` in `src/games/mbti.js`. Keep 4 questions per pair, give each question one answer for each letter, and keep button labels under 80 characters. `npm test` checks all of this.
