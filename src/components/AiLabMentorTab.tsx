import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Flame,
  RefreshCw,
  Send,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { getNoReactionSignature, getSuccessSignature } from '../tutor/labContext';
import {
  requestAnswerGrade,
  requestFailureDiagnosis,
  requestFollowUpReply,
  requestMechanismQuiz,
  TutorApiError,
} from '../tutor/tutorApi';
import {
  DiagnosisResponse,
  FollowUpMessage,
  GradeResponse,
  LabContextSnapshot,
  QuizPayload,
  QuizQuestion,
} from '../tutor/types';

interface AiLabMentorTabProps {
  labContext: LabContextSnapshot;
  onRecordDiagnosis: (ctx: LabContextSnapshot, diagnosis: DiagnosisResponse) => void;
  onRecordQuizEvaluation: (params: {
    ctx: LabContextSnapshot;
    reactionTitle: string;
    question: QuizQuestion;
    studentResponse: string;
    grade: GradeResponse;
  }) => void;
  onRecordFollowUp: (params: {
    ctx: LabContextSnapshot;
    question: string;
    answer: string;
  }) => void;
}

interface QuestionDraft {
  selectedOption: string;
  writtenExplanation: string;
  grading: boolean;
  grade: GradeResponse | null;
  error: string | null;
}

const EMPTY_DRAFT: QuestionDraft = {
  selectedOption: '',
  writtenExplanation: '',
  grading: false,
  grade: null,
  error: null,
};

function LoadingSkeleton({ label }: { label: string }) {
  return (
    <div
      className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-2.5"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="text-[11px] font-mono-chem text-sky-300/90">{label}</div>
      <div className="h-3.5 w-3/4 rounded bg-slate-800 animate-pulse" />
      <div className="h-3 w-full rounded bg-slate-800/80 animate-pulse" />
      <div className="h-3 w-5/6 rounded bg-slate-800/70 animate-pulse" />
    </div>
  );
}

