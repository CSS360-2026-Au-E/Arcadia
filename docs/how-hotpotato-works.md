# How the hot potato code works

Players pass a potato around by @mentioning each other. A secret timer is
running, and whoever is holding the potato when it runs out is out. Rounds
repeat until one player is left.

## The files

| File | What it does |
| --- | --- |
| `src/games/hotpotato.js` | The rules: invites, who joined, who has the potato, passing, exploding, the winner. No Discord code. |
| `src/events/ready.js` | Adds `/hotpotato` (with its optional `players` option) to every server, along with the other games. |
| `src/events/hotpotatoCommand.js` | Runs when someone uses `/hotpotato`. Reads the invite list, posts the lobby, then runs the rounds and their secret timers. |
| `src/events/hotpotatoMessages.js` | Runs on every message. Handles people typing `join` (and updates the invite-only lobby), and the holder passing with an @mention. |

## Open games and invite-only games (v2.1)

- **Open game:** `/hotpotato` with nothing else. Anyone in the channel can
  type `join`, the same as v2.0.
- **Invite-only game:** `/hotpotato players:@Ana @Ben`. Only the host and the
  invited players can join. This came from demo feedback: "it would be nice to
  choose who's playing before you start the game, so random people can't jump in."
  - `mentionedIds()` finds the user IDs in the `players` text.
  - `inviteList()` puts the host first, removes duplicates and leaves out bots.
    If nobody else is left, the host gets a private message to invite someone.
  - The lobby message shows ✅ next to players who joined and ⏳ next to
    players who haven't. It updates each time someone joins.
  - Anyone not invited who types `join` gets 🚫 and a reply saying they're
    not invited. `join()` answers `"not-invited"` for them.
  - When joining closes, `stillWaiting()` lists invited players who never
    joined, and the bot says who didn't join.

## What happens during one game

1. Someone types `/hotpotato` (optionally inviting players). They are in automatically.
2. Everyone else (or only invited players) has 30 seconds to type `join`. The bot reacts with 🥔.
3. If fewer than 2 people joined, the game is cancelled.
4. `startRound()` hands the potato to a random player, and `fuseSeconds()`
   picks a secret timer between 10 and 30 seconds.
5. The holder passes by typing a message with an @mention, like `@Ben catch!`.
   `pass()` answers `"passed"`, `"not-holder"`, `"self"` or `"not-playing"`,
   and the bot replies to match.
6. When the timer runs out, `explode()` removes whoever is holding it.
7. If more than one player is left, a new round starts. Otherwise the last
   player wins and the game is deleted, so the channel can start a new one.

## Try it

- `npm test` runs the checks in `tests/hotpotato.spec.js`.
- `npm start` runs the bot. Type `/hotpotato` in your server. You need a friend
  (or a second Discord account) to play, since it takes 2 players.
- To change the timing, edit `JOIN_SECONDS`, `SHORTEST_FUSE` and `LONGEST_FUSE`
  at the top of `src/games/hotpotato.js`.
