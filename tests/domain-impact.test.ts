import { expect, it } from 'vitest';
import { estimateAvoidedCarKg, MAX_WEEKLY_REPLACEMENTS } from '@/domain/impact';
import { createPlan, DEFAULT_PROFILE } from '@/domain/planner';

it('calculates unrounded trip totals before rounding once', () => {
  expect(estimateAvoidedCarKg(8)).toBe(3.98);
  expect(estimateAvoidedCarKg(8, 2)).toBe(7.97);
  expect(estimateAvoidedCarKg(0, 7)).toBe(0);
  expect(estimateAvoidedCarKg(80, 0)).toBe(0);
  expect(estimateAvoidedCarKg(80, MAX_WEEKLY_REPLACEMENTS)).toBe(278.88);
});
it.each([-1, 81, NaN, Infinity])(
  'rejects unsupported distance %s',
  (distance) => {
    expect(() => estimateAvoidedCarKg(distance)).toThrow();
  },
);
it.each([-1, 8, 1.5, NaN, Infinity])(
  'rejects unsupported round-trip count %s',
  (trips) => {
    expect(() => estimateAvoidedCarKg(8, trips)).toThrow();
  },
);
it('keeps canonical one-trip completion math equal to the what-if method', () => {
  const plan = createPlan(DEFAULT_PROFILE);
  expect(plan.avoidedKg).toBe(
    estimateAvoidedCarKg(DEFAULT_PROFILE.distanceKm, 1),
  );
  expect(createPlan({ ...DEFAULT_PROFILE, commute: 'public' }).avoidedKg).toBe(
    0,
  );
});
