import { useState } from 'react';
import type { Plan } from '@/domain/contracts';
import {
  estimateAvoidedCarKg,
  MAX_WEEKLY_REPLACEMENTS,
  CAR_KG_CO2_PER_KM,
} from '@/domain/impact';
import { Icon } from './icon';

export function CommuteComparison({ plan }: { plan: Plan }) {
  const [trips, setTrips] = useState(2);
  const hasCarBaseline = plan.profile.commute === 'car';
  const avoided = hasCarBaseline
    ? estimateAvoidedCarKg(plan.profile.distanceKm, trips)
    : 0;
  return (
    <section className="comparison-card" aria-labelledby="comparison-title">
      <div className="comparison-intro">
        <span className="comparison-symbol">
          <Icon name="leaf" size={27} />
        </span>
        <div>
          <span className="eyebrow">EXPLORE A SMALL CHANGE</span>
          <h2 id="comparison-title">What if you skipped a car trip?</h2>
        </div>
      </div>
      <p>
        Try replacing a usual car round trip with a day at home, when practical.
        Essential travel and your household’s safety come first.
      </p>
      {hasCarBaseline ? (
        <ComparisonControls trips={trips} onChange={setTrips} />
      ) : (
        <p className="comparison-context">
          Your profile has no private-car commute. We assume no avoided car
          emissions for your existing routine. You can update your profile if
          your usual travel changes.
        </p>
      )}
      <div
        className="comparison-result"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <div>
          <strong>
            {avoided.toFixed(2)} <span>kg CO₂</span>
          </strong>
          <p>illustrative tailpipe emissions avoided</p>
        </div>
        <span className="projection-badge">
          A what-if estimate, not completed impact
        </span>
      </div>
      <p className="comparison-method">
        {plan.profile.distanceKm} km one way × 2 × {hasCarBaseline ? trips : 0}{' '}
        trips × {CAR_KG_CO2_PER_KM} kg/km. Approximate US gasoline-car factor.
        Replacement travel and home energy are excluded; this is not a measured
        AQI or health improvement.
      </p>
    </section>
  );
}

function ComparisonControls({
  trips,
  onChange,
}: {
  trips: number;
  onChange: (trips: number) => void;
}) {
  return (
    <div className="comparison-controls">
      <label htmlFor="replacement-trips">
        Car round trips replaced this week <strong>{trips}</strong>
      </label>
      <input
        id="replacement-trips"
        type="range"
        min="0"
        max={MAX_WEEKLY_REPLACEMENTS}
        step="1"
        value={trips}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <div className="range-labels">
        <span>None</span>
        <span>One per day</span>
      </div>
    </div>
  );
}
