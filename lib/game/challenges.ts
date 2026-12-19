import {applyCommand, migrateState, newGame, type Command, type GameState} from './engine';
import type {PathId} from './life';
import {ACTIVITIES} from './activities';

export type Difficulty = 'standard' | 'expert';
export type RunStatus = 'active' | 'won' | 'expired' | 'abandoned';
type Metric = 'lease' | 'reserve' | 'spendable' | 'debtFree' | 'shifts' | 'districts' | 'activityDistricts' | 'trips' | 'savings' | 'skill' | 'employment' | 'paydays';
type Goal = {metric: Metric; target: number; label: string; unit?: 'money'};
type Scenario = {
  id: string; title: string; story: string; path: PathId; cash: number;
  days: Record<Difficulty, number>; goals: readonly Goal[]; tip: string;
};

const goal = (metric: Metric, target: number, label: string, unit?: 'money'): Goal => ({metric, target, label, unit});
/** Version 1 rules. Keep existing IDs/rules stable; publish new versions as new IDs. */
export const SCENARIOS: readonly Scenario[] = [
  {
    id: 'first-lease-v1', title: 'Keys to the City', path: 'local', cash: 280000,
    story: 'Move out of the family home without sacrificing your financial safety net.',
    days: {standard: 21, expert: 14},
    goals: [goal('lease', 1, 'Sign a permanent lease'), goal('shifts', 2, 'Complete 2 paid shifts'),
      goal('reserve', 40000, 'Keep $400 in debt-adjusted liquid funds', 'money'), goal('debtFree', 1, 'No unpaid rent or consumer debt')],
    tip: 'Start with the shared-house room listing. Check your barista schedule and use your family home until you can afford the move.'
  },
  {
    id: 'city-pass-v1', title: 'The City Is Yours', path: 'mover', cash: 65000,
    story: 'Discover Toronto on a tight budget, using transit and building an emergency fund.',
    days: {standard: 2, expert: 1},
    goals: [goal('districts', 4, 'Visit 4 distinct districts'), goal('trips', 3, 'Board transit 3 times'),
      goal('activityDistricts', 3, 'Collect activity stamps in 3 districts'),
      goal('savings', 30000, 'Hold $300 in your savings account', 'money'), goal('spendable', 15000, 'Keep $150 outside savings after debt', 'money'),
      goal('debtFree', 1, 'No unpaid rent or consumer debt')],
    tip: 'Transfers can save fares. Open Explore → District activities to collect local stamps; use phone banking and plan food, washroom and rest stops.'
  },
  {
    id: 'career-pivot-v1', title: 'The Next Chapter', path: 'mover', cash: 350000,
    story: 'Rebuild your career: study, apply for work, and earn a real in-game pay deposit.',
    days: {standard: 42, expert: 32},
    goals: [goal('skill', 2, 'Reach skill level 2'), goal('employment', 1, 'Hold a job'),
      goal('shifts', 3, 'Complete 3 paid shifts'), goal('paydays', 1, 'Receive a paycheque'),
      goal('debtFree', 1, 'No unpaid rent or consumer debt')],
    tip: 'A course reduces the required study hours. Tailor your résumé, build contacts and allow two game days for employer replies.'
  },
];
export const EXPANSION_PREVIEW = [
  {title: 'Fourteen Nights', story: 'Arrive at Pearson and arrange documents, work and a permanent home before your temporary stay ends.'},
  {title: 'Back in the Black', story: 'Recover from debt with a tight household budget, on-time payments and a sustainable commute.'},
] as const;

export type ChallengeRun = {
  scenarioId: string; difficulty: Difficulty; startedMinute: number; deadline: number;
  status: RunStatus; game: GameState; randomStep: number;
};
export type PersonalRecord = {attempts: number; wins: number; bestMinutes: number | null; bestScore: number};
export type ChallengeSave = {version: 1; run: ChallengeRun | null; records: Record<string, PersonalRecord>};
export type ObjectiveView = Goal & {value: number; complete: boolean};
export type ChallengeView = {
  scenarioId: string; difficulty: Difficulty; title: string; status: RunStatus;
  elapsedMinutes: number; remainingMinutes: number; durationMinutes: number;
  objectives: ObjectiveView[]; score: number; medal: 'Gold' | 'Silver' | 'Bronze' | null;
  tip: string; records: Record<string, PersonalRecord>;
};
export const emptyChallengeSave = (): ChallengeSave => ({version: 1, run: null, records: {}});
export const recordKey = (id: string, difficulty: Difficulty) => id + ':' + difficulty;
export const scenarioById = (id: string) => SCENARIOS.find(s => s.id === id);

function consumerDebt(s: GameState) {
  return s.life.cardDebt + s.life.bank.loan + s.life.bank.line + s.life.housing.arrears;
}

function values(s: GameState): Record<Metric, number> {
  return {
    lease: Number(!!s.life.housing.place && !s.life.housing.temporaryUntil),
    reserve: s.cash + s.wallet + s.life.bank.savings - consumerDebt(s) - s.life.studentLoan,
    spendable: s.cash + s.wallet - consumerDebt(s) - s.life.studentLoan,
    debtFree: Number(consumerDebt(s) === 0 && s.cash >= 0 && !s.life.bank.collections),
    shifts: s.shifts, districts: s.visited.length, trips: s.tripCount,
    activityDistricts: new Set(ACTIVITIES.filter(a=>s.community.stamps.includes(a.id)).map(a=>a.district)).size,
    savings: s.life.bank.savings, skill: s.skill, employment: Number(!!s.job), paydays: s.life.paystubs.length,
  };
}

function objectives(run: ChallengeRun): ObjectiveView[] {
  const scenario = scenarioById(run.scenarioId);
  if (!scenario) throw new Error('This challenge version is unavailable.');
  const current = values(run.game);
  return scenario.goals.map(g => ({...g, value: current[g.metric], complete: current[g.metric] >= g.target}));
}

