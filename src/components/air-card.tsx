import type { Plan } from '@/domain/contracts';
import { Icon } from './icon';
import { ReadingProvenance } from './reading-provenance';

export function AirCard({
  plan,
  savedAt,
  onEdit,
}: {
  plan: Plan;
  savedAt: string | undefined;
  onEdit: () => void;
}) {
  return (
    <section
      className={`air-card tone-${plan.band.tone}`}
      aria-labelledby="air-title"
    >
      <div className="card-top">
        <span className="eyebrow" id="air-title">
          YOUR OUTDOOR AIR
        </span>
        <span className="data-tag">
          {plan.profile.aqiSource === 'scenario'
            ? 'Illustrative scenario'
            : 'Your entered reading'}
        </span>
      </div>
      <div className="air-card-body">
        <div className="air-score">
          <span className="aqi-number">{plan.profile.aqi}</span>
          <span className="aqi-unit">INDIA AQI / 500</span>
        </div>
        <div className="air-summary">
          <span className="air-status">{plan.band.label}</span>
          <p>{plan.band.summary}</p>
        </div>
        <AirIllustration />
      </div>
      <div className="aqi-scale" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="air-card-bottom">
        <span>
          <Icon name="pin" size={15} />
          {plan.profile.city} ·{' '}
          <ReadingProvenance
            source={plan.profile.aqiSource}
            savedAt={savedAt}
          />
        </span>
        <button className="text-button" onClick={onEdit}>
          Update reading
        </button>
      </div>
    </section>
  );
}

export function Hero({
  onEdit,
  onAsk,
  city,
}: {
  onEdit: () => void;
  onAsk: () => void;
  city: string;
}) {
  return (
    <>
      <header className="topbar">
        <span>Your everyday, with a little more care.</span>
        <button className="location-button" onClick={onEdit}>
          <Icon name="pin" size={16} />
          <span className="location-name">{city}</span>
          <span className="chevron">⌄</span>
        </button>
      </header>
      <div className="hero">
        <div>
          <div className="eyebrow hero-kicker">
            <span /> A FRESH PERSPECTIVE ON EVERYDAY AIR
          </div>
          <h1>
            A better day starts
            <br />
            with a cleaner breath<span>.</span>
          </h1>
          <p>
            Your air, your family, your everyday. Let’s make a plan that feels
            possible.
          </p>
        </div>
        <div className="hero-actions">
          <button className="button primary" onClick={onAsk}>
            <Icon name="sparkle" size={17} />
            Ask my AI companion
          </button>
          <button className="button secondary" onClick={onEdit}>
            <Icon name="tune" size={17} />
            Personalize my plan
          </button>
        </div>
      </div>
    </>
  );
}

function AirIllustration() {
  return (
    <div className="air-art" aria-hidden="true">
      <span />
      <span />
      <span />
      <Icon name="wind" size={60} />
    </div>
  );
}
