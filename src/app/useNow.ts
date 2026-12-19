import { useEffect, useState } from 'react';

/** Current time, refreshed every `everyMs` (default 30 s) — for "time in ED" and due badges. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}
