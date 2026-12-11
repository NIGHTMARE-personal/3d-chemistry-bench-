import { REAGENTS } from '../chemistry/reagents';
import { SALTS } from '../chemistry/saltAnalysis';
import {
  buildTitrationReactionResult,
  TITRATION_PRACTICALS,
} from '../chemistry/titrationEngine';
import {
  BurnerMode,
  FlameTestResult,
  ReagentId,
  TestTubeState,
  TitrationState,
  WorkspaceMode,
} from '../chemistry/types';
import {
  AtomRenderSpec,
  MolecularFrameState,
} from '../molecular/types';
import { SN2_SUBSTRATE_INFO } from '../molecular/molecularEngine';
import { LabContextSnapshot, LabReagentSnapshot } from './types';

export function buildLabContextSnapshot(
  tube: TestTubeState,
  burnerMode: BurnerMode,
  heatingTubeId: number | null,
  lastAction: string,
  workspaceMode: WorkspaceMode = 'organic',
  activeFlameTest: FlameTestResult | null = null,
): LabContextSnapshot {
  const reagents: LabReagentSnapshot[] = (
    Object.entries(tube.contents) as Array<[ReagentId, number]>
  )
    .filter(([, vol]) => vol > 0.05)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, vol]) => ({
      id,
      name: REAGENTS[id].name,
      formula: REAGENTS[id].formula,
      volumeMl: Number(vol.toFixed(2)),
    }));

  const rxn = tube.activeReaction;
  const hasCommonIonViolation = Boolean(rxn?.commonIonWarning);
  const isSuccess = Boolean(
    rxn && rxn.isReaction && !rxn.waitingForHeat && !hasCommonIonViolation,
  );

  const saltId = tube.dissolvedSaltId ?? tube.solidSaltId ?? null;
  const saltSampleLabel = saltId
    ? workspaceMode === 'salt_exam'
      ? 'Unknown Salt #A (identity hidden in Practical Exam mode)'
      : `${SALTS[saltId].name} (${SALTS[saltId].formula})`
    : null;

  const kspSummary = rxn?.kspAnalysis
    ? `${rxn.kspAnalysis.saltFormula}: Q_ip = ${rxn.kspAnalysis.qipDisplay} vs K_sp = ${rxn.kspAnalysis.kspDisplay} (${rxn.kspAnalysis.precipitates ? 'Q_ip > K_sp precipitates' : 'Q_ip < K_sp remains dissolved'})`
    : null;

  const activeFlameSummary = activeFlameTest
    ? activeFlameTest.emission
      ? `${activeFlameTest.emission.flameName} (λ = ${activeFlameTest.emission.wavelengthNm} nm, ΔE = ${activeFlameTest.emission.energyEv} eV)`
      : activeFlameTest.observation
    : null;

  return {
    workspaceMode,
    tubeId: tube.id,
    tubeLabel: tube.label,
    reagents,
    saltSampleLabel,
    temperatureC: Number(tube.temperatureC.toFixed(1)),
    burnerMode,
    burnerActive: burnerMode !== 'off',
    isHeatingActiveTube: heatingTubeId === tube.id,
    reactionStatus: isSuccess ? 'REACTION_SUCCESS' : 'NO_REACTION',
    reactionId: rxn?.id ?? null,
    reactionName: rxn?.ncertName ?? null,
    productSummary: isSuccess && rxn ? rxn.shortStatus : null,
    waitingForHeat: Boolean(rxn?.waitingForHeat),
    minTempC: rxn?.requiresHeat ? rxn.minTempC : null,
    commonIonWarning: rxn?.commonIonWarning ?? null,
    kspSummary,
    activeFlameSummary,
    lastAction: lastAction.trim() || `Inspecting ${tube.label}`,
  };
}

/**
 * Builds a live LabContextSnapshot for the Volumetric Redox Titration mode
 * so the AI Mentor (Diagnostician, Mechanism Quizzer, and Follow-up Chat) has full physical state.
 */
