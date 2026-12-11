import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Atom,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Droplets,
  FileJson,
  Flame,
  RotateCcw,
  ScanEye,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GUIDED_PRACTICALS } from './chemistry/practicals';
import { createInitialTubes } from './chemistry/reactionEngine';
import { pickRandomExamSalt, SALTS } from './chemistry/saltAnalysis';
import {
  createInitialTitrationState,
  TITRATION_PRACTICALS,
} from './chemistry/titrationEngine';
import {
  CameraPreset,
  FlameTestResult,
  LabMode,
  ReactionResult,
  SaltId,
  SaltObservationEntry,
  TitrationPracticalId,
  TitrationState,
  TitrationTrialRecord,
  WorkspaceMode,
} from './chemistry/types';
import { GuidedPracticalPanel } from './components/GuidedPracticalPanel';
import { LabReportModal } from './components/LabReportModal';
import { HudTab, MolecularHud } from './components/MolecularHud';
import { MolecularXRayView } from './components/MolecularXRayView';
import { SaltObservationDrawer } from './components/SaltObservationDrawer';
import { TitrationRecordPanel } from './components/TitrationRecordPanel';
import { UnknownSaltExamModal } from './components/UnknownSaltExamModal';
import {
  LabActivityEvent,
  LabSceneController,
  LabSnapshot,
} from './lab/LabSceneController';
import { AtomRenderSpec, MolecularFrameState } from './molecular/types';
import {
  buildTubeReagentList,
  upsertTemperatureObservation,
} from './report/labReport';
import {
  ExperimentHistoryEntry,
  TemperatureObservation,
  TutorExplanationLog,
} from './report/types';
import {
  DiagnosisResponse,
  GradeResponse,
  LabContextSnapshot,
  QuizQuestion,
} from './tutor/types';

declare global {
  interface Window {
    __chemLab?: {
      getItemScreenPoint: (
        kind:
          | 'bottle'
          | 'tube'
          | 'burner'
          | 'dropper'
          | 'salt_jar'
          | 'watch_glass'
          | 'spatula'
          | 'wash_bottle'
          | 'platinum_wire'
          | 'stopcock'
          | 'burette'
          | 'conical_flask'
          | 'pipette',
        key?: string | number,
      ) => { x: number; y: number } | null;
      getTubes: () => LabSnapshot['tubes'];
      getExamSaltId: () => SaltId;
      getTitration: () => TitrationState;
      getMolecularAtomScreenPoint?: (atomId: string) => { x: number; y: number } | null;
      getMolecularState?: () => Record<string, unknown>;
    };
  }
}

const INITIAL_SNAPSHOT: LabSnapshot = {
  workspaceMode: 'organic',
  tubes: createInitialTubes(),
  selectedTubeId: 0,
  burnerMode: 'off',
  heatingTubeId: null,
  pouringLabel: null,
  heldItemLabel: null,
  pourReadyTargetTubeId: null,
  dropperReagentId: null,
  hoverInfo: null,
  lastAction: 'Workbench initialized at 25°C',
  spatulaSaltId: null,
  watchGlassSaltId: null,
  wireDippedHcl: false,
  wireSaltId: null,
  wireInFlame: false,
  activeFlameTest: null,
  titration: createInitialTitrationState('mohrs_salt'),
  cameraPreset: 'bench',
};

