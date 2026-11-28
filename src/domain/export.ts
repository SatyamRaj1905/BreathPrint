import { SOURCES } from './catalog';
import type { ActionId, Plan } from './contracts';
import { CAR_KG_CO2_PER_KM, completionImpact } from './planner';

export function createCommunityText(plan: Plan, completed: ActionId[]): string {
  const provenance =
    plan.profile.aqiSource === 'scenario'
      ? 'Illustrative scenario — not a live reading or forecast'
      : 'User-entered reading — freshness not independently verified';
  const actions = plan.actions.map(
    (action) =>
      `${completed.includes(action.id) ? '[done]' : '[planned]'} ${action.title}\n${action.detail}\nWhy it helps: ${action.impact}`,
  );
  return [
    'BREATHPRINT — A SHARED CLEAN-AIR CHECKLIST',
    `${plan.profile.city} | Indian AQI ${plan.profile.aqi} | ${plan.band.label}`,
    provenance,
    '',
    ...actions,
    '',
    `Illustrative avoided car tailpipe CO2: ${completionImpact(plan, completed).toFixed(2)} kg for completed replacement of the usual round trip.`,
    `Method: one-way distance × 2 × ${CAR_KG_CO2_PER_KM} kg/km, using an approximate US gasoline-fleet factor. Other travel modes count zero.`,
    'This is not measured local emissions, lifecycle emissions, pollution removed, an AQI improvement or a health outcome.',
    'Check current official local advisories. Follow clinician advice for individual health needs. Seek urgent local help for severe breathing difficulty or chest pain.',
    '',
    'Sources',
    ...SOURCES.map((source) => `${source.title}: ${source.url}`),
    '',
  ].join('\n');
}
