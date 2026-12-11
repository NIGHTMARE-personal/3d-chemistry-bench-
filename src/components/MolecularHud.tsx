import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Atom,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileJson,
  Flame,
  FlaskConical,
  X,
} from 'lucide-react';
import { REAGENTS } from '../chemistry/reagents';
import { SALTS } from '../chemistry/saltAnalysis';
import {
  buildTitrationReactionResult,
  TITRATION_PRACTICALS,
} from '../chemistry/titrationEngine';
import {
  BurnerMode,
  FlameTestResult,
  ReactionResult,
  ReagentId,
  TestTubeState,
  TitrationState,
  WorkspaceMode,
} from '../chemistry/types';
import {
  AtomRenderSpec,
  MolecularFrameState,
} from '../molecular/types';
import {
  buildLabContextSnapshot,
  buildMolecularLabContextSnapshot,
  buildTitrationLabContextSnapshot,
} from '../tutor/labContext';
import {
  DiagnosisResponse,
  GradeResponse,
  LabContextSnapshot,
  QuizQuestion,
} from '../tutor/types';
import { AiLabMentorTab } from './AiLabMentorTab';
import { FlamePhysicsSvg } from './FlamePhysicsSvg';
import { MechanismSvg } from './MechanismSvg';
import { SaltPhysicsPanel } from './SaltPhysicsPanel';

export type HudTab = 'what' | 'why' | 'mechanism' | 'exam' | 'mentor';

