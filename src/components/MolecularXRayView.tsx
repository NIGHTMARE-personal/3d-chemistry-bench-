import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Atom,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  computeMolecularFrame,
  MECHANISM_METADATA,
  SN2_SUBSTRATE_INFO,
} from '../molecular/molecularEngine';
import { MolecularXRaySceneController } from '../molecular/MolecularXRaySceneController';
import {
  AtomRenderSpec,
  MolecularAngleExplanation,
  MolecularFrameState,
  MolecularMechanismId,
  MolecularRenderStyle,
  Sn2SubstrateId,
} from '../molecular/types';
import { requestMolecularAngleExplanation } from '../tutor/tutorApi';

interface MolecularXRayViewProps {
  onFrameChange: (frame: MolecularFrameState, selectedAtom: AtomRenderSpec | null) => void;
  onOpenMentorHud: () => void;
}

const MECHANISM_ORDER: MolecularMechanismId[] = ['sn2', 'sn1', 'phenol_resonance'];
const SUBSTRATE_ORDER: Sn2SubstrateId[] = ['methyl', 'ethyl', 'tert_butyl'];

export const MolecularXRayView: React.FC<MolecularXRayViewProps> = ({
  onFrameChange,
  onOpenMentorHud,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MolecularXRaySceneController | null>(null);

  const [mechanismId, setMechanismId] = useState<MolecularMechanismId>('sn2');
  const [progress, setProgress] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [substrateId, setSubstrateId] = useState<Sn2SubstrateId>('methyl');
  const [frontsideTest, setFrontsideTest] = useState<boolean>(false);
  const [renderStyle, setRenderStyle] = useState<MolecularRenderStyle>('ball_and_stick');
  const [showOrbitals, setShowOrbitals] = useState<boolean>(true);
  const [showAngles, setShowAngles] = useState<boolean>(true);
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  // Gemini "Why This Angle?" live readout state
  const [angleLoading, setAngleLoading] = useState<boolean>(false);
  const [angleError, setAngleError] = useState<string | null>(null);
  const [angleExplanation, setAngleExplanation] = useState<MolecularAngleExplanation | null>(null);
  const angleAbortRef = useRef<AbortController | null>(null);

  const frame = useMemo(
    () =>
      computeMolecularFrame({
        mechanismId,
        progress,
        substrateId,
        frontsideTest: mechanismId === 'sn2' ? frontsideTest : false,
      }),
    [mechanismId, progress, substrateId, frontsideTest],
  );

  const selectedAtom = useMemo(
    () => (selectedAtomId ? frame.atoms.find((a) => a.id === selectedAtomId) ?? null : null),
    [frame.atoms, selectedAtomId],
  );

  const onAtomSelectRef = useRef<(atom: AtomRenderSpec | null) => void>(() => {});
  onAtomSelectRef.current = (atom) => {
    setSelectedAtomId(atom ? atom.id : null);
    setAngleExplanation(null);
    setAngleError(null);
  };

  // Mount dedicated Intel UHD-optimized Three.js molecular renderer once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const controller = new MolecularXRaySceneController(mount, {
      onAtomSelect: (atom) => onAtomSelectRef.current(atom),
    });
    controllerRef.current = controller;

    if (window.__chemLab) {
      window.__chemLab.getMolecularAtomScreenPoint = (atomId: string) =>
        controller.getAtomScreenPoint(atomId);
    }

    return () => {
      if (window.__chemLab) {
        delete window.__chemLab.getMolecularAtomScreenPoint;
      }
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push live molecular kinematics frame into 3D scene
  useEffect(() => {
    controllerRef.current?.updateFrame(frame, {
      renderStyle,
      showOrbitals,
      showAngles,
      showVdwSterics: true,
      selectedAtomId,
    });
    onFrameChange(frame, selectedAtom);

    if (window.__chemLab) {
      window.__chemLab.getMolecularState = () => ({
        mechanismId: frame.mechanismId,
        progress: frame.progress,
        substrateId: frame.substrateId,
        frontsideTest: frame.frontsideTest,
        centralHybridization: frame.centralHybridization,
        centralAngleDeg: frame.centralAngleDeg,
        stericClashActive: frame.stericClashActive,
        racemicSplitActive: frame.racemicSplitActive,
        activeHotspotIds: frame.activeHotspotIds,
        selectedAtomId,
        renderStyle,
      });
    }
  }, [frame, renderStyle, showOrbitals, showAngles, selectedAtomId, selectedAtom, onFrameChange]);

  // Smooth playback interval for the reaction coordinate scrubber
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setPlaying(false);
          return 100;
        }
        return Math.min(100, prev + 1.5);
      });
    }, 55);
    return () => window.clearInterval(timer);
  }, [playing]);

  // Clear stale angle readout when scrubbing significantly or changing mechanism
  const handleSelectMechanism = (nextId: MolecularMechanismId) => {
    setPlaying(false);
    setMechanismId(nextId);
    setProgress(nextId === 'phenol_resonance' ? 0 : 0);
    setSelectedAtomId(null);
    setAngleExplanation(null);
    setAngleError(null);
    if (nextId !== 'sn2') {
      setFrontsideTest(false);
    }
  };

  const handleScrub = (nextProgress: number) => {
    setPlaying(false);
    setProgress(nextProgress);
  };

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
    } else {
      if (progress >= 99) setProgress(0);
      setPlaying(true);
    }
  };

  const handleWhyThisAngle = useCallback(async () => {
    angleAbortRef.current?.abort();
    const ac = new AbortController();
    angleAbortRef.current = ac;

    setAngleLoading(true);
    setAngleError(null);
    try {
      const result = await requestMolecularAngleExplanation(
        {
          mechanismId: frame.mechanismId,
          progress: frame.progress,
          substrateId: frame.substrateId,
          frontsideTest: frame.frontsideTest,
          stageTitle: frame.stageTitle,
          centralHybridization: frame.centralHybridization,
          centralAngleDeg: frame.centralAngleDeg,
          geometryName: frame.geometryName,
          stericWarning: frame.stericWarning,
          selectedAtom: selectedAtom
            ? {
                id: selectedAtom.id,
                label: selectedAtom.label,
                element: selectedAtom.element,
                hybridization: selectedAtom.hybridization,
                bondAngleDeg: selectedAtom.bondAngleDeg,
                partialCharge: selectedAtom.partialCharge,
              }
            : null,
        },
        ac.signal,
      );
      setAngleExplanation(result);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setAngleError(
        err instanceof Error ? err.message : 'Unable to reach Gemini molecular tutor right now.',
      );
    } finally {
      setAngleLoading(false);
    }
  }, [frame, selectedAtom]);

  useEffect(() => {
    return () => {
      angleAbortRef.current?.abort();
    };
  }, []);

  // Build SVG path for Synchronized Potential Energy vs. Reaction Coordinate curve
  const svgWidth = 260;
  const svgHeight = 64;
  const padX = 14;
  const padY = 10;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padY * 2;

  const toSvgX = (p: number) => padX + (p / 100) * plotW;
  const toSvgY = (e: number) => padY + (1 - e) * plotH;

  const curvePath = useMemo(() => {
    return frame.energyCurve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toSvgX(pt.progress).toFixed(1)} ${toSvgY(pt.energy).toFixed(1)}`)
      .join(' ');
  }, [frame.energyCurve]);

  const liveDotX = toSvgX(frame.progress);
  const liveDotY = toSvgY(frame.energyNormalized);

  return (
    <div
      className="absolute inset-0 w-full h-full bg-[#070b14]"
      data-testid="molecular-xray-view"
      data-mechanism={frame.mechanismId}
      data-progress={Math.round(frame.progress)}
    >
      {/* Full-Viewport 3D Molecular & Orbital Canvas */}
      <div
        ref={mountRef}
        data-testid="molecular-canvas-container"
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* TOP-LEFT COMPACT INSPECTOR PANEL (Zero static pills, unboxed metadata, solid dark surface over WebGL) */}
      <section
        aria-label="Molecular geometry and orbital inspector"
        className="fixed top-16 left-4 z-20 w-[min(350px,calc(100vw-2rem))] max-h-[calc(100vh-14.5rem)] overflow-y-auto lab-scroll rounded-xl border border-slate-700/80 bg-[#0b1120]/94 shadow-2xl p-3.5 space-y-3"
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-chem text-slate-400">
            <span className="text-sky-300 font-semibold">{frame.meta.ncertUnit}</span>
            <span>{Math.round(frame.progress)}% Coordinate</span>
          </div>

          <h2 className="text-sm font-semibold text-slate-100 leading-snug">
            {frame.meta.title}
          </h2>

          <div className="text-[11px] font-mono-chem text-slate-300 leading-relaxed">
            {frame.meta.equation}
          </div>
        </div>

        {/* Unboxed Live Hybridization / Angle / Geometry Metadata Row */}
        <div className="pt-2 border-t border-slate-800/90 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="font-mono-chem font-semibold text-sky-300">
            {frame.centralHybridization}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono-chem font-semibold text-amber-300">
            {frame.centralAngleDeg.toFixed(1)}°
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-200">{frame.geometryName}</span>
        </div>

        <div className="space-y-0.5 text-xs">
          <div className="font-semibold text-slate-100">{frame.stageTitle}</div>
          <p className="text-slate-400 leading-relaxed">{frame.stageSubtitle}</p>
        </div>

        {/* Red Steric / Frontside Clash Warning */}
        {frame.stericClashActive && frame.stericWarning && (
          <div
            role="alert"
            data-testid="molecular-steric-warning"
            className="rounded-lg border border-rose-500/55 bg-rose-950/60 px-3 py-2 text-xs text-rose-100 flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">{frame.stericWarning}</div>
          </div>
        )}

        {/* Selected Atom Inspection Card (Click any 3D atom) */}
        {selectedAtom ? (
          <div
            data-testid="selected-atom-inspector"
            className="rounded-lg border border-sky-500/45 bg-slate-900/90 p-2.5 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-slate-100">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/30 inline-block shrink-0"
                  style={{ backgroundColor: selectedAtom.cpkColor }}
                  aria-hidden="true"
                />
                <span>{selectedAtom.label}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAtomId(null)}
                aria-label="Clear atom selection"
                className="p-0.5 text-slate-400 hover:text-slate-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2 font-mono-chem text-[11px] text-slate-300">
              <span>
                Hybridization:{' '}
                <strong className="text-sky-300">{selectedAtom.hybridization}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>
                Angle: <strong className="text-amber-300">{selectedAtom.bondAngleDeg.toFixed(1)}°</strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>
                Charge:{' '}
                <strong
                  className={
                    selectedAtom.partialCharge.includes('-')
                      ? 'text-rose-300'
                      : selectedAtom.partialCharge.includes('+')
                        ? 'text-sky-300'
                        : 'text-slate-200'
                  }
                >
                  {selectedAtom.partialCharge}
                </strong>
              </span>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">{selectedAtom.roleNote}</p>
          </div>
        ) : (
          <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>Drag to orbit 360° · Click any atom to inspect hybridization &amp; charge</span>
          </div>
        )}

        {/* Orbital Polarity Legend */}
        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" aria-hidden="true" />
              <span>δ⁺ / Empty p</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" aria-hidden="true" />
              <span>δ⁻ / High e⁻</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => controllerRef.current?.resetCamera(mechanismId)}
            className="text-slate-400 hover:text-sky-300 flex items-center gap-1 transition-colors"
            title="Reset 3D camera angle"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset View</span>
          </button>
        </div>

        {/* Gemini AI Tutor Action: "Why This Angle?" */}
        <div className="pt-2 border-t border-slate-800/90 space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="why-this-angle-btn"
              onClick={handleWhyThisAngle}
              disabled={angleLoading}
              className="flex-1 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              {angleLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing Orbital Frame...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Why This Angle?</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenMentorHud}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-sky-500/60 text-slate-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors"
            >
              <Atom className="w-3.5 h-3.5 text-sky-400" />
              <span>AI Mentor</span>
            </button>
          </div>

          {angleError && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-2.5 py-2 text-[11px] text-amber-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{angleError}</span>
            </div>
          )}

          {angleExplanation && (
            <div
              data-testid="why-this-angle-result"
              className="rounded-lg border border-sky-500/40 bg-[#081222] p-2.5 space-y-1 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sky-300">{angleExplanation.headline}</span>
                <span className="text-[10px] font-mono-chem text-slate-400 shrink-0">
                  {angleExplanation.orbitalPrinciple}
                </span>
              </div>
              <p className="text-slate-200 leading-relaxed">{angleExplanation.explanation}</p>
            </div>
          )}
        </div>
      </section>

      {/* UNIFIED COLLAPSIBLE BOTTOM REACTION SCRUBBER, ENERGY PROFILE & GEOMETRY CONTROLS */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center max-w-[96vw]">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-expanded={!dockCollapsed}
          className="px-3 py-0.5 rounded-t-md border border-b-0 border-slate-700/80 bg-[#0c1220]/95 text-[11px] text-slate-400 hover:text-slate-100 flex items-center gap-1 transition-colors"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Show Reaction Scrubber &amp; Geometry Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="w-[min(1040px,95vw)] rounded-xl border border-slate-700/80 bg-[#0b1120]/95 shadow-2xl px-3.5 py-2.5 space-y-2.5">
            {/* Row 1: Synchronized Potential Energy Profile SVG + Reaction Coordinate Scrubber */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
              {/* Live Synchronized Energy Profile Curve */}
              <div className="shrink-0 rounded-lg border border-slate-800 bg-[#070b14] px-2.5 py-1.5 flex items-center gap-2">
                <div className="flex flex-col justify-between h-[64px] text-[9px] font-mono-chem text-slate-500 select-none">
                  <span>High E</span>
                  <span>P.E.</span>
                  <span>Low E</span>
                </div>
                <svg
                  width={svgWidth}
                  height={svgHeight}
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  role="img"
                  aria-label={`Potential Energy vs Reaction Coordinate profile for ${frame.meta.shortName}`}
                  className="overflow-visible"
                >
                  {/* Baseline grid */}
                  <line
                    x1={padX}
                    y1={svgHeight - padY}
                    x2={svgWidth - padX}
                    y2={svgHeight - padY}
                    stroke="#1e293b"
                    strokeWidth="1"
                  />
                  {/* Energy profile path */}
                  <path
                    d={curvePath}
                    fill="none"
                    stroke={frame.stericClashActive ? '#f43f5e' : '#38bdf8'}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Vertical drop guide from live dot */}
                  <line
                    x1={liveDotX}
                    y1={liveDotY}
                    x2={liveDotX}
                    y2={svgHeight - padY}
                    stroke={frame.stericClashActive ? '#fb7185' : '#7dd3fc'}
                    strokeWidth="1"
                    strokeDasharray="2 2"
                    opacity="0.7"
                  />
                  {/* Landmark short labels */}
                  {frame.energyLandmarks.map((lm) => {
                    const lx = toSvgX(lm.progress);
                    const ly = toSvgY(lm.energy);
                    return (
                      <g key={lm.shortLabel}>
                        <circle cx={lx} cy={ly} r="2.2" fill="#64748b" />
                        <text
                          x={lx}
                          y={Math.max(9, ly - 5)}
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="8.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {lm.shortLabel}
                        </text>
                      </g>
                    );
                  })}
                  {/* Live scrubbing dot */}
                  <circle
                    cx={liveDotX}
                    cy={liveDotY}
                    r="6.5"
                    fill={frame.stericClashActive ? '#f43f5e' : '#38bdf8'}
                    opacity="0.25"
                  />
                  <circle
                    cx={liveDotX}
                    cy={liveDotY}
                    r="3.8"
                    fill={frame.stericClashActive ? '#fda4af' : '#e0f2fe'}
                    stroke={frame.stericClashActive ? '#f43f5e' : '#0284c7'}
                    strokeWidth="1.5"
                  />
                </svg>
              </div>

              {/* Reaction Progress Slider + Play/Pause + Quick Coordinate Stops */}
              <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      aria-label={playing ? 'Pause reaction animation' : 'Play reaction animation'}
                      className="px-2.5 py-1 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/45 text-sky-200 font-medium flex items-center gap-1 transition-colors"
                    >
                      {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{playing ? 'Pause' : 'Play'}</span>
                    </button>
                    <span className="text-slate-300 font-medium">{frame.meta.axisTitle}</span>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono-chem text-[11px]">
                    {[0, 50, 100].map((stop) => (
                      <button
                        key={stop}
                        type="button"
                        onClick={() => handleScrub(stop)}
                        className={`px-2 py-0.5 rounded border transition-colors ${
                          Math.abs(progress - stop) <= 3
                            ? 'bg-sky-500/25 border-sky-400/60 text-sky-200 font-semibold'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {stop === 0
                          ? '0%'
                          : stop === 50
                            ? mechanismId === 'sn2'
                              ? '50% TS‡'
                              : mechanismId === 'sn1'
                                ? '50% C⁺'
                                : '50% Para'
                            : '100%'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(progress)}
                    onChange={(e) => handleScrub(Number(e.target.value))}
                    aria-label="Reaction Coordinate Progress Percentage"
                    data-testid="reaction-progress-slider"
                    className="w-full h-2 accent-sky-400 bg-slate-800 rounded-lg cursor-pointer"
                  />
                  <span
                    data-testid="reaction-progress-value"
                    className="w-11 text-right font-mono-chem text-xs font-semibold text-sky-300 shrink-0"
                  >
                    {Math.round(progress)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Row 2: Mechanism Selector + "Test the Geometry" Controls */}
            <div className="pt-2 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-2">
              {/* Mechanism Selector */}
              <div
                className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900/95 border border-slate-800"
                role="tablist"
                aria-label="Select 3D molecular mechanism"
              >
                {MECHANISM_ORDER.map((id) => {
                  const active = mechanismId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleSelectMechanism(id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-sky-500/25 text-sky-200 border border-sky-500/50 font-semibold'
                          : 'text-slate-400 hover:text-slate-100 border border-transparent'
                      }`}
                    >
                      {MECHANISM_METADATA[id].shortName}
                    </button>
                  );
                })}
              </div>

              {/* SN2 Steric Hindrance Substrate Swap & Frontside Attack Test */}
              {mechanismId === 'sn2' && (
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900/95 border border-slate-800"
                    role="group"
                    aria-label="SN2 Steric Hindrance Substrate"
                  >
                    {SUBSTRATE_ORDER.map((subId) => {
                      const active = substrateId === subId;
                      return (
                        <button
                          key={subId}
                          type="button"
                          onClick={() => {
                            setSubstrateId(subId);
                            setAngleExplanation(null);
                          }}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                            active
                              ? subId === 'tert_butyl'
                                ? 'bg-rose-500/25 text-rose-200 border border-rose-500/55 font-semibold'
                                : 'bg-amber-500/20 text-amber-200 border border-amber-500/45 font-semibold'
                              : 'text-slate-400 hover:text-slate-100 border border-transparent'
                          }`}
                        >
                          {SN2_SUBSTRATE_INFO[subId].label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    aria-pressed={frontsideTest}
                    onClick={() => {
                      setFrontsideTest((v) => !v);
                      setAngleExplanation(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap border transition-colors ${
                      frontsideTest
                        ? 'bg-rose-500/25 text-rose-200 border-rose-500/60 font-semibold'
                        : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-rose-500/40'
                    }`}
                  >
                    Frontside Attack
                  </button>
                </div>
              )}

              {/* Visual Overlay Toggles: Ball-and-Stick / Space-Filling, Orbitals, Angles */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setRenderStyle((s) =>
                      s === 'ball_and_stick' ? 'space_filling' : 'ball_and_stick',
                    )
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900/90 hover:border-sky-500/50 text-[11px] font-medium text-slate-200 whitespace-nowrap transition-colors"
                >
                  {renderStyle === 'ball_and_stick' ? 'Ball & Stick' : 'Space-Filling'}
                </button>

                <button
                  type="button"
                  aria-pressed={showOrbitals}
                  onClick={() => setShowOrbitals((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap flex items-center gap-1 transition-colors ${
                    showOrbitals
                      ? 'bg-sky-500/20 border-sky-500/50 text-sky-200'
                      : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>Orbitals</span>
                </button>

                <button
                  type="button"
                  aria-pressed={showAngles}
                  onClick={() => setShowAngles((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium whitespace-nowrap transition-colors ${
                    showAngles
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                      : 'bg-slate-900/90 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Angles
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