const EMPTY_TUTOR_LOG: TutorExplanationLog = {
  diagnoses: [],
  quizEvaluations: [],
  followUpExplanations: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<LabSceneController | null>(null);

  const [snapshot, setSnapshot] = useState<LabSnapshot>(INITIAL_SNAPSHOT);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('organic');
  const [examSaltId, setExamSaltId] = useState<SaltId>(() => pickRandomExamSalt());
  const examSaltIdRef = useRef<SaltId>(examSaltId);
  examSaltIdRef.current = examSaltId;

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('bench');
  const [xrayMode, setXrayMode] = useState(false);
  const [hudOpen, setHudOpen] = useState(false);
  const [requestedHudTab, setRequestedHudTab] = useState<HudTab | null>(null);
  const [labMode, setLabMode] = useState<LabMode>('sandbox');
  const [selectedPracticalId, setSelectedPracticalId] = useState(
    GUIDED_PRACTICALS[0].id,
  );
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [washBanner, setWashBanner] = useState(false);

  // Salt Analysis Observation Log & Exam Modal state
  const [saltObservations, setSaltObservations] = useState<SaltObservationEntry[]>([]);
  const [saltDrawerOpen, setSaltDrawerOpen] = useState(true);
  const [examModalOpen, setExamModalOpen] = useState(false);

  // Volumetric Titration Record & Trial state (starts collapsed so 3D bench is 100% unobstructed)
  const [titrationDrawerOpen, setTitrationDrawerOpen] = useState(false);
  const [titrationTrials, setTitrationTrials] = useState<TitrationTrialRecord[]>([]);

  // 3D Molecular X-Ray live frame state (synced to top bar & AI Lab Mentor HUD)
  const [molecularFrame, setMolecularFrame] = useState<MolecularFrameState | null>(null);
  const [selectedMolecularAtom, setSelectedMolecularAtom] = useState<AtomRenderSpec | null>(null);
  const handleMolecularFrameChange = useCallback(
    (frame: MolecularFrameState, atom: AtomRenderSpec | null) => {
      setMolecularFrame(frame);
      setSelectedMolecularAtom(atom);
    },
    [],
  );

  // Structured session log & Lab Report state
  const [sessionStartedAt, setSessionStartedAt] = useState(() => new Date().toISOString());
  const [experimentHistory, setExperimentHistory] = useState<ExperimentHistoryEntry[]>([]);
  const [temperatureLog, setTemperatureLog] = useState<TemperatureObservation[]>([]);
  const [tutorLog, setTutorLog] = useState<TutorExplanationLog>(EMPTY_TUTOR_LOG);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const eventSeqRef = useRef(0);
  const nextId = (prefix: string) => {
    eventSeqRef.current += 1;
    return `${prefix}-${eventSeqRef.current}`;
  };

  const workspaceModeRef = useRef<WorkspaceMode>(workspaceMode);
  workspaceModeRef.current = workspaceMode;

  const appendSaltObservation = useCallback(
    (entry: Omit<SaltObservationEntry, 'id' | 'timestamp'>) => {
      setSaltObservations((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.experiment === entry.experiment && last.observation === entry.observation) {
          return prev;
        }
        return [
          ...prev,
          {
            ...entry,
            id: nextId('obs'),
            timestamp: new Date().toISOString(),
          },
        ];
      });
    },
    [],
  );

  // Store React state callbacks in refs so the Three.js mount effect runs strictly once
  const onReactionRef = useRef<(tubeId: number, reaction: ReactionResult) => void>(
    () => {},
  );
  onReactionRef.current = (tubeId, reaction) => {
    setHudOpen(true);
    const hasCommonIonTrap = Boolean(reaction.commonIonWarning);
    const isOsPrep = reaction.id.startsWith('salt_os_ready_');
    const isFailedOrUnheated = (!reaction.isReaction && !isOsPrep) || reaction.waitingForHeat;

    if (hasCommonIonTrap || isFailedOrUnheated) {
      // Auto-open AI Lab Mentor tab so Failed Experiment / Common Ion Diagnostician triggers automatically
      setRequestedHudTab('mentor');
    } else if (workspaceModeRef.current !== 'organic') {
      setRequestedHudTab('what');
    }

    const tube = controllerRef.current?.getTubesState()[tubeId];
    const timestamp = new Date().toISOString();
    const reagents = tube ? buildTubeReagentList(tube) : [];

    // Log into Salt Analysis Observation Table when in Salt Analysis modes
    if (workspaceModeRef.current !== 'organic') {
      const reagentNames = reagents.map((r) => r.formula).join(' + ');
      const category: SaltObservationEntry['category'] = hasCommonIonTrap
        ? 'warning'
        : isOsPrep
          ? 'dissolution'
          : reaction.id.includes('carbonate') ||
              reaction.id.includes('sulphate') ||
              reaction.id.includes('chloride') ||
              reaction.id.includes('lime_water')
            ? 'anion'
            : 'cation';
      appendSaltObservation({
        category,
        experiment: `${tube?.label ?? `Tube ${tubeId + 1}`}: Salt + ${reagentNames || 'Reagent'}`,
        observation: reaction.macroscopicObservation,
        inference: reaction.commonIonWarning
          ? `Protocol Warning: ${reaction.shortStatus}`
          : reaction.shortStatus,
      });
    }

    const entry: ExperimentHistoryEntry = {
      id: nextId('evt'),
      timestamp,
      kind: isFailedOrUnheated || hasCommonIonTrap ? 'no_reaction' : 'reaction_success',
      tubeId,
      tubeLabel: tube?.label ?? `Tube ${tubeId + 1}`,
      action: hasCommonIonTrap
        ? `Common Ion Protocol Warning in ${tube?.label ?? `Tube ${tubeId + 1}`}: ${reaction.shortStatus}`
        : isFailedOrUnheated
          ? reaction.waitingForHeat
            ? `Mixed reagents in ${tube?.label ?? `Tube ${tubeId + 1}`} (requires heat ≥ ${reaction.minTempC}°C)`
            : `No reaction observed in ${tube?.label ?? `Tube ${tubeId + 1}`}`
          : `Reaction triggered in ${tube?.label ?? `Tube ${tubeId + 1}`}: ${reaction.ncertName}`,
      reagents,
      temperatureC: tube ? Number(tube.temperatureC.toFixed(1)) : null,
      outcomeStatus: isFailedOrUnheated || hasCommonIonTrap ? 'NO_REACTION' : 'REACTION_SUCCESS',
      reactionName: reaction.ncertName,
      balancedEquation: reaction.balancedEquation,
      macroscopicObservation: reaction.macroscopicObservation,
    };
    setExperimentHistory((prev) => [...prev, entry]);
  };

  const onFlameTestRef = useRef<(result: FlameTestResult) => void>(() => {});
  onFlameTestRef.current = (result) => {
    setHudOpen(true);
    setRequestedHudTab('what');
    appendSaltObservation({
      category: 'flame',
      experiment: `Platinum Wire Flame Test (${result.dippedInConcHcl ? 'with conc. HCl paste' : 'dry salt'})`,
      observation: result.observation,
      inference: result.inference,
    });
  };

  const onTitrationEventRef = useRef<(state: TitrationState, reaction: ReactionResult) => void>(
    () => {},
  );
  onTitrationEventRef.current = (state, reaction) => {
    setHudOpen(true);
    if (state.activeFailure) {
      setRequestedHudTab('mentor');
    } else if (state.endpointStatus === 'endpoint_reached' || state.endpointStatus === 'overshot') {
      setRequestedHudTab('what');
    }

    const spec = TITRATION_PRACTICALS[state.practicalId];
    const timestamp = new Date().toISOString();
    setExperimentHistory((prev) => [
      ...prev,
      {
        id: nextId('evt'),
        timestamp,
        kind: state.activeFailure || state.endpointStatus === 'overshot' ? 'no_reaction' : 'reaction_success',
        tubeId: null,
        tubeLabel: 'Conical Flask (Titration)',
        action: state.lastAction,
        reagents: [],
        temperatureC: Number(state.flaskTempC.toFixed(1)),
        outcomeStatus: state.endpointStatus === 'endpoint_reached' ? 'REACTION_SUCCESS' : 'NO_REACTION',
        reactionName: spec.title,
        balancedEquation: spec.balancedIonicEquation,
        macroscopicObservation: reaction.macroscopicObservation,
      },
    ]);
  };

  const onActivityRef = useRef<(event: LabActivityEvent) => void>(() => {});
  onActivityRef.current = (event) => {
    const timestamp = new Date().toISOString();
    if (event.type === 'solid_add') {
      const spec = SALTS[event.saltId];
      appendSaltObservation({
        category: 'dry',
        experiment:
          event.target === 'watch_glass'
            ? 'Dry Test: Solid salt placed on Watch Glass'
            : `Dry Test: Solid salt added to Tube ${(event.tubeId ?? 0) + 1}`,
        observation: `Physical appearance: ${spec.crystalAppearance}.`,
        inference: event.maskedAsUnknown
          ? spec.solidHex === '#2563eb'
            ? 'Blue crystals strongly indicate Cu²⁺.'
            : spec.solidHex === '#b45309'
              ? 'Yellow-brown crystals strongly indicate Fe³⁺.'
              : 'White crystalline/amorphous solid; test solubility, flame colour, and wet groups.'
          : spec.dryTestNote,
      });
      setExperimentHistory((prev) => [
        ...prev,
        {
          id: nextId('evt'),
          timestamp,
          kind: 'pour',
          tubeId: event.tubeId ?? null,
          tubeLabel: event.tubeId !== undefined ? `Tube ${event.tubeId + 1}` : 'Watch Glass',
          action: event.action,
          reagents: [],
          temperatureC: 25,
          outcomeStatus: null,
          reactionName: null,
          balancedEquation: null,
          macroscopicObservation: spec.crystalAppearance,
        },
      ]);
    } else if (event.type === 'flame_test') {
      setExperimentHistory((prev) => [
        ...prev,
        {
          id: nextId('evt'),
          timestamp,
          kind: event.result.emission ? 'reaction_success' : 'no_reaction',
          tubeId: null,
          tubeLabel: 'Bunsen Flame',
          action: event.action,
          reagents: [],
          temperatureC: null,
          outcomeStatus: event.result.emission ? 'REACTION_SUCCESS' : 'NO_REACTION',
          reactionName: event.result.emission
            ? `Flame Test: ${event.result.emission.flameName}`
            : 'Flame Test: No Visible Emission',
          balancedEquation: event.result.emission
            ? `ΔE = hc/λ = ${event.result.emission.energyEv} eV (λ = ${event.result.emission.wavelengthNm} nm)`
            : null,
          macroscopicObservation: event.result.observation,
        },
      ]);
    } else if (event.type === 'pour') {
      const reagents = buildTubeReagentList(event.tube);
      setExperimentHistory((prev) => [
        ...prev,
        {
          id: nextId('evt'),
          timestamp,
          kind: 'pour',
          tubeId: event.tubeId,
          tubeLabel: event.tube.label,
          action: event.action,
          reagents,
          temperatureC: Number(event.tube.temperatureC.toFixed(1)),
          outcomeStatus: null,
          reactionName: event.tube.activeReaction?.ncertName ?? null,
          balancedEquation: null,
          macroscopicObservation: null,
        },
      ]);
    } else if (event.type === 'burner_toggle') {
      setExperimentHistory((prev) => [
        ...prev,
        {
          id: nextId('evt'),
          timestamp,
          kind: 'burner_toggle',
          tubeId: null,
          tubeLabel: null,
          action: event.action,
          reagents: [],
          temperatureC: null,
          outcomeStatus: null,
          reactionName: null,
          balancedEquation: null,
          macroscopicObservation: null,
        },
      ]);
    } else if (event.type === 'wash_reset') {
      setExperimentHistory((prev) => [
        ...prev,
        {
          id: nextId('evt'),
          timestamp,
          kind: 'wash_reset',
          tubeId: null,
          tubeLabel: null,
          action: event.action,
          reagents: [],
          temperatureC: 25,
          outcomeStatus: null,
          reactionName: null,
          balancedEquation: null,
          macroscopicObservation: null,
        },
      ]);
    } else if (event.type === 'temperature_change') {
      const reagents = buildTubeReagentList(event.tube);
      const reagentSummary =
        reagents.length > 0
          ? reagents.map((r) => `${r.formula}`).join(' + ')
          : 'Empty glass tube';

      setTemperatureLog((prev) =>
        upsertTemperatureObservation(prev, {
          tubeId: event.tubeId,
          tubeLabel: event.tube.label,
          source: event.source,
          burnerMode: event.burnerMode,
          startTempC: event.startTempC,
          currentTempC: event.currentTempC,
          reagentSummary,
          note: event.note,
          timestamp,
        }),
      );

      if (event.source === 'burner_heating') {
        setExperimentHistory((prev) => {
          const last = prev[prev.length - 1];
          if (
            last &&
            last.kind === 'heat' &&
            last.tubeId === event.tubeId &&
            Date.now() - Date.parse(last.timestamp) < 12_000
          ) {
            return [
              ...prev.slice(0, -1),
              {
                ...last,
                timestamp,
                action: event.note,
                temperatureC: Number(event.currentTempC.toFixed(1)),
                reagents,
              },
            ];
          }
          return [
            ...prev,
            {
              id: nextId('evt'),
              timestamp,
              kind: 'heat',
              tubeId: event.tubeId,
              tubeLabel: event.tube.label,
              action: event.note,
              reagents,
              temperatureC: Number(event.currentTempC.toFixed(1)),
              outcomeStatus: null,
              reactionName: event.tube.activeReaction?.ncertName ?? null,
              balancedEquation: null,
              macroscopicObservation: null,
            },
          ];
        });
      }
    }
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new LabSceneController(mount, {
      onSnapshot: (next) => {
        setSnapshot(next);
        setCameraPreset(next.cameraPreset);
      },
      onReactionEvent: (tubeId, reaction) => {
        onReactionRef.current(tubeId, reaction);
      },
      onFlameTestEvent: (result) => {
        onFlameTestRef.current(result);
      },
      onTitrationEvent: (state, reaction) => {
        onTitrationEventRef.current(state, reaction);
      },
      onTubeSelected: () => {},
      onActivityEvent: (event) => {
        onActivityRef.current(event);
      },
    });

    controllerRef.current = controller;
    window.__chemLab = {
      getItemScreenPoint: (kind, key) => controller.getItemScreenPoint(kind, key),
      getTubes: () => controller.getTubesState(),
      getExamSaltId: () => examSaltIdRef.current,
      getTitration: () => controller.getTitrationState(),
    };

    const handleShortcut = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setReportModalOpen(false);
        setExamModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleShortcut);

    return () => {
      window.removeEventListener('keydown', handleShortcut);
      delete window.__chemLab;
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setHudOpen(hudOpen);
  }, [hudOpen]);

  const handleSwitchWorkspace = (nextMode: WorkspaceMode) => {
    setWorkspaceMode(nextMode);
    setHudOpen(false);
    setExamModalOpen(false);
    controllerRef.current?.setPaused(nextMode === 'molecular_xray');

    if (nextMode === 'molecular_xray') {
      setLabMode('sandbox');
      return;
    }

    if (nextMode === 'organic') {
      controllerRef.current?.setWorkspaceMode('organic');
    } else if (nextMode === 'salt_sandbox') {
      setLabMode('sandbox');
      setSaltObservations([]);
      setSaltDrawerOpen(false); // Start collapsed in Sandbox so full 3D salt bench shines unobstructed
      controllerRef.current?.setWorkspaceMode('salt_sandbox');
    } else if (nextMode === 'salt_exam') {
      setLabMode('sandbox');
      const nextSalt = pickRandomExamSalt();
      setExamSaltId(nextSalt);
      setSaltObservations([]);
      setSaltDrawerOpen(true);
      controllerRef.current?.setWorkspaceMode('salt_exam', nextSalt);
    } else {
      setLabMode('sandbox');
      setTitrationDrawerOpen(false);
      controllerRef.current?.setWorkspaceMode('titration');
    }
  };

  const handleSwitchTitrationPractical = (practicalId: TitrationPracticalId) => {
    setTitrationTrials([]);
    setHudOpen(false);
    controllerRef.current?.setTitrationPractical(practicalId);
  };

  const handleEmptyRefillTitrationFlask = (refillBurette = false) => {
    controllerRef.current?.emptyAndRefillTitrationFlask(refillBurette);
  };

  const handleDrawNewUnknownSalt = () => {
    const nextSalt = pickRandomExamSalt(examSaltId);
    setExamSaltId(nextSalt);
    setSaltObservations([]);
    setHudOpen(false);
    controllerRef.current?.setExamSalt(nextSalt);
  };

  const handleRecordDiagnosis = useCallback(
    (ctx: LabContextSnapshot, diagnosis: DiagnosisResponse) => {
      setTutorLog((prev) => ({
        ...prev,
        diagnoses: [
          ...prev.diagnoses,
          {
            id: nextId('diag'),
            timestamp: new Date().toISOString(),
            tubeLabel: ctx.tubeLabel,
            reagents: ctx.reagents.map((r) => `${r.name} (${r.formula})`),
            temperatureC: ctx.temperatureC,
            lastAction: ctx.lastAction,
            diagnosis,
          },
        ],
      }));
    },
    [],
  );

  const handleRecordQuizEvaluation = useCallback(
    (params: {
      ctx: LabContextSnapshot;
      reactionTitle: string;
      question: QuizQuestion;
      studentResponse: string;
      grade: GradeResponse;
    }) => {
      setTutorLog((prev) => ({
        ...prev,
        quizEvaluations: [
          ...prev.quizEvaluations,
          {
            id: nextId('quiz'),
            timestamp: new Date().toISOString(),
            tubeLabel: params.ctx.tubeLabel,
            reactionTitle: params.reactionTitle,
            questionId: params.question.id,
            stageLabel: params.question.stageLabel,
            questionPrompt: params.question.prompt,
            studentResponse: params.studentResponse,
            grade: params.grade,
          },
        ],
      }));
    },
    [],
  );

  const handleRecordFollowUp = useCallback(
    (params: { ctx: LabContextSnapshot; question: string; answer: string }) => {
      setTutorLog((prev) => ({
        ...prev,
        followUpExplanations: [
          ...prev.followUpExplanations,
          {
            id: nextId('chat'),
            timestamp: new Date().toISOString(),
            tubeLabel: params.ctx.tubeLabel,
            reactionContext:
              params.ctx.reactionName ??
              (params.ctx.reagents.map((r) => r.formula).join(' + ') || 'General Bench'),
            question: params.question,
            answer: params.answer,
          },
        ],
      }));
    },
    [],
  );

  const handleClearReportLog = useCallback(() => {
    setSessionStartedAt(new Date().toISOString());
    setExperimentHistory([]);
    setTemperatureLog([]);
    setTutorLog(EMPTY_TUTOR_LOG);
  }, []);

  const activeTube = snapshot.tubes[snapshot.selectedTubeId] ?? snapshot.tubes[0];
  const activeReaction = activeTube.activeReaction;

  const handleCameraChange = (preset: CameraPreset) => {
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };

  const handleToggleXRay = () => {
    const next = !xrayMode;
    setXrayMode(next);
    controllerRef.current?.setXRayMode(next);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    controllerRef.current?.setMuted(next);
  };

  const handleWashReset = () => {
    controllerRef.current?.resetBench();
    setHudOpen(false);
    setWashBanner(true);
    window.setTimeout(() => setWashBanner(false), 1800);
  };

  const handleSelectTube = (id: number) => {
    controllerRef.current?.focusTube(id);
    if (snapshot.tubes[id]?.activeReaction) {
      setHudOpen(true);
    }
  };

  const handleSelectMode = (mode: LabMode) => {
    setLabMode(mode);
  };

  const titration = snapshot.titration;
  const isTitrationMode = workspaceMode === 'titration';
  const isMolecularMode = workspaceMode === 'molecular_xray';

  const statusText = isMolecularMode
    ? molecularFrame
      ? `${molecularFrame.meta.shortName} · ${Math.round(molecularFrame.progress)}%`
      : '3D Molecular X-Ray Viewer'
    : isTitrationMode
      ? titration.activeFailure
        ? titration.activeFailure.title
        : titration.endpointStatus === 'endpoint_reached'
          ? 'Pale-Pink Endpoint Reached — Inspect Meniscus Zoom'
          : titration.endpointStatus === 'overshot'
            ? 'OVERSHOT (Deep Magenta) — Empty & Refill Flask'
            : titration.flaskHasAnalyte && titration.flaskAcid === 'dil_h2so4'
              ? 'Flask Ready · Open Stopcock (D / Space) & Swirl (S)'
              : 'Pipette 20.0 mL Analyte & Add dil. H₂SO₄'
      : snapshot.pouringLabel
        ? snapshot.pouringLabel
        : snapshot.heatingTubeId !== null
          ? snapshot.burnerMode === 'off'
            ? `Tube ${snapshot.heatingTubeId + 1} over Burner — Click Burner to Ignite`
            : `Heating Tube ${snapshot.heatingTubeId + 1} (${snapshot.tubes[snapshot.heatingTubeId].temperatureC.toFixed(0)}°C)`
          : activeReaction
            ? activeReaction.shortStatus
            : workspaceMode === 'organic'
              ? 'Bench Ready · Drag a Reagent Bottle Over Any Tube'
              : workspaceMode === 'salt_exam'
                ? 'Unknown Salt #A Assigned · Run Dry, Flame & Wet Group Tests'
                : 'Salt Lab Ready · Scoop Salt, Dissolve with H₂O, or Run Flame Test';

  const burnerText =
    snapshot.burnerMode === 'off'
      ? 'Burner Off'
      : snapshot.burnerMode === 'yellow'
        ? 'Yellow Flame'
        : 'Blue Flame';

  const displayTempC = isTitrationMode ? titration.flaskTempC : activeTube.temperatureC;
  const isHot = displayTempC >= 55;
  const totalReportEntries =
    experimentHistory.length +
    tutorLog.diagnoses.length +
    tutorLog.quizEvaluations.length +
    tutorLog.followUpExplanations.length;

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#090d14] select-none"
      data-workspace={workspaceMode}
      data-xray={xrayMode ? 'on' : 'off'}
      data-burner={snapshot.burnerMode}
      data-active-reaction={activeReaction?.id ?? 'none'}
    >
      {/* Isolated Full-Viewport 3D Bench WebGL Canvas (paused & hidden while Molecular X-Ray is active) */}
      <div
        ref={canvasMountRef}
        data-testid="lab-canvas-container"
        className={isMolecularMode ? 'hidden' : 'absolute inset-0 w-full h-full'}
      />

      {/* Dedicated 3D Molecular Geometry, Hybridization & Mechanism X-Ray Viewer */}
      {isMolecularMode && (
        <MolecularXRayView
          onFrameChange={handleMolecularFrameChange}
          onOpenMentorHud={() => {
            setHudOpen(true);
            setRequestedHudTab('mentor');
          }}
        />
      )}

      {/* TOP BAR: Brand & 4-Way Workspace Toggle — Tube/Flask Status & Temp — X-Ray, Report & HUD Controls */}
      <header className="fixed top-0 left-0 right-0 z-30 h-14 px-3 xl:px-4 flex items-center justify-between gap-2 bg-[#0a0f1a]/95 border-b border-slate-800/90">
        {/* Zone 1: Brand + 4-Way Workspace Toggle */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-sm xl:text-base font-bold tracking-tight text-slate-100 whitespace-nowrap">
            ChemBench 3D
          </span>

          <div
            className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900/95 border border-slate-800"
            role="tablist"
            aria-label="Chemistry laboratory workspace"
          >
            {(
              [
                { id: 'organic', label: 'Organic Lab' },
                { id: 'salt_sandbox', label: 'Salt Analysis' },
                { id: 'salt_exam', label: 'Salt Exam' },
                { id: 'titration', label: 'Titration' },
                { id: 'molecular_xray', label: 'Molecular X-Ray' },
              ] as Array<{ id: WorkspaceMode; label: string }>
            ).map((ws) => {
              const active = workspaceMode === ws.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSwitchWorkspace(ws.id)}
                  className={`px-2 py-1 rounded-md text-[11px] xl:text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? ws.id === 'salt_exam'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-500/50 font-semibold'
                        : ws.id === 'titration'
                          ? 'bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-500/50 font-semibold'
                          : ws.id === 'molecular_xray'
                            ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/55 font-semibold'
                            : 'bg-sky-500/20 text-sky-200 border border-sky-500/50 font-semibold'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {ws.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Zone 2: Tube Switcher / Titration Status / Molecular Live Readout + Temp Gauge */}
        <div className="flex items-center gap-2.5 min-w-0">
          {isMolecularMode ? (
            <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px] font-mono-chem whitespace-nowrap">
              <span className="text-cyan-300 font-semibold">
                {molecularFrame?.centralHybridization ?? 'sp3'}
              </span>
              <span aria-hidden="true" className="text-slate-700">·</span>
              <span className="text-amber-300 font-semibold">
                {(molecularFrame?.centralAngleDeg ?? 109.5).toFixed(1)}°
              </span>
              <span aria-hidden="true" className="text-slate-700">·</span>
              <span className="text-slate-300">
                {Math.round(molecularFrame?.progress ?? 0)}%
              </span>
            </div>
          ) : !isTitrationMode ? (
            <div
              className="hidden lg:flex items-center gap-1 p-0.5 rounded-lg bg-slate-900/90 border border-slate-800"
              role="group"
              aria-label="Inspect test tubes"
            >
              {snapshot.tubes.map((t) => {
                const selected = t.id === snapshot.selectedTubeId;
                const filled = t.totalVolumeMl > 0.1 || Boolean(t.solidSaltId);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTube(t.id)}
                    className={`px-2 py-1 rounded-md text-xs font-mono-chem transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                      selected
                        ? 'bg-slate-700/90 text-white font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>T{t.id + 1}</span>
                    {filled && (
                      <span
                        className="w-2 h-2 rounded-sm border border-white/25 inline-block"
                        style={{
                          backgroundColor:
                            t.totalVolumeMl > 0.1
                              ? t.liquidHex
                              : t.solidSaltId
                                ? SALTS[t.solidSaltId].solidHex
                                : '#e2e8f0',
                        }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px] whitespace-nowrap">
              <span className="text-slate-400">
                {TITRATION_PRACTICALS[titration.practicalId].shortTitle}
              </span>
              <span aria-hidden="true" className="text-slate-700">·</span>
              <span
                className={
                  titration.activeFailure
                    ? 'text-rose-400 font-semibold'
                    : titration.endpointStatus === 'overshot'
                      ? 'text-rose-400 font-semibold'
                      : titration.endpointStatus === 'endpoint_reached'
                        ? 'text-fuchsia-300 font-semibold'
                        : titration.flaskAcid === 'dil_h2so4'
                          ? 'text-emerald-300 font-medium'
                          : 'text-amber-300'
                }
              >
                {titration.activeFailure
                  ? 'Chemical Trap'
                  : titration.endpointStatus === 'overshot'
                    ? 'OVERSHOT'
                    : titration.endpointStatus === 'endpoint_reached'
                      ? 'Pale Pink ✓'
                      : titration.flaskAcid === 'dil_h2so4'
                        ? 'H₂SO₄ ✓'
                        : 'Need dil. H₂SO₄'}
              </span>
            </div>
          )}

          <div
            data-testid="active-reaction-status"
            className={`hidden 2xl:block text-xs truncate max-w-[230px] font-medium ${
              activeReaction?.commonIonWarning || titration.activeFailure
                ? 'text-amber-300'
                : activeReaction?.isReaction
                  ? activeReaction.waitingForHeat
                    ? 'text-amber-300'
                    : 'text-sky-300'
                  : activeReaction
                    ? 'text-orange-300'
                    : 'text-slate-300'
            }`}
          >
            {washBanner ? 'Glassware Washed & Reset' : statusText}
          </div>

          {!isMolecularMode && (
            <div
              data-testid="temperature-gauge"
              className="flex items-center gap-1.5 text-xs font-mono-chem whitespace-nowrap shrink-0"
              aria-label={`Active vessel temperature ${displayTempC.toFixed(0)} degrees Celsius`}
            >
              <Thermometer
                className={`w-3.5 h-3.5 ${isHot ? 'text-amber-400' : 'text-sky-400'}`}
              />
              <span className={isHot ? 'text-amber-300 font-semibold' : 'text-slate-100'}>
                {displayTempC.toFixed(0)}°C
              </span>
            </div>
          )}
        </div>

        {/* Zone 3: X-Ray Mode + Lab Report + Why HUD + Sound */}
        <div className="flex items-center gap-2 shrink-0">
          {!isMolecularMode && (
            <button
              type="button"
              onClick={handleToggleXRay}
              aria-pressed={xrayMode}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                xrayMode
                  ? 'bg-sky-500/20 text-sky-200 border-sky-400/60'
                  : 'bg-slate-900/80 text-slate-300 border-slate-700/80 hover:text-white hover:border-slate-600'
              }`}
            >
              <ScanEye className="w-3.5 h-3.5" />
              <span>X-Ray</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border bg-slate-900/80 text-slate-200 border-slate-700/80 hover:border-sky-500/60 hover:text-sky-200"
          >
            <FileJson className="w-3.5 h-3.5 text-sky-400" />
            <span>Lab Report</span>
          </button>

          <button
            type="button"
            onClick={() => setHudOpen((v) => !v)}
            aria-expanded={hudOpen}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
              hudOpen
                ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
                : 'bg-slate-900/80 text-slate-200 border-slate-700/80 hover:border-slate-500'
            }`}
          >
            <Atom className="w-3.5 h-3.5" />
            <span>Why HUD</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute laboratory sound' : 'Mute laboratory sound'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 border border-slate-800 transition-colors shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Tactile Pour-Ready / Carried Cue Banner (Bench modes only) */}
      {!isMolecularMode && snapshot.heldItemLabel && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 rounded-lg border border-sky-500/40 bg-[#0c1424]/95 text-xs text-slate-100 shadow-lg">
          <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="whitespace-nowrap">
            {snapshot.pouringLabel ? (
              snapshot.pouringLabel
            ) : snapshot.pourReadyTargetTubeId !== null ? (
              <>
                Ready over{' '}
                <strong className="font-mono-chem text-sky-300">
                  Tube {snapshot.pourReadyTargetTubeId + 1}
                </strong>{' '}
                — Hold Click or Spacebar to Pour
              </>
            ) : snapshot.heatingTubeId !== null ? (
              <>
                Holding{' '}
                <strong className="font-mono-chem text-amber-300">
                  Tube {snapshot.heatingTubeId + 1}
                </strong>{' '}
                over Burner
              </>
            ) : (
              <>
                Holding <strong>{snapshot.heldItemLabel}</strong> — Drag to target (Esc to place
                back)
              </>
            )}
          </span>
          {snapshot.pourReadyTargetTubeId !== null &&
            !snapshot.heldItemLabel.startsWith('Spatula') && (
              <button
                type="button"
                onPointerDown={() => controllerRef.current?.setManualPourHeld(true)}
                onPointerUp={() => controllerRef.current?.setManualPourHeld(false)}
                onPointerLeave={() => controllerRef.current?.setManualPourHeld(false)}
                className="px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-semibold whitespace-nowrap hover:bg-sky-400 transition-colors"
              >
                Hold to Pour
              </button>
            )}
        </div>
      )}

      {/* Hover Glassware Tooltip (Bench modes only, non-blocking) */}
      {!isMolecularMode && snapshot.hoverInfo && !snapshot.heldItemLabel && (
        <div
          className="fixed z-20 pointer-events-none px-3 py-2 rounded-lg border border-slate-700/80 bg-[#0b111e]/95 shadow-xl max-w-[270px]"
          style={{
            left: Math.min(window.innerWidth - 285, snapshot.hoverInfo.x + 16),
            top: Math.max(64, snapshot.hoverInfo.y - 12),
          }}
        >
          <div className="text-xs font-semibold text-slate-100">
            {snapshot.hoverInfo.title}
          </div>
          <div className="text-[11px] text-sky-300 mt-0.5">
            {snapshot.hoverInfo.subtitle}
          </div>
          {snapshot.hoverInfo.extra && (
            <div className="text-[11px] text-slate-400 mt-1">
              {snapshot.hoverInfo.extra}
            </div>
          )}
        </div>
      )}

      {/* Eye-Level Optical Meniscus Reticle (only in Meniscus Zoom — zero spoon-feeding outside!) */}
      {isTitrationMode && cameraPreset === 'meniscus' && (
        <div
          aria-label="Upper meniscus eye-level sightline"
          className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center"
        >
          <div className="relative w-64 h-12 flex items-center justify-between">
            <div className="w-16 h-px bg-fuchsia-400/75" />
            <div className="w-16 h-px bg-fuchsia-400/75" />
          </div>
          <div className="fixed top-16 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg border border-fuchsia-500/45 bg-[#0c1220]/90 text-[11px] text-fuchsia-100 shadow-lg flex items-center gap-2">
            <span className="font-semibold text-fuchsia-300">Meniscus Zoom</span>
            <span className="text-slate-400">·</span>
            <span>Read the UPPER meniscus edge directly against the 0.1 mL graduations</span>
          </div>
        </div>
      )}

      {/* Left Guided Practical Panel (Organic Lab only) */}
      {workspaceMode === 'organic' && (
        <GuidedPracticalPanel
          open={labMode === 'guided'}
          selectedPracticalId={selectedPracticalId}
          onSelectPractical={setSelectedPracticalId}
          onClose={() => setLabMode('sandbox')}
          tubes={snapshot.tubes}
          burnerMode={snapshot.burnerMode}
        />
      )}

      {/* Left Collapsible Salt Observation Log & Exam Controls (Salt modes) */}
      <SaltObservationDrawer
        workspaceMode={workspaceMode}
        open={saltDrawerOpen}
        onToggleOpen={() => setSaltDrawerOpen((v) => !v)}
        observations={saltObservations}
        onOpenExamSubmit={() => setExamModalOpen(true)}
        onDrawNewUnknownSalt={handleDrawNewUnknownSalt}
      />

      {/* Left Collapsible Volumetric Titration Record & Gemini Viva Grader */}
      {isTitrationMode && (
        <TitrationRecordPanel
          open={titrationDrawerOpen}
          onToggleOpen={() => setTitrationDrawerOpen((v) => !v)}
          titration={titration}
          cameraPreset={cameraPreset}
          trials={titrationTrials}
          onSwitchPractical={handleSwitchTitrationPractical}
          onJumpMeniscusZoom={() => handleCameraChange('meniscus')}
          onEmptyRefillFlask={handleEmptyRefillTitrationFlask}
          onAddTrial={(t) => setTitrationTrials((prev) => [...prev, t])}
          onRemoveTrial={(id) =>
            setTitrationTrials((prev) =>
              prev.filter((row) => row.id !== id).map((row, idx) => ({ ...row, trialNumber: idx + 1 })),
            )
          }
        />
      )}

      {/* Right Molecular X-Ray "WHY" + Salt Physics + Titration Redox + AI Lab Mentor HUD */}
      <MolecularHud
        open={hudOpen}
        onClose={() => setHudOpen(false)}
        workspaceMode={workspaceMode}
        tube={activeTube}
        reaction={activeReaction}
        titration={titration}
        molecularFrame={molecularFrame}
        selectedMolecularAtom={selectedMolecularAtom}
        activeFlameTest={snapshot.activeFlameTest}
        burnerMode={snapshot.burnerMode}
        heatingTubeId={snapshot.heatingTubeId}
        lastAction={snapshot.lastAction}
        requestedTab={requestedHudTab}
        onClearRequestedTab={() => setRequestedHudTab(null)}
        onOpenLabReport={() => setReportModalOpen(true)}
        reportEntriesCount={totalReportEntries}
        onRecordDiagnosis={handleRecordDiagnosis}
        onRecordQuizEvaluation={handleRecordQuizEvaluation}
        onRecordFollowUp={handleRecordFollowUp}
      />

      {/* Unknown Salt Practical Exam Submission & Examiner Grading Modal */}
      <UnknownSaltExamModal
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        hiddenSaltId={examSaltId}
        observationLog={saltObservations}
        onDrawNewUnknownSalt={handleDrawNewUnknownSalt}
      />

      {/* Structured Lab Report Modal with Local JSON Export */}
      <LabReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        sessionStartedAt={sessionStartedAt}
        tubes={snapshot.tubes}
        history={experimentHistory}
        temperatureLog={temperatureLog}
        tutorLog={tutorLog}
        onClearReportLog={handleClearReportLog}
      />

      {/* UNIFIED COLLAPSIBLE BOTTOM CONTROL DOCK (Bench modes only — Molecular X-Ray has its own Scrubber Dock) */}
      {!isMolecularMode && (
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[96vw]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-expanded={!dockCollapsed}
          className="px-2.5 py-0.5 rounded-t-md border border-b-0 border-slate-700/80 bg-[#0c1220]/95 text-[11px] text-slate-400 hover:text-slate-100 flex items-center gap-1 transition-colors"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Show Lab Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <nav
            aria-label="Workbench controls"
            className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-2 px-3 py-1.5 rounded-xl border border-slate-700/80 bg-[#0c1220]/95 shadow-2xl"
          >
            {/* Camera Angle Presets */}
            <div
              className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-slate-800"
              role="group"
              aria-label="Camera angle presets"
            >
              <Camera className="w-3.5 h-3.5 text-slate-500 mx-1.5 shrink-0" />
              {(isTitrationMode
                ? ([
                    { id: 'bench', label: 'Bench View' },
                    { id: 'meniscus', label: 'Meniscus Zoom' },
                    { id: 'closeup', label: 'Flask Zoom' },
                    { id: 'orbit', label: 'Free Orbit' },
                  ] as Array<{ id: CameraPreset; label: string }>)
                : ([
                    { id: 'bench', label: 'Bench View' },
                    { id: 'closeup', label: 'Close-up Tube' },
                    { id: 'orbit', label: 'Free Orbit' },
                  ] as Array<{ id: CameraPreset; label: string }>)
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => handleCameraChange(cam.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    cameraPreset === cam.id
                      ? cam.id === 'meniscus'
                        ? 'bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-500/50'
                        : 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {isTitrationMode && (
              <>
                <div className="hidden sm:block h-5 w-px bg-slate-800" aria-hidden="true" />

                {/* Stopcock Valve Position Control (0°, 25°, 90°) */}
                <div
                  className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-slate-800"
                  role="group"
                  aria-label="Burette stopcock valve"
                >
                  {(
                    [
                      { deg: 0, label: '0° Closed' },
                      { deg: 25, label: '25° Dropwise' },
                      { deg: 90, label: '90° Stream' },
                    ] as const
                  ).map((valve) => {
                    const active = Math.abs(titration.stopcockAngleDeg - valve.deg) < 12;
                    return (
                      <button
                        key={valve.deg}
                        type="button"
                        onClick={() => controllerRef.current?.setStopcockAngle(valve.deg)}
                        className={`px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                          active
                            ? valve.deg === 0
                              ? 'bg-slate-700 text-white'
                              : 'bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-500/45'
                            : 'text-slate-400 hover:text-slate-100 border border-transparent'
                        }`}
                      >
                        {valve.label}
                      </button>
                    );
                  })}
                </div>

                {/* Single Drop (D) & Swirl (S) */}
                <button
                  type="button"
                  onClick={() => controllerRef.current?.dispenseSingleDrop()}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap bg-fuchsia-500/20 text-fuchsia-100 border border-fuchsia-500/45 hover:bg-fuchsia-500/30 transition-colors"
                >
                  +1 Drop (D)
                </button>

                <button
                  type="button"
                  onClick={() => controllerRef.current?.swirlConicalFlask()}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap bg-sky-500/15 text-sky-200 border border-sky-500/40 hover:bg-sky-500/25 transition-colors"
                >
                  Swirl Flask (S)
                </button>
              </>
            )}

            {workspaceMode === 'organic' && (
              <>
                <div className="hidden sm:block h-5 w-px bg-slate-800" aria-hidden="true" />

                <div
                  className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/90 border border-slate-800"
                  role="group"
                  aria-label="Laboratory mode"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectMode('sandbox')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      labMode === 'sandbox'
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Free Sandbox
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectMode('guided')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                      labMode === 'guided'
                        ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                        : 'text-slate-400 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Guided Practical</span>
                  </button>
                </div>
              </>
            )}

            <div className="hidden sm:block h-5 w-px bg-slate-800" aria-hidden="true" />

            {/* Bunsen Burner Toggle */}
            <button
              type="button"
              onClick={() => controllerRef.current?.cycleBurner()}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap border transition-colors ${
                snapshot.burnerMode === 'blue'
                  ? 'bg-sky-500/20 text-sky-200 border-sky-500/50'
                  : snapshot.burnerMode === 'yellow'
                    ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                    : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{burnerText}</span>
            </button>

            {/* Wash Station / Empty & Refill */}
            <button
              type="button"
              onClick={isTitrationMode ? () => handleEmptyRefillTitrationFlask(false) : handleWashReset}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap bg-slate-900/80 text-slate-200 border border-slate-700 hover:bg-slate-800 hover:border-slate-500 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isTitrationMode ? 'Refill Flask' : 'Wash Station'}</span>
            </button>
          </nav>
        )}
      </div>
      )}
    </div>
  );
}
