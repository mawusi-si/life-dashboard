// Fixed-window counters in memory. They suit one server process; several would need a shared store.
export class Limiter {
  #windows = new Map();
  #max;
  #timer;

  constructor({ maxKeys = 100_000 } = {}) {
    this.#max = maxKeys;
    this.#timer = setInterval(() => this.#dropExpired(Date.now()), 60_000);
    this.#timer.unref();
  }

  #dropExpired(now) {
    for (const [key, w] of this.#windows) if (w.until <= now) this.#windows.delete(key);
  }

  // Counts one attempt. Returns 0 when allowed, otherwise the seconds left to wait.
  take(key, max, windowMs, now = Date.now()) {
    let w = this.#windows.get(key);
    if (!w || w.until <= now) {
      if (this.#windows.size >= this.#max) this.#dropExpired(now);
      if (this.#windows.size >= this.#max) this.#windows.delete(this.#windows.keys().next().value);
      w = { count: 0, until: now + windowMs };
      this.#windows.delete(key);
      this.#windows.set(key, w);
    }
    w.count++;
    return w.count > max ? Math.ceil((w.until - now) / 1000) : 0;
  }

  clear(key) { this.#windows.delete(key); }
  close() { clearInterval(this.#timer); }
}
