/*
  HORSE RACE: SAVING RACES THAT HAVEN'T FINISHED

  Bets come out of the saved dubloons file right away, but a race only lives
  in the bot's memory. Before this file, a restart in the middle of a race
  threw the race away and kept everyone's dubloons (CODE_ANALYSIS.md, smoke
  test finding #2, issue #51).

  Now every race with bets is written to data/horserace.json:
    {
      "222": { serverId: "999", bets: { "111": [10, 0, 20, 0, 0] } },
    }
  (channel ID -> which server it's in and everyone's bets)

  A race is saved each time someone bets and removed when it finishes. So if
  the bot starts and finds a race in the file, that race never finished, and
  src/events/horseraceRefund.js gives the bets back.

  It works the same way as src/economy/bank.js, and the data folder is
  already in .gitignore.
*/
import fs from "fs";
import path from "path";

// Where races are saved. HORSERACE_FILE in .env can point somewhere else
// (the tests use a throwaway file).
function file() {
  return process.env.HORSERACE_FILE || path.join(process.cwd(), "data", "horserace.json");
}

// Read every saved race. An empty object if there's no file yet.
export function loadRaces() {
  try {
    const races = JSON.parse(fs.readFileSync(file(), "utf8"));
    // Only a plain object of races makes sense. Anything else is ignored.
    return races && typeof races === "object" && !Array.isArray(races) ? races : {};
  } catch (error) {
    if (error.code !== "ENOENT") console.error(`Could not read ${file()}:`, error.message);
    return {};
  }
}

// Write to a temporary file first, then swap it in, so a crash halfway
// through saving can't leave a broken file behind.
function writeRaces(races) {
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    const temp = `${file()}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(races, null, 2));
    fs.renameSync(temp, file());
  } catch (error) {
    console.error("Could not save horse races:", error.message);
  }
}

// Remember one race's bets. Called every time someone bets.
export function saveRace(channelId, serverId, bets) {
  const races = loadRaces();
  races[channelId] = { serverId, bets };
  writeRaces(races);
}

// Forget a race. Called when it finishes or its bets are refunded.
export function forgetRace(channelId) {
  const races = loadRaces();
  if (!(channelId in races)) return;
  delete races[channelId];
  writeRaces(races);
}

/*
  Take every saved race out of the file and give them back as a list like
    [{ channelId: "222", serverId: "999", bets: { ... } }]
  The file is emptied, so the same race can never be refunded twice.
*/
export function takeUnfinishedRaces() {
  const races = loadRaces();
  writeRaces({});
  return Object.entries(races).map(([channelId, race]) => ({
    channelId,
    serverId: race && race.serverId ? race.serverId : null,
    bets: race && race.bets ? race.bets : {},
  }));
}
