import { REAGENTS } from '../chemistry/reagents';
import { BurnerMode, ReagentId, TestTubeState } from '../chemistry/types';
import {
  ActiveBenchTubeSummary,
  ExperimentHistoryEntry,
  LabReportDocument,
  TemperatureObservation,
  TutorExplanationLog,
} from './types';

export function formatDeltaTemp(deltaC: number): string {
  const rounded = Number(deltaC.toFixed(1));
  if (rounded > 0) return `+${rounded.toFixed(1)}°C`;
  if (rounded < 0) return `${rounded.toFixed(1)}°C`;
  return '0.0°C';
}

export function buildTubeReagentList(
  tube: TestTubeState,
): Array<{ id: ReagentId; name: string; formula: string; volumeMl: number }> {
  return (Object.entries(tube.contents) as Array<[ReagentId, number]>)
    .filter(([, vol]) => vol > 0.05)
    .map(([id, vol]) => ({
      id,
      name: REAGENTS[id].name,
      formula: REAGENTS[id].formula,
      volumeMl: Number(vol.toFixed(2)),
    }));
}

/**
 * Merges or appends a temperature excursion into the observed temperature log
 * so continuous heating of the same tube produces one clean interval record
 * with accurate initial, peak, final, and ΔT values instead of dozens of noisy rows.
 */
export function upsertTemperatureObservation(
  existing: TemperatureObservation[],
  params: {
    tubeId: number;
    tubeLabel: string;
    source: TemperatureObservation['source'];
    burnerMode: BurnerMode;
    startTempC: number;
    currentTempC: number;
    reagentSummary: string;
    note: string;
    timestamp: string;
    mergeWindowMs?: number;
  },
): TemperatureObservation[] {
  const mergeWindowMs = params.mergeWindowMs ?? 12_000;
  const last = existing[existing.length - 1];
  const nowMs = Date.parse(params.timestamp);
  const lastMs = last ? Date.parse(last.timestamp) : 0;

  const canMerge =
    last &&
    last.tubeId === params.tubeId &&
    last.source === params.source &&
    Number.isFinite(nowMs) &&
    Number.isFinite(lastMs) &&
    Math.abs(nowMs - lastMs) <= mergeWindowMs;

  if (canMerge) {
    const peakTempC = Number(Math.max(last.peakTempC, params.currentTempC).toFixed(1));
    const finalTempC = Number(params.currentTempC.toFixed(1));
    const deltaTempC = Number((peakTempC - last.initialTempC).toFixed(1));
    const updated: TemperatureObservation = {
      ...last,
      timestamp: params.timestamp,
      burnerMode: params.burnerMode,
      peakTempC,
      finalTempC,
      deltaTempC,
      reagentSummary: params.reagentSummary || last.reagentSummary,
      note: params.note,
    };
    return [...existing.slice(0, -1), updated];
  }

  const initialTempC = Number(params.startTempC.toFixed(1));
  const finalTempC = Number(params.currentTempC.toFixed(1));
  const peakTempC = Number(Math.max(initialTempC, finalTempC).toFixed(1));
  const deltaTempC = Number((finalTempC - initialTempC).toFixed(1));

  const next: TemperatureObservation = {
    id: `temp-${existing.length + 1}-${params.tubeId}`,
    timestamp: params.timestamp,
    tubeId: params.tubeId,
    tubeLabel: params.tubeLabel,
    source: params.source,
    burnerMode: params.burnerMode,
    initialTempC,
    peakTempC,
    finalTempC,
    deltaTempC,
    reagentSummary: params.reagentSummary || 'Empty glass tube',
    note: params.note,
  };

  return [...existing, next];
}

export function buildLabReport(params: {
  sessionStartedAt: string;
  generatedAt?: string;
  tubes: TestTubeState[];
  history: ExperimentHistoryEntry[];
  temperatureLog: TemperatureObservation[];
  tutorLog: TutorExplanationLog;
}): LabReportDocument {
  const generatedAt = params.generatedAt ?? new Date().toISOString();

  const currentWorkbenchState: ActiveBenchTubeSummary[] = params.tubes.map((t) => {
    const reagents = buildTubeReagentList(t).map(({ name, formula, volumeMl }) => ({
      name,
      formula,
      volumeMl,
    }));
    const rxn = t.activeReaction;
    const reactionStatus: ActiveBenchTubeSummary['reactionStatus'] = !rxn
      ? 'IDLE'
      : rxn.isReaction && !rxn.waitingForHeat
        ? 'REACTION_SUCCESS'
        : 'NO_REACTION';

    return {
      tubeLabel: t.label,
      reagents,
      totalVolumeMl: Number(t.totalVolumeMl.toFixed(2)),
      temperatureC: Number(t.temperatureC.toFixed(1)),
      reactionStatus,
      reactionName: rxn?.ncertName ?? null,
      balancedEquation: rxn?.balancedEquation ?? null,
    };
  });

  const successfulReactionsCount = params.history.filter(
    (e) => e.kind === 'reaction_success',
  ).length;
  const failedOrUnheatedCount = params.history.filter(
    (e) => e.kind === 'no_reaction',
  ).length;

  const allTemps = [
    25,
    ...params.tubes.map((t) => t.temperatureC),
    ...params.temperatureLog.map((o) => o.peakTempC),
    ...params.history
      .map((h) => h.temperatureC)
      .filter((v): v is number => typeof v === 'number'),
  ];
  const maxObservedTempC = Number(Math.max(...allTemps).toFixed(1));

  const aiExplanationsCount =
    params.tutorLog.diagnoses.length +
    params.tutorLog.quizEvaluations.length +
    params.tutorLog.followUpExplanations.length;

  const quizCorrectCount = params.tutorLog.quizEvaluations.filter(
    (q) => q.grade.verdict === 'CORRECT',
  ).length;

  return {
    schemaVersion: '1.0.0',
    application: 'ChemBench 3D — NCERT Class 12 Virtual Chemistry Lab',
    syllabusAlignment: 'Class 12 NCERT & MP Board Organic & Analytical Practical Chemistry',
    generatedAt,
    sessionStartedAt: params.sessionStartedAt,
    summary: {
      totalHistoryEvents: params.history.length,
      successfulReactionsCount,
      failedOrUnheatedCount,
      temperatureEventsCount: params.temperatureLog.length,
      maxObservedTempC,
      aiExplanationsCount,
      quizCorrectCount,
      quizAttemptedCount: params.tutorLog.quizEvaluations.length,
    },
    currentWorkbenchState,
    experimentHistory: params.history,
    observedTemperatureChanges: params.temperatureLog,
    aiTutorExplanations: params.tutorLog,
  };
}

export function serializeLabReportJson(report: LabReportDocument): string {
  return JSON.stringify(report, null, 2);
}

export function buildReportFilename(generatedAtIso: string): string {
  const safeStamp = generatedAtIso
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19);
  return `chembench-lab-report-${safeStamp}.json`;
}
