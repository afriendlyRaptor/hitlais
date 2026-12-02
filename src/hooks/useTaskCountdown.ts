import { useEffect, useRef, useState } from 'react';
import { storageKeys } from '~/config';
import { logAction } from '~/services';

type Options = {
  taskId: string;
  seconds: number;
  onExpire: () => void;
};

/**
 * Start time of the task's timer. It is kept in localStorage, so reloading
 * the page continues the countdown instead of restarting it.
 */
function getTimerStart(taskId: string) {
  const key = storageKeys.timerStart(taskId);
  const saved = Number(localStorage.getItem(key));

  if (saved) {
    return { startTime: saved, isNew: false };
  }

  const startTime = Date.now();
  localStorage.setItem(key, String(startTime));

  return { startTime, isNew: true };
}

function secondsLeft(startTime: number, seconds: number) {
  return Math.max(seconds - Math.floor((Date.now() - startTime) / 1000), 0);
}

/**
 * Counts down from `seconds` to 0 and returns the remaining seconds.
 * Logs start/expiry and calls `onExpire` once when time is up.
 */
export function useTaskCountdown({ taskId, seconds, onExpire }: Options) {
  const [{ startTime, isNew }] = useState(() => getTimerStart(taskId));
  const [remaining, setRemaining] = useState(() =>
    secondsLeft(startTime, seconds)
  );
  const hasExpiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  });

  // After a reload the timer continues, so it is only logged as a start once.
  useEffect(() => {
    logAction(isNew ? 'task_timer_start' : 'task_timer_resumed', { seconds });
  }, [isNew, seconds]);

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining(secondsLeft(startTime, seconds));
    }, 1000);

    return () => clearInterval(interval);
  }, [startTime, seconds]);

  useEffect(() => {
    if (remaining > 0 || hasExpiredRef.current) {
      return;
    }

    hasExpiredRef.current = true;
    logAction('task_timer_expired', { seconds });
    onExpireRef.current();
  }, [remaining, seconds]);

  return remaining;
}
