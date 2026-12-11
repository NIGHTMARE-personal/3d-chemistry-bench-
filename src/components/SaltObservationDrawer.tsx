import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  RefreshCw,
} from 'lucide-react';
import { SaltObservationEntry, WorkspaceMode } from '../chemistry/types';

interface SaltObservationDrawerProps {
  workspaceMode: WorkspaceMode;
  open: boolean;
  onToggleOpen: () => void;
  observations: SaltObservationEntry[];
  onOpenExamSubmit: () => void;
  onDrawNewUnknownSalt: () => void;
}

export const SaltObservationDrawer: React.FC<SaltObservationDrawerProps> = ({
  workspaceMode,
  open,
  onToggleOpen,
  observations,
  onOpenExamSubmit,
  onDrawNewUnknownSalt,
}) => {
  if (workspaceMode !== 'salt_sandbox' && workspaceMode !== 'salt_exam') return null;

  const isExam = workspaceMode === 'salt_exam';

  if (!open) {
    return (
      <div className="fixed top-16 left-4 z-20 flex flex-col gap-2">
        <button
          type="button"
          onClick={onToggleOpen}
          className="px-3 py-2 rounded-lg border border-slate-700/80 bg-[#0d1320]/95 text-xs font-medium text-slate-100 hover:border-sky-500/60 flex items-center gap-2 shadow-lg whitespace-nowrap"
        >
          <ClipboardList className="w-4 h-4 text-sky-400" />
          <span>Observation Log ({observations.length})</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        </button>

        {isExam && (
          <button
            type="button"
            onClick={onOpenExamSubmit}
            className="px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 flex items-center gap-2 shadow-lg whitespace-nowrap"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Submit Final Diagnosis</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <aside
      aria-label="Salt Analysis Lab Observation Log"
      className="fixed top-16 left-4 bottom-24 z-20 w-[min(360px,calc(100vw-2rem))] flex flex-col rounded-xl border border-slate-700/75 bg-[#0d1320]/95 shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <ClipboardList className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate">
              {isExam ? 'Practical Exam Log · Unknown #A' : 'Lab Observation Log'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            NCERT Format: Experiment · Observation · Inference
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Collapse Lab Observation Log"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Salt Workflow Reference */}
      <div className="px-3.5 py-2 border-b border-slate-800/80 bg-[#090e18] text-[11px] text-slate-300 space-y-0.5">
        <div>
          <strong className="text-sky-300">Dry / Flame:</strong> Scoop salt → Watch Glass → Dip Pt
          Wire in conc. HCl → Touch Salt → Blue Flame.
        </div>
        <div>
          <strong className="text-emerald-300">Wet Tests:</strong> Scoop salt → Tube → Pour Dist.
          H₂O (OS) → Test Anions &amp; Groups I–V in order.
        </div>
      </div>

      {/* Observation Table */}
      <div className="flex-1 overflow-y-auto lab-scroll p-3 space-y-2">
        {observations.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3.5 text-xs text-slate-400 leading-relaxed">
            No observations logged yet. Scoop a pinch of solid salt into a test tube or onto the
            watch glass to start recording your NCERT practical table automatically.
          </div>
        ) : (
          <div className="space-y-2" data-testid="salt-observation-list">
            {observations.map((entry, idx) => (
              <div
                key={entry.id}
                className={`rounded-lg border p-2.5 text-xs space-y-1 ${
                  entry.category === 'warning'
                    ? 'border-amber-700/60 bg-amber-950/25'
                    : entry.category === 'flame'
                      ? 'border-sky-800/60 bg-sky-950/20'
                      : 'border-slate-800 bg-[#080c14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-chem text-slate-400">
                  <span>#{idx + 1} · {entry.category.toUpperCase()}</span>
                  <span>{new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>
                <div className="text-slate-100 font-medium">
                  <span className="text-slate-400 font-normal">Exp: </span>
                  {entry.experiment}
                </div>
                <div className="text-slate-300">
                  <span className="text-slate-400">Obs: </span>
                  {entry.observation}
                </div>
                <div
                  className={
                    entry.category === 'warning'
                      ? 'text-amber-300 font-medium'
                      : 'text-emerald-300'
                  }
                >
                  <span className="text-slate-400 font-normal">Inf: </span>
                  {entry.inference}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Exam Footer Actions */}
      {isExam && (
        <div className="p-3 border-t border-slate-800 bg-[#090e18] space-y-2">
          <button
            type="button"
            onClick={onOpenExamSubmit}
            className="w-full px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 flex items-center justify-center gap-1.5 transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Submit Final Diagnosis</span>
          </button>
          <button
            type="button"
            onClick={onDrawNewUnknownSalt}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900/80 text-slate-300 text-xs font-medium hover:text-white hover:border-slate-500 flex items-center justify-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Assign New Unknown Salt</span>
          </button>
        </div>
      )}
    </aside>
  );
};
