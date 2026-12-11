import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialTubes, pourReagentIntoTube } from '../chemistry/reactionEngine';
import {
  buildLabReport,
  buildReportFilename,
  formatDeltaTemp,
  serializeLabReportJson,
  upsertTemperatureObservation,
} from './labReport';
import {
  ExperimentHistoryEntry,
  TemperatureObservation,
  TutorExplanationLog,
} from './types';

test('upsertTemperatureObservation merges continuous heating intervals and tracks peak ΔT', () => {
  const t1 = '2026-12-03T10:00:00.000Z';
  const t2 = '2026-12-03T10:00:04.000Z';

  let log: TemperatureObservation[] = [];
  log = upsertTemperatureObservation(log, {
    tubeId: 0,
    tubeLabel: 'Tube 1',
    source: 'burner_heating',
    burnerMode: 'blue',
    startTempC: 25,
    currentTempC: 48,
    reagentSummary: 'Acetaldehyde + Tollens',
    note: 'Heated Tube 1 over Blue Flame',
    timestamp: t1,
  });

  log = upsertTemperatureObservation(log, {
    tubeId: 0,
    tubeLabel: 'Tube 1',
    source: 'burner_heating',
    burnerMode: 'blue',
    startTempC: 48,
    currentTempC: 82.4,
    reagentSummary: 'Acetaldehyde + Tollens',
    note: 'Heated Tube 1 over Blue Flame to 82.4°C',
    timestamp: t2,
  });

  assert.equal(log.length, 1);
  assert.equal(log[0].initialTempC, 25);
  assert.equal(log[0].peakTempC, 82.4);
  assert.equal(log[0].finalTempC, 82.4);
  assert.equal(log[0].deltaTempC, 57.4);
  assert.equal(formatDeltaTemp(log[0].deltaTempC), '+57.4°C');
});

test('buildLabReport compiles history, temperature observations, and AI tutor explanations into valid JSON', () => {
  const tubes = createInitialTubes();
  let t0 = pourReagentIntoTube(tubes[0], 'phenol', 3).tube;
  t0 = pourReagentIntoTube(t0, 'naoh', 3).tube;
  tubes[0] = t0;

  const history: ExperimentHistoryEntry[] = [
    {
      id: 'evt-1',
      timestamp: '2026-12-03T10:01:00.000Z',
      kind: 'reaction_success',
      tubeId: 0,
      tubeLabel: 'Tube 1',
      action: 'Poured NaOH (aq) into Tube 1 containing Phenol',
      reagents: [
        { id: 'phenol', name: 'Phenol', formula: 'C₆H₅OH', volumeMl: 3 },
        { id: 'naoh', name: 'Sodium Hydroxide (aq)', formula: 'NaOH', volumeMl: 3 },
      ],
      temperatureC: 31,
      outcomeStatus: 'REACTION_SUCCESS',
      reactionName: 'Acid-Base Neutralization (Sodium Phenoxide)',
      balancedEquation: 'C₆H₅OH + NaOH → C₆H₅O⁻Na⁺ + H₂O',
      macroscopicObservation: 'Clear homogeneous solution with slight exothermic warmth.',
    },
  ];

  const temperatureLog: TemperatureObservation[] = [
    {
      id: 'temp-1-0',
      timestamp: '2026-12-03T10:01:00.000Z',
      tubeId: 0,
      tubeLabel: 'Tube 1',
      source: 'exothermic_reaction',
      burnerMode: 'off',
      initialTempC: 25,
      peakTempC: 31,
      finalTempC: 31,
      deltaTempC: 6,
      reagentSummary: 'C₆H₅OH + NaOH',
      note: 'Exothermic neutralization heat rise (+6.0°C)',
    },
  ];

  const tutorLog: TutorExplanationLog = {
    diagnoses: [
      {
        id: 'diag-1',
        timestamp: '2026-12-03T10:02:00.000Z',
        tubeLabel: 'Tube 2',
        reagents: ['Acetone (CH₃COCH₃)', "Tollens' Reagent ([Ag(NH₃)₂]⁺)"],
        temperatureC: 75,
        lastAction: "Poured Tollens' Reagent into Tube 2 and heated to 75°C",
        diagnosis: {
          headline: 'Ketones resist mild oxidation by Tollens’ reagent',
          physicalChemistryReasons: [
            {
              factor: 'No C–H Bond on Carbonyl Carbon',
              explanation:
                'Acetone has two C–C bonds attached to the carbonyl carbon; cleaving a C–C bond requires a vigorous oxidizer.',
            },
          ],
          missingCondition: 'An oxidizable aldehydic C–H bond is absent.',
          fixItHint: 'Swap Acetone for Acetaldehyde (CH₃CHO) and heat above 60°C.',
        },
      },
    ],
    quizEvaluations: [
      {
        id: 'quiz-1',
        timestamp: '2026-12-03T10:03:00.000Z',
        tubeLabel: 'Tube 1',
        reactionTitle: 'Sodium Phenoxide Formation',
        questionId: 'q1',
        stageLabel: 'Q1 · Polarity & Roles',
        questionPrompt: 'Identify the nucleophile/base attacking the phenolic proton.',
        studentResponse: 'Hydroxide ion (OH⁻) acts as the base/nucleophile.',
        grade: {
          verdict: 'CORRECT',
          scoreLabel: 'Exact Electron Flow',
          electronFlowCritique: 'Correct: lone pair on OH⁻ abstracts the polarized phenolic H⁺.',
          correctPrinciple: 'Resonance stabilization of phenoxide ion drives deprotonation.',
        },
      },
    ],
    followUpExplanations: [
      {
        id: 'chat-1',
        timestamp: '2026-12-03T10:04:00.000Z',
        tubeLabel: 'Tube 1',
        reactionContext: 'Phenol + NaOH',
        question: 'Why does ethanol not react with NaOH?',
        answer: 'Ethoxide ion lacks benzene-ring resonance delocalization, making ethanol far less acidic than phenol.',
      },
    ],
  };

  const report = buildLabReport({
    sessionStartedAt: '2026-12-03T10:00:00.000Z',
    generatedAt: '2026-12-03T10:05:00.000Z',
    tubes,
    history,
    temperatureLog,
    tutorLog,
  });

  assert.equal(report.schemaVersion, '1.0.0');
  assert.equal(report.summary.successfulReactionsCount, 1);
  assert.equal(report.summary.temperatureEventsCount, 1);
  assert.equal(report.summary.maxObservedTempC, 32);
  assert.equal(report.summary.aiExplanationsCount, 3);
  assert.equal(report.summary.quizCorrectCount, 1);
  assert.equal(report.summary.quizAttemptedCount, 1);

  const json = serializeLabReportJson(report);
  const parsed = JSON.parse(json);
  assert.equal(parsed.experimentHistory.length, 1);
  assert.equal(parsed.observedTemperatureChanges.length, 1);
  assert.equal(parsed.aiTutorExplanations.diagnoses.length, 1);
  assert.equal(parsed.aiTutorExplanations.quizEvaluations.length, 1);
  assert.equal(parsed.aiTutorExplanations.followUpExplanations.length, 1);

  assert.equal(
    buildReportFilename('2026-12-03T10:05:00.000Z'),
    'chembench-lab-report-2026-12-03_10-05-00.json',
  );
});
