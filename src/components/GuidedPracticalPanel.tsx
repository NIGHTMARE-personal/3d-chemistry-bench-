import React from 'react';
import { Check, ClipboardList, X } from 'lucide-react';
import { GUIDED_PRACTICALS } from '../chemistry/practicals';
import { BurnerMode, TestTubeState } from '../chemistry/types';

interface GuidedPracticalPanelProps {
  open: boolean;
  selectedPracticalId: string;
  onSelectPractical: (id: string) => void;
  onClose: () => void;
  tubes: TestTubeState[];
  burnerMode: BurnerMode;
}

export const GuidedPracticalPanel: React.FC<GuidedPracticalPanelProps> = ({
  open,
  selectedPracticalId,
  onSelectPractical,
  onClose,
  tubes,
  burnerMode,
}) => {
  if (!open) return null;

  const practical =
    GUIDED_PRACTICALS.find((p) => p.id === selectedPracticalId) ?? GUIDED_PRACTICALS[0];

  const completedCount = practical.steps.filter((s) => s.check(tubes, burnerMode)).length;
  const allDone = completedCount === practical.steps.length;

  return (
    <aside
      aria-label="Guided Practical Checklist"
      className="fixed top-16 left-4 z-20 w-[min(340px,calc(100vw-2rem))] max-h-[calc(100vh-10.5rem)] flex flex-col rounded-xl border border-slate-700/70 bg-[#0d1320]/95 shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <ClipboardList className="w-4 h-4 text-sky-400 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-100 truncate">
            Guided Practicals
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Guided Practical panel"
          className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Practical selector tabs */}
      <div className="flex flex-col gap-1 p-2 border-b border-slate-800 bg-[#090e18]">
        {GUIDED_PRACTICALS.map((item) => {
          const isActive = item.id === practical.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPractical(item.id)}
              className={`text-left px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              {item.title}
            </button>
          );
        })}
      </div>

      {/* Active Practical Steps */}
      <div className="flex-1 overflow-y-auto lab-scroll p-3.5 space-y-3">
        <div>
          <div className="text-[11px] text-sky-400 font-medium">{practical.syllabusTag}</div>
          <p className="mt-1 text-xs text-slate-300 leading-relaxed">{practical.objective}</p>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-800/80">
          <span>Lab Progress</span>
          <span className="font-mono-chem text-slate-200">
            {completedCount} / {practical.steps.length} complete
          </span>
        </div>

        <ol className="space-y-2">
          {practical.steps.map((step, idx) => {
            const done = step.check(tubes, burnerMode);
            return (
              <li
                key={step.id}
                className={`rounded-lg border p-2.5 text-xs transition-colors ${
                  done
                    ? 'border-emerald-800/60 bg-emerald-950/25 text-emerald-100'
                    : 'border-slate-800 bg-slate-900/45 text-slate-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-[10px] font-mono-chem ${
                      done
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {done ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                  </span>
                  <div className="space-y-1">
                    <div className={done ? 'line-through text-emerald-200/85' : 'font-medium'}>
                      {step.instruction}
                    </div>
                    {!done && <div className="text-[11px] text-slate-400">{step.hint}</div>}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {allDone && (
          <div className="rounded-lg border border-emerald-700/50 bg-emerald-950/35 p-2.5 text-xs text-emerald-200">
            Practical complete. Open the Molecular X-Ray HUD on any test tube to review the
            electron-pushing mechanism and viva questions.
          </div>
        )}
      </div>
    </aside>
  );
};
