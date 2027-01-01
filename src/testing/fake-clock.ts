import type { Clock } from "../app/clock.ts";

type Sleeper = { until: number; wake: () => void };

/** A clock that moves only when a test moves it. */
export class FakeClock implements Clock {
  #now = Date.parse("2026-01-15T09:00:00Z");
  #sleepers: Sleeper[] = [];
  #onSleep: (() => void)[] = [];

  now(): number {
    return this.#now;
  }

  sleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal.aborted) return resolve();
      this.#sleepers.push({ until: this.#now + ms, wake: resolve });
      signal.addEventListener("abort", () => resolve(), { once: true });
      for (const notify of this.#onSleep.splice(0)) notify();
    });
  }

  /** Resolves once someone sleeps, which Sentinel does when a poll has ended. */
  async untilAsleep(): Promise<void> {
    if (this.#sleepers.length > 0) return;
    await new Promise<void>((resolve) => this.#onSleep.push(resolve));
  }

  advance(ms: number): void {
    this.#now += ms;
    const due = this.#sleepers.filter(({ until }) => until <= this.#now);
    this.#sleepers = this.#sleepers.filter(({ until }) => until > this.#now);
    for (const { wake } of due) wake();
  }
}
