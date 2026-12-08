'use server';

import fs from 'fs';
import { resolve } from 'path';

const TIMEOUT_MS = 15_000;
const MAX_TEXT_LENGTH = 20_000;
const SUMMARY_MAX_LENGTH = 500;
const LOG_DIR = resolve('logs');
// Not .jsonl, so the study analysis scripts do not read it as a participant.
const ERROR_LOG = resolve(LOG_DIR, 'server_errors.log');

export interface AnalyzeResult {
  job_id: string;
  rouge1: number;
  rouge2: number;
  rougeL: number;
  bertscore_precision: number;
  bertscore_recall: number;
  bertscore_f1: number;
  summary: string;
  model_used: string;
  response_time_seconds: number;
}

function checkText(name: string, value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} must be a non-empty string`);
  }

  if (value.length > MAX_TEXT_LENGTH) {
    throw new Error(`${name} must be at most ${MAX_TEXT_LENGTH} characters`);
  }

  return value;
}

async function callApi<T>(
  path: string,
  signal: AbortSignal,
  body?: unknown
): Promise<T> {
  const response = await fetch(`${process.env.API_URL}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    throw new Error(`Summary API ${path} failed with ${response.status}`);
  }

  return response.json();
}

/** Appends the real error to the server log; React hides it from the browser in production. */
function logServerError(error: unknown) {
  console.error('analyzeText failed:', error);

  const details =
    error instanceof Error
      ? { name: error.name, message: error.message, stack: error.stack }
      : { message: String(error) };

  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(
      ERROR_LOG,
      JSON.stringify({ time: new Date().toISOString(), ...details }) + '\n',
      'utf8'
    );
  } catch (writeError) {
    console.error('Failed to write error log:', writeError);
  }
}

async function runAnalysis(
  text: string,
  reference: string
): Promise<{ result: AnalyzeResult }> {
  checkText('text', text);
  checkText('reference', reference);

  if (!process.env.API_URL) {
    throw new Error('API_URL is not set');
  }

  const start = Date.now();
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  // Create job
  const { job_id } = await callApi<{ job_id: string }>('/submit', signal, {
    text,
    max_length: SUMMARY_MAX_LENGTH,
  });

  if (typeof job_id !== 'string' || job_id === '') {
    throw new Error('Summary API returned no job_id');
  }

  // Wait for job
  while (true) {
    // eslint-disable-next-line no-await-in-loop
    const { status } = await callApi<{ status: string }>(
      `/status/${encodeURIComponent(job_id)}`,
      signal
    );

    if (status === 'done') {
      break;
    }

    if (status === 'failed' || status === 'error') {
      throw new Error(`Job failed: ${status}`);
    }

    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
  }

  const score = await callApi<Omit<AnalyzeResult, 'response_time_seconds'>>(
    `/score/${encodeURIComponent(job_id)}`,
    signal,
    { reference }
  );

  return {
    result: {
      ...score,
      response_time_seconds: Math.round((Date.now() - start) / 10) / 100,
    },
  };
}

/** Generates a summary of `text` on the remote server and scores it against `reference`. */
export async function analyzeText(
  text: string,
  reference: string
): Promise<{ result: AnalyzeResult }> {
  try {
    return await runAnalysis(text, reference);
  } catch (error) {
    logServerError(error);
    throw error;
  }
}
