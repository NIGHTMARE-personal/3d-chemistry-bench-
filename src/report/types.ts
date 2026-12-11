import { BurnerMode, ReagentId } from '../chemistry/types';
import { DiagnosisResponse, GradeResponse, TutorReactionStatus } from '../tutor/types';

export type LabHistoryEventKind =
  | 'pour'
  | 'heat'
  | 'reaction_success'
  | 'no_reaction'
  | 'burner_toggle'
  | 'wash_reset';

export interface ExperimentHistoryEntry {
  id: string;
  timestamp: string;
  kind: LabHistoryEventKind;
  tubeId: number | null;
  tubeLabel: string | null;
  action: string;
  reagents: Array<{ id: ReagentId; name: string; formula: string; volumeMl: number }>;
  temperatureC: number | null;
  outcomeStatus: TutorReactionStatus | null;
  reactionName: string | null;
  balancedEquation: string | null;
  macroscopicObservation: string | null;
}

export interface TemperatureObservation {
  id: string;
  timestamp: string;
  tubeId: number;
  tubeLabel: string;
  source: 'burner_heating' | 'exothermic_reaction' | 'cooling';
  burnerMode: BurnerMode;
  initialTempC: number;
  peakTempC: number;
  finalTempC: number;
  deltaTempC: number;
  reagentSummary: string;
  note: string;
}

export interface TutorDiagnosisRecord {
  id: string;
  timestamp: string;
  tubeLabel: string;
  reagents: string[];
  temperatureC: number;
  lastAction: string;
  diagnosis: DiagnosisResponse;
}

export interface TutorQuizRecord {
  id: string;
  timestamp: string;
  tubeLabel: string;
  reactionTitle: string;
  questionId: 'q1' | 'q2' | 'q3';
  stageLabel: string;
  questionPrompt: string;
  studentResponse: string;
  grade: GradeResponse;
}

export interface TutorChatRecord {
  id: string;
  timestamp: string;
  tubeLabel: string;
  reactionContext: string;
  question: string;
  answer: string;
}

export interface TutorExplanationLog {
  diagnoses: TutorDiagnosisRecord[];
  quizEvaluations: TutorQuizRecord[];
  followUpExplanations: TutorChatRecord[];
}

export interface ActiveBenchTubeSummary {
  tubeLabel: string;
  reagents: Array<{ name: string; formula: string; volumeMl: number }>;
  totalVolumeMl: number;
  temperatureC: number;
  reactionStatus: TutorReactionStatus | 'IDLE';
  reactionName: string | null;
  balancedEquation: string | null;
}

export interface LabReportDocument {
  schemaVersion: '1.0.0';
  application: string;
  syllabusAlignment: string;
  generatedAt: string;
  sessionStartedAt: string;
  summary: {
    totalHistoryEvents: number;
    successfulReactionsCount: number;
    failedOrUnheatedCount: number;
    temperatureEventsCount: number;
    maxObservedTempC: number;
    aiExplanationsCount: number;
    quizCorrectCount: number;
    quizAttemptedCount: number;
  };
  currentWorkbenchState: ActiveBenchTubeSummary[];
  experimentHistory: ExperimentHistoryEntry[];
  observedTemperatureChanges: TemperatureObservation[];
  aiTutorExplanations: TutorExplanationLog;
}
