import { SOURCES } from '@/domain/sources';
import { Icon } from './icon';

const topics = [
  {
    icon: 'wind',
    title: 'Know what your AQI means',
    description:
      'We use India’s national AQI scale: Good 0–50, Satisfactory 51–100, Moderately polluted 101–200, Poor 201–300, Very poor 301–400, Severe 401–500. City values are illustrative scenarios until you enter a local reading. We do not monitor or forecast your air.',
  },
  {
    icon: 'leaf',
    title: 'Understand the estimate',
    description:
      'A replaced private-car round trip × 0.249 kg CO₂ per km. This uses an approximate US gasoline-car tailpipe factor from EPA. It excludes replacement travel, lifecycle emissions and local vehicle differences. Only check the commute action if you actually avoid the trip; choosing transit has a separate footprint that we do not calculate.',
  },
  {
    icon: 'shield',
    title: 'Keep health decisions human',
    description:
      'Guidance supports everyday planning, not diagnosis. Follow current local advisories and your clinician’s advice. For severe breathlessness or chest pain, seek urgent medical help. Carbon estimates are not a prediction of cleaner air or a health benefit.',
  },
  {
    icon: 'sparkle',
    title: 'AI explains. You decide.',
    description:
      'After you ask, Gemini receives trusted facts and coarse settings to explain your plan. Chat also sends your current question; leave out private details. Chat messages stay in this session, while Google’s free tier may use submitted content to improve products. Safety guidance and calculations stay deterministic. Built-in answers remain available when AI is unavailable.',
  },
] as const;

export function Approach() {
  return (
    <section className="approach card">
      <span className="eyebrow">TRANSPARENCY, BY DESIGN</span>
      <h2>Good choices need clear information.</h2>
      <div className="approach-grid">
        {topics.map((topic) => (
          <article key={topic.title}>
            <Icon name={topic.icon} />
            <h3>{topic.title}</h3>
            <p>{topic.description}</p>
          </article>
        ))}
      </div>
      <h3>Read the original guidance</h3>
      <ul className="source-list">
        {SOURCES.map((source) => (
          <li key={source.id}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