export const AiLabMentorTab: React.FC<AiLabMentorTabProps> = ({
  labContext,
  onRecordDiagnosis,
  onRecordQuizEvaluation,
  onRecordFollowUp,
}) => {
  // Caches keyed by reaction signature so switching tabs never drops work or spams API calls
  const [diagnosisCache, setDiagnosisCache] = useState<Record<string, DiagnosisResponse>>({});
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState<{ message: string; rateLimited: boolean } | null>(
    null,
  );
  const lastAutoTriggeredSigRef = useRef<string | null>(null);

  const [quizCache, setQuizCache] = useState<Record<string, QuizPayload>>({});
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<{ message: string; rateLimited: boolean } | null>(
    null,
  );
  const [drafts, setDrafts] = useState<Record<string, QuestionDraft>>({});

  // Pinned Follow-Up chat state
  const [messages, setMessages] = useState<FollowUpMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const noRxnSig = useMemo(() => getNoReactionSignature(labContext), [labContext]);
  const successSig = useMemo(() => getSuccessSignature(labContext), [labContext]);

  const activeDiagnosis = noRxnSig ? diagnosisCache[noRxnSig] ?? null : null;
  const activeQuiz = successSig ? quizCache[successSig] ?? null : null;

  const runDiagnosis = useCallback(
    async (ctx: LabContextSnapshot, sig: string, force = false) => {
      if (!force && diagnosisCache[sig]) return;
      setDiagLoading(true);
      setDiagError(null);
      try {
        const result = await requestFailureDiagnosis(ctx);
        setDiagnosisCache((prev) => ({ ...prev, [sig]: result }));
        onRecordDiagnosis(ctx, result);
      } catch (err) {
        if (err instanceof TutorApiError) {
          setDiagError({ message: err.message, rateLimited: err.rateLimited });
        } else {
          setDiagError({
            message: err instanceof Error ? err.message : 'Unable to reach AI Lab Mentor.',
            rateLimited: false,
          });
        }
      } finally {
        setDiagLoading(false);
      }
    },
    [diagnosisCache, onRecordDiagnosis],
  );

  // Auto-Trigger Failed Experiment Diagnostician whenever active tube hits NO_REACTION (with >= 2 reagents)
  useEffect(() => {
    if (!noRxnSig) return;
    if (diagnosisCache[noRxnSig]) return;
    if (lastAutoTriggeredSigRef.current === noRxnSig) return;
    lastAutoTriggeredSigRef.current = noRxnSig;
    void runDiagnosis(labContext, noRxnSig, false);
  }, [noRxnSig, diagnosisCache, labContext, runDiagnosis]);

  const handleStartQuiz = async () => {
    if (!successSig) return;
    setQuizLoading(true);
    setQuizError(null);
    try {
      const payload = await requestMechanismQuiz(labContext);
      setQuizCache((prev) => ({ ...prev, [successSig]: payload }));
    } catch (err) {
      if (err instanceof TutorApiError) {
        setQuizError({ message: err.message, rateLimited: err.rateLimited });
      } else {
        setQuizError({
          message: err instanceof Error ? err.message : 'Failed to generate mechanism quiz.',
          rateLimited: false,
        });
      }
    } finally {
      setQuizLoading(false);
    }
  };

  const getDraftKey = (sig: string, qId: string) => `${sig}::${qId}`;

  const updateDraft = (sig: string, qId: string, patch: Partial<QuestionDraft>) => {
    const key = getDraftKey(sig, qId);
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? EMPTY_DRAFT), ...patch },
    }));
  };

  const handleGradeQuestion = async (sig: string, quizTitle: string, question: QuizQuestion) => {
    const key = getDraftKey(sig, question.id);
    const current = drafts[key] ?? EMPTY_DRAFT;
    const hasAnswer =
      current.selectedOption.trim().length > 0 || current.writtenExplanation.trim().length > 0;
    if (!hasAnswer) {
      updateDraft(sig, question.id, {
        error: 'Select an option or type a brief mechanistic justification first.',
      });
      return;
    }

    updateDraft(sig, question.id, { grading: true, error: null });
    try {
      const grade = await requestAnswerGrade({
        labContext,
        question,
        selectedOption: current.selectedOption,
        writtenExplanation: current.writtenExplanation,
      });
      updateDraft(sig, question.id, { grading: false, grade, error: null });

      const studentResponse = [
        current.selectedOption ? `Choice: ${current.selectedOption}` : null,
        current.writtenExplanation.trim()
          ? `Note: ${current.writtenExplanation.trim()}`
          : null,
      ]
        .filter(Boolean)
        .join(' | ');

      onRecordQuizEvaluation({
        ctx: labContext,
        reactionTitle: quizTitle,
        question,
        studentResponse,
        grade,
      });
    } catch (err) {
      const msg =
        err instanceof TutorApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Grading failed. Retry in a moment.';
      updateDraft(sig, question.id, { grading: false, error: msg });
    }
  };

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    const userMsg: FollowUpMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      const { reply } = await requestFollowUpReply({
        labContext,
        message: trimmed,
        history: messages,
      });
      const mentorMsg: FollowUpMessage = {
        id: `m-${Date.now()}`,
        role: 'mentor',
        text: reply,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, mentorMsg]);
      onRecordFollowUp({ ctx: labContext, question: trimmed, answer: reply });
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      });
    } catch (err) {
      setChatError(
        err instanceof TutorApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to send follow-up right now.',
      );
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Scrollable Mentor Workspace */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto lab-scroll p-4 space-y-4 text-xs text-slate-300 leading-relaxed"
      >
        {/* Live Context Injection Strip */}
        <div className="rounded-lg border border-slate-800 bg-[#080c14] px-3 py-2.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-chem text-[11px] text-slate-400">
              Live Context · {labContext.tubeLabel} · {labContext.temperatureC.toFixed(0)}°C ·{' '}
              {labContext.burnerActive ? `${labContext.burnerMode} flame` : 'burner off'}
            </span>
            <span
              className={`font-mono-chem text-[10px] font-semibold uppercase tracking-wide ${
                labContext.reactionStatus === 'REACTION_SUCCESS'
                  ? 'text-emerald-300'
                  : 'text-orange-300'
              }`}
            >
              {labContext.reactionStatus}
            </span>
          </div>
          <div className="text-[11px] text-slate-200 font-mono-chem truncate">
            {labContext.reagents.length > 0
              ? labContext.reagents.map((r) => `${r.formula} (${r.volumeMl} mL)`).join(' + ')
              : 'No reagents inside active tube yet'}
          </div>
          <div className="text-[11px] text-slate-400 truncate">{labContext.lastAction}</div>
        </div>

        {/* MODE 1: FAILED EXPERIMENT DIAGNOSTICIAN (AUTO-TRIGGER ON NO_REACTION) */}
        {noRxnSig && (
          <section aria-label="Failed Experiment Diagnostician" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-300">
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span>Failed Experiment Diagnostician</span>
              </div>
              <button
                type="button"
                disabled={diagLoading}
                onClick={() => {
                  lastAutoTriggeredSigRef.current = noRxnSig;
                  void runDiagnosis(labContext, noRxnSig, true);
                }}
                className="px-2 py-1 rounded border border-slate-700 text-[11px] text-slate-300 hover:text-white hover:border-slate-500 disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
              >
                <RefreshCw className={`w-3 h-3 ${diagLoading ? 'animate-spin' : ''}`} />
                <span>Re-diagnose</span>
              </button>
            </div>

            {diagLoading && (
              <LoadingSkeleton label="Analyzing bond polarity, activation barrier, and reagent compatibility..." />
            )}

            {diagError && !diagLoading && (
              <div className="rounded-lg border border-rose-800/70 bg-rose-950/35 p-3 space-y-2">
                <div className="flex items-start gap-2 text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {diagError.rateLimited
                        ? 'Rate Limit Reached (429)'
                        : 'AI Mentor Unavailable'}
                    </div>
                    <p className="text-[11px] text-rose-200/90">{diagError.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void runDiagnosis(labContext, noRxnSig, true)}
                  className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-[11px] font-medium text-rose-100 hover:bg-rose-500/30"
                >
                  Retry Diagnosis
                </button>
              </div>
            )}

            {activeDiagnosis && !diagLoading && (
              <div
                data-testid="mentor-diagnosis-card"
                className="rounded-lg border border-orange-900/60 bg-orange-950/15 p-3.5 space-y-3"
              >
                <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                  {activeDiagnosis.headline}
                </h3>

                <div className="space-y-2">
                  {activeDiagnosis.physicalChemistryReasons.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-slate-800/90 bg-[#090e18] p-2.5 space-y-0.5"
                    >
                      <div className="text-[11px] font-semibold text-sky-300">
                        {item.factor}
                      </div>
                      <p className="text-xs text-slate-300">{item.explanation}</p>
                    </div>
                  ))}
                </div>

                <div className="text-xs text-slate-300">
                  <span className="font-semibold text-slate-200">Missing Condition: </span>
                  {activeDiagnosis.missingCondition}
                </div>

                <div className="rounded-md border border-amber-700/50 bg-amber-950/35 px-3 py-2 flex items-start gap-2">
                  <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-100">
                    <span className="font-semibold text-amber-300">Fix It: </span>
                    {activeDiagnosis.fixItHint}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* MODE 2: SOCRATIC MECHANISM QUIZZER (ON REACTION_SUCCESS) */}
        {successSig && (
          <section aria-label="Socratic Mechanism Quizzer" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <Brain className="w-3.5 h-3.5 shrink-0" />
                <span>Socratic Mechanism Quizzer</span>
              </div>
              <button
                type="button"
                disabled={quizLoading}
                onClick={handleStartQuiz}
                className="px-3 py-1.5 rounded-md bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{activeQuiz ? 'New Quiz' : 'Quiz Me'}</span>
              </button>
            </div>

            {!activeQuiz && !quizLoading && !quizError && (
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-1.5">
                <div className="text-xs font-medium text-slate-100">
                  Test Your Electron-Flow Logic
                </div>
                <p className="text-xs text-slate-400">
                  Click <strong className="text-sky-300">Quiz Me</strong> for a 3-stage viva
                  challenge tied to{' '}
                  <span className="text-slate-200">{labContext.reactionName}</span>:
                  Polarity &amp; Roles, Intermediate Stability, and an NCERT/MP Board trap.
                </p>
              </div>
            )}

            {quizLoading && (
              <LoadingSkeleton label="Generating 3-stage Socratic mechanism challenge from live reaction..." />
            )}

            {quizError && !quizLoading && (
              <div className="rounded-lg border border-rose-800/70 bg-rose-950/35 p-3 space-y-2">
                <div className="flex items-start gap-2 text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {quizError.rateLimited
                        ? 'Rate Limit Reached (429)'
                        : 'Quiz Generation Failed'}
                    </div>
                    <p className="text-[11px] text-rose-200/90">{quizError.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleStartQuiz}
                  className="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-500/40 text-[11px] font-medium text-rose-100 hover:bg-rose-500/30"
                >
                  Retry Quiz Me
                </button>
              </div>
            )}

            {activeQuiz && !quizLoading && (
              <div data-testid="mentor-quiz-list" className="space-y-3">
                {activeQuiz.questions.map((q) => {
                  const key = getDraftKey(successSig, q.id);
                  const draft = drafts[key] ?? EMPTY_DRAFT;
                  return (
                    <article
                      key={q.id}
                      data-testid={`quiz-card-${q.id}`}
                      className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-chem font-semibold text-sky-300">
                          {q.stageLabel}
                        </span>
                        {draft.grade && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                              draft.grade.verdict === 'CORRECT'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            }`}
                          >
                            {draft.grade.verdict === 'CORRECT' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <AlertCircle className="w-3 h-3" />
                            )}
                            <span>
                              {draft.grade.verdict === 'CORRECT' ? 'Correct' : 'Logic Flaw'}
                            </span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-medium text-slate-100 leading-snug">
                        {q.prompt}
                      </p>

                      <div className="space-y-1.5" role="radiogroup" aria-label={q.stageLabel}>
                        {q.options.map((opt, oIdx) => {
                          const selected = draft.selectedOption === opt;
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() =>
                                updateDraft(successSig, q.id, {
                                  selectedOption: opt,
                                  error: null,
                                })
                              }
                              className={`w-full text-left px-2.5 py-2 rounded-md border text-xs transition-colors ${
                                selected
                                  ? 'border-sky-400/70 bg-sky-500/15 text-sky-100'
                                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600 hover:text-slate-100'
                              }`}
                            >
                              <span className="font-mono-chem text-slate-500 mr-2">
                                {String.fromCharCode(65 + oIdx)}.
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor={`explain-${key}`}
                          className="block text-[11px] text-slate-400"
                        >
                          Optional: State your electron-flow reasoning
                        </label>
                        <input
                          id={`explain-${key}`}
                          type="text"
                          value={draft.writtenExplanation}
                          onChange={(e) =>
                            updateDraft(successSig, q.id, {
                              writtenExplanation: e.target.value,
                              error: null,
                            })
                          }
                          placeholder="e.g., Lone pair on O attacks δ+ carbon..."
                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-800 bg-[#0b111d] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      {draft.error && (
                        <div className="text-[11px] text-rose-300">{draft.error}</div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500 truncate">
                          Focus: {q.conceptFocus}
                        </span>
                        <button
                          type="button"
                          disabled={draft.grading}
                          onClick={() =>
                            void handleGradeQuestion(successSig, activeQuiz.reactionTitle, q)
                          }
                          className="px-3 py-1.5 rounded-md border border-sky-500/50 bg-sky-500/15 text-sky-200 text-xs font-medium hover:bg-sky-500/25 disabled:opacity-45 whitespace-nowrap"
                        >
                          {draft.grading
                            ? 'Grading...'
                            : draft.grade
                              ? 'Re-check Logic'
                              : 'Check Logic'}
                        </button>
                      </div>

                      {draft.grade && (
                        <div
                          className={`rounded-md border p-2.5 space-y-1 text-xs ${
                            draft.grade.verdict === 'CORRECT'
                              ? 'border-emerald-800/70 bg-emerald-950/25 text-emerald-100'
                              : 'border-rose-800/70 bg-rose-950/25 text-rose-100'
                          }`}
                        >
                          <div className="font-semibold text-[11px]">
                            {draft.grade.scoreLabel}
                          </div>
                          <p className="text-xs leading-relaxed">
                            {draft.grade.electronFlowCritique}
                          </p>
                          <div className="pt-1 border-t border-white/10 text-[11px] text-slate-200">
                            <span className="font-semibold text-sky-300">Principle: </span>
                            {draft.grade.correctPrinciple}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Idle / Single Reagent Guidance */}
        {!noRxnSig && !successSig && (
          <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 space-y-1.5">
            <div className="text-xs font-semibold text-slate-100">
              AI Lab Mentor Standing By
            </div>
            <p className="text-xs text-slate-400">
              Mix two reagents in any test tube. Incompatible mixes or unheated reactions
              automatically trigger the <strong className="text-orange-300">Diagnostician</strong>;
              completed reactions unlock the{' '}
              <strong className="text-sky-300">Socratic Quizzer</strong>. You can also ask any
              Class 12 mechanism question below.
            </p>
          </div>
        )}

        {/* Follow-Up Conversation Thread */}
        {messages.length > 0 && (
          <section aria-label="Follow-up conversation" className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] font-semibold text-slate-400">
              Mentor Discussion
            </div>
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-sky-500/15 border border-sky-500/30 text-sky-100 ml-6'
                    : 'bg-[#080c14] border border-slate-800 text-slate-200 mr-3'
                }`}
              >
                <div className="text-[10px] font-mono-chem uppercase text-slate-400 mb-0.5">
                  {m.role === 'user' ? 'You' : 'AI Lab Mentor'}
                </div>
                <p className="whitespace-pre-wrap">{m.text}</p>
              </div>
            ))}
          </section>
        )}

        {chatLoading && <LoadingSkeleton label="Formulating mechanistic answer..." />}

        {chatError && (
          <div className="rounded-md border border-rose-800/70 bg-rose-950/30 px-3 py-2 text-[11px] text-rose-200">
            {chatError}
          </div>
        )}
      </div>

      {/* Pinned Ask Follow-Up Input */}
      <form
        onSubmit={handleSendFollowUp}
        className="shrink-0 p-3 border-t border-slate-800 bg-[#090e18] flex items-center gap-2"
      >
        <label htmlFor="mentor-followup-input" className="sr-only">
          Ask Follow-Up chemistry question
        </label>
        <input
          id="mentor-followup-input"
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="Ask Follow-Up (e.g., Why doesn't acetone reduce Tollens'?)"
          className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-700/80 bg-[#0d1320] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
        />
        <button
          type="submit"
          disabled={chatLoading || !chatInput.trim()}
          aria-label="Send follow-up question"
          className="px-3 py-2 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Ask</span>
        </button>
      </form>
    </div>
  );
};
