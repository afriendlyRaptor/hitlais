'use server';

import fs from 'fs';
import path from 'path';

const LOG_DIR = path.resolve('logs');
// Not served by the logs route, so participants cannot download it.
const HIGHSCORE_FILE = path.join(LOG_DIR, 'highscore.txt');

export type HighscoreResult = {
  highscore: number;
  isNewHighscore: boolean;
};

/** Saves `score` if it beats the stored highscore and returns the current highscore. */
export async function submitScore(score: number): Promise<HighscoreResult> {
  if (!(score >= 0 && score <= 100)) {
    throw new Error('score must be a number between 0 and 100');
  }

  // A missing or unreadable file counts as no highscore yet.
  const current = fs.existsSync(HIGHSCORE_FILE)
    ? Number(fs.readFileSync(HIGHSCORE_FILE, 'utf8')) || 0
    : 0;

  if (score <= current) {
    return { highscore: current, isNewHighscore: false };
  }

  fs.mkdirSync(LOG_DIR, { recursive: true });
  fs.writeFileSync(HIGHSCORE_FILE, String(score), 'utf8');

  return { highscore: score, isNewHighscore: true };
}
