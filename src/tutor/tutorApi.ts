import {
  SaltExamGradeResponse,
  SaltObservationEntry,
  TitrationGradeResponse,
  TitrationPracticalId,
  TitrationTrialRecord,
} from '../chemistry/types';
import {
  MolecularAngleExplanation,
  MolecularMechanismId,
  Sn2SubstrateId,
} from '../molecular/types';
import {
  DiagnosisResponse,
  FollowUpMessage,
  GradeResponse,
  LabContextSnapshot,
  QuizPayload,
  QuizQuestion,
} from './types';

export class TutorApiError extends Error {
  status: number;
  code: string;
  rateLimited: boolean;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'TutorApiError';
    this.status = status;
    this.code = code;
    this.rateLimited = status === 429 || code === 'RESOURCE_EXHAUSTED';
  }
}

async function postTutorJson<T>(
  endpoint: string,
  payload: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const errObj = (data ?? {}) as { code?: string; message?: string };
    throw new TutorApiError(
      res.status,
      errObj.code ?? `HTTP_${res.status}`,
      errObj.message ??
        (res.status === 429
          ? 'Rate limit reached (429). Wait a moment and retry.'
          : `Request failed with status ${res.status}.`),
    );
  }

  return data as T;
}

export function requestFailureDiagnosis(
  labContext: LabContextSnapshot,
  signal?: AbortSignal,
): Promise<DiagnosisResponse> {
  return postTutorJson<DiagnosisResponse>('/api/tutor/diagnose', { labContext }, signal);
}

export function requestMechanismQuiz(
  labContext: LabContextSnapshot,
  signal?: AbortSignal,
): Promise<QuizPayload> {
  return postTutorJson<QuizPayload>('/api/tutor/quiz', { labContext }, signal);
}

export function requestAnswerGrade(
  params: {
    labContext: LabContextSnapshot;
    question: QuizQuestion;
    selectedOption: string;
    writtenExplanation: string;
  },
  signal?: AbortSignal,
): Promise<GradeResponse> {
  return postTutorJson<GradeResponse>('/api/tutor/grade', params, signal);
}

export function requestFollowUpReply(
  params: {
    labContext: LabContextSnapshot;
    message: string;
    history: FollowUpMessage[];
  },
  signal?: AbortSignal,
): Promise<{ reply: string }> {
  return postTutorJson<{ reply: string }>('/api/tutor/chat', params, signal);
}

export function requestSaltExamGrade(
  params: {
    hiddenSaltName: string;
    hiddenFormula: string;
    hiddenCation: string;
    hiddenAnion: string;
    hiddenCationGroup: string;
    submittedCation: string;
    submittedAnion: string;
    studentNotes: string;
    observationLog: SaltObservationEntry[];
  },
  signal?: AbortSignal,
): Promise<SaltExamGradeResponse> {
  return postTutorJson<SaltExamGradeResponse>('/api/tutor/salt-exam-grade', params, signal);
}

export function requestTitrationGrade(
  params: {
    practicalId: TitrationPracticalId;
    trueEquivalenceMl: number;
    pipetteVolumeMl: number;
    analyteMolarity: number;
    trials: TitrationTrialRecord[];
    submittedConcordantMl: number;
    submittedMolarity: number;
    submittedStrengthGL: number;
    errorFlags: string[];
  },
  signal?: AbortSignal,
): Promise<TitrationGradeResponse> {
  return postTutorJson<TitrationGradeResponse>('/api/tutor/titration-grade', params, signal);
}

export function requestMolecularAngleExplanation(
  params: {
    mechanismId: MolecularMechanismId;
    progress: number;
    substrateId: Sn2SubstrateId;
    frontsideTest: boolean;
    stageTitle: string;
    centralHybridization: string;
    centralAngleDeg: number;
    geometryName: string;
    stericWarning: string | null;
    selectedAtom?: {
      id: string;
      label: string;
      element: string;
      hybridization: string;
      bondAngleDeg: number;
      partialCharge: string;
    } | null;
  },
  signal?: AbortSignal,
): Promise<MolecularAngleExplanation> {
  return postTutorJson<MolecularAngleExplanation>('/api/tutor/molecular-angle', params, signal);
}
