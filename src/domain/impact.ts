import { z } from 'zod';
import { profileSchema } from './contracts';

// Approximate US gasoline-fleet tailpipe factor from EPA, not local/lifecycle data.
export const CAR_KG_CO2_PER_KM = 0.249;
export const MAX_WEEKLY_REPLACEMENTS = 7;
const tripCountSchema = z.number().int().min(0).max(MAX_WEEKLY_REPLACEMENTS);

export function estimateAvoidedCarKg(
  distanceKm: number,
  roundTrips = 1,
): number {
  const distance = profileSchema.shape.distanceKm.parse(distanceKm);
  const trips = tripCountSchema.parse(roundTrips);
  return Math.round(distance * 2 * CAR_KG_CO2_PER_KM * trips * 100) / 100;
}
