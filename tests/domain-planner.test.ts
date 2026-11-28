import { describe, expect, it } from 'vitest';
import { ACTION_IDS, CITIES, COMMUTES } from '@/domain/contracts';
import { SOURCES } from '@/domain/sources';
import {
  CAR_KG_CO2_PER_KM,
  DEFAULT_PROFILE,
  cityScenario,
  completionImpact,
  createPlan,
  getAirBand,
} from '@/domain/planner';

describe('Indian national AQI categories', () => {
  it.each([
    [0, 'Good'],
    [50, 'Good'],
    [51, 'Satisfactory'],
    [100, 'Satisfactory'],
    [101, 'Moderately polluted'],
    [200, 'Moderately polluted'],
    [201, 'Poor'],
    [300, 'Poor'],
    [301, 'Very poor'],
    [400, 'Very poor'],
    [401, 'Severe'],
    [500, 'Severe'],
  ])('classifies boundary %i as %s', (value, label) => {
    expect(getAirBand(value).label).toBe(label);
  });

  it.each([-1, 501, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid AQI %s',
    (value) => expect(() => getAirBand(value)).toThrow(RangeError),
  );

  it('does not expose mutable category state', () => {
    getAirBand(401).label = 'changed';
    getAirBand(51).label = 'changed';
    expect(getAirBand(401).label).toBe('Severe');
    expect(getAirBand(51).label).toBe('Satisfactory');
  });

  it.each(CITIES)('has a bounded illustrative scenario for %s', (city) => {
    expect(cityScenario(city)).toBeGreaterThanOrEqual(0);
    expect(cityScenario(city)).toBeLessThanOrEqual(500);
    expect(
      createPlan({ ...DEFAULT_PROFILE, city, aqi: cityScenario(city) }).profile
        .city,
    ).toBe(city);
  });
});

describe('deterministic personalized plan', () => {
  it('uses one action per canonical identifier and valid source', () => {
    const plan = createPlan(DEFAULT_PROFILE);
    expect(plan.actions.map((action) => action.id)).toEqual(ACTION_IDS);
    expect(plan.band.label).toBe('Very poor');
    expect(plan.avoidedKg).toBe(3.98);
    const sourceIds = new Set<string>(SOURCES.map((source) => source.id));
    expect(plan.actions.every((action) => sourceIds.has(action.sourceId))).toBe(
      true,
    );
    expect(createPlan(DEFAULT_PROFILE)).toEqual(plan);
  });

  it('does not share mutable profile or action state between plans', () => {
    const plan = createPlan(DEFAULT_PROFILE);
    plan.profile.aqi = 1;
    for (const action of plan.actions) action.title = 'changed';
    expect(createPlan(DEFAULT_PROFILE).profile.aqi).toBe(342);
    expect(
      createPlan(DEFAULT_PROFILE).actions.some(
        (action) => action.title === 'changed',
      ),
    ).toBe(false);
  });

  it.each(COMMUTES)('keeps safety in every commute mode: %s', (commute) => {
    const plan = createPlan({ ...DEFAULT_PROFILE, commute });
    expect(plan.actions[0]?.detail).toMatch(/practical|advisories/);
    expect(plan.avoidedKg).toBe(commute === 'car' ? 3.98 : 0);
    expect(plan.actions[0]?.title).toBeTruthy();
  });

  it.each([
    [0, 0],
    [0.01, 0],
    [1, 0.5],
    [8, 3.98],
    [80, 39.84],
  ])(
    'rounds the avoided round-trip estimate at %s km',
    (distanceKm, expected) => {
      expect(createPlan({ ...DEFAULT_PROFILE, distanceKm }).avoidedKg).toBe(
        expected,
      );
      expect(CAR_KG_CO2_PER_KM).toBe(0.249);
    },
  );

  it('only credits the replaced car round trip once', () => {
    const plan = createPlan(DEFAULT_PROFILE);
    expect(completionImpact(plan, [])).toBe(0);
    expect(completionImpact(plan, ['community', 'filtration'])).toBe(0);
    expect(completionImpact(plan, ['commute'])).toBe(3.98);
    expect(completionImpact(plan, [...ACTION_IDS])).toBe(3.98);
    expect(completionImpact(plan, ['commute', 'commute'])).toBe(3.98);
    const homePlan = createPlan({ ...DEFAULT_PROFILE, commute: 'home' });
    expect(completionImpact(homePlan, ['commute'])).toBe(0);
  });

  it.each([false, true])(
    'adapts air filtration to purifier availability: %s',
    (purifier) => {
      const action = createPlan({ ...DEFAULT_PROFILE, purifier }).actions.find(
        (item) => item.id === 'filtration',
      );
      expect(action?.detail).toMatch(/ozone/);
      expect(action?.title).toBe(
        purifier ? 'Give one room cleaner air' : 'Create a lower-smoke room',
      );
      expect(action?.detail).toContain(
        purifier ? 'do not remove every gas' : 'cleaner public indoor space',
      );
    },
  );

  it.each([false, true])(
    'handles household sensitivity %s without medical promises',
    (sensitive) => {
      const action = createPlan({ ...DEFAULT_PROFILE, sensitive }).actions.find(
        (item) => item.id === 'movement',
      );
      expect(action?.detail).toContain(
        sensitive ? 'clinician advice' : 'if you feel unwell',
      );
      expect(action?.impact).toContain('no exposure percentage');
    },
  );

  it.each([200, 201])(
    'changes activity and window guidance at AQI %s',
    (aqi) => {
      const plan = createPlan({ ...DEFAULT_PROFILE, aqi });
      const movement = plan.actions.find((action) => action.id === 'movement');
      const ventilation = plan.actions.find(
        (action) => action.id === 'ventilation',
      );
      expect(movement?.title).toBe(
        aqi > 200 ? 'Move your workout indoors' : 'Check the air before moving',
      );
      expect(ventilation?.title).toBe(
        aqi > 200
          ? 'Manage windows with care'
          : 'Ventilate when conditions allow',
      );
      expect(ventilation?.detail).toContain(
        aqi > 200 ? 'Never block exits' : 'not guaranteed',
      );
    },
  );

  it('validates callers rather than silently clamping unsafe input', () => {
    expect(() => createPlan({ ...DEFAULT_PROFILE, aqi: 501 })).toThrow();
  });
});
