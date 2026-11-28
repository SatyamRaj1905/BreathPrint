import type {
  ActionId,
  AssistantRequest,
  AssistantResponse,
} from './contracts';
import { createPlan } from './planner';

const GOAL_ACTIONS: Record<AssistantRequest['goal'], ActionId[]> = {
  family: ['filtration', 'sources', 'movement'],
  commute: ['commute', 'movement', 'community'],
  home: ['filtration', 'sources', 'ventilation'],
  community: ['community', 'commute', 'sources'],
};

const GOAL_SUMMARIES: Record<AssistantRequest['goal'], string> = {
  family:
    'Start with a cleaner shared room, fewer indoor smoke sources and activity that fits current conditions.',
  commute:
    'Put essential travel and personal safety first. Replace a car round trip only when it is practical for your household.',
  home: 'Reduce indoor particle sources, choose a cleaner room and balance window use with ventilation and safety.',
  community:
    'Share a no-idling plan and coordinate fewer separate car trips where possible. Small shared routines can avoid unnecessary exhaust.',
};

export function createFallback(
  request: AssistantRequest,
  reason: Exclude<AssistantResponse['reason'], 'none'> = 'no-key',
): AssistantResponse {
  const plan = createPlan(request.profile);
  const actionIds = [...GOAL_ACTIONS[request.goal]];
  const actionReasons = actionIds.flatMap((actionId) =>
    plan.actions
      .filter((action) => action.id === actionId)
      .map((action) => ({ actionId, explanation: action.impact })),
  );
  return {
    mode: 'fallback',
    reason,
    introduction: `${plan.band.label} on the Indian AQI scale. ${GOAL_SUMMARIES[request.goal]}`,
    actionIds,
    actionReasons,
  };
}
