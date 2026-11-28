import type { ActionId, Plan } from '@/domain/contracts';
import { completionImpact } from '@/domain/planner';
import { Icon } from './icon';

export function ImpactCard({
  plan,
  completed,
  onMethod,
}: {
  plan: Plan;
  completed: ActionId[];
  onMethod: () => void;
}) {
  const kg = completionImpact(plan, completed);
  return (
    <section className="impact-card" aria-labelledby="impact-title">
      <div className="card-top">
        <h2 id="impact-title">Small steps. Real intention.</h2>
        <Icon name="leaf" size={22} />
      </div>
      <div className="impact-metrics">
        <div>
          <strong>
            {completed.length}
            <span> / {plan.actions.length}</span>
          </strong>
          <small>actions checked in this plan</small>
        </div>
        <div>
          <strong>
            {kg.toFixed(2)}
            <span> kg</span>
          </strong>
          <small>illustrative tailpipe CO₂ avoided</small>
        </div>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Completed actions"
        aria-valuenow={completed.length}
        aria-valuemin={0}
        aria-valuemax={plan.actions.length}
      >
        <span
          style={{
            width: `${(completed.length / plan.actions.length) * 100}%`,
          }}
        />
      </div>
      <p>
        Every checked step is a commitment. The carbon estimate only counts a
        replaced car trip.
      </p>
      <button className="text-button" onClick={onMethod}>
        How we calculate your impact
      </button>
    </section>
  );
}
