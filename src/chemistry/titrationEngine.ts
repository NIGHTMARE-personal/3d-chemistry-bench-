import {
  BurnerMode,
  ReactionResult,
  TitrationAcidAdded,
  TitrationFailureInfo,
  TitrationPracticalId,
  TitrationState,
  TitrationTrialRecord,
} from './types';

export const KMNO4_MOLAR_MASS = 158.0; // g/mol (NCERT standard)
export const PIPETTE_VOLUME_ML = 20.0;
export const STANDARD_ANALYTE_MOLARITY = 0.05; // M/20
export const DROP_VOLUME_ML = 0.05;
export const MAX_BURETTE_ML = 50.0;

export interface TitrationPracticalSpec {
  id: TitrationPracticalId;
  title: string;
  shortTitle: string;
  analyteName: string;
  analyteFormula: string;
  stoichN1Kmno4: number;
  stoichN2Analyte: number;
  ratioLabel: string;
  requiresHeat: boolean;
  targetTempRangeC: [number, number];
  balancedIonicEquation: string;
  formulaFormulaDisplay: string;
  ncertAim: string;
}

export const TITRATION_PRACTICALS: Record<TitrationPracticalId, TitrationPracticalSpec> = {
  mohrs_salt: {
    id: 'mohrs_salt',
    title: "KMnO₄ vs. Standard Mohr's Salt (M/20)",
    shortTitle: "KMnO₄ vs. Mohr's Salt",
    analyteName: "Mohr's Salt (Ferrous Ammonium Sulphate)",
    analyteFormula: 'FeSO₄·(NH₄)₂SO₄·6H₂O',
    stoichN1Kmno4: 2,
    stoichN2Analyte: 10,
    ratioLabel: '1 : 5',
    requiresHeat: false,
    targetTempRangeC: [20, 35],
    balancedIonicEquation:
      '2 MnO₄⁻ + 10 Fe²⁺ + 16 H⁺ → 2 Mn²⁺ + 10 Fe³⁺ + 8 H₂O',
    formulaFormulaDisplay: 'M₁V₁ / 2 = M₂V₂ / 10  ⇒  M₁ = (M₂ × V₂) / (5 × V₁)',
    ncertAim:
      "Determine molarity and strength (g/L) of unknown KMnO₄ solution by titrating against 20.0 mL of M/20 Mohr's salt acidified with dil. H₂SO₄ at room temperature.",
  },
  oxalic_acid: {
    id: 'oxalic_acid',
    title: 'KMnO₄ vs. Standard Oxalic Acid (M/20)',
    shortTitle: 'KMnO₄ vs. Oxalic Acid',
    analyteName: 'Oxalic Acid Dihydrate',
    analyteFormula: 'H₂C₂O₄·2H₂O',
    stoichN1Kmno4: 2,
    stoichN2Analyte: 5,
    ratioLabel: '2 : 5',
    requiresHeat: true,
    targetTempRangeC: [60, 70],
    balancedIonicEquation:
      '2 MnO₄⁻ + 5 C₂O₄²⁻ + 16 H⁺ —(60–70°C, Mn²⁺)→ 2 Mn²⁺ + 10 CO₂↑ + 8 H₂O',
    formulaFormulaDisplay: 'M₁V₁ / 2 = M₂V₂ / 5  ⇒  M₁ = (2 × M₂ × V₂) / (5 × V₁)',
    ncertAim:
      'Determine molarity and strength (g/L) of unknown KMnO₄ solution by titrating against 20.0 mL of M/20 Oxalic Acid acidified with dil. H₂SO₄ and heated to 60°C–70°C.',
  },
};