function scoreFor(run: ChallengeRun, checks = objectives(run)) {
  const completed = checks.filter(g => g.complete).length;
  if (run.status !== 'won') return Math.min(59, Math.floor(60 * completed / checks.length));
  const fraction = (run.game.minutes - run.startedMinute) / (run.deadline - run.startedMinute);
  return Math.max(60, Math.min(100, 60 + Math.round(40 * (1 - fraction))));
}
export function challengeView(save: ChallengeSave): ChallengeView | null {
  const r = save.run;
  if (!r) return null;
  const scenario = scenarioById(r.scenarioId);
  if (!scenario) throw new Error('This challenge version is unavailable.');
  const checks = objectives(r), score = scoreFor(r, checks);
  return {
    scenarioId: r.scenarioId, difficulty: r.difficulty, title: scenario.title, status: r.status,
    elapsedMinutes: Math.max(0, r.game.minutes - r.startedMinute),
    remainingMinutes: Math.max(0, r.deadline - r.game.minutes), durationMinutes: r.deadline - r.startedMinute,
    objectives: checks, score, medal: r.status === 'won' ? score >= 84 ? 'Gold' : score >= 72 ? 'Silver' : 'Bronze' : null,
    tip: scenario.tip, records: save.records,
  };
}

function start(save: ChallengeSave, c: Command) {
  if (save.run?.status === 'active') throw new Error('Finish or abandon your current challenge first.');
  const scenario = scenarioById(c.id || '');
  if (!scenario) throw new Error('Choose an available free challenge. Expansion previews are not for sale.');
  if (c.mode !== 'standard' && c.mode !== 'expert') throw new Error('Choose Standard or Expert.');
  const name = typeof c.name === 'string' ? c.name : '';
  const game = newGame({type: 'start', name, path: scenario.path});
  // Fixed starting paths and money; no import from the main city save.
  game.cash = scenario.cash;
  // These are defined challenge budgets, not a real-money purchase.
  save.run = {scenarioId: scenario.id, difficulty: c.mode, startedMinute: game.minutes,
    deadline: game.minutes + scenario.days[c.mode] * 1440, status: 'active', game, randomStep: 0};
  const key = recordKey(scenario.id, c.mode);
  const record = save.records[key] ?? {attempts: 0, wins: 0, bestMinutes: null, bestScore: 0};
  save.records[key] = {...record, attempts: record.attempts + 1};
}

function finishIfNeeded(save: ChallengeSave): string | null {
  const run = save.run!;
  // Judge all conditions simultaneously, after the authoritative action. A late
  // action cannot win; completing exactly at the deadline is allowed.
  if (run.game.minutes <= run.deadline && objectives(run).every(g => g.complete)) {
    run.status = 'won';
    const key = recordKey(run.scenarioId, run.difficulty), record = save.records[key];
    const minutes = run.game.minutes - run.startedMinute;
    save.records[key] = {...record, wins: record.wins + 1,
      bestMinutes: record.bestMinutes === null ? minutes : Math.min(record.bestMinutes, minutes),
      bestScore: Math.max(record.bestScore, scoreFor(run))};
    return 'Challenge completed. Your personal record has been saved.';
  }
  if (run.game.minutes >= run.deadline) {
    run.status = 'expired';
    return 'The game-time deadline has passed. Review the results and retry whenever you choose.';
  }
  return null;
}

// Stable per-scenario random sequence for career applications and legacy transit.
// Non-random actions and rejected requests do not advance it. Saves store the step.
function rollFor(run: ChallengeRun) {
  let n = 2166136261;
  for (const char of run.scenarioId + ':' + run.difficulty + ':' + run.randomStep) {
    n = Math.imul(n ^ char.charCodeAt(0), 16777619);
  }
  n ^= n >>> 16; n = Math.imul(n, 0x7feb352d); n ^= n >>> 15; n = Math.imul(n, 0x846ca68b); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

/** Pure transactional transition; the caller persists the whole result with a revision CAS. */
export function challengeCommand(previous: ChallengeSave, c: Command, now = Date.now()) {
  const save = structuredClone(previous);
  if (save.version !== 1) throw new Error('This challenge save version is unavailable.');
  if (c.type === 'challenge_start') {
    start(save, c);
    return {save, message: 'Challenge started. Your regular life save is unchanged.', notifications: [] as string[]};
  }
  const run = save.run;
  if (!run || run.status !== 'active') throw new Error('Start a new challenge to play.');
  if (c.type === 'challenge_abandon') {
    run.status = 'abandoned';
    return {save, message: 'Challenge abandoned. Your personal bests are unchanged.', notifications: [] as string[]};
  }
  if (c.amount !== undefined && (!Number.isSafeInteger(c.amount) || c.amount < 0)) throw new Error('Enter a valid amount in cents.');
  if (c.progress !== undefined && !Number.isFinite(c.progress)) throw new Error('Invalid movement progress.');
  if (c.point !== undefined && (!Array.isArray(c.point) || c.point.length !== 2 || !c.point.every(Number.isFinite))) throw new Error('Invalid destination.');
  const result = applyCommand(run.game, c, now, rollFor(run));
  run.game = result.state;
  if (['job', 'apply', 'fast', 'transit'].includes(c.type)) run.randomStep++;
  const completion = finishIfNeeded(save);
  return {save, message: completion || result.message, notifications: completion ? [...result.notifications, completion] : result.notifications};
}
export function challengeResponse(save: ChallengeSave, revision: number) {
  return {
    state: save.run?.status === 'active' ? migrateState(save.run.game) : null,
    challenge: challengeView(save), records: save.records, revision,
  };
}
