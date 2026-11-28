import { describe, expect, it } from 'vitest';
import { ACTION_IDS, GOALS, assistantResponseSchema } from '@/domain/contracts';
import type { AssistantResponse } from '@/domain/contracts';
import { SOURCES } from '@/domain/sources';
import { createCommunityText } from '@/domain/export';
import { createFallback } from '@/domain/fallback';
import { DEFAULT_PROFILE, createPlan } from '@/domain/planner';

describe('canonical deterministic fallback', () => {
  it.each(GOALS)('produces bounded grounded output for %s', (goal) => {
    const result = createFallback({ profile: DEFAULT_PROFILE, goal });
    expect(assistantResponseSchema.safeParse(result).success).toBe(true);
    expect(result.mode).toBe('fallback');
    expect(result.reason).toBe('no-key');
    expect(result.introduction).toContain('Very poor on the Indian AQI scale');
    expect(result.actionIds).toHaveLength(3);
    expect(result.actionReasons.map((reason) => reason.actionId)).toEqual(
      result.actionIds,
    );
    const plan = createPlan(DEFAULT_PROFILE);
    for (const reason of result.actionReasons) {
      expect(reason.explanation).toBe(
        plan.actions.find((action) => action.id === reason.actionId)?.impact,
      );
    }
    expect(result).toEqual(createFallback({ profile: DEFAULT_PROFILE, goal }));
  });

  it.each<Exclude<AssistantResponse['reason'], 'none'>>([
    'no-key',
    'unavailable',
    'invalid',
    'limited',
    'offline',
    'unauthorized',
  ])('changes only failure provenance for reason %s', (reason) => {
    const request = { profile: DEFAULT_PROFILE, goal: 'family' as const };
    const result = createFallback(request, reason);
    expect(result).toEqual({ ...createFallback(request), reason });
    expect(assistantResponseSchema.safeParse(result).success).toBe(true);
  });

  it('does not expose mutable fallback selections', () => {
    const request = { profile: DEFAULT_PROFILE, goal: 'family' as const };
    createFallback(request).actionIds.pop();
    expect(createFallback(request).actionIds).toHaveLength(3);
    const changed = createFallback(request);
    const reason = changed.actionReasons[0];
    if (reason) reason.explanation = 'changed';
    expect(createFallback(request).actionReasons[0]?.explanation).not.toBe(
      'changed',
    );
  });

  it('grounds air category in the current profile', () => {
    expect(
      createFallback({
        profile: { ...DEFAULT_PROFILE, aqi: 401 },
        goal: 'home',
      }).introduction,
    ).toContain('Severe');
  });
});

describe('local community checklist export', () => {
  it('backs the no-idling action with the directly relevant EPA toolkit', () => {
    const community = createPlan(DEFAULT_PROFILE).actions.find(
      (action) => action.id === 'community',
    );
    const source = SOURCES.find((item) => item.id === community?.sourceId);
    expect(source?.url).toBe(
      'https://www.epa.gov/schools/idle-free-schools-toolkit-healthy-school-environment',
    );
  });
  it('contains canonical action facts, clear scenario provenance and all sources', () => {
    const plan = createPlan(DEFAULT_PROFILE);
    const text = createCommunityText(plan, []);
    for (const action of plan.actions) {
      expect(text).toContain(`[planned] ${action.title}`);
      expect(text).toContain(action.detail);
    }
    for (const source of SOURCES) expect(text).toContain(source.url);
    expect(text).toContain('New Delhi | Indian AQI 342 | Very poor');
    expect(text).toContain('not a live reading or forecast');
    expect(text).toContain('0.00 kg');
    expect(text).toContain('not measured local emissions');
    expect(text).toContain('0.249 kg/km');
    expect(text.endsWith('\n')).toBe(true);
  });

  it('reports all completed actions and the one replaced round trip', () => {
    const text = createCommunityText(createPlan(DEFAULT_PROFILE), [
      ...ACTION_IDS,
    ]);
    expect(text.match(/\[done\]/g)).toHaveLength(ACTION_IDS.length);
    expect(text).not.toContain('[planned]');
    expect(text).toContain('3.98 kg');
  });

  it('distinguishes user-entered reading and refuses to imply verified freshness', () => {
    const text = createCommunityText(
      createPlan({ ...DEFAULT_PROFILE, aqiSource: 'user' }),
      ['sources'],
    );
    expect(text).toContain(
      'User-entered reading — freshness not independently verified',
    );
    expect(text).not.toContain('Illustrative scenario');
    expect(text).toContain('0.00 kg');
  });

  it('is deterministic and does not invent community participation or dates', () => {
    const plan = createPlan(DEFAULT_PROFILE);
    expect(createCommunityText(plan, ['sources'])).toEqual(
      createCommunityText(plan, ['sources']),
    );
    expect(createCommunityText(plan, ['sources'])).not.toMatch(
      /neighbors joined|live participants|2026/,
    );
  });
});
