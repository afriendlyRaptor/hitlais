import { DATASET } from '~/config';
import { shuffle } from './random';

/**
 * Maps each task to a document id.
 * Fixed ids of the active dataset are validated; all other tasks draw distinct, still unused ids.
 * Every retry (`run` 1, 2, ...) moves on to the next documents of the same shuffled pool.
 */
export function assignDocuments(
  taskIds: string[],
  rng: () => number,
  run = 0
): Record<string, string> {
  const assigned: Record<string, string> = {};
  const randomTaskIds: string[] = [];

  for (const taskId of taskIds) {
    const documentId = DATASET.fixedIds[taskId];

    if (documentId === undefined) {
      randomTaskIds.push(taskId);
      continue;
    }

    if (!DATASET.validIds.includes(documentId)) {
      throw new Error(
        `Task "${taskId}": document ${documentId} is not in the valid ids of the dataset`
      );
    }

    assigned[taskId] = documentId;
  }

  const taken = new Set(Object.values(assigned));
  const pool = shuffle(
    DATASET.validIds.filter((id) => !taken.has(id)),
    rng
  ).reverse();

  if (pool.length < randomTaskIds.length) {
    throw new Error('Not enough unused document ids in the dataset');
  }

  randomTaskIds.forEach((taskId, i) => {
    // wraps around once every document has been used
    assigned[taskId] = pool[(run * randomTaskIds.length + i) % pool.length];
  });

  return assigned;
}
