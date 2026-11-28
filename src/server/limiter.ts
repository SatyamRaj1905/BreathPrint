import 'server-only';

type Lease = { allowed: false } | { allowed: true; release: () => void };

// A global budget deliberately bounds a single Render instance without trusting IP headers.
export function createLimiter(now: () => number = Date.now): {
  acquire: () => Lease;
} {
  let windowStart = now();
  let used = 0;
  let active = 0;
  let day = Math.floor(windowStart / 86_400_000);
  let dailyUsed = 0;
  return {
    acquire() {
      const current = now();
      if (current - windowStart >= 60_000 || current < windowStart) {
        windowStart = current;
        used = 0;
      }
      const currentDay = Math.floor(current / 86_400_000);
      if (currentDay !== day) {
        day = currentDay;
        dailyUsed = 0;
      }
      if (used >= 20 || active >= 2 || dailyUsed >= 100)
        return { allowed: false };
      used += 1;
      dailyUsed += 1;
      active += 1;
      let released = false;
      return {
        allowed: true,
        release() {
          if (released) return;
          active -= 1;
          released = true;
        },
      };
    },
  };
}
