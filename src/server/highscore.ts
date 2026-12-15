'use server';

import fs from 'fs';
import path from 'path';

const LOG_DIR = path.resolve('logs');
// Lives on a tmpfs (see compose), so it is wiped whenever the container stops.
const HIGHSCORE_DIR = process.env.HIGHSCORE_DIR ?? path.resolve('highscore');
const HIGHSCORE_FILE = path.join(HIGHSCORE_DIR, 'highscore.txt');

export type HighscoreResult = {
  highscore: number;
  isNewHighscore: boolean;
};

export async function submitScore(score: number): Promise<HighscoreResult> {
  if (!(score >= 0 && score <= 100)) {
    throw new Error('score must be a number between 0 and 100');
  }

  const current = fs.existsSync(HIGHSCORE_FILE)
    ? Number(fs.readFileSync(HIGHSCORE_FILE, 'utf8')) || 0
    : 0;

  if (score <= current) {
    return { highscore: current, isNewHighscore: false };
  }

  fs.mkdirSync(HIGHSCORE_DIR, { recursive: true });
  fs.writeFileSync(HIGHSCORE_FILE, String(score), 'utf8');

  return { highscore: score, isNewHighscore: true };
}
