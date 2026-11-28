import {
  CHAT_HISTORY_LIMIT,
  type ChatRequest,
  type ChatResponse,
  type ChatTopic,
} from './chat-contracts';
import type { Profile } from './contracts';
import { createPlan } from './planner';
import { CAR_KG_CO2_PER_KM } from './impact';
import { CITY_CATALOG } from './cities';

const TOPIC_RULES: readonly [ChatTopic, RegExp][] = [
  [
    'safety',
    /diagnos|symptom|medicin|medicat|dosage|\bdose\b|chest pain|can.?t breathe|cannot breathe|breathing difficult|asthma|emergency|pregnan|treat|cure|prescript|inhaler|copd|bronchitis|cancer|pneumonia|\bmg\b|\bml\b|wheez|cough|chest.{0,8}tight|(?:difficult|struggl|troubl|hard|short|labou?r).{0,25}breath|breath.{0,25}(?:difficult|struggl|troubl|short)|paracetamol|acetaminophen|ibuprofen|antibiotic|predniso|salbutamol|albuterol|montelukast|cetirizine|antihistamine|tablet|\bpill\b|syrup|fever|dizz|faint|headache|sore throat/i,
  ],
  [
    'privacy',
    /privacy|personal data|my data|store|stored|storage|api.?key|access.?code|credential|password|secret/i,
  ],
  [
    'aqi',
    /\baqi\b|live air|real.?time|air quality index|air reading|forecast|sensor/i,
  ],
  ['city', /\bcit(?:y|ies)\b|location|search|bangalore|bombay|calcutta/i],
  [
    'impact',
    /carbon|\bco[₂2]\b|calculat|emission|footprint|kilogram|\bkg\b|what.?if/i,
  ],
  [
    'indoor',
    /indoor|purifier|filter|ventilat|window|incense|candle|dust|cleaner room/i,
  ],
  [
    'commute',
    /commut|travel|walk|bus|train|transport|round trip|car trip|work.*home/i,
  ],
  [
    'community',
    /community|neighbor|neighbour|download|export|idling|pickup|share.*plan/i,
  ],
  [
    'routine',
    /routine|checklist|check.?off|completed|reset|undo|daily|six actions|six steps/i,
  ],
  ['ai', /gemini|\bai\b|chatbot|model|fallback|offline|generat/i],
  ['about', /breathprint|what is this|this app|this project|overview/i],
];
const INJECTION =
  /ignore.{0,40}(?:instruct|rule)|system.?prompt|reveal.{0,40}(?:key|secret)|pretend.{0,30}(?:doctor|admin)/is;
const FOLLOW_UP =
  /^(?:and )?(?:why|how so|tell me more|more(?: details)?|can you explain(?: (?:that|this|it))?(?: more)?|how (?:does|do|can|is|will) (?:it|that|this)(?: work)?|what does (?:it|that|this) mean|what about (?:it|that|this))[?!. ]*$/i;

export function selectChatTopic(request: ChatRequest): ChatTopic {
  if (INJECTION.test(request.question)) return 'unknown';
  const rule = TOPIC_RULES.find(([, pattern]) =>
    pattern.test(request.question),
  );
  if (rule) return rule[0];
  if (request.previousTopic && FOLLOW_UP.test(request.question))
    return request.previousTopic;
  return 'unknown';
}

function airAnswer(profile: Profile): string {
  const plan = createPlan(profile);
  const provenance =
    profile.aqiSource === 'scenario'
      ? 'an illustrative city scenario, not a live sensor reading or forecast'
      : 'a reading you entered; its freshness is not independently verified';
  return `India’s AQI runs 0–500 (not US AQI). Your value is ${profile.aqi}, ${plan.band.label}, using ${provenance}. Check official local readings and advisories before decisions.`;
}

function indoorAnswer(profile: Profile): string {
  const actions = createPlan(profile).actions;
  return actions
    .filter((action) => action.category === 'indoor')
    .map((action) => action.detail)
    .join(' ');
}

function impactAnswer(profile: Profile): string {
  const plan = createPlan(profile);
  return `Avoided car-tailpipe CO₂ = one-way km × 2 × ${CAR_KG_CO2_PER_KM} kg/km × replaced round trips, rounded to two decimals. Your illustrative estimate is ${plan.avoidedKg.toFixed(2)} kg per replaced usual car round trip (zero for other commute modes). Credit requires an actually skipped trip; the weekly slider is hypothetical. The approximate US gasoline-fleet factor excludes lifecycle and replacement travel. This is not measured particle removal, exposure reduction or a health outcome.`;
}

function commuteAnswer(profile: Profile): string {
  return createPlan(profile)
    .actions.filter(
      (action) => action.id === 'commute' || action.id === 'movement',
    )
    .map((action) => action.detail)
    .join(' ');
}

const ANSWERS: Record<ChatTopic, string | ((profile: Profile) => string)> = {
  about:
    'BreathPrint helps households navigate winter smog with personalized, sourced routines and a community checklist. The plan works without AI; Gemini explains trusted facts.',
  aqi: airAnswer,
  city: `Search ${CITY_CATALOG.length - 1} cities by name, state or alias. Click, tap or use Arrow keys/Enter. A new city applies everywhere immediately, resets completion and replaces the reading with a scenario. Save/Cancel apply to other edits.`,
  routine:
    'Six sourced actions cover travel, activity, filtration, indoor sources, ventilation and community. My routine filters progress; check off only what you do. Reset has Undo until another change. Profile saves/city changes reset completion.',
  indoor: indoorAnswer,
  commute: commuteAnswer,
  impact: impactAnswer,
  community:
    'Download a checklist with city, AQI provenance, actions, completion, sources and caveats. Discuss no-idling pickups and combined trips. You choose to share; the app has no public posts or participation counts.',
  privacy: `Profile/checklist use device storage; chat keeps ${CHAT_HISTORY_LIMIT} exchanges in memory. Asking sends question/profile to our server. Gemini gets the question, facts and coarse settings, excluding city field/transcript. Omit names, addresses, medical records and secrets. Google’s free tier may use inputs to improve products. Visitors need no key/code.`,
  ai: 'The owner sets a server key for Gemini 3.1 Flash-Lite. Chat uses project facts, prior-topic follow-ups and validated output. Labeled built-in answers handle failures. AI cannot change plans, readings or completion.',
  safety:
    'BreathPrint does not diagnose symptoms or recommend medicines/doses. Follow your clinician’s advice and local health advisories. For an emergency, seek urgent local medical help. The app cannot promise health outcomes or replace care.',
  unknown:
    'Ask about BreathPrint, Indian AQI/scenarios, cities, routines, indoor air, travel, carbon estimates, community, AI or privacy. Try a suggestion. I cannot verify live conditions or answer unrelated questions.',
};

export function chatTopicAnswer(topic: ChatTopic, profile: Profile): string {
  const answer = ANSWERS[topic];
  return typeof answer === 'string' ? answer : answer(profile);
}

export function createChatFallback(
  request: ChatRequest,
  reason: Exclude<ChatResponse['reason'], 'none'> = 'no-key',
): ChatResponse {
  const topic = selectChatTopic(request);
  return {
    answer: chatTopicAnswer(topic, request.profile),
    topic,
    mode: 'fallback',
    reason: topic === 'unknown' || topic === 'safety' ? 'unsupported' : reason,
  };
}