export function buildTitrationLabContextSnapshot(
  titration: TitrationState,
  burnerMode: BurnerMode,
): LabContextSnapshot {
  const spec = TITRATION_PRACTICALS[titration.practicalId];
  const rxn = buildTitrationReactionResult(titration);
  const reagents: LabReagentSnapshot[] = [];

  if (titration.flaskHasAnalyte && titration.flaskAnalyteId) {
    const id: ReagentId = titration.flaskAnalyteId === 'mohrs_salt' ? 'mohrs_salt' : 'oxalic_acid';
    reagents.push({
      id,
      name: REAGENTS[id].name,
      formula: REAGENTS[id].formula,
      volumeMl: titration.pipetteVolumeMl,
    });
  }

  if (titration.flaskAcid !== 'none') {
    const acidId: ReagentId = titration.flaskAcid;
    reagents.push({
      id: acidId,
      name: REAGENTS[acidId].name,
      formula: REAGENTS[acidId].formula,
      volumeMl: 10.0,
    });
  }

  if (titration.volumeAddedThisTrialMl > 0) {
    reagents.push({
      id: 'kmno4',
      name: REAGENTS.kmno4.name,
      formula: REAGENTS.kmno4.formula,
      volumeMl: Number(titration.volumeAddedThisTrialMl.toFixed(2)),
    });
  }

  const isEndpointSuccess =
    titration.endpointStatus === 'endpoint_reached' && !titration.activeFailure;

  const titrationSummary = [
    `Practical: ${spec.title} (Stoichiometry KMnO4:Analyte = ${spec.ratioLabel})`,
    `Conical Flask Contents: ${titration.flaskHasAnalyte ? `20.0 mL M/20 ${spec.analyteName}` : 'No analyte pipetted yet'}; Acid added: ${titration.flaskAcid === 'none' ? 'NONE (missing dil. H2SO4!)' : REAGENTS[titration.flaskAcid].name}`,
    `Flask Temperature: ${titration.flaskTempC.toFixed(1)}°C (Required: ${spec.requiresHeat ? '60–70°C before titrating' : 'Room temperature 20–35°C; do NOT heat'})`,
    `Titration Status: ${titration.endpointStatus}`,
    titration.autocatalystActive ? 'Mn2+ Autocatalysis: ACTIVE' : null,
    titration.activeFailure
      ? `ACTIVE FAILURE TRAP (${titration.activeFailure.code}): ${titration.activeFailure.title} — ${titration.activeFailure.shortObservation}`
      : null,
  ]
    .filter(Boolean)
    .join(' | ');

  return {
    workspaceMode: 'titration',
    tubeId: 99,
    tubeLabel: '250 mL Conical Flask (Titration Rig)',
    reagents,
    temperatureC: Number(titration.flaskTempC.toFixed(1)),
    burnerMode,
    burnerActive: burnerMode !== 'off',
    isHeatingActiveTube: burnerMode !== 'off' && titration.flaskTempC > 28,
    reactionStatus: isEndpointSuccess ? 'REACTION_SUCCESS' : 'NO_REACTION',
    reactionId: rxn.id,
    reactionName: spec.title,
    productSummary: isEndpointSuccess ? rxn.shortStatus : null,
    waitingForHeat: Boolean(
      spec.requiresHeat &&
        titration.flaskTempC < 55 &&
        titration.activeFailure?.code === 'oxalic_too_cold',
    ),
    minTempC: spec.requiresHeat ? 60 : null,
    titrationSummary,
    lastAction: titration.lastAction,
  };
}

/**
 * Builds a live LabContextSnapshot for the 3D Molecular Geometry, Hybridization & Mechanism X-Ray Viewer
 * so the AI Lab Mentor HUD stays synchronized with the exact reaction coordinate and inspected atom.
 */