export const TITRATION_FAILURES: Record<TitrationFailureInfo['code'], TitrationFailureInfo> = {
  missing_h2so4: {
    code: 'missing_h2so4',
    title: 'Forgot dil. H₂SO₄ — Muddy Brown MnO₂ Precipitate!',
    shortObservation:
      'Solution turned murky muddy brown with suspended MnO₂ precipitate instead of decolorizing cleanly.',
    mechanismWhy:
      'Without excess H⁺ ions from dil. H₂SO₄, MnO₄⁻ (Mn in +7 state) only accepts 3 electrons and stalls at insoluble brown MnO₂ (+4 oxidation state): 2MnO₄⁻ + 3Mn²⁺ + 2H₂O → 5MnO₂↓ + 4H⁺, instead of cleanly reducing by 5 electrons to colorless Mn²⁺ (+2).',
    fixItHint:
      'Click "Empty & Refill Flask", pipette 20.0 mL analyte, and add 1 test tube of dil. H₂SO₄ BEFORE opening the burette.',
    liquidHex: '#6b4423',
    precipitateHex: '#4a2c11',
  },
  wrong_acid_hcl: {
    code: 'wrong_acid_hcl',
    title: 'Protocol Error: Added dil. HCl Instead of dil. H₂SO₄!',
    shortObservation:
      'Faint pungent pale-greenish Cl₂ gas evolved; burette volume is corrupted and unreliable.',
    mechanismWhy:
      'Standard electrode potential E°(MnO₄⁻/Mn²⁺) = +1.51 V exceeds E°(Cl₂/Cl⁻) = +1.36 V. Therefore, KMnO₄ oxidizes Cl⁻ from HCl into Cl₂ gas (2MnO₄⁻ + 10Cl⁻ + 16H⁺ → 2Mn²⁺ + 5Cl₂↑ + 8H₂O), consuming extra KMnO₄ and inflating your titre value.',
    fixItHint:
      'Empty & Refill Flask and acidify strictly with dil. H₂SO₄ (SO₄²⁻ is already in its highest +6 oxidation state and cannot be oxidized).',
    liquidHex: '#d9ead3',
    gasEvolved: 'Cl₂ (g)',
  },
  wrong_acid_hno3: {
    code: 'wrong_acid_hno3',
    title: 'Protocol Error: Added conc. HNO₃ Instead of dil. H₂SO₄!',
    shortObservation:
      'Nitric acid directly oxidized part of the analyte before KMnO₄ could react, corrupting the titre.',
    mechanismWhy:
      'HNO₃ is itself a powerful oxidizing agent (NO₃⁻ → NO₂ / NO). It competes with KMnO₄ by directly oxidizing Fe²⁺ to Fe³⁺ (or C₂O₄²⁻ to CO₂), causing a falsely low KMnO₄ titre reading.',
    fixItHint:
      'Empty & Refill Flask and use ONLY dil. H₂SO₄ — a non-oxidizing, non-reducing mineral acid.',
    liquidHex: '#f5e6c8',
  },
  oxalic_too_cold: {
    code: 'oxalic_too_cold',
    title: 'Stalled Kinetics: Oxalic Acid Below 55°C!',
    shortObservation:
      'Purple KMnO₄ drops linger stubbornly without decolorizing even when you swirl the conical flask.',
    mechanismWhy:
      'Oxidizing covalent oxalate ions (C₂O₄²⁻) requires cleaving a strong C–C bond with a high activation energy barrier (Ea). At room temperature the rate is negligible; heating to 60°C–70°C supplies activation energy until initial Mn²⁺ ions form and take over as an AUTOCATALYST.',
    fixItHint:
      'Ignite the Bunsen burner (Blue Flame) and drag the conical flask over the flame until temperature reaches 60°C–70°C, then swirl!',
    liquidHex: '#b8509e',
  },
  mohrs_overheated: {
    code: 'mohrs_overheated',
    title: "Protocol Warning: Never Heat Mohr's Salt!",
    shortObservation:
      "Flask turned pale yellow-brown as hot Fe²⁺ oxidized prematurely in air before titration.",
    mechanismWhy:
      "Mohr's salt titration is rapid at room temperature (outer-sphere electron transfer between Fe²⁺ and MnO₄⁻ has low Ea). Heating above 40°C accelerates aerial oxidation (4Fe²⁺ + O₂ + 4H⁺ → 4Fe³⁺ + 2H₂O) and hydrolysis, reducing the amount of Fe²⁺ left and ruining your titre.",
    fixItHint:
      "Click Empty & Refill Flask and perform the Mohr's salt titration strictly at room temperature (~25°C).",
    liquidHex: '#d9a45b',
  },
};

export function round2(val: number): number {
  return Math.round(val * 100 + 1e-9) / 100;
}

/**
 * Generates a randomized true equivalence volume between 16.00 mL and 24.00 mL
 * snapped to clean 0.05 mL drop increments so a student can hit exact endpoint.
 */
export function generateEquivalenceVolume(rng: () => number = Math.random): number {
  const minSteps = Math.round(16.0 / DROP_VOLUME_ML); // 320
  const maxSteps = Math.round(24.0 / DROP_VOLUME_ML); // 480
  const steps = minSteps + Math.floor(rng() * (maxSteps - minSteps + 1));
  return round2(steps * DROP_VOLUME_ML);
}

