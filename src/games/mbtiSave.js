/*
  MBTI: SAVING THE CAT LEADERBOARD

  mbti.js has the rules. This file keeps the one real leaderboard in memory
  and writes it to data/mbti.json after every finished test, so the board
  survives a restart. It works the same way as src/games/catcherSave.js, and
  the data folder is already in .gitignore.
*/
import fs from "fs";
import path from "path";
import { createBoard, recordResult } from "./mbti";

// Where the board is saved. MBTI_FILE in .env can point somewhere else.
const FILE = process.env.MBTI_FILE || path.join(process.cwd(), "data", "mbti.json");

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return createBoard(); // first run, no file yet

    // The file exists but can't be read. Keep a copy before anything
    // overwrites it, so nobody's result is lost for good.
    console.error(`Could not read ${FILE}. Saving a copy as ${FILE}.broken:`, error.message);
    try {
      fs.copyFileSync(FILE, `${FILE}.broken`);
    } catch (copyError) {
      console.error("Could not copy the broken file:", copyError.message);
    }
    return createBoard();
  }
}

export const board = load();

// Write to a temporary file first, then swap it in, so a crash halfway
// through saving can't leave a broken file behind.
export function save() {
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    const temp = `${FILE}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(board, null, 2));
    fs.renameSync(temp, FILE);
  } catch (error) {
    console.error("Could not save the MBTI leaderboard:", error.message);
  }
}

// Put someone's newest type on the board (replacing their old one) and save.
export function saveResult(serverId, userId, type) {
  const entry = recordResult(board, serverId, userId, type);
  if (entry) save();
  return entry;
}
