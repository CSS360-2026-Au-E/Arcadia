/*
  HORSE RACE: GIVE BETS BACK AFTER A RESTART

  Runs once, when the bot logs in. Any race still saved in
  data/horserace.json never finished (the bot restarted or crashed mid-race),
  so every bet on it goes back to the player's dubloons, and the bot posts in
  that race's channel to say so. See src/games/horseraceSave.js.
*/
import { refundBets } from "../games/horserace";
import { takeUnfinishedRaces } from "../games/horseraceSave";
import { dubloonWallets } from "../economy/bank";
import { REFUND_TEXT, refundLines } from "./horseraceInteraction";

/*
  Refund every unfinished race and say so in its channel.
  "client" is the logged in Discord bot. It's passed in, so this can be
  tested with a fake client that doesn't need Discord.
  Gives back how many races were refunded.
*/
export async function refundUnfinishedRaces(client) {
  const races = takeUnfinishedRaces();

  for (const race of races) {
    const refunds = refundBets(race.bets, dubloonWallets(race.serverId));
    if (refunds.length === 0) continue;
    console.log(`Refunded ${refunds.length} horse race bettor(s) in channel ${race.channelId}`);

    try {
      // fetch() finds the channel even if it isn't in the bot's memory yet.
      const channel = await client.channels.fetch(race.channelId);
      await channel.send(`🏇 ${REFUND_TEXT}\n${refundLines(refunds)}`);
    } catch (error) {
      // The channel is gone or the bot can't post there. The dubloons are back anyway.
      console.error(`Could not post the horse race refund in ${race.channelId}:`, error.message);
    }
  }
  return races.length;
}

// "ready" runs once, when the bot has logged in to Discord.
// ready.js also listens for "ready". Discord lets both run.
const event = {
  name: "ready",
  once: true,
  async execute(client) {
    try {
      await refundUnfinishedRaces(client);
    } catch (error) {
      console.error("Horse race refund error:", error);
    }
  },
};

export default event;