export function createInitialTitrationState(
  practicalId: TitrationPracticalId = 'mohrs_salt',
  equivalenceMl?: number,
): TitrationState {
  const trueEq = equivalenceMl !== undefined ? round2(equivalenceMl) : generateEquivalenceVolume();
  return {
    practicalId,
    pipetteVolumeMl: PIPETTE_VOLUME_ML,
    analyteMolarity: STANDARD_ANALYTE_MOLARITY,
    trueEquivalenceMl: trueEq,
    buretteInitialMl: 0,
    buretteReadingMl: 0,
    volumeAddedThisTrialMl: 0,
    stopcockAngleDeg: 0,
    flaskHasAnalyte: false,
    flaskAnalyteId: null,
    flaskAcid: 'none',
    flaskTempC: 25,
    flaskVolumeMl: 0,
    flaskLiquidHex: '#e2e8f0',
    flaskLiquidOpacity: 0.25,
    flaskPrecipitateHex: null,
    pinkCloudIntensity: 0,
    swirlEnergy: 0,
    endpointStatus: 'preparing',
    activeFailure: null,
    errorFlags: [],
    autocatalystActive: false,
    dropCountThisTrial: 0,
    pipetteLoadedReagent: null,
    lastAction: `Selected ${TITRATION_PRACTICALS[practicalId].shortTitle}. Pipette 20.0 mL standard analyte into the conical flask.`,
  };
}

function addErrorFlag(flags: string[], flag: string): string[] {
  return flags.includes(flag) ? flags : [...flags, flag];
}

export function pipetteAnalyteIntoFlask(
  state: TitrationState,
  analyteId: TitrationPracticalId,
): TitrationState {
  const next = { ...state, errorFlags: [...state.errorFlags] };
  next.flaskHasAnalyte = true;
  next.flaskAnalyteId = analyteId;
  next.pipetteLoadedReagent = null;
  next.flaskVolumeMl = Math.max(PIPETTE_VOLUME_ML, next.flaskVolumeMl + (state.flaskHasAnalyte ? 0 : PIPETTE_VOLUME_ML));
  next.flaskLiquidHex = analyteId === 'mohrs_salt' ? '#e7f5ee' : '#eef5ff';
  next.flaskLiquidOpacity = 0.42;

  if (analyteId !== state.practicalId) {
    // Auto-align practical to match analyte if student hasn't started titrating yet
    if (state.volumeAddedThisTrialMl === 0) {
      next.practicalId = analyteId;
    }
  }

  next.lastAction = `Pipetted 20.0 mL of Standard ${TITRATION_PRACTICALS[analyteId].analyteName} (M/20) into the conical flask.`;
  return next;
}

export function addAcidToFlask(
  state: TitrationState,
  acid: Exclude<TitrationAcidAdded, 'none'>,
): TitrationState {
  const next = { ...state, errorFlags: [...state.errorFlags] };
  next.flaskAcid = acid;
  next.flaskVolumeMl = round2(Math.min(120, next.flaskVolumeMl + 15.0));

  if (acid === 'dil_h2so4') {
    next.activeFailure =
      next.activeFailure &&
      (next.activeFailure.code === 'missing_h2so4' ||
        next.activeFailure.code === 'wrong_acid_hcl' ||
        next.activeFailure.code === 'wrong_acid_hno3')
        ? null
        : next.activeFailure;
    next.flaskLiquidHex = next.flaskAnalyteId === 'mohrs_salt' ? '#e7f5ee' : '#eef5ff';
    next.flaskLiquidOpacity = 0.44;
    next.flaskPrecipitateHex = null;
    if (next.flaskHasAnalyte && next.endpointStatus === 'preparing') {
      next.endpointStatus = 'titrating';
    }
    next.lastAction =
      next.practicalId === 'oxalic_acid' && next.flaskTempC < 55
        ? 'Added 1 test tube (~15 mL) of dil. H₂SO₄. Now heat the conical flask to 60°C–70°C before titrating.'
        : 'Added 1 test tube (~15 mL) of dil. H₂SO₄ to the conical flask. Ready to titrate.';
    return next;
  }

  if (acid === 'dil_hcl') {
    next.activeFailure = TITRATION_FAILURES.wrong_acid_hcl;
    next.endpointStatus = 'failed_chemical';
    next.flaskLiquidHex = TITRATION_FAILURES.wrong_acid_hcl.liquidHex;
    next.flaskLiquidOpacity = 0.56;
    next.errorFlags = addErrorFlag(
      next.errorFlags,
      'Acidified with dil. HCl instead of dil. H₂SO₄ (KMnO₄ oxidizes Cl⁻ to Cl₂ gas)',
    );
    next.lastAction = 'Added dil. HCl to the conical flask — Cl⁻ oxidation interference triggered!';
    return next;
  }

  // conc_hno3
  next.activeFailure = TITRATION_FAILURES.wrong_acid_hno3;
  next.endpointStatus = 'failed_chemical';
  next.flaskLiquidHex = TITRATION_FAILURES.wrong_acid_hno3.liquidHex;
  next.flaskLiquidOpacity = 0.54;
  next.errorFlags = addErrorFlag(
    next.errorFlags,
    'Acidified with conc. HNO₃ instead of dil. H₂SO₄ (HNO₃ competes as oxidizing agent)',
  );
  next.lastAction = 'Added conc. HNO₃ to the conical flask — oxidizing acid interference triggered!';
  return next;
}

