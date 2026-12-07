'use server';

import fs from 'fs/promises';
import path from 'path';
import { DATASET } from '~/config';
import type { DocumentResult } from '~/types';

/** Matches the start of a UTF-8 sequence that was read as Latin-1 (e.g. "â\u0080\u0094"). */
const GARBLED = /[\u00c2-\u00f4][\u0080-\u00bf]/;

/** Repairs text that was UTF-8 encoded twice, so "â\u0080\u0094" becomes "—". */
function fixEncoding(text: string): string {
  if (!GARBLED.test(text) || /[^\u0000-\u00ff]/.test(text)) {
    return text;
  }

  const fixed = Buffer.from(text, 'latin1').toString('utf8');

  // A replacement character means the text was not double encoded after all.
  return fixed.includes('\ufffd') ? text : fixed;
}

/** Reads a document prepared by preprocess/prepare-documents.mjs. */
export async function getDocument(id: string): Promise<DocumentResult> {
  if (!/^[\w-]+$/.test(id)) {
    throw new Error('Invalid document ID');
  }

  const file = path.join(
    /*turbopackIgnore: true*/ process.cwd(),
    'data',
    DATASET.folder,
    `${id}.json`
  );

  return JSON.parse(await fs.readFile(file, 'utf8'), (_key, value) =>
    typeof value === 'string' ? fixEncoding(value) : value
  );
}
