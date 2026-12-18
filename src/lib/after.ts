import { after } from 'next/server';

/** Runs work after the response is sent (Next `after`), or inline-detached outside a request (tests, scripts). */
export function runAfter(fn: () => Promise<unknown>) {
  const safe = async () => {
    try {
      await fn();
    } catch (e) {
      console.error('[after] task failed', (e as Error).message);
    }
  };
  try {
    after(safe);
  } catch {
    void safe();
  }
}