export function dispenseBuretteDrop(
  state: TitrationState,
  dropVolumeMl: number = DROP_VOLUME_ML,
): TitrationState {
  if (state.buretteReadingMl >= MAX_BURETTE_ML) {
    return {
      ...state,
      stopcockAngleDeg: 0,
      lastAction: 'Burette reached 50.00 mL mark. Refill burette to continue.',
    };
  }

  const actualDrop = round2(Math.min(dropVolumeMl, MAX_BURETTE_ML - state.buretteReadingMl));
  const next: TitrationState = {
    ...state,
    errorFlags: [...state.errorFlags],
    buretteReadingMl: round2(state.buretteReadingMl + actualDrop),
    volumeAddedThisTrialMl: round2(state.volumeAddedThisTrialMl + actualDrop),
    flaskVolumeMl: round2(state.flaskVolumeMl + actualDrop),
    dropCountThisTrial: state.dropCountThisTrial + 1,
  };

  // If no analyte is in flask yet, just turn deep purple KMnO4 directly
  if (!next.flaskHasAnalyte) {
    next.flaskLiquidHex = '#7e22ce';
    next.flaskLiquidOpacity = 0.85;
    next.pinkCloudIntensity = 1;
    next.lastAction = 'Dispensed KMnO₄ into flask without analyte — pipette 20.0 mL standard solution first!';
    return next;
  }

  // Failure mode 1: Forgot dil. H2SO4 -> Muddy brown MnO2 precipitate
  if (next.flaskAcid === 'none') {
    next.activeFailure = TITRATION_FAILURES.missing_h2so4;
    next.endpointStatus = 'failed_chemical';
    next.flaskLiquidHex = TITRATION_FAILURES.missing_h2so4.liquidHex;
    next.flaskLiquidOpacity = 0.88;
    next.flaskPrecipitateHex = TITRATION_FAILURES.missing_h2so4.precipitateHex ?? '#4a2c11';
    next.pinkCloudIntensity = 0;
    next.errorFlags = addErrorFlag(
      next.errorFlags,
      'Forgot dil. H₂SO₄ before titrating (muddy brown MnO₂ precipitate formed)',
    );
    next.lastAction = 'Dispensed KMnO₄ without dil. H₂SO₄ — muddy brown MnO₂ precipitate formed!';
    return next;
  }

  // Failure modes 2 & 3: Already corrupted by HCl or HNO3
  if (next.flaskAcid === 'dil_hcl' || next.flaskAcid === 'conc_hno3') {
    next.endpointStatus = 'failed_chemical';
    next.pinkCloudIntensity = Math.min(1, next.pinkCloudIntensity + 0.25);
    return next;
  }

  // Failure mode 4: Mohr's salt heated prematurely
  if (next.practicalId === 'mohrs_salt' && next.flaskTempC > 42) {
    next.activeFailure = TITRATION_FAILURES.mohrs_overheated;
    next.endpointStatus = 'failed_chemical';
    next.flaskLiquidHex = TITRATION_FAILURES.mohrs_overheated.liquidHex;
    next.flaskLiquidOpacity = 0.65;
    next.errorFlags = addErrorFlag(
      next.errorFlags,
      "Heated Mohr's Salt above 42°C (premature aerial oxidation of Fe²⁺ to Fe³⁺)",
    );
    return next;
  }

  // Failure mode 5: Oxalic acid below 55°C -> stalled kinetics, drops fail to decolorize
  if (next.practicalId === 'oxalic_acid' && next.flaskTempC < 55) {
    next.activeFailure = TITRATION_FAILURES.oxalic_too_cold;
    next.endpointStatus = 'failed_chemical';
    next.pinkCloudIntensity = Math.min(1, next.pinkCloudIntensity + 0.35);
    next.flaskLiquidHex = '#c04b9e';
    next.flaskLiquidOpacity = 0.68;
    next.errorFlags = addErrorFlag(
      next.errorFlags,
      'Titrated Oxalic Acid below 55°C (stalled kinetics — high activation energy without heating)',
    );
    next.lastAction = `Dispensed KMnO₄ into cold Oxalic Acid (${Math.round(next.flaskTempC)}°C) — color fails to decolorize!`;
    return next;
  }

  // Clear cold-oxalic warning once heated >= 55°C
  if (next.practicalId === 'oxalic_acid' && next.flaskTempC >= 55) {
    if (next.activeFailure?.code === 'oxalic_too_cold') {
      next.activeFailure = null;
    }
    if (next.volumeAddedThisTrialMl >= 0.2) {
      next.autocatalystActive = true;
    }
  }

  // Evaluate exact endpoint physics (Self-Indicator)
  const diff = round2(next.volumeAddedThisTrialMl - next.trueEquivalenceMl);

  if (diff > 0.15) {
    // OVERSHOT -> Deep magenta/purple
    next.endpointStatus = 'overshot';
    next.flaskLiquidHex = '#86198f';
    next.flaskLiquidOpacity = 0.86;
    next.pinkCloudIntensity = 1;
    next.errorFlags = addErrorFlag(
      next.errorFlags,
      `Overshot endpoint (+${diff.toFixed(2)} mL past equivalence) — deep magenta/purple`,
    );
    next.lastAction = 'Overshot endpoint! Flask turned deep magenta/purple. Click Empty & Refill Flask.';
  } else if (diff >= -0.10) {
    // EXACT ENDPOINT (within ±0.10 mL, and small 0.10..0.15 grace still pale-rose) -> Permanent Pale Pink!
    next.endpointStatus = 'endpoint_reached';
    next.flaskLiquidHex = diff > 0.10 ? '#f0a2c6' : '#f9c8dd';
    next.flaskLiquidOpacity = 0.62;
    next.pinkCloudIntensity = 0.28;
    next.lastAction =
      'Permanent pale-pink endpoint reached against the white tile! Use Meniscus Zoom to read the upper meniscus and log this trial.';
  } else if (diff >= -1.0) {
    // NEAR ENDPOINT (within 1.0 mL): Pink cloud builds stronger and lingers noticeably longer on swirling
    next.endpointStatus = 'near_endpoint';
    next.pinkCloudIntensity = Math.min(1, next.pinkCloudIntensity + 0.34);
    next.flaskLiquidHex = next.practicalId === 'mohrs_salt' ? '#e7f5ee' : '#eef5ff';
    next.flaskLiquidOpacity = 0.46;
    next.lastAction =
      'Pink swirl is lingering longer — approaching endpoint! Switch stopcock to dropwise (hold D) and swirl after every drop.';
  } else {
    // BEFORE EQUIVALENCE: Localized pink drop cloud that vanishes completely upon swirling
    next.endpointStatus = 'titrating';
    next.pinkCloudIntensity = Math.min(1, next.pinkCloudIntensity + 0.26);
    next.flaskLiquidHex = next.practicalId === 'mohrs_salt' ? '#e7f5ee' : '#eef5ff';
    next.flaskLiquidOpacity = 0.45;
    next.lastAction = 'Added KMnO₄ drop — swirl flask (wiggle mouse over flask or press S) to decolorize.';
  }

  return next;
}

