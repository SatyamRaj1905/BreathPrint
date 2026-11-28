import { expect, it } from 'vitest';
import { createLimiter } from '@/server/limiter';

it('bounds public daily AI requests across minute resets and recovers at the next UTC day', () => {
  let clock = 0;
  const limiter = createLimiter(() => clock);
  for (let count = 0; count < 100; count++) {
    clock = count * 60_000;
    const lease = limiter.acquire();
    expect(lease.allowed).toBe(true);
    if (lease.allowed) lease.release();
  }
  clock = 86_399_999;
  expect(limiter.acquire()).toEqual({ allowed: false });
  clock = 86_400_000;
  const next = limiter.acquire();
  expect(next.allowed).toBe(true);
  if (next.allowed) next.release();
});
