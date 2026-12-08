import { createHash, timingSafeEqual } from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export const dynamic = 'force-dynamic';

const LOG_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), 'logs');

// Names writeLog creates: <YYYY-MM-DD>_<userId>.jsonl (older files: <userId>_<YYYY-MM-DD>.jsonl)
// plus the server error log written by analyzeText.
const LOG_FILE =
  /^((\d{4}-\d{2}-\d{2}_[a-zA-Z0-9_-]+|[a-zA-Z0-9_-]+_\d{4}-\d{2}-\d{2})\.jsonl|server_errors\.log)$/;

/** The request must carry `Authorization: Bearer <token>` matching the stored hash. */
function isAuthorized(request: Request) {
  const tokenHash = process.env.LOG_EXPORT_TOKEN_SHA256;

  if (!tokenHash) {
    return false;
  }

  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const given = createHash('sha256').update(token).digest();
  const wanted = Buffer.from(tokenHash, 'hex');

  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/**
 * GET /api/logs              -> log file names, one per line
 * GET /api/logs?file=<name>  -> content of that log file
 */
export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return new Response('Not found', { status: 404 });
  }

  const file = new URL(request.url).searchParams.get('file');

  if (file === null) {
    const names = await fs.readdir(LOG_DIR).catch(() => []);

    return new Response(names.filter((name) => LOG_FILE.test(name)).join('\n'));
  }

  if (!LOG_FILE.test(file)) {
    return new Response('Invalid file name', { status: 400 });
  }

  try {
    return new Response(await fs.readFile(path.join(LOG_DIR, file), 'utf8'), {
      headers: { 'Content-Type': 'application/x-ndjson' },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