export function applyFlaskSwirl(state: TitrationState, impulse: number): TitrationState {
  const nextSwirl = Math.min(1, state.swirlEnergy + Math.max(0, impulse));
  return {
    ...state,
    swirlEnergy: nextSwirl,
  };
}

/**
 * Steps flask temperature (heating over Bunsen burner / ambient cooling)
 * and swirl-driven pink cloud dissipation.
 */
export function stepTitrationPhysics(
  state: TitrationState,
  dt: number,
  isHeatingFlask: boolean,
  burnerMode: BurnerMode,
): TitrationState {
  let changed = false;
  let flaskTempC = state.flaskTempC;
  let swirlEnergy = state.swirlEnergy;
  let pinkCloudIntensity = state.pinkCloudIntensity;
  let activeFailure = state.activeFailure;
  let endpointStatus = state.endpointStatus;
  let flaskLiquidHex = state.flaskLiquidHex;
  let flaskLiquidOpacity = state.flaskLiquidOpacity;
  let errorFlags = state.errorFlags;
  let autocatalystActive = state.autocatalystActive;
  let lastAction = state.lastAction;

  // 1. Heating / cooling physics
  if (isHeatingFlask && burnerMode !== 'off' && state.flaskHasAnalyte) {
    const rate = burnerMode === 'blue' ? 14.5 : 8.0;
    const nextTemp = Math.min(92, flaskTempC + rate * dt);
    if (Math.abs(nextTemp - flaskTempC) > 0.001) {
      flaskTempC = nextTemp;
      changed = true;
    }

    // Mohr's Salt overheat trap (> 42°C)
    if (state.practicalId === 'mohrs_salt' && flaskTempC > 42 && activeFailure?.code !== 'mohrs_overheated') {
      activeFailure = TITRATION_FAILURES.mohrs_overheated;
      endpointStatus = 'failed_chemical';
      flaskLiquidHex = TITRATION_FAILURES.mohrs_overheated.liquidHex;
      flaskLiquidOpacity = 0.65;
      errorFlags = addErrorFlag(
        errorFlags,
        "Heated Mohr's Salt above 42°C (premature aerial oxidation of Fe²⁺ to Fe³⁺)",
      );
      lastAction = "Warning: Heated Mohr's Salt above 42°C — Fe²⁺ prematurely oxidized by air!";
      changed = true;
    }

    // Heating cold Oxalic Acid recovers kinetics once >= 55°C
    if (
      state.practicalId === 'oxalic_acid' &&
      flaskTempC >= 55 &&
      activeFailure?.code === 'oxalic_too_cold'
    ) {
      activeFailure = null;
      endpointStatus = 'titrating';
      flaskLiquidHex = '#eef5ff';
      flaskLiquidOpacity = 0.45;
      if (state.volumeAddedThisTrialMl >= 0.2) {
        autocatalystActive = true;
      }
      lastAction = `Oxalic Acid heated to ${Math.round(flaskTempC)}°C — activation barrier overcome! Swirl to decolorize.`;
      changed = true;
    }
  } else if (flaskTempC > 25.05) {
    // Gentle ambient cooling (~0.35°C/s so student has plenty of time in 60–70°C window)
    flaskTempC = Math.max(25, flaskTempC - 0.35 * dt);
    changed = true;
  }

  // 2. Swirl energy decay & swirl-dependent pink cloud fading
  if (swirlEnergy > 0.001) {
    // Only before equivalence (and not failed / overshot / cold-stalled) does swirling clear the pink cloud!
    const canDecolorize =
      state.flaskHasAnalyte &&
      state.flaskAcid === 'dil_h2so4' &&
      endpointStatus !== 'endpoint_reached' &&
      endpointStatus !== 'overshot' &&
      activeFailure === null;

    if (canDecolorize && pinkCloudIntensity > 0) {
      const diff = state.volumeAddedThisTrialMl - state.trueEquivalenceMl;
      // Near endpoint (within 1.0 mL): lingers significantly longer (0.42/s vs 1.45/s)
      const fadeBase = diff >= -1.0 ? 0.42 : 1.45;
      // Oxalic acid autocatalyst boost once Mn2+ is present
      const catalystBoost =
        state.practicalId === 'oxalic_acid' && !autocatalystActive ? 0.65 : 1.0;
      const nextPink = Math.max(0, pinkCloudIntensity - fadeBase * catalystBoost * swirlEnergy * dt);
      if (nextPink !== pinkCloudIntensity) {
        pinkCloudIntensity = nextPink;
        changed = true;
      }
    }

    swirlEnergy = Math.max(0, swirlEnergy - 1.35 * dt);
    changed = true;
  }

  if (!changed) return state;

  return {
    ...state,
    flaskTempC,
    swirlEnergy,
    pinkCloudIntensity,
    activeFailure,
    endpointStatus,
    flaskLiquidHex,
    flaskLiquidOpacity,
    errorFlags,
    autocatalystActive,
    lastAction,
  };
}

