import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  ANION_OPTIONS,
  CATION_OPTIONS,
  SALTS,
} from '../chemistry/saltAnalysis';
import {
  SaltExamGradeResponse,
  SaltId,
  SaltObservationEntry,
} from '../chemistry/types';
import { requestSaltExamGrade, TutorApiError } from '../tutor/tutorApi';

interface UnknownSaltExamModalProps {
  open: boolean;
  onClose: () => void;
  hiddenSaltId: SaltId;
  observationLog: SaltObservationEntry[];
  onDrawNewUnknownSalt: () => void;
}

export const UnknownSaltExamModal: React.FC<UnknownSaltExamModalProps> = ({
  open,
  onClose,
  hiddenSaltId,
  observationLog,
  onDrawNewUnknownSalt,
}) => {
  const [selectedCation, setSelectedCation] = useState(CATION_OPTIONS[0].value);
  const [selectedAnion, setSelectedAnion] = useState(ANION_OPTIONS[0].value);
  const [notes, setNotes] = useState('');
  const [grading, setGrading] = useState(false);
  const [result, setResult] = useState<SaltExamGradeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset modal form whenever a new unknown salt is assigned
  useEffect(() => {
    setResult(null);
    setError(null);
    setNotes('');
  }, [hiddenSaltId]);

  if (!open) return null;

  const hiddenSalt = SALTS[hiddenSaltId];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrading(true);
    setError(null);
    try {
      const grade = await requestSaltExamGrade({
        hiddenSaltName: hiddenSalt.name,
        hiddenFormula: hiddenSalt.formula,
        hiddenCation: hiddenSalt.cation,
        hiddenAnion: hiddenSalt.anion,
        hiddenCationGroup: hiddenSalt.cationGroup,
        submittedCation: selectedCation,
        submittedAnion: selectedAnion,
        studentNotes: notes,
        observationLog,
      });
      setResult(grade);
    } catch (err) {
      setError(
        err instanceof TutorApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to grade practical exam submission right now.',
      );
    } finally {
      setGrading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="salt-exam-modal-title"
    >
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-xl border border-slate-700/80 bg-[#0d1320] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-amber-400" />
            <h2 id="salt-exam-modal-title" className="text-sm font-semibold text-slate-100">
              Unknown Salt #A — Final Practical Diagnosis
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Final Diagnosis Modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto lab-scroll p-5 space-y-4 text-xs text-slate-300">
          {!result ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3 text-slate-300 leading-relaxed">
                Your diagnosis and all{' '}
                <strong className="text-sky-300 font-mono-chem">
                  {observationLog.length} logged lab observations
                </strong>{' '}
                will be evaluated by the AI External Examiner for both ion accuracy and NCERT
                systematic group protocol (including Common Ion Effect order).
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="exam-cation-select"
                    className="block text-xs font-medium text-slate-200"
                  >
                    Identified Cation (Basic Radical)
                  </label>
                  <select
                    id="exam-cation-select"
                    value={selectedCation}
                    onChange={(e) => setSelectedCation(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-[#090e18] text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    {CATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="exam-anion-select"
                    className="block text-xs font-medium text-slate-200"
                  >
                    Identified Anion (Acid Radical)
                  </label>
                  <select
                    id="exam-anion-select"
                    value={selectedAnion}
                    onChange={(e) => setSelectedAnion(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-[#090e18] text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  >
                    {ANION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="exam-viva-notes"
                  className="block text-xs font-medium text-slate-200"
                >
                  Optional: Confirmatory Evidence / Viva Summary
                </label>
                <textarea
                  id="exam-viva-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Apple-green flame (524 nm) + Group V white carbonate ppt with NH₄Cl/NH₄OH/(NH₄)₂CO₃; AgCl dissolved in excess NH₄OH..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-[#090e18] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-rose-800/70 bg-rose-950/35 p-3 flex items-start gap-2 text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs font-medium"
                >
                  Keep Testing
                </button>
                <button
                  type="submit"
                  disabled={grading}
                  className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-50 text-xs font-semibold flex items-center gap-1.5"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>{grading ? 'Examiner Grading...' : 'Submit for Examiner Grading'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div data-testid="salt-exam-result" className="space-y-4">
              {/* Score & Verdict Banner */}
              <div
                className={`rounded-lg border p-4 flex items-center justify-between gap-4 ${
                  result.overallVerdict === 'PASS'
                    ? 'border-emerald-600/60 bg-emerald-950/30'
                    : result.overallVerdict === 'PARTIAL'
                      ? 'border-amber-600/60 bg-amber-950/30'
                      : 'border-rose-700/60 bg-rose-950/30'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-mono-chem uppercase tracking-wide text-slate-300">
                    Practical Exam Verdict · {result.overallVerdict}
                  </div>
                  <div className="text-base font-bold text-slate-100">
                    True Salt: {hiddenSalt.name} ({hiddenSalt.formula})
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-2xl font-bold font-mono-chem text-slate-100">
                    {result.scoreOutOf10}/10
                  </div>
                  <div className="text-[11px] text-slate-400">Examiner Score</div>
                </div>
              </div>

              {/* Cation & Anion Accuracy Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Cation Submitted</span>
                    {result.cationCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-400" />
                    )}
                  </div>
                  <div className="font-mono-chem text-sm font-semibold text-slate-100">
                    {selectedCation}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Expected: <span className="text-slate-200 font-mono-chem">{hiddenSalt.cation}</span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Anion Submitted</span>
                    {result.anionCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-400" />
                    )}
                  </div>
                  <div className="font-mono-chem text-sm font-semibold text-slate-100">
                    {selectedAnion}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Expected: <span className="text-slate-200 font-mono-chem">{hiddenSalt.anion}</span>
                  </div>
                </div>
              </div>

              {/* Skipped Mandatory Reagents */}
              {result.skippedMandatoryReagents.length > 0 && (
                <div className="rounded-lg border border-amber-700/60 bg-amber-950/25 p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-amber-300">
                    Skipped Mandatory Reagents / Checks
                  </div>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-100">
                    {result.skippedMandatoryReagents.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Procedural Audit */}
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-1">
                <div className="text-xs font-semibold text-sky-300">Procedural Log Audit</div>
                <p className="text-slate-200 leading-relaxed">{result.proceduralAudit}</p>
              </div>

              {/* Conceptual Feedback */}
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-1">
                <div className="text-xs font-semibold text-emerald-300">
                  First-Principles Feedback
                </div>
                <p className="text-slate-200 leading-relaxed">{result.conceptualFeedback}</p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white text-xs font-medium"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDrawNewUnknownSalt();
                    onClose();
                  }}
                  className="px-4 py-2 rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400 text-xs font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try New Unknown Salt</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
