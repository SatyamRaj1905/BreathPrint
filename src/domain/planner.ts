import { COMMUNITY_ACTION, SOURCE_REDUCTION } from './catalog';
import { profileSchema } from './contracts';
import type { ActionId, Plan, Profile } from './contracts';
import { filtrationAction, ventilationAction } from './indoor';
import { commuteAction, movementAction } from './routine';
import { getAirBand } from './air';
import { estimateAvoidedCarKg } from './impact';

export { cityScenario, getAirBand } from './air';

export const DEFAULT_PROFILE: Profile = {
  city: 'New Delhi',
  aqi: 342,
  aqiSource: 'scenario',
  householdSize: 4,
  sensitive: true,
  commute: 'car',
  distanceKm: 8,
  purifier: false,
};

export { CAR_KG_CO2_PER_KM } from './impact';

export function createPlan(input: Profile): Plan {
  const profile = profileSchema.parse(input);
  const avoidedKg =
    profile.commute === 'car' ? estimateAvoidedCarKg(profile.distanceKm) : 0;
  return {
    profile,
    band: getAirBand(profile.aqi),
    avoidedKg,
    actions: [
      commuteAction(profile),
      movementAction(profile),
      filtrationAction(profile),
      { ...SOURCE_REDUCTION },
      ventilationAction(profile),
      { ...COMMUNITY_ACTION },
    ],
  };
}

export function completionImpact(plan: Plan, completed: ActionId[]): number {
  return completed.includes('commute') ? plan.avoidedKg : 0;
}
