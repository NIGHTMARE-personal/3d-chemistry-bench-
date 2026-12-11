import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  FlaskConical,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  findConcordantVolume,
  TITRATION_PRACTICALS,
} from '../chemistry/titrationEngine';
import {
  CameraPreset,
  TitrationGradeResponse,
  TitrationPracticalId,
  TitrationState,
  TitrationTrialRecord,
} from '../chemistry/types';
import { requestTitrationGrade, TutorApiError } from '../tutor/tutorApi';

interface TitrationRecordPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  titration: TitrationState;
  cameraPreset: CameraPreset;
  trials: TitrationTrialRecord[];
  onSwitchPractical: (practicalId: TitrationPracticalId) => void;
  onJumpMeniscusZoom: () => void;
  onEmptyRefillFlask: (refillBurette?: boolean) => void;
  onAddTrial: (trial: TitrationTrialRecord) => void;
  onRemoveTrial: (id: string) => void;
}

export const TitrationRecordPanel: React.FC<TitrationRecordPanelProps> = ({
  open,
  onToggleOpen,
  titration,
  cameraPreset,
  trials,
  onSwitchPractical,
  onJumpMeniscusZoom,
  onEmptyRefillFlask,
  onAddTrial,
  onRemoveTrial,
}) => {
  const spec = TITRATION_PRACTICALS[titration.practicalId];
  const [initialInput, setInitialInput] = useState('0.00');
  const [finalInput, setFinalInput] = useState('');
  const [concordantInput, setConcordantInput] = useState('');
  const [molarityInput, setMolarityInput] = useState('');
  const [strengthInput, setStrengthInput] = useState('');

  const [grading, setGrading] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [gradeResult, setGradeResult] = useState<TitrationGradeResponse | null>(null);
  const [revealedVivaIds, setRevealedVivaIds] = useState<Record<string, boolean>>({});
  const [entryError, setEntryError] = useState<string | null>(null);

  const detectedConcordant = useMemo(() => findConcordantVolume(trials), [trials]);

  // Reset form errors/result cleanly when practical changes
  const handleSelectPractical = (id: TitrationPracticalId) => {
    if (id === titration.practicalId) return;
    setGradeResult(null);
    setGradeError(null);
    setRevealedVivaIds({});
    setInitialInput('0.00');
    setFinalInput('');
    setConcordantInput('');
    setMolarityInput('');
    setStrengthInput('');
    onSwitchPractical(id);
  };

  const handleReadFromMeniscus = () => {
    setInitialInput(titration.buretteInitialMl.toFixed(2));
    setFinalInput(titration.buretteReadingMl.toFixed(2));
    setEntryError(null);
  };

  const handleLogTrial = () => {
    const initVal = Number(initialInput);
    const finalVal = Number(finalInput);
    if (!Number.isFinite(initVal) || !Number.isFinite(finalVal)) {
      setEntryError('Enter numeric Initial & Final readings from Meniscus Zoom.');
      return;
    }
    if (initVal < 0 || finalVal <= initVal || finalVal > 50.01) {
      setEntryError('Final reading must exceed Initial reading (0.00–50.00 mL).');
      return;
    }
    setEntryError(null);
    const used = Number((finalVal - initVal).toFixed(2));
    const status: TitrationTrialRecord['status'] = titration.activeFailure
      ? 'invalid'
      : titration.endpointStatus === 'overshot'
        ? 'overshot'
        : 'endpoint';

    const newTrial: TitrationTrialRecord = {
      id: `trial-${Date.now()}-${trials.length + 1}`,
      trialNumber: trials.length + 1,
      initialReadingMl: Number(initVal.toFixed(2)),
      finalReadingMl: Number(finalVal.toFixed(2)),
      volumeUsedMl: used,
      status,
      note:
        status === 'overshot'
          ? 'Overshot (deep magenta)'
          : status === 'invalid'
            ? titration.activeFailure?.code ?? 'Chemical error'
            : 'Pale-pink endpoint',
    };

    const nextTrials = [...trials, newTrial];
    onAddTrial(newTrial);

    const nextConc = findConcordantVolume(nextTrials);
    if (nextConc !== null && !concordantInput) {
      setConcordantInput(nextConc.toFixed(2));
    }

    setInitialInput(finalVal > 25 ? '0.00' : finalVal.toFixed(2));
    setFinalInput('');
  };

  const handleGrade = async () => {
    const vConc = Number(concordantInput || detectedConcordant);
    const m1 = Number(molarityInput);
    const s1 = Number(strengthInput);

    if (!Number.isFinite(vConc) || vConc <= 0 || !Number.isFinite(m1) || m1 <= 0 || !Number.isFinite(s1) || s1 <= 0) {
      setGradeError('Enter valid positive numbers for Concordant Volume, Molarity (M), and Strength (g/L).');
      return;
    }

    setGrading(true);
    setGradeError(null);
    setGradeResult(null);
    setRevealedVivaIds({});

    try {
      const result = await requestTitrationGrade({
        practicalId: titration.practicalId,
        trueEquivalenceMl: titration.trueEquivalenceMl,
        pipetteVolumeMl: titration.pipetteVolumeMl,
        analyteMolarity: titration.analyteMolarity,
        trials,
        submittedConcordantMl: vConc,
        submittedMolarity: m1,
        submittedStrengthGL: s1,
        errorFlags: titration.errorFlags,
      });
      setGradeResult(result);
    } catch (err) {
      if (err instanceof TutorApiError) {
        setGradeError(err.message);
      } else {
        setGradeError('Could not reach Gemini Titration Examiner. Retry in a moment.');
      }
    } finally {
      setGrading(false);
    }
  };

  const tempReady = spec.requiresHeat
    ? titration.flaskTempC >= 58 && titration.flaskTempC <= 78
    : titration.flaskTempC <= 42;

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        aria-label="Open Titration Record Panel"
        className="fixed top-16 left-4 z-20 px-3 py-2 rounded-lg border border-fuchsia-500/45 bg-[#0c1220]/95 text-xs font-medium text-fuchsia-200 hover:bg-fuchsia-950/50 shadow-xl flex items-center gap-2 transition-colors"
      >
        <ClipboardList className="w-3.5 h-3.5 text-fuchsia-400" />
        <span>Titration Record ({trials.length}/3)</span>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
      </button>
    );
  }

  return (
    <aside
      aria-label="Volumetric Titration Record and Calculation Panel"
      className="fixed top-16 left-4 bottom-22 z-20 w-[min(392px,calc(100vw-2rem))] flex flex-col rounded-xl border border-slate-700/80 bg-[#0c1220]/95 shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#090e18]">
        <div className="flex items-center gap-2 min-w-0">
          <FlaskConical className="w-4 h-4 text-fuchsia-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 truncate">
              NCERT Volumetric Titration Log
            </div>
            <div className="text-[10px] text-slate-400 font-mono-chem truncate">
              M/20 Standard (20.0 mL) · Ratio {spec.ratioLabel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="Collapse Titration Record Panel"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto lab-scroll p-3.5 space-y-3.5 text-xs">
        {/* Practical Selector */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => handleSelectPractical('mohrs_salt')}
              className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                titration.practicalId === 'mohrs_salt'
                  ? 'bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-500/45 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Mohr&apos;s Salt (1:5)
            </button>
            <button
              type="button"
              onClick={() => handleSelectPractical('oxalic_acid')}
              className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
                titration.practicalId === 'oxalic_acid'
                  ? 'bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-500/45 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              Oxalic Acid (2:5)
            </button>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080c14] px-2.5 py-2 font-mono-chem text-[11px] text-sky-200 leading-relaxed">
            {spec.balancedIonicEquation}
          </div>
        </div>

        {/* Flask Prep Checklist */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/55 p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-200">
              Conical Flask Preparation
            </span>
            <span className="font-mono-chem text-[10px] text-slate-400">
              {titration.flaskTempC.toFixed(0)}°C
            </span>
          </div>

          <div className="space-y-1 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">1. Pipette 20.0 mL {spec.id === 'mohrs_salt' ? "Mohr's Salt" : 'Oxalic Acid'}</span>
              {titration.flaskHasAnalyte ? (
                <span className="text-emerald-300 font-medium">Done ✓</span>
              ) : (
                <span className="text-slate-500">Pending</span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">2. Add 1 tube dil. H₂SO₄</span>
              {titration.flaskAcid === 'dil_h2so4' ? (
                <span className="text-emerald-300 font-medium">Added ✓</span>
              ) : titration.flaskAcid !== 'none' ? (
                <span className="text-rose-400 font-medium">Wrong Acid!</span>
              ) : (
                <span className="text-amber-300">Required</span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-300">
                3. {spec.requiresHeat ? 'Heat Flask to 60–70°C' : 'Keep at Room Temp (≤35°C)'}
              </span>
              {tempReady ? (
                <span className="text-emerald-300 font-medium">Ready ✓</span>
              ) : (
                <span className="text-amber-300 font-medium">
                  {spec.requiresHeat ? 'Heat over Burner' : 'Overheated!'}
                </span>
              )}
            </div>
          </div>

          {titration.activeFailure && (
            <div className="rounded-md border border-rose-500/40 bg-rose-950/40 px-2.5 py-2 text-[11px] text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">{titration.activeFailure.title}</div>
                <div className="text-rose-200/85 mt-0.5">{titration.activeFailure.fixItHint}</div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onEmptyRefillFlask(false)}
              className="flex-1 px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-800/80 hover:bg-slate-700/80 text-slate-100 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3 h-3 text-sky-400" />
              <span>Empty &amp; Refill Flask</span>
            </button>
            <button
              type="button"
              onClick={() => onEmptyRefillFlask(true)}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-medium whitespace-nowrap transition-colors"
            >
              Refill Burette
            </button>
          </div>
        </div>

        {/* Concordant Observation Table */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/55 p-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-200">
              Burette Concordant Table (Upper Meniscus)
            </span>
            {cameraPreset !== 'meniscus' ? (
              <button
                type="button"
                onClick={onJumpMeniscusZoom}
                className="px-2 py-0.5 rounded border border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25 text-[10px] font-medium flex items-center gap-1 transition-colors"
              >
                <Eye className="w-3 h-3" />
                <span>Meniscus Zoom</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReadFromMeniscus}
                className="px-2 py-0.5 rounded border border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 text-[10px] font-medium transition-colors"
              >
                Copy Scale Reading
              </button>
            )}
          </div>

          {/* Entry Inputs */}
          <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 items-end">
            <label className="space-y-1">
              <span className="block text-[10px] text-slate-400">Initial (mL)</span>
              <input
                type="number"
                step="0.05"
                min="0"
                max="50"
                value={initialInput}
                onChange={(e) => setInitialInput(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-md border border-slate-700 bg-[#080c14] px-2 py-1 text-xs font-mono-chem text-slate-100 focus:outline-none focus:border-fuchsia-400"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] text-slate-400">Final (mL)</span>
              <input
                type="number"
                step="0.05"
                min="0"
                max="50"
                value={finalInput}
                onChange={(e) => setFinalInput(e.target.value)}
                placeholder="Read in Zoom"
                className="w-full rounded-md border border-slate-700 bg-[#080c14] px-2 py-1 text-xs font-mono-chem text-slate-100 focus:outline-none focus:border-fuchsia-400"
              />
            </label>
            <button
              type="button"
              onClick={handleLogTrial}
              className="px-2.5 py-1 rounded-md bg-fuchsia-500/25 border border-fuchsia-400/50 text-fuchsia-100 hover:bg-fuchsia-500/35 text-[11px] font-semibold flex items-center gap-1 h-[28px] transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Log</span>
            </button>
          </div>

          {entryError && (
            <div className="text-[11px] text-amber-300">{entryError}</div>
          )}

          {/* Table */}
          <div className="rounded-md border border-slate-800 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#080c14] text-[10px] text-slate-400 uppercase">
                <tr>
                  <th className="px-2 py-1.5">#</th>
                  <th className="px-2 py-1.5">Init</th>
                  <th className="px-2 py-1.5">Final</th>
                  <th className="px-2 py-1.5">Vol (mL)</th>
                  <th className="px-2 py-1.5 text-right">Tag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 font-mono-chem text-[11px]">
                {trials.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-2 py-3 text-center text-slate-500 font-sans">
                      Inspect upper meniscus in Meniscus Zoom and log 2 concordant trials (±0.10 mL).
                    </td>
                  </tr>
                ) : (
                  trials.map((t) => {
                    const isConc =
                      detectedConcordant !== null &&
                      t.status !== 'overshot' &&
                      t.status !== 'invalid' &&
                      Math.abs(t.volumeUsedMl - detectedConcordant) <= 0.105;
                    return (
                      <tr key={t.id} className="bg-slate-950/40">
                        <td className="px-2 py-1.5 text-slate-400">{t.trialNumber}</td>
                        <td className="px-2 py-1.5 text-slate-200">{t.initialReadingMl.toFixed(2)}</td>
                        <td className="px-2 py-1.5 text-slate-200">{t.finalReadingMl.toFixed(2)}</td>
                        <td className="px-2 py-1.5 text-sky-200 font-semibold">
                          {t.volumeUsedMl.toFixed(2)}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {t.status === 'overshot' ? (
                              <span className="text-[10px] font-sans font-semibold text-rose-400">
                                OVERSHOT
                              </span>
                            ) : t.status === 'invalid' ? (
                              <span className="text-[10px] font-sans font-semibold text-amber-400">
                                INVALID
                              </span>
                            ) : isConc ? (
                              <span className="text-[10px] font-sans font-semibold text-emerald-300">
                                CONCORDANT
                              </span>
                            ) : (
                              <span className="text-[10px] font-sans text-slate-400">OK</span>
                            )}
                            <button
                              type="button"
                              onClick={() => onRemoveTrial(t.id)}
                              aria-label={`Remove trial ${t.trialNumber}`}
                              className="p-0.5 text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {detectedConcordant !== null && (
            <div className="text-[11px] text-emerald-300 flex items-center justify-between px-2 py-1 rounded bg-emerald-950/35 border border-emerald-500/35">
              <span>Concordant Volume Detected</span>
              <span className="font-mono-chem font-semibold">
                V₁ = {detectedConcordant.toFixed(2)} mL
              </span>
            </div>
          )}
        </div>

        {/* Molarity & Strength Calculation Grader */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/55 p-2.5 space-y-2.5">
          <div>
            <div className="text-[11px] font-semibold text-slate-200">
              Molarity &amp; Strength Submission
            </div>
            <div className="text-[10px] font-mono-chem text-slate-400 mt-0.5">
              {spec.formulaFormulaDisplay} · Strength = M₁ × 158 g/L
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <label className="space-y-1">
              <span className="block text-[10px] text-slate-400">V₁ (mL)</span>
              <input
                type="number"
                step="0.05"
                value={concordantInput}
                onChange={(e) => setConcordantInput(e.target.value)}
                placeholder={detectedConcordant ? detectedConcordant.toFixed(2) : '20.00'}
                className="w-full rounded-md border border-slate-700 bg-[#080c14] px-2 py-1 text-xs font-mono-chem text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] text-slate-400">Molarity M₁ (M)</span>
              <input
                type="number"
                step="0.0001"
                value={molarityInput}
                onChange={(e) => setMolarityInput(e.target.value)}
                placeholder="0.0100"
                className="w-full rounded-md border border-slate-700 bg-[#080c14] px-2 py-1 text-xs font-mono-chem text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[10px] text-slate-400">Strength (g/L)</span>
              <input
                type="number"
                step="0.01"
                value={strengthInput}
                onChange={(e) => setStrengthInput(e.target.value)}
                placeholder="1.58"
                className="w-full rounded-md border border-slate-700 bg-[#080c14] px-2 py-1 text-xs font-mono-chem text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={grading}
            onClick={handleGrade}
            className="w-full py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            {grading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Auditing Calculations &amp; Generating Viva...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Grade Calculations &amp; Viva</span>
              </>
            )}
          </button>

          {gradeError && (
            <div className="rounded-md border border-rose-500/40 bg-rose-950/35 px-2.5 py-2 text-[11px] text-rose-200">
              {gradeError}
            </div>
          )}

          {/* Examiner Scorecard & 2 MP Board Viva Questions */}
          {gradeResult && (
            <div
              data-testid="titration-grade-result"
              className="rounded-lg border border-sky-500/40 bg-[#080d17] p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-sky-400" />
                  <span
                    className={`font-bold text-xs ${
                      gradeResult.overallVerdict === 'PASS'
                        ? 'text-emerald-300'
                        : gradeResult.overallVerdict === 'PARTIAL'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {gradeResult.overallVerdict}
                  </span>
                </div>
                <span className="font-mono-chem text-xs font-bold text-slate-100">
                  {gradeResult.scoreOutOf10.toFixed(1)} / 10
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
                  <div className="text-slate-400">True V₁</div>
                  <div className="font-mono-chem text-slate-100 flex items-center gap-1 mt-0.5">
                    {gradeResult.concordantCorrect ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3 h-3 text-rose-400 shrink-0" />
                    )}
                    <span>{gradeResult.trueEquivalenceMl.toFixed(2)} mL</span>
                  </div>
                </div>
                <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
                  <div className="text-slate-400">True M₁</div>
                  <div className="font-mono-chem text-slate-100 flex items-center gap-1 mt-0.5">
                    {gradeResult.molarityCorrect ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3 h-3 text-rose-400 shrink-0" />
                    )}
                    <span>{gradeResult.trueMolarity.toFixed(4)} M</span>
                  </div>
                </div>
                <div className="rounded border border-slate-800 bg-slate-900/80 p-1.5">
                  <div className="text-slate-400">True g/L</div>
                  <div className="font-mono-chem text-slate-100 flex items-center gap-1 mt-0.5">
                    {gradeResult.strengthCorrect ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3 h-3 text-rose-400 shrink-0" />
                    )}
                    <span>{gradeResult.trueStrengthGL.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
                <div>
                  <span className="text-sky-300 font-semibold">Calculation Audit: </span>
                  {gradeResult.calculationAudit}
                </div>
                <div>
                  <span className="text-amber-300 font-semibold">Procedural Audit: </span>
                  {gradeResult.proceduralAudit}
                </div>
              </div>

              {/* 2 Strict MP Board Viva Questions */}
              {gradeResult.vivaQuestions.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold text-fuchsia-300">
                    MP Board / NCERT Viva Cross-Examination
                  </div>
                  {gradeResult.vivaQuestions.map((vq, idx) => {
                    const revealed = Boolean(revealedVivaIds[vq.id || String(idx)]);
                    const key = vq.id || String(idx);
                    return (
                      <div
                        key={key}
                        className="rounded-md border border-slate-800 bg-slate-900/70 p-2 space-y-1.5"
                      >
                        <div className="text-[11px] font-medium text-slate-100">
                          V{idx + 1}. {vq.question}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedVivaIds((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          className="text-[10px] font-medium text-sky-300 hover:text-sky-200 underline underline-offset-2"
                        >
                          {revealed ? 'Hide Answer Key' : 'Reveal Expected Concept'}
                        </button>
                        {revealed && (
                          <div className="space-y-1 pt-1 border-t border-slate-800/80 text-[11px]">
                            <p className="text-emerald-200">{vq.expectedConcept}</p>
                            <p className="text-amber-200/90 text-[10px]">
                              Board Tip: {vq.vivaTip}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