interface MolecularHudProps {
  open: boolean;
  onClose: () => void;
  workspaceMode: WorkspaceMode;
  tube: TestTubeState;
  reaction: ReactionResult | null;
  titration?: TitrationState;
  molecularFrame?: MolecularFrameState | null;
  selectedMolecularAtom?: AtomRenderSpec | null;
  activeFlameTest: FlameTestResult | null;
  burnerMode: BurnerMode;
  heatingTubeId: number | null;
  lastAction: string;
  requestedTab?: HudTab | null;
  onClearRequestedTab?: () => void;
  onOpenLabReport: () => void;
  reportEntriesCount: number;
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

export const MolecularHud: React.FC<MolecularHudProps> = ({
  open,
  onClose,
  workspaceMode,
  tube,
  reaction: tubeReaction,
  titration,
  molecularFrame,
  selectedMolecularAtom,
  activeFlameTest,
  burnerMode,
  heatingTubeId,
  lastAction,
  requestedTab,
  onClearRequestedTab,
  onOpenLabReport,
  reportEntriesCount,
  onRecordDiagnosis,
  onRecordQuizEvaluation,
  onRecordFollowUp,
}) => {
  const [activeTab, setActiveTab] = useState<HudTab>('what');
  const [stepIdx, setStepIdx] = useState(0);

  const isTitration = workspaceMode === 'titration' && Boolean(titration);
  const isMolecularXRay = workspaceMode === 'molecular_xray' && Boolean(molecularFrame);
  const reaction = useMemo(
    () =>
      isMolecularXRay
        ? null
        : isTitration && titration
          ? buildTitrationReactionResult(titration)
          : tubeReaction,
    [isMolecularXRay, isTitration, titration, tubeReaction],
  );

  // Honor external tab switches (e.g. auto-switching to AI Lab Mentor on NO_REACTION)
  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
      onClearRequestedTab?.();
    }
  }, [requestedTab, onClearRequestedTab]);

  // Reset stepper when a different reaction appears
  useEffect(() => {
    setStepIdx(0);
  }, [reaction?.id, reaction?.waitingForHeat]);

  const labContext = useMemo(
    () =>
      isMolecularXRay && molecularFrame
        ? buildMolecularLabContextSnapshot(molecularFrame, selectedMolecularAtom ?? null)
        : isTitration && titration
          ? buildTitrationLabContextSnapshot(titration, burnerMode)
          : buildLabContextSnapshot(
              tube,
              burnerMode,
              heatingTubeId,
              lastAction,
              workspaceMode,
              activeFlameTest,
            ),
    [
      isMolecularXRay,
      molecularFrame,
      selectedMolecularAtom,
      isTitration,
      titration,
      tube,
      burnerMode,
      heatingTubeId,
      lastAction,
      workspaceMode,
      activeFlameTest,
    ],
  );

  if (!open) return null;

  const presentReagents = (Object.entries(tube.contents) as Array<[ReagentId, number]>).filter(
    ([, vol]) => vol > 0.05,
  );

  const tabs: Array<{ id: HudTab; label: string; ariaLabel?: string }> = [
    { id: 'what', label: 'Summary', ariaLabel: 'What Happened' },
    { id: 'why', label: 'The WHY', ariaLabel: 'The WHY' },
    { id: 'mechanism', label: 'Mechanism' },
    { id: 'exam', label: 'Exam Note' },
    { id: 'mentor', label: 'AI Mentor', ariaLabel: 'AI Lab Mentor' },
  ];

  const currentStep = reaction?.steps[stepIdx] ?? reaction?.steps[0] ?? null;

  return (
    <aside
      aria-label="Molecular X-Ray Analysis HUD"
      className="fixed top-16 right-4 bottom-22 z-20 w-[min(460px,calc(100vw-2rem))] flex flex-col rounded-xl border border-slate-700/70 bg-[#0d1320]/95 shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 pt-3 pb-3 border-b border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 min-w-0 truncate">
            {isMolecularXRay && molecularFrame ? (
              <>
                <span className="font-mono-chem text-cyan-300 whitespace-nowrap">
                  {molecularFrame.meta.shortName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-chem whitespace-nowrap">
                  {Math.round(molecularFrame.progress)}%
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-chem whitespace-nowrap">
                  {molecularFrame.centralHybridization} ({molecularFrame.centralAngleDeg.toFixed(1)}°)
                </span>
              </>
            ) : isTitration && titration ? (
              <>
                <span className="font-mono-chem text-fuchsia-300 whitespace-nowrap">Flask</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-chem whitespace-nowrap">
                  {titration.flaskTempC.toFixed(0)}°C
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-chem whitespace-nowrap">
                  {TITRATION_PRACTICALS[titration.practicalId].ratioLabel.replace(/\s+/g, '')}
                </span>
              </>
            ) : (
              <>
                <span className="font-mono-chem text-sky-400 whitespace-nowrap">{tube.label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-chem whitespace-nowrap">{tube.temperatureC.toFixed(0)}°C</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-chem whitespace-nowrap">{tube.totalVolumeMl.toFixed(1)} mL</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenLabReport}
              className="px-2.5 py-1 rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <FileJson className="w-3.5 h-3.5 shrink-0" />
              <span>Lab Report</span>
              {reportEntriesCount > 0 && (
                <span className="font-mono-chem text-[10px] text-sky-300">
                  ({reportEntriesCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Molecular X-Ray HUD"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <h2 className="text-sm font-semibold text-slate-100 leading-snug">
          {isMolecularXRay && molecularFrame
            ? molecularFrame.meta.title
            : reaction
              ? reaction.ncertName
              : activeFlameTest?.emission
                ? `Flame Test: ${activeFlameTest.emission.flameName}`
                : workspaceMode === 'organic'
                  ? 'Molecular X-Ray Inspector'
                  : 'Salt Analysis Physical Chemistry HUD'}
        </h2>
      </div>

      {/* Thermal activation prompt if reaction needs Bunsen burner heat */}
      {reaction?.waitingForHeat && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 bg-amber-950/55 border-b border-amber-700/40 text-xs text-amber-200">
          <Flame className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Heat <strong className="font-semibold">{isTitration ? 'Conical Flask' : tube.label}</strong> over the lit Bunsen
            burner to <span className="font-mono-chem font-semibold">≥ {reaction.minTempC}°C</span>{' '}
            to trigger this test.
          </span>
        </div>
      )}

      {/* 5 Single-Line Tabs (always visible so AI Lab Mentor is reachable anytime) */}
      <div
        role="tablist"
        aria-label="Reaction explanation and AI Mentor sections"
        className="grid grid-cols-5 gap-1 p-1.5 bg-[#090e18] border-b border-slate-800 shrink-0"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-label={tab.ariaLabel ?? tab.label}
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-1.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      {activeTab === 'mentor' ? (
        <AiLabMentorTab
          labContext={labContext}
          onRecordDiagnosis={onRecordDiagnosis}
          onRecordQuizEvaluation={onRecordQuizEvaluation}
          onRecordFollowUp={onRecordFollowUp}
        />
      ) : reaction ? (
        <div className="flex-1 overflow-y-auto lab-scroll p-4 space-y-4 text-sm text-slate-300 leading-relaxed">
          {activeTab === 'what' && (
            <>
              {isTitration && titration?.activeFailure && (
                <div className="rounded-lg border border-rose-500/45 bg-rose-950/35 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-rose-300 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{titration.activeFailure.title}</span>
                  </div>
                  <p className="text-rose-100/90 leading-relaxed">
                    {titration.activeFailure.mechanismWhy}
                  </p>
                  <p className="text-amber-200 font-medium">
                    Fix It: {titration.activeFailure.fixItHint}
                  </p>
                </div>
              )}

              {activeFlameTest && <FlamePhysicsSvg result={activeFlameTest} />}

              <SaltPhysicsPanel
                kspAnalysis={reaction.kspAnalysis}
                commonIonWarning={reaction.commonIonWarning}
                commonIonMissingReagent={reaction.commonIonMissingReagent}
              />

              <div>
                <div className="text-xs font-medium text-slate-400 mb-1.5">
                  Balanced Chemical Equation
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080c14] px-3 py-2.5 font-mono-chem text-xs text-sky-200 leading-relaxed">
                  {reaction.balancedEquation}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-400 mb-1">
                  Macroscopic Observation
                </div>
                <p className="text-slate-200">{reaction.macroscopicObservation}</p>
              </div>

              <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-400">Outcome Status</div>
                  <div
                    className={`mt-0.5 font-medium ${
                      reaction.commonIonWarning
                        ? 'text-amber-300'
                        : reaction.isReaction
                          ? reaction.waitingForHeat
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                          : 'text-orange-300'
                    }`}
                  >
                    {reaction.shortStatus}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Thermal Requirement</div>
                  <div className="mt-0.5 font-mono-chem text-slate-200">
                    {reaction.requiresHeat
                      ? `Heat ≥ ${reaction.minTempC}°C`
                      : 'Room Temp (25°C)'}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80">
                <div className="text-xs text-slate-400 mb-1">
                  Present in {isTitration ? 'Conical Flask' : tube.label}
                </div>
                <div className="text-xs text-slate-300 font-mono-chem">
                  {isTitration && titration
                    ? [
                        titration.flaskHasAnalyte
                          ? `20.0 mL M/20 ${TITRATION_PRACTICALS[titration.practicalId].analyteFormula}`
                          : 'No Analyte Pipetted',
                        titration.flaskAcid !== 'none'
                          ? REAGENTS[titration.flaskAcid].formula
                          : 'No Acid Added',
                        titration.volumeAddedThisTrialMl > 0
                          ? 'KMnO₄ (Inspect Meniscus Zoom for mL)'
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : [
                        (tube.dissolvedSaltId || tube.solidSaltId)
                          ? workspaceMode === 'salt_exam'
                            ? 'Unknown Salt #A'
                            : SALTS[(tube.dissolvedSaltId ?? tube.solidSaltId)!].formula
                          : null,
                        ...presentReagents.map(
                          ([id, vol]) => `${REAGENTS[id].formula} (${vol.toFixed(1)} mL)`,
                        ),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </div>
              </div>
            </>
          )}

          {activeTab === 'why' && (
            <>
              <SaltPhysicsPanel
                kspAnalysis={reaction.kspAnalysis}
                commonIonWarning={reaction.commonIonWarning}
                commonIonMissingReagent={reaction.commonIonMissingReagent}
              />

              {activeFlameTest && <FlamePhysicsSvg result={activeFlameTest} />}

              <div className="grid grid-cols-1 gap-2.5">
                <div className="rounded-lg border border-sky-900/60 bg-sky-950/25 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-sky-300">
                      Nucleophile (e⁻ Rich · δ⁻)
                    </span>
                    <span className="font-mono-chem text-sky-200">
                      {reaction.why.nucleophile.formula}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-100">
                    {reaction.why.nucleophile.species}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {reaction.why.nucleophile.reason}
                  </p>
                </div>

                <div className="rounded-lg border border-orange-900/60 bg-orange-950/25 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-orange-300">
                      Electrophile (e⁻ Poor · δ⁺)
                    </span>
                    <span className="font-mono-chem text-orange-200">
                      {reaction.why.electrophile.formula}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-100">
                    {reaction.why.electrophile.species}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">
                    {reaction.why.electrophile.reason}
                  </p>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-200 mb-1">
                  Bond Polarity &amp; Geometry
                </div>
                <p className="text-xs text-slate-300">{reaction.why.bondPolarity}</p>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-200 mb-1">
                  Resonance &amp; Product Stability
                </div>
                <p className="text-xs text-slate-300">{reaction.why.resonanceAndStability}</p>
              </div>

              <div className="pt-2 border-t border-slate-800/80">
                <div className="text-xs font-semibold text-emerald-300 mb-1">
                  Thermodynamic Driving Force
                </div>
                <p className="text-xs text-slate-200">{reaction.why.drivingForce}</p>
              </div>
            </>
          )}

          {activeTab === 'mechanism' && currentStep && (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {reaction.steps.map((s, idx) => (
                    <button
                      key={s.stepNumber}
                      type="button"
                      onClick={() => setStepIdx(idx)}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono-chem transition-colors ${
                        idx === stepIdx
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      Step {s.stepNumber}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous mechanism step"
                    disabled={stepIdx === 0}
                    onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                    className="p-1.5 rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next mechanism step"
                    disabled={stepIdx >= reaction.steps.length - 1}
                    onClick={() =>
                      setStepIdx((s) => Math.min(reaction.steps.length - 1, s + 1))
                    }
                    className="p-1.5 rounded-md border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-35"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <MechanismSvg diagramId={reaction.diagramId} stepIndex={stepIdx} />

              <div className="space-y-1.5">
                <div className="text-xs font-mono-chem text-sky-300">
                  {currentStep.electronMoveSummary}
                </div>
                <h3 className="text-sm font-semibold text-slate-100">
                  {currentStep.stepNumber}. {currentStep.title}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {currentStep.explanation}
                </p>
                <div className="pt-1 text-xs text-amber-300/90">
                  Key Takeaway: {currentStep.highlightRole}
                </div>
              </div>
            </>
          )}

          {activeTab === 'exam' && (
            <>
              <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>NCERT / MP Board Key Point</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {reaction.examNote.boardTip}
                </p>
              </div>

              <div className="rounded-lg border border-amber-900/50 bg-amber-950/20 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Common Board Exam Trap</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {reaction.examNote.commonTrap}
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="text-xs font-semibold text-slate-200">
                  Practical Viva Questions
                </div>
                {reaction.examNote.vivaQuestions.map((vq, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-3 space-y-1"
                  >
                    <div className="text-xs font-medium text-slate-100">
                      Q{i + 1}. {vq.q}
                    </div>
                    <div className="text-xs text-slate-300">
                      <span className="text-emerald-400 font-medium">Ans:</span> {vq.a}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ) : activeFlameTest ? (
        <div className="flex-1 overflow-y-auto lab-scroll p-4 space-y-4">
          <FlamePhysicsSvg result={activeFlameTest} />
          <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3 text-xs text-slate-300 leading-relaxed">
            <strong className="text-sky-300">Next Step:</strong> Scoop solid salt into a test
            tube, pour Distilled Water (Wash Bottle) to form the Original Solution (OS), and
            confirm the Anion &amp; Cation Group via wet precipitation.
          </div>
        </div>
      ) : isMolecularXRay && molecularFrame ? (
        <div className="flex-1 overflow-y-auto lab-scroll p-4 space-y-3 text-xs text-slate-300 leading-relaxed">
          <div className="rounded-lg border border-slate-800 bg-[#080c14] px-3 py-2.5 font-mono-chem text-sky-200">
            {molecularFrame.meta.equation}
          </div>
          <div>
            <div className="font-semibold text-slate-100 mb-0.5">{molecularFrame.stageTitle}</div>
            <p className="text-slate-300">{molecularFrame.stageSubtitle}</p>
          </div>
          <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-3">
            <div>
              <div className="text-slate-400">Hybridization</div>
              <div className="mt-0.5 font-mono-chem font-semibold text-sky-300">
                {molecularFrame.centralHybridization}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Live Bond Angle</div>
              <div className="mt-0.5 font-mono-chem font-semibold text-amber-300">
                {molecularFrame.centralAngleDeg.toFixed(1)}°
              </div>
            </div>
          </div>
          {molecularFrame.stericWarning && (
            <div className="rounded-lg border border-rose-500/45 bg-rose-950/35 p-2.5 text-rose-100">
              {molecularFrame.stericWarning}
            </div>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('mentor')}
            className="w-full py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/45 text-sky-200 font-semibold transition-colors"
          >
            Ask AI Lab Mentor About This {Math.round(molecularFrame.progress)}% Frame
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center text-sky-400">
            {presentReagents.length === 1 || tube.solidSaltId ? (
              <FlaskConical className="w-5 h-5" />
            ) : (
              <Atom className="w-5 h-5" />
            )}
          </div>
          {tube.solidSaltId ? (
            <>
              <h3 className="text-sm font-semibold text-slate-100">
                Solid Salt Loaded in {tube.label}
              </h3>
              <p className="text-xs text-slate-400 max-w-xs">
                Drag the <strong className="text-sky-300">Distilled Water Wash Bottle</strong> over{' '}
                {tube.label} to dissolve the crystals into an Original Solution (OS), or pour{' '}
                <strong className="text-amber-300">dil. H₂SO₄</strong> directly to test for CO₃²⁻.
              </p>
            </>
          ) : presentReagents.length === 1 ? (
            <>
              <h3 className="text-sm font-semibold text-slate-100">
                {REAGENTS[presentReagents[0][0]].name} Loaded in {tube.label}
              </h3>
              <p className="text-xs text-slate-400 max-w-xs">
                {REAGENTS[presentReagents[0][0]].summary} Pour a second reagent into{' '}
                {tube.label} to inspect its molecular mechanism, or switch to{' '}
                <strong className="text-sky-300">AI Mentor</strong> to ask a question.
              </p>
            </>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-slate-100">
                Ready for Experimentation
              </h3>
              <p className="text-xs text-slate-400 max-w-xs">
                {workspaceMode === 'organic'
                  ? 'Drag any reagent bottle over a test tube and hold click (or Spacebar) to pour. Mix two reagents to unlock curved-arrow mechanisms, the AI Mentor, and downloadable Lab Reports.'
                  : 'Scoop solid salt with the Spatula into a Test Tube or onto the Watch Glass, dissolve with Distilled Water, run Flame Tests with the Platinum Wire Loop, and test Anions & Cation Groups I–V.'}
              </p>
            </>
          )}
        </div>
      )}
    </aside>
  );
};
