import { REAGENTS } from './reagents';
import { buildUnknownMixExplanation, REACTION_RULES } from './reactions';
import {
  evaluateSaltTubeReaction,
  hasSaltContext,
  SALTS,
} from './saltAnalysis';
import {
  BurnerMode,
  ReactionResult,
  ReagentId,
  SaltId,
  TestTubeState,
} from './types';

export const AMBIENT_TEMP_C = 25;
export const MAX_TUBE_VOLUME_ML = 12;
export const MAX_TEMP_C = 105;

export function createInitialTubes(): TestTubeState[] {
  return [0, 1, 2, 3].map((id) => ({
    id,
    label: `Tube ${id + 1}`,
    contents: {},
    totalVolumeMl: 0,
    temperatureC: AMBIENT_TEMP_C,
    liquidHex: '#cbd5e1',
    liquidOpacity: 0.45,
    precipitateHex: null,
    precipitateLevel: 0,
    silverMirrorLevel: 0,
    swirlEnergy: 0,
    isBoiling: false,
    activeReaction: null,
    reactionProgress: 0,
    solidSaltId: null,
    solidAmount: 0,
    dissolvedSaltId: null,
    dissolveProgress: 0,
    reagentOrder: [],
    co2Evolved: false,
  }));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function blendHexColors(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(
    r1 + (r2 - r1) * clamped,
    g1 + (g2 - g1) * clamped,
    b1 + (b2 - b1) * clamped,
  );
}

export function computeBlendedReagentVisual(
  contents: Partial<Record<ReagentId, number>>,
  dissolvedSaltId?: SaltId | null,
): { hex: string; opacity: number } {
  const entries = (Object.entries(contents) as Array<[ReagentId, number]>).filter(
    ([, vol]) => vol > 0.01,
  );
  if (entries.length === 0) {
    if (dissolvedSaltId) {
      const salt = SALTS[dissolvedSaltId];
      return { hex: salt.osLiquidHex, opacity: salt.osLiquidOpacity };
    }
    return { hex: '#cbd5e1', opacity: 0.45 };
  }

  let totalWeight = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let opSum = 0;

  for (const [id, vol] of entries) {
    const spec = REAGENTS[id];
    const [r, g, b] = hexToRgb(spec.liquidHex);
    const chromaticWeight = vol * (0.5 + spec.liquidOpacity);
    rSum += r * chromaticWeight;
    gSum += g * chromaticWeight;
    bSum += b * chromaticWeight;
    opSum += spec.liquidOpacity * vol;
    totalWeight += chromaticWeight;
  }

  let totalVol = entries.reduce((acc, [, v]) => acc + v, 0);

  if (dissolvedSaltId) {
    const salt = SALTS[dissolvedSaltId];
    const [r, g, b] = hexToRgb(salt.osLiquidHex);
    const saltWeight = 4.2 * (0.6 + salt.osLiquidOpacity);
    rSum += r * saltWeight;
    gSum += g * saltWeight;
    bSum += b * saltWeight;
    opSum += salt.osLiquidOpacity * 3.5;
    totalWeight += saltWeight;
    totalVol += 3.5;
  }

  return {
    hex: rgbToHex(rSum / totalWeight, gSum / totalWeight, bSum / totalWeight),
    opacity: Math.max(0.45, Math.min(0.95, opSum / totalVol)),
  };
}

export function getPresentReagents(
  contents: Partial<Record<ReagentId, number>>,
  minVolumeMl = 0.25,
): ReagentId[] {
  return (Object.entries(contents) as Array<[ReagentId, number]>)
    .filter(([, vol]) => vol >= minVolumeMl)
    .map(([id]) => id);
}

export function evaluateTubeReaction(
  contents: Partial<Record<ReagentId, number>>,
  temperatureC: number,
  tubeContext?: TestTubeState,
  maskSaltIdentity = false,
): ReactionResult | null {
  if (tubeContext && hasSaltContext(tubeContext)) {
    const saltResult = evaluateSaltTubeReaction(tubeContext, temperatureC, maskSaltIdentity);
    if (saltResult) {
      return saltResult;
    }
  }

  const present = getPresentReagents(contents, 0.25);
  if (present.length < 2) {
    return null;
  }

  // Prioritize known NCERT syllabus organic reactions
  for (const rule of REACTION_RULES) {
    const hasAll = rule.required.every((req) => present.includes(req));
    if (hasAll) {
      return rule.build(temperatureC);
    }
  }

  // Fallback mechanistic analysis for arbitrary non-reactive mixes
  const blended = computeBlendedReagentVisual(contents, tubeContext?.dissolvedSaltId);
  return buildUnknownMixExplanation(present, blended.hex, blended.opacity);
}

export interface PourOutcome {
  tube: TestTubeState;
  reactionTriggered: ReactionResult | null;
  newlyActivated: boolean;
}

export function pourReagentIntoTube(
  tube: TestTubeState,
  reagentId: ReagentId,
  volumeMl: number,
  maskSaltIdentity = false,
): PourOutcome {
  const safeVol = Math.max(0, volumeMl);
  const remainingCapacity = Math.max(0, MAX_TUBE_VOLUME_ML - tube.totalVolumeMl);
  const added = Math.min(safeVol, remainingCapacity);

  if (added <= 0.0001) {
    return { tube, reactionTriggered: tube.activeReaction, newlyActivated: false };
  }

  const nextContents: Partial<Record<ReagentId, number>> = {
    ...tube.contents,
    [reagentId]: (tube.contents[reagentId] ?? 0) + added,
  };
  const nextTotal = Math.min(MAX_TUBE_VOLUME_ML, tube.totalVolumeMl + added);
  const prevReactionId = tube.activeReaction?.id ?? null;
  const prevWaiting = tube.activeReaction?.waitingForHeat ?? false;

  // Record first-appearance reagent order (for Common Ion Effect enforcement)
  const prevOrder = tube.reagentOrder ?? [];
  const nextOrder =
    (nextContents[reagentId] ?? 0) >= 0.2 && !prevOrder.includes(reagentId)
      ? [...prevOrder, reagentId]
      : prevOrder;

  // Solid salt dissolution into Original Solution (OS)
  let nextSolidAmount = tube.solidAmount ?? 0;
  let nextDissolvedSaltId = tube.dissolvedSaltId ?? null;
  let nextDissolveProgress = tube.dissolveProgress ?? 0;

  if (tube.solidSaltId && nextSolidAmount > 0) {
    const saltSpec = SALTS[tube.solidSaltId];
    const dissolvesByAcid =
      saltSpec.anion === 'CO₃²⁻' && (reagentId === 'dil_h2so4' || reagentId === 'dil_hcl' || reagentId === 'hcl');
    const dissolvesByWater =
      saltSpec.waterSoluble && (reagentId === 'water' || nextTotal >= 0.45);

    if (dissolvesByWater || dissolvesByAcid) {
      nextDissolvedSaltId = tube.solidSaltId;
      const dissolveStep = Math.min(1, added * 0.42);
      nextDissolveProgress = Math.min(1, nextDissolveProgress + dissolveStep);
      nextSolidAmount = Math.max(0, nextSolidAmount - added * 0.34);
    }
  }

  const candidateTube: TestTubeState = {
    ...tube,
    contents: nextContents,
    totalVolumeMl: nextTotal,
    solidAmount: nextSolidAmount,
    dissolvedSaltId: nextDissolvedSaltId,
    dissolveProgress: nextDissolveProgress,
    reagentOrder: nextOrder,
  };

  const evaluated = evaluateTubeReaction(
    nextContents,
    tube.temperatureC,
    candidateTube,
    maskSaltIdentity,
  );
  const newlyActivated =
    evaluated !== null &&
    (evaluated.id !== prevReactionId || (prevWaiting && !evaluated.waitingForHeat));

  let nextTemp = tube.temperatureC;
  if (newlyActivated && evaluated?.exothermicDeltaC && !evaluated.waitingForHeat) {
    nextTemp = Math.min(MAX_TEMP_C, nextTemp + evaluated.exothermicDeltaC);
  }

  const blended = computeBlendedReagentVisual(nextContents, nextDissolvedSaltId);
  const targetHex =
    evaluated && !evaluated.waitingForHeat
      ? evaluated.resultLiquidHex
      : blended.hex;
  const targetOpacity =
    evaluated && !evaluated.waitingForHeat
      ? evaluated.resultLiquidOpacity
      : blended.opacity;

  const nextTube: TestTubeState = {
    ...candidateTube,
    temperatureC: nextTemp,
    liquidHex: blendHexColors(tube.liquidHex, targetHex, tube.totalVolumeMl < 0.1 ? 1 : 0.38),
    liquidOpacity: targetOpacity,
    precipitateHex: evaluated?.dissolvesPrecipitate
      ? tube.precipitateHex
      : evaluated && !evaluated.waitingForHeat && evaluated.precipitateHex
        ? evaluated.precipitateHex
        : tube.precipitateHex,
    co2Evolved: Boolean(tube.co2Evolved || evaluated?.co2Produced),
    activeReaction: evaluated,
    reactionProgress: newlyActivated ? 0.15 : tube.reactionProgress,
  };

  return {
    tube: nextTube,
    reactionTriggered: evaluated,
    newlyActivated,
  };
}

export function pourTubeIntoTube(
  source: TestTubeState,
  target: TestTubeState,
  volumeMl: number,
  maskSaltIdentity = false,
): { source: TestTubeState; target: TestTubeState; reactionTriggered: ReactionResult | null; newlyActivated: boolean } {
  if (source.totalVolumeMl <= 0.05 || target.totalVolumeMl >= MAX_TUBE_VOLUME_ML - 0.02) {
    return { source, target, reactionTriggered: target.activeReaction, newlyActivated: false };
  }

  const transferVol = Math.min(
    volumeMl,
    source.totalVolumeMl,
    MAX_TUBE_VOLUME_ML - target.totalVolumeMl,
  );
  if (transferVol <= 0.001) {
    return { source, target, reactionTriggered: target.activeReaction, newlyActivated: false };
  }

  const ratio = transferVol / source.totalVolumeMl;
  const nextSourceContents: Partial<Record<ReagentId, number>> = {};
  const nextTargetContents: Partial<Record<ReagentId, number>> = { ...target.contents };

  for (const [id, vol] of Object.entries(source.contents) as Array<[ReagentId, number]>) {
    const moved = vol * ratio;
    const left = vol - moved;
    if (left > 0.02) {
      nextSourceContents[id] = left;
    }
    nextTargetContents[id] = (nextTargetContents[id] ?? 0) + moved;
  }

  const nextSourceVol = Math.max(0, source.totalVolumeMl - transferVol);
  const nextTargetVol = Math.min(MAX_TUBE_VOLUME_ML, target.totalVolumeMl + transferVol);

  const nextTargetOrder = [...(target.reagentOrder ?? [])];
  for (const id of source.reagentOrder ?? []) {
    if (!nextTargetOrder.includes(id)) {
      nextTargetOrder.push(id);
    }
  }

  const nextTargetDissolved = target.dissolvedSaltId ?? source.dissolvedSaltId ?? null;
  const nextTargetCo2 = Boolean(target.co2Evolved || source.co2Evolved);

  const candidateTarget: TestTubeState = {
    ...target,
    contents: nextTargetContents,
    totalVolumeMl: nextTargetVol,
    dissolvedSaltId: nextTargetDissolved,
    reagentOrder: nextTargetOrder,
    co2Evolved: nextTargetCo2,
  };

  const prevReactionId = target.activeReaction?.id ?? null;
  const prevWaiting = target.activeReaction?.waitingForHeat ?? false;
  const evaluated = evaluateTubeReaction(
    nextTargetContents,
    target.temperatureC,
    candidateTarget,
    maskSaltIdentity,
  );
  const newlyActivated =
    evaluated !== null &&
    (evaluated.id !== prevReactionId || (prevWaiting && !evaluated.waitingForHeat));

  let nextTargetTemp =
    (target.temperatureC * target.totalVolumeMl + source.temperatureC * transferVol) /
    Math.max(0.01, nextTargetVol);
  if (newlyActivated && evaluated?.exothermicDeltaC && !evaluated.waitingForHeat) {
    nextTargetTemp = Math.min(MAX_TEMP_C, nextTargetTemp + evaluated.exothermicDeltaC);
  }

  const targetBlended = computeBlendedReagentVisual(nextTargetContents, nextTargetDissolved);
  const targetHex =
    evaluated && !evaluated.waitingForHeat ? evaluated.resultLiquidHex : targetBlended.hex;
  const targetOpacity =
    evaluated && !evaluated.waitingForHeat ? evaluated.resultLiquidOpacity : targetBlended.opacity;

  const updatedSource: TestTubeState =
    nextSourceVol <= 0.05
      ? {
          ...createInitialTubes()[source.id],
          temperatureC: source.temperatureC,
        }
      : {
          ...source,
          contents: nextSourceContents,
          totalVolumeMl: nextSourceVol,
        };

  const updatedTarget: TestTubeState = {
    ...candidateTarget,
    temperatureC: nextTargetTemp,
    liquidHex: blendHexColors(target.liquidHex, targetHex, target.totalVolumeMl < 0.1 ? 1 : 0.4),
    liquidOpacity: targetOpacity,
    precipitateHex: evaluated?.dissolvesPrecipitate
      ? target.precipitateHex
      : evaluated && !evaluated.waitingForHeat && evaluated.precipitateHex
        ? evaluated.precipitateHex
        : target.precipitateHex,
    co2Evolved: Boolean(nextTargetCo2 || evaluated?.co2Produced),
    activeReaction: evaluated,
    reactionProgress: newlyActivated ? 0.15 : target.reactionProgress,
  };

  return {
    source: updatedSource,
    target: updatedTarget,
    reactionTriggered: evaluated,
    newlyActivated,
  };
}

export interface StepPhysicsResult {
  tubes: TestTubeState[];
  newlyActivatedTubeId: number | null;
  newlyActivatedReaction: ReactionResult | null;
}

export function stepLabSimulation(
  tubes: TestTubeState[],
  dtSeconds: number,
  heatingTubeId: number | null,
  burnerMode: BurnerMode,
  swirlingTubeId: number | null,
  swirlBoost = 0,
  maskSaltIdentity = false,
): StepPhysicsResult {
  const dt = Math.min(0.15, Math.max(0.001, dtSeconds));
  let newlyActivatedTubeId: number | null = null;
  let newlyActivatedReaction: ReactionResult | null = null;

  const nextTubes = tubes.map((tube) => {
    const isBeingHeated =
      heatingTubeId === tube.id && burnerMode !== 'off' && tube.totalVolumeMl > 0.1;

    // Temperature dynamics: Blue flame heats rapidly (~24 C/s), Yellow (~11 C/s), cools slowly toward 25 C
    let nextTemp = tube.temperatureC;
    if (isBeingHeated) {
      const heatRate = burnerMode === 'blue' ? 24 : 11;
      const thermalMassFactor = 1.15 - Math.min(0.45, tube.totalVolumeMl / 24);
      nextTemp = Math.min(MAX_TEMP_C, nextTemp + heatRate * thermalMassFactor * dt);
    } else if (nextTemp > AMBIENT_TEMP_C) {
      const coolRate = (nextTemp - AMBIENT_TEMP_C) * 0.08 + 0.6;
      nextTemp = Math.max(AMBIENT_TEMP_C, nextTemp - coolRate * dt);
    }

    // Swirl energy decay / boost
    let nextSwirl = Math.max(0, tube.swirlEnergy - dt * 1.4);
    if (swirlingTubeId === tube.id && swirlBoost > 0) {
      nextSwirl = Math.min(1, nextSwirl + swirlBoost);
    }

    // Smooth solid salt dissolution animation when water/acid is present
    let nextSolidAmount = tube.solidAmount ?? 0;
    let nextDissolveProgress = tube.dissolveProgress ?? 0;
    if (tube.dissolvedSaltId && nextSolidAmount > 0 && tube.totalVolumeMl >= 0.4) {
      const dissolveRate = (0.36 + nextSwirl * 0.9) * dt;
      nextSolidAmount = Math.max(0, nextSolidAmount - dissolveRate);
      nextDissolveProgress = Math.min(1, nextDissolveProgress + dissolveRate * 1.3);
    }

    // Re-evaluate reaction if temperature crosses a thermal threshold
    let nextReaction = tube.activeReaction;
    let nextProgress = tube.reactionProgress;
    let nextPrecipHex = tube.precipitateHex;
    let nextPrecipLevel = tube.precipitateLevel;
    let nextSilverLevel = tube.silverMirrorLevel;

    const evaluated = evaluateTubeReaction(
      tube.contents,
      nextTemp,
      {
        ...tube,
        solidAmount: nextSolidAmount,
        dissolveProgress: nextDissolveProgress,
      },
      maskSaltIdentity,
    );
    if (evaluated) {
      const wasWaiting = tube.activeReaction?.waitingForHeat ?? true;
      const nowActive = !evaluated.waitingForHeat;
      if (wasWaiting && nowActive && tube.activeReaction?.id === evaluated.id) {
        newlyActivatedTubeId = tube.id;
        newlyActivatedReaction = evaluated;
        nextProgress = Math.max(nextProgress, 0.08);
      }
      nextReaction = evaluated;
    }

    // Visual target color & progressive precipitate / dissolution / silver mirror animation
    const blended = computeBlendedReagentVisual(tube.contents, tube.dissolvedSaltId);
    const reactionReady = nextReaction !== null && !nextReaction.waitingForHeat;

    if (reactionReady && nextReaction) {
      const rateMultiplier = 1 + nextSwirl * 1.6;
      nextProgress = Math.min(1, nextProgress + dt * 0.55 * rateMultiplier);

      if (nextReaction.dissolvesPrecipitate) {
        nextPrecipLevel = Math.max(0, nextPrecipLevel - dt * 0.72 * rateMultiplier);
        if (nextPrecipLevel <= 0.01) {
          nextPrecipHex = null;
        }
      } else if (nextReaction.precipitateHex && (nextReaction.precipitateDensity ?? 0) > 0) {
        nextPrecipHex = nextReaction.precipitateHex;
        nextPrecipLevel = Math.min(
          nextReaction.precipitateDensity ?? 1,
          nextPrecipLevel + dt * 0.42 * rateMultiplier,
        );
      }
      if ((nextReaction.silverMirrorStrength ?? 0) > 0) {
        nextSilverLevel = Math.min(
          nextReaction.silverMirrorStrength ?? 0.94,
          nextSilverLevel + dt * 0.36 * rateMultiplier,
        );
      }
    }

    const targetHex =
      reactionReady && nextReaction ? nextReaction.resultLiquidHex : blended.hex;
    const targetOpacity =
      reactionReady && nextReaction ? nextReaction.resultLiquidOpacity : blended.opacity;

    const colorLerp = Math.min(1, dt * (reactionReady ? 2.6 : 4.0));
    const nextHex =
      tube.totalVolumeMl > 0.05
        ? blendHexColors(tube.liquidHex, targetHex, colorLerp)
        : '#cbd5e1';

    const nextOpacity =
      tube.liquidOpacity + (targetOpacity - tube.liquidOpacity) * Math.min(1, dt * 3.0);

    const isBoiling =
      tube.totalVolumeMl > 0.2 &&
      (nextTemp >= 78 || (isBeingHeated && nextTemp >= 58));

    return {
      ...tube,
      temperatureC: nextTemp,
      liquidHex: nextHex,
      liquidOpacity: nextOpacity,
      precipitateHex: nextPrecipHex,
      precipitateLevel: nextPrecipLevel,
      silverMirrorLevel: nextSilverLevel,
      swirlEnergy: nextSwirl,
      isBoiling,
      solidAmount: nextSolidAmount,
      dissolveProgress: nextDissolveProgress,
      activeReaction: nextReaction,
      reactionProgress: nextProgress,
    };
  });

  return {
    tubes: nextTubes,
    newlyActivatedTubeId,
    newlyActivatedReaction,
  };
}