export function buildMolecularLabContextSnapshot(
  frame: MolecularFrameState,
  selectedAtom: AtomRenderSpec | null,
): LabContextSnapshot {
  const substrateLabel =
    frame.mechanismId === 'sn2'
      ? `${SN2_SUBSTRATE_INFO[frame.substrateId].label} (${SN2_SUBSTRATE_INFO[frame.substrateId].formula})`
      : frame.mechanismId === 'sn1'
        ? 'Tert-Butyl Bromide 3° ((CH3)3C-Br)'
        : 'Phenol (C6H5-OH)';

  const molecularSummary = [
    `Mechanism: ${frame.meta.title} (${frame.meta.equation})`,
    `Reaction Coordinate Progress: ${Math.round(frame.progress)}%`,
    `Stage: ${frame.stageTitle}`,
    `Substrate: ${substrateLabel}`,
    `Central Carbon Geometry: ${frame.geometryName} | Hybridization: ${frame.centralHybridization} | Live Bond Angle: ${frame.centralAngleDeg.toFixed(1)}°`,
    frame.mechanismId === 'sn2'
      ? `Attack Geometry: ${frame.frontsideTest ? 'FRONTSIDE ATTACK TEST (Clash/Repulsion active)' : '180° Backside σ* Attack'}`
      : null,
    frame.stericWarning ? `Active Warning: ${frame.stericWarning}` : null,
    frame.racemicSplitActive ? 'Racemization: Dual 50% Frontside / 50% Backside Attack active' : null,
    frame.activeHotspotIds.length > 0
      ? `Glowing Electron-Density Hotspots: ${frame.activeHotspotIds.join(', ')}`
      : null,
    selectedAtom
      ? `Inspected Atom: ${selectedAtom.label} (${selectedAtom.element}, ${selectedAtom.hybridization}, ${selectedAtom.bondAngleDeg.toFixed(1)}°, charge ${selectedAtom.partialCharge})`
      : null,
  ]
    .filter(Boolean)
    .join(' | ');

  return {
    workspaceMode: 'molecular_xray',
    tubeId: 100,
    tubeLabel: `3D Molecular X-Ray · ${frame.meta.shortName}`,
    reagents: [],
    temperatureC: 25,
    burnerMode: 'off',
    burnerActive: false,
    isHeatingActiveTube: false,
    reactionStatus: frame.stericClashActive ? 'NO_REACTION' : 'REACTION_SUCCESS',
    reactionId: `molecular_${frame.mechanismId}_${Math.round(frame.progress)}`,
    reactionName: frame.meta.title,
    productSummary: frame.stageTitle,
    waitingForHeat: false,
    minTempC: null,
    molecularSummary,
    lastAction: `Scrubbed ${frame.meta.shortName} to ${Math.round(frame.progress)}% (${frame.centralHybridization}, ${frame.centralAngleDeg.toFixed(1)}°)`,
  };
}

/**
 * Deterministic signature used to auto-trigger the Failed Experiment / Common Ion Diagnostician
 * once per distinct incompatible mix, unheated state, Common Ion Effect violation, or titration trap.
 */
export function getNoReactionSignature(ctx: LabContextSnapshot): string | null {
  if (ctx.workspaceMode === 'molecular_xray') {
    return null;
  }
  if (ctx.workspaceMode === 'titration') {
    if (ctx.reactionId?.startsWith('titration_fail_')) {
      return `titration|${ctx.reactionId}|${ctx.reagents.map((r) => r.id).join('+')}`;
    }
    return null;
  }
  if (ctx.commonIonWarning) {
    const reagentIds = ctx.reagents.map((r) => r.id).join('+');
    return `common_ion|${ctx.tubeId}|${ctx.reactionId ?? 'trap'}|${reagentIds}`;
  }
  if (ctx.reactionStatus !== 'NO_REACTION') return null;
  if (ctx.reagents.length < 2) return null;
  // Don't auto-diagnose simple OS preparation (salt + water only)
  if (ctx.reactionId?.startsWith('salt_os_ready_')) return null;

  const reagentIds = ctx.reagents.map((r) => r.id).join('+');
  const tempBucket = ctx.waitingForHeat
    ? ctx.temperatureC >= (ctx.minTempC ?? 60)
      ? 'heated'
      : 'unheated'
    : ctx.temperatureC >= 55
      ? 'hot'
      : 'ambient';
  return `${ctx.tubeId}|${reagentIds}|${ctx.reactionId ?? 'unknown'}|${ctx.waitingForHeat ? 'wait_heat' : 'no_rxn'}|${tempBucket}`;
}

/**
 * Deterministic signature for a completed reaction to key cached Socratic quizzes.
 */
export function getSuccessSignature(ctx: LabContextSnapshot): string | null {
  if (ctx.reactionStatus !== 'REACTION_SUCCESS' || !ctx.reactionId) return null;
  const reagentIds = ctx.reagents.map((r) => r.id).join('+');
  return `${ctx.tubeId}|${ctx.reactionId}|${reagentIds}`;
}
