export type LogContext = {
  step: string | null;
  taskId: string | null;
  documentId: string | null;
  /** 0 = first attempt, counts up with every retry. */
  run: number;
};

let context: LogContext = {
  step: null,
  taskId: null,
  documentId: null,
  run: 0,
};

/** Set by the study flow; attached to every log entry. */
export function setLogContext(next: LogContext) {
  context = next;
}

export function getLogContext(): LogContext {
  return context;
}
