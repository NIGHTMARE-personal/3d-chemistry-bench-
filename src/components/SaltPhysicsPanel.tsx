import React from 'react';
import { AlertTriangle, CheckCircle2, Scale } from 'lucide-react';
import { KspAnalysis } from '../chemistry/types';

interface SaltPhysicsPanelProps {
  kspAnalysis?: KspAnalysis;
  commonIonWarning?: string;
  commonIonMissingReagent?: string;
}

export const SaltPhysicsPanel: React.FC<SaltPhysicsPanelProps> = ({
  kspAnalysis,
  commonIonWarning,
  commonIonMissingReagent,
}) => {
  if (!kspAnalysis && !commonIonWarning) return null;

  // Map logRatio (-6 .. +12) smoothly onto a 0..100% gauge where 40% is the K_sp threshold
  const thresholdPct = 40;
  const qipPct = kspAnalysis
    ? Math.max(
        6,
        Math.min(
          97,
          kspAnalysis.logRatio >= 0
            ? thresholdPct + Math.min(57, (Math.min(22, kspAnalysis.logRatio) / 22) * 57)
            : thresholdPct - Math.min(34, (Math.min(6, Math.abs(kspAnalysis.logRatio)) / 6) * 34),
        ),
      )
    : 0;

  return (
    <div className="space-y-3">
      {/* Common Ion Effect Violation Banner */}
      {commonIonWarning && (
        <div
          data-testid="common-ion-warning"
          role="alert"
          className="rounded-lg border border-amber-600/70 bg-amber-950/35 p-3 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Common Ion Effect Protocol Warning</span>
            </div>
            {commonIonMissingReagent && (
              <span className="font-mono-chem text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 whitespace-nowrap">
                Missing: {commonIonMissingReagent}
              </span>
            )}
          </div>
          <p className="text-xs text-amber-100 leading-relaxed">{commonIonWarning}</p>
        </div>
      )}

      {/* Precipitation Condition Gauge (Q_ip vs K_sp) */}
      {kspAnalysis && (
        <div
          data-testid="ksp-gauge-card"
          className="rounded-lg border border-slate-700/80 bg-[#080c14] p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
              <Scale className="w-3.5 h-3.5 text-sky-400" />
              <span>Precipitation Condition (Qᵢₚ vs Kₛₚ)</span>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono-chem font-semibold whitespace-nowrap ${
                kspAnalysis.precipitates
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>
                {kspAnalysis.precipitates
                  ? 'Qᵢₚ > Kₛₚ · Precipitates'
                  : kspAnalysis.dissolvedByComplex
                    ? 'Qᵢₚ < Kₛₚ · Dissolves'
                    : 'Qᵢₚ < Kₛₚ · Soluble'}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono-chem text-slate-300">
            <span>
              {kspAnalysis.saltFormula} ({kspAnalysis.ionExpression})
            </span>
          </div>

          {/* Logarithmic Gauge Bar with K_sp Threshold Marker */}
          <div className="space-y-1">
            <div className="relative h-5 rounded-md bg-slate-900 border border-slate-800 overflow-hidden">
              {/* Soluble zone shading */}
              <div
                className="absolute inset-y-0 left-0 bg-slate-800/45"
                style={{ width: `${thresholdPct}%` }}
              />
              {/* Active Q_ip bar */}
              <div
                className={`absolute inset-y-0.5 left-0.5 rounded-sm transition-all duration-300 ${
                  kspAnalysis.precipitates ? 'bg-emerald-500/80' : 'bg-sky-500/75'
                }`}
                style={{ width: `calc(${qipPct}% - 4px)` }}
              />
              {/* K_sp vertical threshold hairline */}
              <div
                className="absolute inset-y-0 w-0.5 bg-amber-400 z-10"
                style={{ left: `${thresholdPct}%` }}
                title={`K_sp threshold: ${kspAnalysis.kspDisplay}`}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono-chem text-slate-400">
              <span>Soluble (Qᵢₚ &lt; Kₛₚ)</span>
              <span className="text-amber-300 font-semibold">
                Kₛₚ = {kspAnalysis.kspDisplay}
              </span>
              <span className={kspAnalysis.precipitates ? 'text-emerald-300 font-semibold' : 'text-sky-300'}>
                Qᵢₚ = {kspAnalysis.qipDisplay}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">{kspAnalysis.explanation}</p>
        </div>
      )}
    </div>
  );
};
