import { setTimeout } from "node:timers/promises";

export type Clock = {
  /** Milliseconds since the Unix epoch. */
  now(): number;
  /** Resolves after the given time, or at once when the signal aborts. */
  sleep(ms: number, signal: AbortSignal): Promise<void>;
};

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: async (ms, signal) => {
    try {
      await setTimeout(ms, undefined, { signal });
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  },
};
