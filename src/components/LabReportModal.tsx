import React, { useMemo, useState } from 'react';
import {
  Brain,
  Check,
  Code2,
  Copy,
  Download,
  FileJson,
  Flame,
  FlaskConical,
  Trash2,
  X,
} from 'lucide-react';
import { TestTubeState } from '../chemistry/types';
import {
  buildLabReport,
  buildReportFilename,
  formatDeltaTemp,
  serializeLabReportJson,
} from '../report/labReport';
import {
  ExperimentHistoryEntry,
  TemperatureObservation,
  TutorExplanationLog,
} from '../report/types';

interface LabReportModalProps {
  open: boolean;
  onClose: () => void;
  sessionStartedAt: string;
  tubes: TestTubeState[];
  history: ExperimentHistoryEntry[];
  temperatureLog: TemperatureObservation[];
  tutorLog: TutorExplanationLog;
  onClearReportLog: () => void;
}

type ReportViewTab = 'summary' | 'json';

export const LabReportModal: React.FC<LabReportModalProps> = ({
  open,
  onClose,
  sessionStartedAt,
  tubes,
  history,
  temperatureLog,
  tutorLog,
  onClearReportLog,
}) => {
  const [viewTab, setViewTab] = useState<ReportViewTab>('summary');
  const [savedFilename, setSavedFilename] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const report = useMemo(() => {
    if (!open) return null;
    return buildLabReport({
      sessionStartedAt,
      tubes,
      history,
      temperatureLog,
      tutorLog,
    });
  }, [open, sessionStartedAt, tubes, history, temperatureLog, tutorLog]);

  const jsonPreview = useMemo(() => {
    if (!report) return '';
    return serializeLabReportJson(report);
  }, [report]);

  if (!open || !report) return null;

  const handleDownloadJson = () => {
    const filename = buildReportFilename(report.generatedAt);
    const blob = new Blob([jsonPreview], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSavedFilename(filename);
    window.setTimeout(() => setSavedFilename(null), 3500);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonPreview);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const totalAiEntries = report.summary.aiExplanationsCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-report-title"
    >
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-xl border border-slate-700/80 bg-[#0c1220] shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono-chem text-sky-400">
              <FileJson className="w-4 h-4 shrink-0" />
              <span>NCERT Class 12 Practical Lab Report</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400">v{report.schemaVersion}</span>
            </div>
            <h2
              id="lab-report-title"
              className="mt-1 text-lg font-semibold text-slate-100 leading-snug"
            >
              Session Experiment &amp; AI Mentor Summary
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Lab Report"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Key Metrics Strip (unboxed clean dividers) */}
        <div className="px-5 py-3 bg-[#080c15] border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="text-slate-400">Events </span>
              <strong
                data-testid="report-events-count"
                className="font-mono-chem text-slate-100"
              >
                {report.summary.totalHistoryEvents}
              </strong>
            </div>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">Reactions </span>
              <strong className="font-mono-chem text-emerald-300">
                {report.summary.successfulReactionsCount}
              </strong>
            </div>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">Peak Temp </span>
              <strong className="font-mono-chem text-amber-300">
                {report.summary.maxObservedTempC.toFixed(1)}°C
              </strong>
            </div>
            <span aria-hidden="true" className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">AI Explanations </span>
              <strong
                data-testid="report-ai-count"
                className="font-mono-chem text-sky-300"
              >
                {totalAiEntries}
              </strong>
            </div>
          </div>

          {/* Summary vs Raw JSON View Toggle */}
          <div
            role="tablist"
            aria-label="Lab report view format"
            className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === 'summary'}
              onClick={() => setViewTab('summary')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                viewTab === 'summary'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Structured Summary
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === 'json'}
              onClick={() => setViewTab('json')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap flex items-center gap-1 transition-colors ${
                viewTab === 'json'
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>JSON Preview</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto lab-scroll p-5 space-y-5 text-xs text-slate-300">
          {viewTab === 'summary' ? (
            <>
              {/* Section 1: Experiment History */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <FlaskConical className="w-4 h-4 text-sky-400" />
                  <h3>Experiment History ({report.experimentHistory.length})</h3>
                </div>

                {report.experimentHistory.length === 0 ? (
                  <p className="rounded-lg border border-slate-800 bg-[#080c14] p-3 text-slate-400">
                    No bench actions logged yet. Drag a reagent bottle over a test tube to pour,
                    mix reactants, or ignite the Bunsen burner.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {report.experimentHistory.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-lg border border-slate-800 bg-[#080c14] px-3.5 py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-100">{entry.action}</span>
                          <span className="font-mono-chem text-[11px] text-slate-500 shrink-0">
                            {formatTime(entry.timestamp)}
                            {entry.temperatureC !== null
                              ? ` · ${entry.temperatureC.toFixed(0)}°C`
                              : ''}
                          </span>
                        </div>
                        {entry.reactionName && (
                          <div className="text-[11px] text-sky-300 font-medium">
                            {entry.reactionName}
                            {entry.outcomeStatus ? ` (${entry.outcomeStatus})` : ''}
                          </div>
                        )}
                        {entry.balancedEquation && (
                          <div className="font-mono-chem text-[11px] text-slate-300">
                            {entry.balancedEquation}
                          </div>
                        )}
                        {entry.macroscopicObservation && (
                          <p className="text-[11px] text-slate-400">
                            {entry.macroscopicObservation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 2: Observed Temperature Changes */}
              <section className="space-y-2.5 pt-1 border-t border-slate-800/80">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 pt-2">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <h3>
                    Observed Temperature Changes ({report.observedTemperatureChanges.length})
                  </h3>
                </div>

                {report.observedTemperatureChanges.length === 0 ? (
                  <p className="rounded-lg border border-slate-800 bg-[#080c14] p-3 text-slate-400">
                    No significant thermal changes recorded yet (all tubes remained at ambient
                    25°C). Heat a tube over the Bunsen burner or trigger an exothermic neutralization
                    such as Phenol + NaOH to log thermal shifts.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {report.observedTemperatureChanges.map((obs) => (
                      <div
                        key={obs.id}
                        className="rounded-lg border border-slate-800 bg-[#080c14] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-medium text-slate-100">
                            {obs.tubeLabel} · {obs.note}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-chem">
                            {obs.reagentSummary} ·{' '}
                            {obs.source === 'exothermic_reaction'
                              ? 'Exothermic Reaction'
                              : `Burner (${obs.burnerMode} flame)`}
                          </div>
                        </div>
                        <div className="text-right font-mono-chem shrink-0">
                          <div className="text-amber-300 font-semibold">
                            {obs.initialTempC.toFixed(1)}°C → {obs.peakTempC.toFixed(1)}°C
                          </div>
                          <div className="text-[11px] text-sky-300">
                            ΔT {formatDeltaTemp(obs.deltaTempC)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 3: AI Tutor Explanations */}
              <section className="space-y-2.5 pt-1 border-t border-slate-800/80">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 pt-2">
                  <Brain className="w-4 h-4 text-sky-400" />
                  <h3>AI Lab Mentor Explanations ({totalAiEntries})</h3>
                </div>

                {totalAiEntries === 0 ? (
                  <p className="rounded-lg border border-slate-800 bg-[#080c14] p-3 text-slate-400">
                    No AI Lab Mentor explanations captured yet. Trigger a No-Reaction diagnosis,
                    complete a Socratic quiz question, or ask a follow-up question in the AI Lab
                    Mentor tab.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {report.aiTutorExplanations.diagnoses.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-lg border border-orange-900/50 bg-orange-950/15 p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-orange-300">
                            Failed Experiment Diagnosis · {d.tubeLabel}
                          </span>
                          <span className="font-mono-chem text-slate-500">
                            {d.temperatureC.toFixed(0)}°C
                          </span>
                        </div>
                        <div className="font-semibold text-slate-100">
                          {d.diagnosis.headline}
                        </div>
                        <ul className="space-y-1 text-slate-300">
                          {d.diagnosis.physicalChemistryReasons.map((r, i) => (
                            <li key={i}>
                              <strong className="text-sky-300">{r.factor}:</strong>{' '}
                              {r.explanation}
                            </li>
                          ))}
                        </ul>
                        <div className="text-amber-200">
                          <strong className="text-amber-300">Fix It:</strong>{' '}
                          {d.diagnosis.fixItHint}
                        </div>
                      </div>
                    ))}

                    {report.aiTutorExplanations.quizEvaluations.map((q) => (
                      <div
                        key={q.id}
                        className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-sky-300">
                            {q.stageLabel} · {q.reactionTitle}
                          </span>
                          <span
                            className={`font-semibold ${
                              q.grade.verdict === 'CORRECT'
                                ? 'text-emerald-300'
                                : 'text-rose-300'
                            }`}
                          >
                            {q.grade.verdict === 'CORRECT' ? 'Correct' : 'Logic Flaw'}
                          </span>
                        </div>
                        <div className="text-slate-200">{q.questionPrompt}</div>
                        <div className="text-[11px] text-slate-400">
                          Your answer: {q.studentResponse}
                        </div>
                        <p className="text-slate-300">{q.grade.electronFlowCritique}</p>
                        <div className="text-[11px] text-sky-200">
                          Principle: {q.grade.correctPrinciple}
                        </div>
                      </div>
                    ))}

                    {report.aiTutorExplanations.followUpExplanations.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-1"
                      >
                        <div className="text-[11px] font-semibold text-sky-300">
                          Follow-Up Q&amp;A · {c.tubeLabel} ({c.reactionContext})
                        </div>
                        <div className="text-slate-100 font-medium">Q: {c.question}</div>
                        <p className="text-slate-300 whitespace-pre-wrap">A: {c.answer}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            <pre
              data-testid="lab-report-json-preview"
              className="rounded-lg border border-slate-800 bg-[#070b12] p-4 font-mono-chem text-[11px] text-sky-100/90 overflow-x-auto leading-relaxed select-text"
            >
              {jsonPreview}
            </pre>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#090e18] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearReportLog}
              disabled={
                report.experimentHistory.length === 0 &&
                report.observedTemperatureChanges.length === 0 &&
                totalAiEntries === 0
              }
              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:text-rose-200 hover:border-rose-700/70 disabled:opacity-35 flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Session Log</span>
            </button>
            {savedFilename && (
              <span
                data-testid="report-saved-confirmation"
                className="text-xs text-emerald-300 font-mono-chem"
              >
                Saved {savedFilename}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:border-slate-500 flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied JSON</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-4 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold hover:bg-sky-400 flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
