import { BurnerMode, ReagentId, WorkspaceMode } from '../chemistry/types';

export interface LabReagentSnapshot {
  id: ReagentId;
  name: string;
  formula: string;
  volumeMl: number;
}

export type TutorReactionStatus = 'REACTION_SUCCESS' | 'NO_REACTION';

export interface LabContextSnapshot {
  workspaceMode?: WorkspaceMode;
  tubeId: number;
  tubeLabel: string;
  reagents: LabReagentSnapshot[];
  saltSampleLabel?: string | null;
  temperatureC: number;
  burnerMode: BurnerMode;
  burnerActive: boolean;
  isHeatingActiveTube: boolean;
  reactionStatus: TutorReactionStatus;
  reactionId: string | null;
  reactionName: string | null;
  productSummary: string | null;
  waitingForHeat: boolean;
  minTempC: number | null;
  commonIonWarning?: string | null;
  kspSummary?: string | null;
  activeFlameSummary?: string | null;
  titrationSummary?: string | null;
  molecularSummary?: string | null;
  lastAction: string;
}

export interface PhysicalChemistryFactor {
  factor: string;
  explanation: string;
}

export interface DiagnosisResponse {
  headline: string;
  physicalChemistryReasons: PhysicalChemistryFactor[];
  missingCondition: string;
  fixItHint: string;
}

export interface QuizQuestion {
  id: 'q1' | 'q2' | 'q3';
  stageLabel: string;
  prompt: string;
  options: string[];
  conceptFocus: string;
}

export interface QuizPayload {
  reactionTitle: string;
  questions: QuizQuestion[];
}

export interface GradeResponse {
  verdict: 'CORRECT' | 'LOGIC_FLAW';
  scoreLabel: string;
  electronFlowCritique: string;
  correctPrinciple: string;
}

export interface FollowUpMessage {
  id: string;
  role: 'user' | 'mentor';
  text: string;
  timestamp: string;
}
