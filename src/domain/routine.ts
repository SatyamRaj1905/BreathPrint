import type { Action, Profile } from './contracts';

const COMMUTE_DETAILS: Record<
  Profile['commute'],
  { title: string; detail: string }
> = {
  car: {
    title: 'Replace one car round trip, if possible',
    detail:
      'Work or study from home for one usual round trip when practical. If travel is essential, consider shared transport and minimize time waiting beside traffic. Safety and access come first.',
  },
  public: {
    title: 'Keep your shared-transport routine',
    detail:
      'Use your usual shared transport when practical. Reduce time waiting near traffic and check current local advisories before leaving. No car-emissions saving is counted for your existing routine.',
  },
  walk: {
    title: 'Put travel safety before carbon savings',
    detail:
      'Check current local advisories before walking. In heavy pollution, reduce exertion and consider delaying a nonessential trip or using accessible shared transport. Walking is not always the safer option.',
  },
  home: {
    title: 'Combine errands before going out',
    detail:
      'Keep your home-based routine and combine necessary errands where practical. Check current local advisories before travel; no avoided car trip is assumed for your routine.',
  },
};

export function commuteAction(profile: Profile): Action {
  return {
    id: 'commute',
    ...COMMUTE_DETAILS[profile.commute],
    impact:
      profile.commute === 'car'
        ? 'An illustrative avoided-trip estimate; mark only after skipping the trip'
        : 'Fewer separate vehicle trips, where practical; no numeric saving assumed',
    category: 'routine',
    time: 'Morning',
    effort: 'Plan ahead',
    sourceId: 'epa-carbon',
  };
}

export function movementAction(profile: Profile): Action {
  const elevated = profile.aqi > 200;
  const caution = profile.sensitive
    ? 'Children, older adults and people sensitive to pollution may need extra caution. Follow existing clinician advice.'
    : 'Adjust activity if you feel unwell and follow current local advisories.';
  return {
    id: 'movement',
    title: elevated
      ? 'Move your workout indoors'
      : 'Check the air before moving',
    detail: elevated
      ? `Choose gentle movement in a cleaner indoor space instead of prolonged outdoor exertion. ${caution}`
      : `Check current local conditions before outdoor activity; move indoors if pollution rises. ${caution}`,
    impact:
      'Reduces time exercising in polluted outdoor air; no exposure percentage claimed',
    category: 'routine',
    time: 'During the day',
    effort: '15 min',
    sourceId: 'who',
  };
}