/**
 * Empties and rinses the conical flask for the next concordant trial.
 * Optionally refills the burette back to 0.00 mL if requested or if < 26 mL remains.
 */
export function emptyAndRefillFlask(
  state: TitrationState,
  forceRefillBurette = false,
): TitrationState {
  const remainingMl = MAX_BURETTE_ML - state.buretteReadingMl;
  const shouldRefillBurette = forceRefillBurette || remainingMl < 25.0;
  const nextInitial = shouldRefillBurette ? 0 : state.buretteReadingMl;

  return {
    ...state,
    buretteInitialMl: round2(nextInitial),
    buretteReadingMl: round2(nextInitial),
    volumeAddedThisTrialMl: 0,
    stopcockAngleDeg: 0,
    flaskHasAnalyte: false,
    flaskAnalyteId: null,
    flaskAcid: 'none',
    flaskTempC: 25,
    flaskVolumeMl: 0,
    flaskLiquidHex: '#e2e8f0',
    flaskLiquidOpacity: 0.25,
    flaskPrecipitateHex: null,
    pinkCloudIntensity: 0,
    swirlEnergy: 0,
    endpointStatus: 'preparing',
    activeFailure: null,
    autocatalystActive: false,
    dropCountThisTrial: 0,
    pipetteLoadedReagent: null,
    lastAction: shouldRefillBurette
      ? 'Emptied & rinsed conical flask and refilled burette to 0.00 mL. Ready for next trial.'
      : `Emptied & rinsed conical flask (burette starts at ${nextInitial.toFixed(2)} mL). Pipette 20.0 mL analyte for next trial.`,
  };
}

/**
 * Computes exact theoretical KMnO4 Molarity (mol/L) and Strength (g/L)
 * using NCERT stoichiometric formula M1V1 / n1 = M2V2 / n2.
 */
export function computeExpectedMolarityAndStrength(
  practicalId: TitrationPracticalId,
  equivalenceMl: number,
  pipetteMl: number = PIPETTE_VOLUME_ML,
  analyteMolarity: number = STANDARD_ANALYTE_MOLARITY,
): { molarityM: number; strengthGL: number } {
  const spec = TITRATION_PRACTICALS[practicalId];
  // M1 * V1 / n1 = M2 * V2 / n2  =>  M1 = (n1 / n2) * (M2 * V2) / V1
  const molarityM = ((spec.stoichN1Kmno4 / spec.stoichN2Analyte) * (analyteMolarity * pipetteMl)) / equivalenceMl;
  const strengthGL = molarityM * KMNO4_MOLAR_MASS;
  return {
    molarityM: Number(molarityM.toFixed(5)),
    strengthGL: Number(strengthGL.toFixed(3)),
  };
}

