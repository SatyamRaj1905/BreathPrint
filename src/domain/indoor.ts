import type { Action, Profile } from './contracts';

export function filtrationAction(profile: Profile): Action {
  return {
    id: 'filtration',
    title: profile.purifier
      ? 'Give one room cleaner air'
      : 'Create a lower-smoke room',
    detail: profile.purifier
      ? 'Run a correctly sized particle air cleaner in the room you use most, following its instructions. Avoid ozone-generating devices. Filters do not remove every gas or replace ventilation.'
      : 'Choose one room away from traffic-facing openings and reduce indoor smoke sources. If affordable, consider correctly sized non-ozone filtration; otherwise find an accessible cleaner public indoor space.',
    impact:
      'A practical cleaner-space strategy, without a guaranteed health outcome',
    category: 'indoor',
    time: 'At home',
    effort: '10 min',
    sourceId: 'epa-filter',
  };
}

export function ventilationAction(profile: Profile): Action {
  return {
    id: 'ventilation',
    title:
      profile.aqi > 200
        ? 'Manage windows with care'
        : 'Ventilate when conditions allow',
    detail:
      profile.aqi > 200
        ? 'While outdoor pollution is high, limit entry through windows when safe. Never block exits or essential combustion ventilation. If the room becomes hot, stuffy or unsafe, move to a safer indoor place; air it when outdoor conditions improve.'
        : 'Check outdoor conditions before opening windows. Ventilate when outdoor air is cleaner, and keep essential combustion ventilation and exits clear. A fixed time of day is not guaranteed to have cleaner air.',
    impact:
      'Balances outdoor particles with indoor ventilation and safety needs',
    category: 'indoor',
    time: 'Evening',
    effort: '5 min',
    sourceId: 'epa-room',
  };
}