/**
 * Finds a concordant titre volume if at least 2 non-overshot trials agree within ±0.10 mL.
 */
export function findConcordantVolume(trials: TitrationTrialRecord[]): number | null {
  const valid = trials.filter((t) => t.status !== 'overshot' && t.status !== 'invalid' && t.volumeUsedMl > 0);
  for (let i = 0; i < valid.length; i++) {
    for (let j = i + 1; j < valid.length; j++) {
      if (Math.abs(valid[i].volumeUsedMl - valid[j].volumeUsedMl) <= 0.105) {
        return round2((valid[i].volumeUsedMl + valid[j].volumeUsedMl) / 2);
      }
    }
  }
  return null;
}

/**
 * Builds a rich ReactionResult for the right-hand Why HUD so the user always sees
 * first-principles redox electron movement, self-indicator physics, and board traps.
 */
export function buildTitrationReactionResult(state: TitrationState): ReactionResult {
  const spec = TITRATION_PRACTICALS[state.practicalId];
  const failure = state.activeFailure;
  const isSuccess = state.endpointStatus === 'endpoint_reached';
  const isOvershot = state.endpointStatus === 'overshot';

  const shortStatus = failure
    ? failure.title
    : isOvershot
      ? 'Overshot Endpoint — Deep Magenta/Purple (Refill Flask)'
      : isSuccess
        ? 'Exact Pale-Pink Endpoint Reached (Self-Indicator)'
        : state.endpointStatus === 'near_endpoint'
          ? 'Approaching Endpoint — Pink Cloud Lingering Longer'
          : state.flaskHasAnalyte && state.flaskAcid === 'dil_h2so4'
            ? spec.requiresHeat && state.flaskTempC < 55
              ? `Acidified — Heat Conical Flask to 60°C–70°C (Now ${Math.round(state.flaskTempC)}°C)`
              : 'Ready to Titrate — Open Stopcock & Swirl Flask'
            : 'Prepare Flask: Pipette 20.0 mL Analyte + 1 Tube dil. H₂SO₄';

  return {
    id: failure
      ? `titration_fail_${failure.code}`
      : isOvershot
        ? 'titration_overshot'
        : isSuccess
          ? `titration_endpoint_${state.practicalId}`
          : `titration_active_${state.practicalId}`,
    isReaction: !failure && !isOvershot && (isSuccess || state.volumeAddedThisTrialMl > 0),
    requiresHeat: spec.requiresHeat,
    minTempC: spec.requiresHeat ? 60 : 25,
    waitingForHeat: spec.requiresHeat && state.flaskTempC < 55,
    ncertName: spec.title,
    shortStatus,
    balancedEquation: spec.balancedIonicEquation,
    macroscopicObservation: failure
      ? failure.shortObservation
      : isOvershot
        ? 'Excess MnO₄⁻ turned the entire flask deep magenta/purple — titre reading is invalid.'
        : isSuccess
          ? 'A single drop of KMnO₄ produced a permanent faint pale-pink tint visible clearly against the white porcelain tile.'
          : 'Localized purple-pink swirl disappears into colorless Mn²⁺ as the flask is swirled.',
    effectType: failure
      ? 'no_reaction'
      : isSuccess
        ? 'color_change'
        : isOvershot
          ? 'color_change'
          : 'decolorization',
    resultLiquidHex: state.flaskLiquidHex,
    resultLiquidOpacity: state.flaskLiquidOpacity,
    precipitateHex: state.flaskPrecipitateHex ?? undefined,
    diagramId: 'titration_redox',
    why: {
      nucleophile: {
        species: state.practicalId === 'mohrs_salt' ? 'Ferrous Ion (Reducing Agent)' : 'Oxalate Ion (Reducing Agent)',
        formula: state.practicalId === 'mohrs_salt' ? 'Fe²⁺ → Fe³⁺ + e⁻' : 'C₂O₄²⁻ → 2CO₂ + 2e⁻',
        reason:
          state.practicalId === 'mohrs_salt'
            ? 'Donates 1 electron per Fe²⁺ to achieve the stable half-filled 3d⁵ configuration of Fe³⁺.'
            : 'Donates 2 electrons per C₂O₄²⁻ ion, cleaving the C–C bond to release thermodynamically stable CO₂ gas.',
      },
      electrophile: {
        species: 'Permanganate Ion (Oxidizing Agent & Self-Indicator)',
        formula: 'MnO₄⁻ + 8H⁺ + 5e⁻ → Mn²⁺ + 4H₂O',
        reason:
          'Manganese in +7 oxidation state (d⁰) has intense purple charge-transfer color; in excess H⁺ it accepts 5 electrons to become nearly colorless Mn²⁺ (3d⁵).',
      },
      bondPolarity:
        failure?.mechanismWhy ??
        'Intense purple color of MnO₄⁻ arises from Ligand-to-Metal Charge Transfer (LMCT: O²⁻ → Mn⁷⁺). Once all reductant is consumed, a single excess drop (~0.05 mL) of MnO₄⁻ imparts permanent pale pink—no external indicator needed.',
      resonanceAndStability:
        state.practicalId === 'oxalic_acid'
          ? 'At 25°C, electrostatic repulsion between negative MnO₄⁻ and C₂O₄²⁻ creates a high activation barrier. Heating to 60°C–70°C starts reaction, and produced Mn²⁺ ions act as an autocatalyst by forming Mn³⁺ intermediates.'
          : 'Outer-sphere electron transfer between Fe²⁺ and MnO₄⁻ has very low activation energy, so titration proceeds instantaneously at room temperature; heating would prematurely oxidize Fe²⁺ via atmospheric O₂.',
      drivingForce:
        'Large positive cell potential (ΔE° > +0.74 V in acidic medium) drives quantitative 5-electron reduction of Mn(+7) to Mn(+2) as long as excess H⁺ from dil. H₂SO₄ is present.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Acidification with dil. H₂SO₄',
        electronMoveSummary: 'Excess H⁺ ensures Mn(+7) → Mn(+2) (5e⁻)',
        explanation:
          'Without excess H⁺, MnO₄⁻ stops at brown MnO₂ (+4). Neither HCl (Cl⁻ oxidized to Cl₂) nor HNO₃ (competing oxidizer) can substitute for dil. H₂SO₄.',
        highlightRole: 'Acid Medium Control',
      },
      {
        stepNumber: 2,
        title:
          state.practicalId === 'oxalic_acid'
            ? 'Thermal Activation (60–70°C) & Mn²⁺ Autocatalysis'
            : 'Rapid Room-Temperature Electron Transfer',
        electronMoveSummary:
          state.practicalId === 'oxalic_acid'
            ? 'Mn²⁺ + MnO₄⁻ → Mn³⁺ (autocatalytic cycle)'
            : 'Fe²⁺ (3d⁶) → Fe³⁺ (3d⁵) + e⁻',
        explanation:
          state.practicalId === 'oxalic_acid'
            ? 'Heating overcomes Ea so the first drops produce Mn²⁺; Mn²⁺ then catalyzes subsequent oxalate oxidation rapidly.'
            : 'Each MnO₄⁻ quantitatively oxidizes 5 Fe²⁺ ions immediately on swirling at ~25°C.',
        highlightRole: 'Redox Kinetics',
      },
      {
        stepNumber: 3,
        title: 'Self-Indicator Endpoint & Upper Meniscus Reading',
        electronMoveSummary: '1 excess drop MnO₄⁻ → Permanent Pale Pink',
        explanation:
          'Because KMnO₄ is deeply opaque purple, always read the UPPER meniscus at eye-level (Meniscus Zoom) instead of the lower meniscus.',
        highlightRole: 'Endpoint Detection',
      },
    ],
    examNote: {
      boardTip: `Stoichiometry ratio is ${spec.ratioLabel}. Use ${spec.formulaFormulaDisplay}, and multiply Molarity by 158 g/mol for Strength (g/L).`,
      commonTrap:
        state.practicalId === 'oxalic_acid'
          ? 'Do not boil above 80°C (oxalic acid decomposes to CO + CO₂), and never read the lower meniscus for dark KMnO₄.'
          : "Never heat Mohr's salt (Fe²⁺ oxidizes in air), and never acidify with HCl or HNO₃.",
      vivaQuestions: [
        {
          q: 'Why do we read the upper meniscus for KMnO₄ solution in the burette?',
          a: 'KMnO₄ is intensely dark purple/opaque, making the lower meniscus invisible; therefore NCERT/MP Board protocol specifies reading the upper meniscus at eye level.',
        },
        {
          q: 'Why is no external indicator (like phenolphthalein or methyl orange) added?',
          a: 'KMnO₄ acts as a self-indicator: it is deep purple as MnO₄⁻ and colorless as Mn²⁺, so the first excess drop turns the solution permanently pale pink.',
        },
        {
          q: 'Why cannot dil. HCl or conc. HNO₃ replace dil. H₂SO₄?',
          a: 'HCl is oxidized by KMnO₄ to Cl₂ gas (inflating titre), while HNO₃ is itself an oxidizing agent that oxidizes the analyte (lowering titre).',
        },
      ],
    },
  };
}
