import {
  FlameEmissionSpec,
  FlameTestResult,
  ReactionResult,
  ReagentId,
  SaltId,
  SaltSpec,
  TestTubeState,
} from './types';

// Planck constant * speed of light in eV·nm
const HC_EV_NM = 1239.84193;

export function computePhotonEnergyEv(wavelengthNm: number): number {
  return Number((HC_EV_NM / wavelengthNm).toFixed(2));
}

export const FLAME_SPECTRA: Record<'Ca2+' | 'Ba2+' | 'Cu2+' | 'Sr2+' | 'Na+', FlameEmissionSpec> = {
  'Ca2+': {
    cation: 'Ca²⁺',
    flameName: 'Brick-Red Flame',
    hex: '#e8432a',
    coreHex: '#ff926b',
    wavelengthNm: 622,
    energyEv: computePhotonEnergyEv(622),
    electronTransition: 'Ca⁺ / CaOH* excited state (4p → 4s)',
    ncertNote: 'Characteristic brick-red flame of Group V Calcium (Ca²⁺) salts converted to volatile CaCl₂.',
  },
  'Ba2+': {
    cation: 'Ba²⁺',
    flameName: 'Apple-Green Flame',
    hex: '#76e034',
    coreHex: '#c8ff8c',
    wavelengthNm: 524,
    energyEv: computePhotonEnergyEv(524),
    electronTransition: 'Ba⁺ / BaCl* excited state (6p → 6s)',
    ncertNote: 'Persistent apple-green (grassy green) flame confirming Group V Barium (Ba²⁺).',
  },
  'Cu2+': {
    cation: 'Cu²⁺',
    flameName: 'Bluish-Green Flame',
    hex: '#00d9b2',
    coreHex: '#7efce5',
    wavelengthNm: 510,
    energyEv: computePhotonEnergyEv(510),
    electronTransition: 'CuCl* molecular-atomic band (4p → 4s)',
    ncertNote: 'Vivid bluish-green flame with a bright blue core characteristic of Group II Copper (Cu²⁺).',
  },
  'Sr2+': {
    cation: 'Sr²⁺',
    flameName: 'Crimson-Red Flame',
    hex: '#dc143c',
    coreHex: '#ff7096',
    wavelengthNm: 674,
    energyEv: computePhotonEnergyEv(674),
    electronTransition: 'Sr⁺ / SrCl* excited state (5p → 5s)',
    ncertNote: 'Deep crimson-red flame distinguishing Group V Strontium (Sr²⁺) from Ca²⁺ brick-red.',
  },
  'Na+': {
    cation: 'Na⁺',
    flameName: 'Persistent Golden-Yellow Flame',
    hex: '#ffbe0b',
    coreHex: '#fff099',
    wavelengthNm: 589,
    energyEv: computePhotonEnergyEv(589),
    electronTransition: 'Na D-doublet transition (3p → 3s)',
    ncertNote: 'Intense golden-yellow D-line emission (589 nm) used as a flame test control.',
  },
};

export const SALTS: Record<SaltId, SaltSpec> = {
  cuso4: {
    id: 'cuso4',
    name: 'Copper(II) Sulphate',
    formula: 'CuSO₄·5H₂O',
    shortLabel: 'CuSO₄',
    cation: 'Cu²⁺',
    cationLabel: 'Cu²⁺ (Group II)',
    cationGroup: 'Group II',
    anion: 'SO₄²⁻',
    anionLabel: 'SO₄²⁻ (Sulphate)',
    solidHex: '#2563eb',
    crystalAppearance: 'Bright royal-blue triclinic crystals',
    waterSoluble: true,
    osLiquidHex: '#2563eb',
    osLiquidOpacity: 0.82,
    shelfIndex: 0,
    flameEmission: FLAME_SPECTRA['Cu2+'],
    dryTestNote: 'Blue crystalline salt indicates hydrated Cu²⁺ (d–d transition in [Cu(H₂O)₆]²⁺).',
  },
  fecl3_salt: {
    id: 'fecl3_salt',
    name: 'Iron(III) Chloride',
    formula: 'FeCl₃',
    shortLabel: 'FeCl₃',
    cation: 'Fe³⁺',
    cationLabel: 'Fe³⁺ (Group III)',
    cationGroup: 'Group III',
    anion: 'Cl⁻',
    anionLabel: 'Cl⁻ (Chloride)',
    solidHex: '#b45309',
    crystalAppearance: 'Yellow-brown deliquescent crystals',
    waterSoluble: true,
    osLiquidHex: '#d97706',
    osLiquidOpacity: 0.82,
    shelfIndex: 1,
    flameEmission: null,
    dryTestNote: 'Yellow-brown hygroscopic salt indicates Fe³⁺ cation.',
  },
  caco3: {
    id: 'caco3',
    name: 'Calcium Carbonate',
    formula: 'CaCO₃',
    shortLabel: 'CaCO₃',
    cation: 'Ca²⁺',
    cationLabel: 'Ca²⁺ (Group V)',
    cationGroup: 'Group V',
    anion: 'CO₃²⁻',
    anionLabel: 'CO₃²⁻ (Carbonate)',
    solidHex: '#f1f5f9',
    crystalAppearance: 'Fine white amorphous chalky powder',
    waterSoluble: false,
    osLiquidHex: '#e2e8f0',
    osLiquidOpacity: 0.56,
    shelfIndex: 2,
    flameEmission: FLAME_SPECTRA['Ca2+'],
    dryTestNote: 'White water-insoluble powder; reacts vigorously with dil. H₂SO₄ or dil. HCl to evolve CO₂.',
  },
  pbno3: {
    id: 'pbno3',
    name: 'Lead(II) Nitrate',
    formula: 'Pb(NO₃)₂',
    shortLabel: 'Pb(NO₃)₂',
    cation: 'Pb²⁺',
    cationLabel: 'Pb²⁺ (Group I)',
    cationGroup: 'Group I',
    anion: 'NO₃⁻',
    anionLabel: 'NO₃⁻ (Nitrate)',
    solidHex: '#f8fafc',
    crystalAppearance: 'Heavy white crystalline solid',
    waterSoluble: true,
    osLiquidHex: '#e2e8f0',
    osLiquidOpacity: 0.48,
    shelfIndex: 3,
    flameEmission: null,
    dryTestNote: 'Heavy white water-soluble salt; gives immediate white PbCl₂↓ with dil. HCl (Group I).',
  },
  bacl2_salt: {
    id: 'bacl2_salt',
    name: 'Barium Chloride',
    formula: 'BaCl₂·2H₂O',
    shortLabel: 'BaCl₂',
    cation: 'Ba²⁺',
    cationLabel: 'Ba²⁺ (Group V)',
    cationGroup: 'Group V',
    anion: 'Cl⁻',
    anionLabel: 'Cl⁻ (Chloride)',
    solidHex: '#f8fafc',
    crystalAppearance: 'White glistening rhombic crystals',
    waterSoluble: true,
    osLiquidHex: '#e2e8f0',
    osLiquidOpacity: 0.48,
    shelfIndex: 4,
    flameEmission: FLAME_SPECTRA['Ba2+'],
    dryTestNote: 'Colourless crystalline salt; yields apple-green flame (524 nm) and Group V carbonate precipitate.',
  },
  nh4cl_salt: {
    id: 'nh4cl_salt',
    name: 'Ammonium Chloride',
    formula: 'NH₄Cl',
    shortLabel: 'NH₄Cl',
    cation: 'NH₄⁺',
    cationLabel: 'NH₄⁺ (Group 0)',
    cationGroup: 'Group 0',
    anion: 'Cl⁻',
    anionLabel: 'Cl⁻ (Chloride)',
    solidHex: '#f1f5f9',
    crystalAppearance: 'White fibrous crystalline solid',
    waterSoluble: true,
    osLiquidHex: '#e2e8f0',
    osLiquidOpacity: 0.46,
    shelfIndex: 5,
    flameEmission: null,
    dryTestNote: 'Sublimes on heating; supplies NH₄⁺ common ion in Groups III & V and tests positive for Cl⁻.',
  },
  srcl2: {
    id: 'srcl2',
    name: 'Strontium Chloride',
    formula: 'SrCl₂·6H₂O',
    shortLabel: 'SrCl₂',
    cation: 'Sr²⁺',
    cationLabel: 'Sr²⁺ (Group V)',
    cationGroup: 'Group V',
    anion: 'Cl⁻',
    anionLabel: 'Cl⁻ (Chloride)',
    solidHex: '#f8fafc',
    crystalAppearance: 'White needle-like crystals',
    waterSoluble: true,
    osLiquidHex: '#e2e8f0',
    osLiquidOpacity: 0.48,
    shelfIndex: 6,
    flameEmission: FLAME_SPECTRA['Sr2+'],
    dryTestNote: 'White soluble salt giving intense crimson-red flame (674 nm) and Group V carbonate precipitate.',
  },
  nacl: {
    id: 'nacl',
    name: 'Sodium Chloride',
    formula: 'NaCl',
    shortLabel: 'NaCl',
    cation: 'Na⁺',
    cationLabel: 'Na⁺ (Flame Control)',
    cationGroup: 'Control',
    anion: 'Cl⁻',
    anionLabel: 'Cl⁻ (Chloride)',
    solidHex: '#f8fafc',
    crystalAppearance: 'White cubic crystals',
    waterSoluble: true,
    osLiquidHex: '#e2e8f0',
    osLiquidOpacity: 0.46,
    shelfIndex: 7,
    flameEmission: FLAME_SPECTRA['Na+'],
    dryTestNote: 'Flame test control giving persistent golden-yellow 589 nm D-line emission.',
  },
};

export const SALT_LIST: SaltSpec[] = Object.values(SALTS).sort(
  (a, b) => a.shelfIndex - b.shelfIndex,
);

export const EXAM_SALT_POOL: SaltId[] = [
  'cuso4',
  'fecl3_salt',
  'caco3',
  'pbno3',
  'bacl2_salt',
  'srcl2',
];

export const CATION_OPTIONS = [
  { value: 'Pb²⁺', label: 'Pb²⁺ (Group I)' },
  { value: 'Cu²⁺', label: 'Cu²⁺ (Group II)' },
  { value: 'Fe³⁺', label: 'Fe³⁺ (Group III)' },
  { value: 'Ba²⁺', label: 'Ba²⁺ (Group V)' },
  { value: 'Ca²⁺', label: 'Ca²⁺ (Group V)' },
  { value: 'Sr²⁺', label: 'Sr²⁺ (Group V)' },
  { value: 'NH₄⁺', label: 'NH₄⁺ (Group 0)' },
];

export const ANION_OPTIONS = [
  { value: 'CO₃²⁻', label: 'CO₃²⁻ (Carbonate)' },
  { value: 'SO₄²⁻', label: 'SO₄²⁻ (Sulphate)' },
  { value: 'Cl⁻', label: 'Cl⁻ (Chloride)' },
  { value: 'NO₃⁻', label: 'NO₃⁻ (Nitrate)' },
];

export function pickRandomExamSalt(excludeId?: SaltId): SaltId {
  const candidates = excludeId
    ? EXAM_SALT_POOL.filter((id) => id !== excludeId)
    : EXAM_SALT_POOL;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? 'cuso4';
}

export function addSolidSaltToTube(
  tube: TestTubeState,
  saltId: SaltId,
  amount = 0.72,
): TestTubeState {
  const spec = SALTS[saltId];
  const alreadyHasLiquid = tube.totalVolumeMl >= 0.4;
  const canDissolveImmediately = alreadyHasLiquid && spec.waterSoluble;

  return {
    ...tube,
    solidSaltId: saltId,
    solidAmount: Math.min(1, (tube.solidAmount ?? 0) + amount),
    dissolvedSaltId: canDissolveImmediately ? saltId : tube.dissolvedSaltId ?? null,
    dissolveProgress: canDissolveImmediately ? Math.max(tube.dissolveProgress ?? 0, 0.35) : tube.dissolveProgress ?? 0,
    liquidHex: canDissolveImmediately ? spec.osLiquidHex : tube.liquidHex,
    liquidOpacity: canDissolveImmediately ? spec.osLiquidOpacity : tube.liquidOpacity,
  };
}

export function evaluateFlameTest(
  saltId: SaltId,
  dippedInConcHcl: boolean,
  maskedAsUnknown = false,
): FlameTestResult {
  const salt = SALTS[saltId];
  const emission = salt.flameEmission;
  const label = maskedAsUnknown ? 'Unknown Salt #A' : `${salt.name} (${salt.formula})`;

  if (!emission) {
    return {
      id: `flame_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      saltId,
      maskedAsUnknown,
      dippedInConcHcl,
      emission: null,
      observation: `No persistent characteristic colour imparted to the non-luminous Bunsen flame by ${label}.`,
      inference: maskedAsUnknown
        ? 'Absence of persistent flame colour rules out Ca²⁺, Ba²⁺, Sr²⁺, Cu²⁺, and Na⁺; proceed to systematic wet cation group analysis (Pb²⁺ / Fe³⁺ / NH₄⁺).'
        : `${salt.cation} does not produce an intense visible atomic emission band in a Bunsen burner flame.`,
    };
  }

  const acidNote = dippedInConcHcl
    ? 'Paste with conc. HCl formed volatile metal chloride, producing a bright, sustained emission.'
    : 'Tip: Dip the platinum wire in conc. HCl first to convert the salt into a volatile metal chloride for maximum intensity.';

  return {
    id: `flame_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    saltId,
    maskedAsUnknown,
    dippedInConcHcl,
    emission,
    observation: `${emission.flameName} (λ = ${emission.wavelengthNm} nm, ΔE = ${emission.energyEv} eV) observed in non-luminous flame. ${acidNote}`,
    inference: maskedAsUnknown
      ? `${emission.flameName} at ${emission.wavelengthNm} nm strongly indicates ${emission.cation} (confirm via wet group precipitation).`
      : `Confirms ${emission.cation} via thermal excitation and radiative decay (ΔE = hc/λ = ${emission.energyEv} eV).`,
  };
}

function saltDisplay(salt: SaltSpec, maskIdentity: boolean): string {
  return maskIdentity ? 'Unknown Salt #A' : `${salt.name} (${salt.formula})`;
}

export function hasSaltContext(tube: TestTubeState): boolean {
  if (tube.solidSaltId || tube.dissolvedSaltId || tube.co2Evolved) return true;
  const saltOnlyReagents: ReagentId[] = [
    'water',
    'dil_h2so4',
    'dil_hcl',
    'bacl2',
    'agno3',
    'nh4cl',
    'nh4oh',
    'h2s',
    'nh4_2co3',
    'lime_water',
  ];
  return saltOnlyReagents.some((r) => (tube.contents[r] ?? 0) >= 0.2);
}

/**
 * Pure NCERT Class 12 / MP Board Salt Analysis reaction evaluator.
 * Strictly checks Anion wet tests, Cation Group precipitation order, Q_ip vs K_sp,
 * and Common Ion Effect enforcement (NH4Cl before NH4OH, dil. HCl before H2S).
 */
export function evaluateSaltTubeReaction(
  tube: TestTubeState,
  _temperatureC: number,
  maskIdentity = false,
): ReactionResult | null {
  const has = (id: ReagentId, min = 0.2) => (tube.contents[id] ?? 0) >= min;
  const activeSaltId = tube.dissolvedSaltId ?? tube.solidSaltId ?? null;
  const salt = activeSaltId ? SALTS[activeSaltId] : null;
  const order = tube.reagentOrder ?? [];

  // 0. Passing/mixing CO2-evolving mixture with Lime Water -> Milky CaCO3
  if ((tube.co2Evolved || (salt?.anion === 'CO₃²⁻' && (has('dil_h2so4') || has('dil_hcl')))) && has('lime_water')) {
    return {
      id: 'salt_co2_lime_water',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: maskIdentity
        ? 'Confirmatory Gas Test: Lime Water Turns Milky'
        : 'Carbonate (CO₃²⁻) Confirmed: CO₂ Turns Lime Water Milky',
      shortStatus: 'Milky white CaCO₃↓ confirms CO₃²⁻',
      balancedEquation: 'Ca(OH)₂(aq) + CO₂(g) → CaCO₃↓ (milky white) + H₂O(l)',
      macroscopicObservation:
        'Brisk effervescence of colourless, odourless CO₂ gas turns clear Lime Water turbid milky white due to suspended insoluble CaCO₃.',
      effectType: 'milky_suspension',
      resultLiquidHex: '#f1f5f9',
      resultLiquidOpacity: 0.94,
      precipitateHex: '#f8fafc',
      precipitateDensity: 0.78,
      effervescence: true,
      co2Produced: true,
      kspAnalysis: {
        saltFormula: 'CaCO₃',
        ionExpression: '[Ca²⁺][CO₃²⁻]',
        kspValue: 3.4e-9,
        kspDisplay: '3.4 × 10⁻⁹',
        qipValue: 1.8e-4,
        qipDisplay: '1.8 × 10⁻⁴',
        logRatio: 4.72,
        precipitates: true,
        explanation:
          'Dissolved CO₂ forms CO₃²⁻ in basic Ca(OH)₂; the ionic product Q_ip = [Ca²⁺][CO₃²⁻] exceeds K_sp(CaCO₃) by >10⁴×, precipitating milky white CaCO₃.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: {
          species: 'Hydroxide ion (in Lime Water)',
          formula: 'OH⁻',
          reason: 'Attacks electrophilic carbon of dissolved CO₂ to generate bicarbonate and carbonate ions.',
        },
        electrophile: {
          species: 'Carbon dioxide gas',
          formula: 'O=C(δ⁺)=O',
          reason: 'Two strongly electronegative oxygen atoms leave the central carbon electron-deficient.',
        },
        bondPolarity: 'Polar C(δ⁺)=O bonds accept OH⁻ nucleophiles to form planar CO₃²⁻ ions.',
        resonanceAndStability: 'High lattice enthalpy of ionic CaCO₃ makes it nearly insoluble in water (K_sp = 3.4 × 10⁻⁹).',
        drivingForce: 'Ionic product Q_ip exceeds K_sp(CaCO₃), driving immediate precipitation of milky CaCO₃.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Acid Decomposition of Carbonate',
          electronMoveSummary: 'CO₃²⁻ + 2H⁺ → H₂CO₃ → H₂O + CO₂↑',
          explanation: 'Stronger mineral acid protonates CO₃²⁻ to unstable carbonic acid, releasing brisk CO₂ bubbles.',
          highlightRole: 'Gas Evolution',
        },
        {
          stepNumber: 2,
          title: 'Absorption by Lime Water',
          electronMoveSummary: 'CO₂ + 2OH⁻ → CO₃²⁻ + H₂O',
          explanation: 'Acidic CO₂ gas neutralizes alkaline Ca(OH)₂ to regenerate carbonate ions in the presence of Ca²⁺.',
          highlightRole: 'Acid-Base Capture',
        },
        {
          stepNumber: 3,
          title: 'Precipitation (Q_ip > K_sp)',
          electronMoveSummary: 'Ca²⁺ + CO₃²⁻ → CaCO₃↓ (milky)',
          explanation: 'Once [Ca²⁺][CO₃²⁻] surpasses K_sp = 3.4 × 10⁻⁹, finely divided white CaCO₃ precipitates throughout the tube.',
          highlightRole: 'Confirmation',
        },
      ],
      examNote: {
        boardTip: 'Never pass CO₂ for too long in real viva—excess CO₂ converts insoluble CaCO₃ into soluble Ca(HCO₃)₂ and clears the milkiness.',
        commonTrap: 'Confusing SO₂ (pungent smell, turns K₂Cr₂O₇ green) with CO₂ (odourless, turns Lime Water milky).',
        vivaQuestions: [
          {
            q: 'Why does Lime Water turn milky when CO₂ is passed?',
            a: 'Formation of insoluble white Calcium Carbonate (CaCO₃) because Q_ip exceeds K_sp (3.4 × 10⁻⁹).',
          },
          {
            q: 'What happens on passing excess CO₂?',
            a: 'Milkiness disappears due to formation of water-soluble Calcium Bicarbonate, Ca(HCO₃)₂.',
          },
        ],
      },
    };
  }

  if (!salt) {
    // Direct aqueous BaCl2 + dil. H2SO4 mix without solid salt
    if (has('bacl2') && has('dil_h2so4')) {
      return {
        id: 'salt_direct_baso4',
        isReaction: true,
        requiresHeat: false,
        minTempC: 25,
        waitingForHeat: false,
        ncertName: 'Barium Sulphate Precipitation (BaCl₂ + dil. H₂SO₄)',
        shortStatus: 'Heavy white BaSO₄↓ formed',
        balancedEquation: 'BaCl₂(aq) + H₂SO₄(dil.) → BaSO₄↓ (white) + 2HCl(aq)',
        macroscopicObservation: 'Dense, heavy opaque white precipitate of BaSO₄ settles immediately at the bottom of the test tube.',
        effectType: 'white_precipitate',
        resultLiquidHex: '#e2e8f0',
        resultLiquidOpacity: 0.72,
        precipitateHex: '#f8fafc',
        precipitateDensity: 0.95,
        kspAnalysis: {
          saltFormula: 'BaSO₄',
          ionExpression: '[Ba²⁺][SO₄²⁻]',
          kspValue: 1.1e-10,
          kspDisplay: '1.1 × 10⁻¹⁰',
          qipValue: 2.5e-4,
          qipDisplay: '2.5 × 10⁻⁴',
          logRatio: 6.36,
          precipitates: true,
          explanation: 'Q_ip exceeds K_sp(BaSO₄) by more than 10⁶×, causing immediate quantitative precipitation.',
        },
        diagramId: 'salt_precipitation',
        why: {
          nucleophile: { species: 'Sulphate ion', formula: 'SO₄²⁻', reason: 'Divalent tetrahedral oxoanion with high charge density.' },
          electrophile: { species: 'Barium ion', formula: 'Ba²⁺', reason: 'Large divalent alkaline-earth cation matching SO₄²⁻ lattice size.' },
          bondPolarity: 'Strong electrostatic attraction between doubly charged Ba²⁺ and SO₄²⁻.',
          resonanceAndStability: 'Lattice enthalpy of BaSO₄ far exceeds the hydration enthalpy of its ions.',
          drivingForce: 'Q_ip (2.5 × 10⁻⁴) >> K_sp (1.1 × 10⁻¹⁰) drives irreversible precipitation.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'Ionic Encounter',
            electronMoveSummary: 'Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)↓',
            explanation: 'Hydrated Ba²⁺ and SO₄²⁻ ions collide and shed hydration shells to nucleate insoluble BaSO₄ crystals.',
            highlightRole: 'Precipitation',
          },
        ],
        examNote: {
          boardTip: 'BaSO₄ is insoluble even in conc. HCl or conc. HNO₃, distinguishing SO₄²⁻ from CO₃²⁻ and SO₃²⁻.',
          commonTrap: 'Forgetting to test insolubility of the white precipitate in conc. HCl.',
          vivaQuestions: [
            { q: 'Why is BaSO₄ insoluble in conc. HCl?', a: 'H₂SO₄ is a strong acid, so H⁺ cannot protonate SO₄²⁻ enough to lower [SO₄²⁻] below K_sp.' },
          ],
        },
      };
    }
    return null;
  }

  const label = saltDisplay(salt, maskIdentity);

  // 1. ANION TEST: Carbonate (CO3^2-) + dil. H2SO4 or dil. HCl -> Brisk CO2 Effervescence
  // (Only if Group V reagents are NOT yet being run on acid-dissolved Ca2+)
  if (
    salt.anion === 'CO₃²⁻' &&
    (has('dil_h2so4') || has('dil_hcl')) &&
    !has('nh4oh') &&
    !has('nh4_2co3')
  ) {
    return {
      id: 'salt_carbonate_effervescence',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: maskIdentity
        ? 'Anion Wet Test: Brisk Effervescence (CO₂ Gas Evolved)'
        : 'Carbonate (CO₃²⁻) Test: Brisk CO₂ Effervescence',
      shortStatus: 'Brisk CO₂ effervescence — add Lime Water to confirm',
      balancedEquation: maskIdentity
        ? 'CO₃²⁻(s) + 2H⁺(aq) → H₂O(l) + CO₂↑ (brisk effervescence)'
        : 'CaCO₃(s) + H₂SO₄(dil.) → CaSO₄ + H₂O + CO₂↑ (or with dil. HCl → CaCl₂(aq) + H₂O + CO₂↑)',
      macroscopicObservation:
        'Instant brisk effervescence of colourless, odourless CO₂ bubbles rises vigorously through the tube as the white solid dissolves. Add Lime Water to confirm CO₂.',
      effectType: 'effervescence',
      resultLiquidHex: '#e2e8f0',
      resultLiquidOpacity: 0.56,
      effervescence: true,
      co2Produced: true,
      kspAnalysis: {
        saltFormula: 'CaCO₃',
        ionExpression: '[Ca²⁺][CO₃²⁻]',
        kspValue: 3.4e-9,
        kspDisplay: '3.4 × 10⁻⁹',
        qipValue: 1.2e-12,
        qipDisplay: '1.2 × 10⁻¹²',
        logRatio: -3.45,
        precipitates: false,
        dissolvedByComplex: true,
        explanation:
          'Acid H⁺ consumes CO₃²⁻ to form H₂CO₃ → H₂O + CO₂↑, pulling [CO₃²⁻] down so Q_ip < K_sp and the insoluble solid dissolves cleanly.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: {
          species: 'Carbonate anion',
          formula: 'CO₃²⁻',
          reason: 'Conjugate base of very weak carbonic acid (pK_a1 = 6.35); eagerly accepts two protons.',
        },
        electrophile: {
          species: 'Hydronium ion (dil. acid)',
          formula: 'H₃O⁺',
          reason: 'Strong mineral acid donates H⁺ quantitatively to CO₃²⁻.',
        },
        bondPolarity: 'Protonation weakens C–O resonance symmetry in H₂CO₃, triggering dehydration to linear CO₂.',
        resonanceAndStability: 'High entropy gain from gaseous CO₂ escaping drives the reaction irreversibly forward (Le Chatelier).',
        drivingForce: 'Gas evolution (ΔS > 0) + neutralization of basic CO₃²⁻ by strong mineral acid.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Double Protonation',
          electronMoveSummary: 'CO₃²⁻ + 2H⁺ → H₂CO₃',
          explanation: 'Dilute acid supplies H⁺ ions that rapidly protonate surface carbonate ions.',
          highlightRole: 'Acid-Base Step',
        },
        {
          stepNumber: 2,
          title: 'Decomposition & Gas Escape',
          electronMoveSummary: 'H₂CO₃ → H₂O + CO₂(g)↑',
          explanation: 'Carbonic acid immediately decomposes into water and briskly rising CO₂ bubbles.',
          highlightRole: 'Brisk Effervescence',
        },
      ],
      examNote: {
        boardTip: 'Always confirm brisk effervescence by passing the gas into Lime Water — milky CaCO₃ confirms CO₃²⁻.',
        commonTrap: 'Trying to dissolve CaCO₃ in plain distilled water (it is insoluble; prepare OS for Group V using dil. HCl).',
        vivaQuestions: [
          { q: 'Why does CO₃²⁻ react with dil. H₂SO₄ while Cl⁻ and SO₄²⁻ do not?', a: 'H₂CO₃ is a much weaker, unstable acid than H₂SO₄, so dil. H₂SO₄ easily displaces CO₂ gas.' },
        ],
      },
    };
  }

  // 2. ANION TEST: Sulphate (SO4^2-) + BaCl2 (+ optional conc. HCl insolubility check)
  if (salt.anion === 'SO₄²⁻' && has('bacl2')) {
    const testedConcHcl = has('hcl');
    return {
      id: testedConcHcl ? 'salt_sulphate_confirmed_hcl' : 'salt_sulphate_bacl2',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: testedConcHcl
        ? 'Sulphate (SO₄²⁻) Confirmed: White BaSO₄ Insoluble in conc. HCl'
        : 'Sulphate (SO₄²⁻) Test: Heavy White BaSO₄ Precipitate',
      shortStatus: testedConcHcl
        ? 'BaSO₄↓ insoluble in conc. HCl — SO₄²⁻ confirmed'
        : 'Heavy white BaSO₄↓ — add conc. HCl to verify insolubility',
      balancedEquation: testedConcHcl
        ? 'SO₄²⁻(aq) + BaCl₂(aq) → BaSO₄↓ (white) + 2Cl⁻  [+ conc. HCl → Insoluble]'
        : 'SO₄²⁻(aq) + BaCl₂(aq) → BaSO₄↓ (heavy opaque white) + 2Cl⁻(aq)',
      macroscopicObservation: testedConcHcl
        ? `Even after pouring conc. HCl into ${label} + BaCl₂, the dense opaque white BaSO₄ precipitate remains completely insoluble at the tube bottom — conclusively confirming SO₄²⁻.`
        : `Adding BaCl₂ to ${label} OS instantly forms a heavy, opaque white BaSO₄ precipitate settling at the bottom. Pour conc. HCl to confirm it does not dissolve.`,
      effectType: 'white_precipitate',
      resultLiquidHex: salt.osLiquidHex === '#2563eb' ? '#60a5fa' : '#e2e8f0',
      resultLiquidOpacity: 0.78,
      precipitateHex: '#f8fafc',
      precipitateDensity: 0.96,
      kspAnalysis: {
        saltFormula: 'BaSO₄',
        ionExpression: '[Ba²⁺][SO₄²⁻]',
        kspValue: 1.1e-10,
        kspDisplay: '1.1 × 10⁻¹⁰',
        qipValue: 3.2e-4,
        qipDisplay: '3.2 × 10⁻⁴',
        logRatio: 6.46,
        precipitates: true,
        explanation: testedConcHcl
          ? 'Even in conc. HCl, SO₄²⁻ is the conjugate base of strong H₂SO₄ and barely protonates, so Q_ip remains >> K_sp(BaSO₄) and the precipitate stays completely undissolved.'
          : 'Ionic product [Ba²⁺][SO₄²⁻] (3.2 × 10⁻⁴) vastly exceeds K_sp(BaSO₄) = 1.1 × 10⁻¹⁰, causing heavy white precipitation.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Sulphate anion', formula: 'SO₄²⁻', reason: 'Symmetrical tetrahedral dianion with strong lattice affinity for Ba²⁺.' },
        electrophile: { species: 'Barium cation', formula: 'Ba²⁺', reason: 'Large divalent cation whose lattice with SO₄²⁻ has minimal solubility.' },
        bondPolarity: 'Ionic electrostatic attraction dominates over aqueous hydration energy.',
        resonanceAndStability: 'Because H₂SO₄ is a strong acid, conc. HCl cannot dissolve BaSO₄ (unlike BaCO₃ or BaSO₃).',
        drivingForce: 'Q_ip >> K_sp(BaSO₄) = 1.1 × 10⁻¹⁰ drives immediate precipitation.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Ionic Product Exceeds K_sp',
          electronMoveSummary: 'Ba²⁺ + SO₄²⁻ → BaSO₄(s)↓',
          explanation: 'Adding BaCl₂ raises [Ba²⁺][SO₄²⁻] over a million times above K_sp = 1.1 × 10⁻¹⁰.',
          highlightRole: 'Q_ip > K_sp',
        },
        {
          stepNumber: 2,
          title: 'Acid Insolubility Verification',
          electronMoveSummary: 'BaSO₄(s) + conc. HCl → No dissolution',
          explanation: 'Unlike BaCO₃, BaSO₄ refuses to dissolve in conc. HCl, uniquely confirming SO₄²⁻.',
          highlightRole: 'Confirmation',
        },
      ],
      examNote: {
        boardTip: 'Always state "white precipitate insoluble in conc. HCl / conc. HNO₃" for full NCERT marks on SO₄²⁻.',
        commonTrap: 'Stopping at the white precipitate without verifying insolubility in conc. HCl (CO₃²⁻ and SO₃²⁻ also give white Ba salts that dissolve in HCl).',
        vivaQuestions: [
          { q: 'Why do we add conc. HCl to the BaSO₄ precipitate?', a: 'To distinguish BaSO₄ (insoluble in conc. HCl) from BaCO₃ and BaSO₃ (soluble in conc. HCl).' },
        ],
      },
    };
  }

  // 3. ANION TEST: Chloride (Cl-) + AgNO3 (+ excess NH4OH dissolution via [Ag(NH3)2]+)
  if (salt.anion === 'Cl⁻' && has('agno3')) {
    const dissolvedInNh4oh = has('nh4oh');
    if (dissolvedInNh4oh) {
      return {
        id: 'salt_chloride_agcl_dissolved',
        isReaction: true,
        requiresHeat: false,
        minTempC: 25,
        waitingForHeat: false,
        ncertName: 'Chloride (Cl⁻) Confirmed: AgCl Dissolves in Excess NH₄OH',
        shortStatus: 'AgCl↓ dissolved into clear [Ag(NH₃)₂]⁺ — Cl⁻ confirmed',
        balancedEquation: 'AgCl↓ (curdy white) + 2NH₄OH(aq) → [Ag(NH₃)₂]Cl(aq) (clear) + 2H₂O',
        macroscopicObservation:
          'Pouring excess NH₄OH clears the curdy white AgCl precipitate completely into a transparent solution of diamminesilver(I) chloride, confirming Cl⁻.',
        effectType: 'precipitate_dissolved',
        resultLiquidHex: '#e2e8f0',
        resultLiquidOpacity: 0.48,
        dissolvesPrecipitate: true,
        kspAnalysis: {
          saltFormula: 'AgCl',
          ionExpression: '[Ag⁺][Cl⁻]',
          kspValue: 1.8e-10,
          kspDisplay: '1.8 × 10⁻¹⁰',
          qipValue: 1.2e-13,
          qipDisplay: '1.2 × 10⁻¹³',
          logRatio: -3.18,
          precipitates: false,
          dissolvedByComplex: true,
          explanation:
            'NH₃ ligands sequester free Ag⁺ into soluble [Ag(NH₃)₂]⁺ (K_f = 1.6 × 10⁷), collapsing free [Ag⁺] until Q_ip = [Ag⁺][Cl⁻] drops below K_sp(AgCl) = 1.8 × 10⁻¹⁰ and the solid dissolves.',
        },
        diagramId: 'salt_precipitation',
        why: {
          nucleophile: { species: 'Ammonia ligand (from NH₄OH)', formula: ':NH₃', reason: 'Lone pair on nitrogen coordinates strongly to soft Lewis acid Ag⁺.' },
          electrophile: { species: 'Silver(I) ion', formula: 'Ag⁺', reason: 'Forms a very stable linear sp-hybridized complex [H₃N→Ag←NH₃]⁺.' },
          bondPolarity: 'Coordinate covalent N→Ag bonds outcompete the AgCl ionic lattice.',
          resonanceAndStability: 'High formation constant (K_f ≈ 1.6 × 10⁷) lowers free [Ag⁺] drastically.',
          drivingForce: 'Complexation drops Q_ip below K_sp(AgCl), shifting AgCl(s) ⇌ Ag⁺ + Cl⁻ completely to the right.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'Ligand Coordination',
            electronMoveSummary: 'Ag⁺ + 2:NH₃ ⇌ [Ag(NH₃)₂]⁺ (K_f = 1.6 × 10⁷)',
            explanation: 'Two ammonia molecules bind Ag⁺ into the water-soluble linear diamminesilver(I) complex.',
            highlightRole: 'Complexation',
          },
          {
            stepNumber: 2,
            title: 'Dissolution (Q_ip < K_sp)',
            electronMoveSummary: 'AgCl(s) → Ag⁺(aq) + Cl⁻(aq)',
            explanation: 'As free [Ag⁺] plummets, Q_ip falls below K_sp(AgCl) and the curdy white precipitate vanishes.',
            highlightRole: 'Cl⁻ Confirmed',
          },
        ],
        examNote: {
          boardTip: 'AgCl is completely soluble in NH₄OH, AgBr is sparingly soluble, and AgI is insoluble — classic NCERT halide distinction!',
          commonTrap: 'Forgetting to write the formula of the soluble complex: [Ag(NH₃)₂]Cl.',
          vivaQuestions: [
            { q: 'Why does AgCl dissolve in NH₄OH while AgI does not?', a: 'AgI has a vastly smaller K_sp (8.5 × 10⁻¹⁷) than AgCl (1.8 × 10⁻¹⁰), so NH₃ cannot lower [Ag⁺] enough to make Q_ip < K_sp for AgI.' },
          ],
        },
      };
    }

    return {
      id: 'salt_chloride_agcl_ppt',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Chloride (Cl⁻) Test: Curdy White AgCl Precipitate',
      shortStatus: 'Curdy white AgCl↓ — add excess NH₄OH to dissolve & confirm',
      balancedEquation: 'Cl⁻(aq) + AgNO₃(aq) → AgCl↓ (curdy white) + NO₃⁻(aq)',
      macroscopicObservation: `Adding AgNO₃ to ${label} OS instantly produces a dense curdy white precipitate of AgCl. Pour excess NH₄OH to verify dissolution into [Ag(NH₃)₂]⁺.`,
      effectType: 'white_precipitate',
      resultLiquidHex: '#e2e8f0',
      resultLiquidOpacity: 0.72,
      precipitateHex: '#f8fafc',
      precipitateDensity: 0.92,
      kspAnalysis: {
        saltFormula: 'AgCl',
        ionExpression: '[Ag⁺][Cl⁻]',
        kspValue: 1.8e-10,
        kspDisplay: '1.8 × 10⁻¹⁰',
        qipValue: 4.0e-4,
        qipDisplay: '4.0 × 10⁻⁴',
        logRatio: 6.35,
        precipitates: true,
        explanation: 'Ionic product [Ag⁺][Cl⁻] (4.0 × 10⁻⁴) exceeds K_sp(AgCl) = 1.8 × 10⁻¹⁰ by >10⁶×, forming curdy white AgCl↓.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Chloride ion', formula: 'Cl⁻', reason: 'Polarizable halide ion with strong affinity for d¹⁰ Ag⁺.' },
        electrophile: { species: 'Silver ion', formula: 'Ag⁺', reason: 'Soft Lewis acid forming a low-solubility covalent-ionic halide lattice.' },
        bondPolarity: 'Partial covalent character (Fajans’ rules) makes AgCl strongly insoluble in water.',
        resonanceAndStability: 'Low hydration energy relative to lattice energy locks AgCl in solid phase.',
        drivingForce: 'Q_ip >> K_sp(AgCl) drives immediate curdy white precipitation.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Halide Precipitation',
          electronMoveSummary: 'Ag⁺(aq) + Cl⁻(aq) → AgCl(s)↓',
          explanation: 'Ag⁺ combines with Cl⁻ to form curdy white AgCl as soon as Q_ip surpasses 1.8 × 10⁻¹⁰.',
          highlightRole: 'Q_ip > K_sp',
        },
      ],
      examNote: {
        boardTip: 'Always confirm AgCl by dissolving the curdy white precipitate in excess NH₄OH.',
        commonTrap: 'Testing with AgNO₃ in a carbonate salt without acidifying first (Ag₂CO₃ also precipitates white).',
        vivaQuestions: [
          { q: 'What is the chemical name of the soluble complex formed when AgCl dissolves in NH₄OH?', a: 'Diamminesilver(I) chloride, [Ag(NH₃)₂]Cl.' },
        ],
      },
    };
  }

  // 4. SYSTEMATIC CATION GROUP I: Pb2+ + dil. HCl -> White PbCl2
  if (salt.cation === 'Pb²⁺' && (has('dil_hcl') || has('hcl'))) {
    return {
      id: 'salt_group1_pbcl2',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: maskIdentity
        ? 'Group I Cation Positive: White Chloride Precipitate'
        : 'Group I Cation (Pb²⁺): White PbCl₂ Precipitate',
      shortStatus: 'Group I white PbCl₂↓ confirms Pb²⁺',
      balancedEquation: 'Pb(NO₃)₂(aq) + 2HCl(dil.) → PbCl₂↓ (white) + 2HNO₃(aq)',
      macroscopicObservation: `Pouring dil. HCl into ${label} OS produces an immediate heavy white crystalline precipitate of Lead(II) chloride (PbCl₂), confirming Group I (Pb²⁺).`,
      effectType: 'white_precipitate',
      resultLiquidHex: '#e2e8f0',
      resultLiquidOpacity: 0.72,
      precipitateHex: '#f8fafc',
      precipitateDensity: 0.9,
      kspAnalysis: {
        saltFormula: 'PbCl₂',
        ionExpression: '[Pb²⁺][Cl⁻]²',
        kspValue: 1.7e-5,
        kspDisplay: '1.7 × 10⁻⁵',
        qipValue: 1.2e-3,
        qipDisplay: '1.2 × 10⁻³',
        logRatio: 1.85,
        precipitates: true,
        explanation: 'At room temperature, [Pb²⁺][Cl⁻]² (1.2 × 10⁻³) exceeds K_sp(PbCl₂) = 1.7 × 10⁻⁵, selectively precipitating Group I Pb²⁺ while leaving Group II–V chlorides soluble.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Chloride ion (dil. HCl)', formula: 'Cl⁻', reason: 'Group I precipitant targeting heavy-metal cations with low chloride K_sp.' },
        electrophile: { species: 'Lead(II) cation', formula: 'Pb²⁺', reason: 'Large 6s² heavy cation forming sparingly soluble PbCl₂ in cold water.' },
        bondPolarity: 'Significant covalent polarization reduces water solubility at ambient temperature.',
        resonanceAndStability: 'Only Group I chlorides (PbCl₂, AgCl, Hg₂Cl₂) have low enough K_sp to precipitate with dil. HCl.',
        drivingForce: 'Q_ip = [Pb²⁺][Cl⁻]² > K_sp(PbCl₂) in cold dilute HCl.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Selective Group I Precipitation',
          electronMoveSummary: 'Pb²⁺ + 2Cl⁻ → PbCl₂(s)↓',
          explanation: 'Cold dil. HCl pushes Q_ip above 1.7 × 10⁻⁵, isolating Pb²⁺ in Group I before proceeding to Group II.',
          highlightRole: 'Group I Separation',
        },
      ],
      examNote: {
        boardTip: 'Unlike AgCl, PbCl₂ is soluble in hot boiling water and re-crystallizes as needle crystals on cooling!',
        commonTrap: 'Using conc. HCl instead of dil. HCl — excess Cl⁻ dissolves PbCl₂ as the soluble [PbCl₄]²⁻ complex.',
        vivaQuestions: [
          { q: 'Why do we use dilute HCl instead of conc. HCl for Group I?', a: 'Excess Cl⁻ from conc. HCl forms soluble tetrachloroplumbate(II), [PbCl₄]²⁻, preventing complete PbCl₂ precipitation.' },
        ],
      },
    };
  }

  // 5. SYSTEMATIC CATION GROUP II: Cu2+ + dil. HCl + H2S -> Dense Black CuS
  if (salt.cation === 'Cu²⁺' && has('h2s')) {
    const hasAcidMedium = has('dil_hcl') || has('hcl');
    if (!hasAcidMedium) {
      return {
        id: 'salt_group2_missing_hcl',
        isReaction: true,
        requiresHeat: false,
        minTempC: 25,
        waitingForHeat: false,
        ncertName: 'Common Ion Protocol Warning: Add dil. HCl Before H₂S (Group II)',
        shortStatus: 'Common Ion Warning — dil. HCl missing before H₂S',
        balancedEquation: 'H₂S ⇌ 2H⁺ + S²⁻  (Without dil. HCl, [S²⁻] is TOO HIGH!)',
        macroscopicObservation:
          'A dark precipitate forms, but without acidifying the OS with dil. HCl first, [S²⁻] is uncontrolled — Group IV cations (Zn²⁺, Mn²⁺, Ni²⁺) would co-precipitate!',
        effectType: 'black_precipitate',
        resultLiquidHex: '#1e3a5f',
        resultLiquidOpacity: 0.86,
        precipitateHex: '#1f2937',
        precipitateDensity: 0.65,
        commonIonWarning:
          'Common Ion Trap (Group II): You added H₂S water without acidifying the Original Solution with dil. HCl first! H⁺ from dil. HCl suppresses H₂S ⇌ 2H⁺ + S²⁻ via the Common Ion Effect so only ultra-low K_sp Group II sulphides (like CuS, K_sp = 6.3 × 10⁻³⁶) precipitate.',
        commonIonMissingReagent: 'dil. HCl',
        kspAnalysis: {
          saltFormula: 'CuS',
          ionExpression: '[Cu²⁺][S²⁻]',
          kspValue: 6.3e-36,
          kspDisplay: '6.3 × 10⁻³⁶',
          qipValue: 1.0e-10,
          qipDisplay: '1.0 × 10⁻¹⁰ (uncontrolled)',
          logRatio: 25.2,
          precipitates: true,
          explanation:
            'Without H⁺ common ion suppression, [S²⁻] stays too high (~10⁻⁸ M), violating Group II selectivity over Group IV sulphides.',
        },
        diagramId: 'salt_precipitation',
        why: {
          nucleophile: { species: 'Sulphide ion', formula: 'S²⁻', reason: 'Uncontrolled ionization of H₂S makes [S²⁻] excessive.' },
          electrophile: { species: 'Copper(II) ion', formula: 'Cu²⁺', reason: 'Group II cation requires low [S²⁻] selectivity.' },
          bondPolarity: 'Common Ion H⁺ shifts H₂S dissociation backward to keep [S²⁻] ≈ 10⁻¹⁵ M.',
          resonanceAndStability: 'Group II sulphides have ultra-tiny K_sp (~10⁻³⁶), whereas Group IV sulphides (~10⁻²⁰) need alkaline H₂S.',
          drivingForce: 'Add dil. HCl first to enforce NCERT Group II selectivity.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'Missing Common Ion (H⁺)',
            electronMoveSummary: 'H₂S ⇌ 2H⁺ + S²⁻ (un-suppressed)',
            explanation: 'Add dil. HCl before H₂S so excess H⁺ suppresses [S²⁻] to precipitate ONLY Group II cations.',
            highlightRole: 'Common Ion Trap',
          },
        ],
        examNote: {
          boardTip: 'Board examiners ALWAYS ask why dil. HCl is added before passing H₂S in Group II: Common Ion Effect of H⁺!',
          commonTrap: 'Passing H₂S directly into neutral OS without dil. HCl.',
          vivaQuestions: [
            { q: 'Why is dil. HCl added before H₂S in Group II?', a: 'H⁺ ions from dil. HCl suppress the ionization of weak acid H₂S via the Common Ion Effect, keeping [S²⁻] low enough to precipitate only Group II sulphides.' },
          ],
        },
      };
    }

    return {
      id: 'salt_group2_cus',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: maskIdentity
        ? 'Group II Cation Positive: Dense Black Sulphide Precipitate'
        : 'Group II Cation (Cu²⁺): Dense Black CuS Precipitate',
      shortStatus: 'Dense black CuS↓ in acidic H₂S confirms Cu²⁺',
      balancedEquation: 'CuSO₄(aq) + H₂S(aq) —[dil. HCl]→ CuS↓ (dense black) + H₂SO₄(aq)',
      macroscopicObservation: `With dil. HCl suppressing [S²⁻], pouring H₂S water into ${label} OS instantly throws down a dense black precipitate of Copper(II) sulphide (CuS), confirming Group II (Cu²⁺).`,
      effectType: 'black_precipitate',
      resultLiquidHex: '#1e293b',
      resultLiquidOpacity: 0.88,
      precipitateHex: '#0f172a',
      precipitateDensity: 0.98,
      kspAnalysis: {
        saltFormula: 'CuS',
        ionExpression: '[Cu²⁺][S²⁻]',
        kspValue: 6.3e-36,
        kspDisplay: '6.3 × 10⁻³⁶',
        qipValue: 1.8e-16,
        qipDisplay: '1.8 × 10⁻¹⁶',
        logRatio: 19.45,
        precipitates: true,
        explanation:
          'Even though H⁺ from dil. HCl suppresses [S²⁻] to ~10⁻¹⁵ M, K_sp(CuS) = 6.3 × 10⁻³⁶ is so extraordinarily small that Q_ip still exceeds K_sp by 10¹⁹×, selectively precipitating pure black CuS.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Trace sulphide ion', formula: 'S²⁻ (suppressed)', reason: 'Soft polarizable base with extreme affinity for soft Cu²⁺.' },
        electrophile: { species: 'Copper(II) ion', formula: 'Cu²⁺', reason: 'Forms highly covalent, black CuS lattice with K_sp = 6.3 × 10⁻³⁶.' },
        bondPolarity: 'Common Ion Effect of H⁺ (dil. HCl) suppresses H₂S ⇌ 2H⁺ + S²⁻.',
        resonanceAndStability: 'Group IV sulphides (ZnS, MnS) remain dissolved because their Q_ip stays below K_sp in acidic medium.',
        drivingForce: 'Q_ip(CuS) >> K_sp(CuS) selectively in dil. HCl + H₂S.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Common Ion Suppression by dil. HCl',
          electronMoveSummary: 'H₂S ⇌ 2H⁺(excess) + S²⁻(tiny)',
          explanation: 'H⁺ shifts H₂S equilibrium backward, limiting [S²⁻] strictly for Group II selectivity.',
          highlightRole: 'Common Ion Control',
        },
        {
          stepNumber: 2,
          title: 'Selective Black CuS Precipitation',
          electronMoveSummary: 'Cu²⁺ + S²⁻ → CuS(s)↓ (black)',
          explanation: 'Ultra-low K_sp (6.3 × 10⁻³⁶) allows CuS to precipitate immediately as a dense black solid.',
          highlightRole: 'Group II Confirmed',
        },
      ],
      examNote: {
        boardTip: 'Never use dil. HNO₃ instead of dil. HCl in Group II — HNO₃ oxidizes H₂S to colloidal yellow sulphur!',
        commonTrap: 'Forgetting to state the exact role of dil. HCl (suppressing [S²⁻] by Common Ion Effect).',
        vivaQuestions: [
          { q: 'Why does CuS precipitate in acidic H₂S while ZnS does not?', a: 'CuS has a much lower K_sp (6.3 × 10⁻³⁶) than ZnS (1.6 × 10⁻²⁴), so only CuS exceeds K_sp at the suppressed [S²⁻] concentration.' },
        ],
      },
    };
  }

  // 6. COMMON ION EFFECT TRAP: NH4OH added WITHOUT NH4Cl first (for Group III or Group V tests)
  const nh4ohIdx = order.indexOf('nh4oh');
  const nh4clIdx = order.indexOf('nh4cl');
  const skippedNh4clBeforeNh4oh =
    has('nh4oh') &&
    !has('agno3') &&
    (nh4clIdx === -1 || (nh4ohIdx !== -1 && nh4ohIdx < nh4clIdx));

  if (skippedNh4clBeforeNh4oh && (salt.cation === 'Fe³⁺' || salt.cationGroup === 'Group V' || salt.cation === 'Cu²⁺')) {
    const isFe = salt.cation === 'Fe³⁺';
    return {
      id: 'salt_common_ion_trap_nh4oh',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Common Ion Trap: NH₄OH Added Without NH₄Cl First!',
      shortStatus: 'Common Ion Warning — NH₄Cl must precede NH₄OH',
      balancedEquation: 'NH₄OH ⇌ NH₄⁺ + OH⁻  (Missing NH₄Cl → Excessive [OH⁻]!)',
      macroscopicObservation: isFe
        ? 'Reddish-brown precipitate forms prematurely with uncontrolled [OH⁻]! Because NH₄Cl was skipped before NH₄OH, Group IV/V hydroxides (like Mg(OH)₂, Zn(OH)₂) would also co-precipitate and ruin systematic group separation.'
        : 'Uncontrolled alkaline medium ([OH⁻] too high)! Adding NH₄OH directly without NH₄Cl first skips the Common Ion Effect buffer, risking premature precipitation of higher-group hydroxides.',
      effectType: isFe ? 'reddish_brown_precipitate' : 'white_precipitate',
      resultLiquidHex: isFe ? '#9a3412' : '#e2e8f0',
      resultLiquidOpacity: 0.84,
      precipitateHex: isFe ? '#7c2d12' : '#e2e8f0',
      precipitateDensity: isFe ? 0.65 : 0.35,
      commonIonWarning:
        'Common Ion Effect Violation: You added NH₄OH without adding NH₄Cl first! Strong electrolyte NH₄Cl supplies excess NH₄⁺ ions that suppress the ionization of weak base NH₄OH (NH₄OH ⇌ NH₄⁺ + OH⁻). Without NH₄Cl, [OH⁻] rises too high and causes premature precipitation of Group IV/V hydroxides alongside Group III.',
      commonIonMissingReagent: 'NH₄Cl',
      kspAnalysis: {
        saltFormula: isFe ? 'Fe(OH)₃' : 'M(OH)₂ (Unwanted)',
        ionExpression: isFe ? '[Fe³⁺][OH⁻]³' : '[M²⁺][OH⁻]²',
        kspValue: isFe ? 2.8e-39 : 5.6e-12,
        kspDisplay: isFe ? '2.8 × 10⁻³⁹' : '5.6 × 10⁻¹²',
        qipValue: isFe ? 4.2e-11 : 1.5e-9,
        qipDisplay: isFe ? '4.2 × 10⁻¹¹ (excess [OH⁻])' : '1.5 × 10⁻⁹ (excess [OH⁻])',
        logRatio: isFe ? 28.18 : 2.43,
        precipitates: true,
        explanation:
          'Without NH₄Cl common ion suppression, [OH⁻] stays ~10⁻³ M instead of ~10⁻⁵ M — high enough to exceed K_sp of unwanted Group IV/V hydroxides!',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Uncontrolled Hydroxide ion', formula: 'OH⁻ (excess)', reason: 'Weak base NH₄OH ionizes too far without common ion NH₄⁺.' },
        electrophile: { species: 'Metal cations (Group III–V)', formula: 'Mⁿ⁺', reason: 'High [OH⁻] causes non-selective hydroxide precipitation across groups.' },
        bondPolarity: 'Le Chatelier’s principle: adding NH₄Cl floods NH₄⁺ to shift NH₄OH ⇌ NH₄⁺ + OH⁻ leftward.',
        resonanceAndStability: 'Only Group III hydroxides (Fe(OH)₃ K_sp ≈ 10⁻³⁹, Al(OH)₃ K_sp ≈ 10⁻³³) should exceed K_sp at buffered [OH⁻].',
        drivingForce: 'Wash tube and add NH₄Cl BEFORE NH₄OH to restore valid NCERT Group III / V analysis.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Missing Common Ion Buffer',
          electronMoveSummary: 'NH₄OH ⇌ NH₄⁺ + OH⁻ (too much OH⁻)',
          explanation: 'Without NH₄Cl, [OH⁻] is ~100× higher than intended for selective Group III separation.',
          highlightRole: 'Protocol Error',
        },
        {
          stepNumber: 2,
          title: 'Correct Fix',
          electronMoveSummary: 'OS + NH₄Cl (first) + NH₄OH (excess)',
          explanation: 'Always add solid/aq NH₄Cl before NH₄OH so NH₄⁺ suppresses [OH⁻] selectively.',
          highlightRole: 'Fix It',
        },
      ],
      examNote: {
        boardTip: 'This is the #1 MP Board / CBSE Class 12 Salt Analysis Viva question: "Why is NH₄Cl added before NH₄OH in Group III?"',
        commonTrap: 'Pouring NH₄OH first and adding NH₄Cl afterwards — precipitation of interfering hydroxides already occurred!',
        vivaQuestions: [
          { q: 'Why must NH₄Cl be added before NH₄OH in Group III?', a: 'NH₄Cl completely dissociates to give excess NH₄⁺ ions, which suppress NH₄OH dissociation by the Common Ion Effect, keeping [OH⁻] low so only Group III hydroxides precipitate.' },
        ],
      },
    };
  }

  // 7. SYSTEMATIC CATION GROUP III: Fe3+ + NH4Cl (first) + NH4OH -> Reddish-Brown Fe(OH)3
  if (salt.cation === 'Fe³⁺' && has('nh4cl') && has('nh4oh')) {
    return {
      id: 'salt_group3_feoh3',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: maskIdentity
        ? 'Group III Cation Positive: Reddish-Brown Gelatinous Precipitate'
        : 'Group III Cation (Fe³⁺): Reddish-Brown Gelatinous Fe(OH)₃',
      shortStatus: 'Reddish-brown gelatinous Fe(OH)₃↓ confirms Fe³⁺',
      balancedEquation: 'FeCl₃(aq) + 3NH₄OH(aq) —[NH₄Cl]→ Fe(OH)₃↓ (reddish-brown) + 3NH₄Cl(aq)',
      macroscopicObservation: `With NH₄Cl buffering [OH⁻] via the Common Ion Effect, adding NH₄OH to ${label} OS forms a characteristic reddish-brown gelatinous precipitate of Iron(III) hydroxide, confirming Group III (Fe³⁺).`,
      effectType: 'reddish_brown_precipitate',
      resultLiquidHex: '#b45309',
      resultLiquidOpacity: 0.86,
      precipitateHex: '#8b2e16',
      precipitateDensity: 0.94,
      kspAnalysis: {
        saltFormula: 'Fe(OH)₃',
        ionExpression: '[Fe³⁺][OH⁻]³',
        kspValue: 2.8e-39,
        kspDisplay: '2.8 × 10⁻³⁹',
        qipValue: 1.5e-17,
        qipDisplay: '1.5 × 10⁻¹⁷',
        logRatio: 21.73,
        precipitates: true,
        explanation:
          'Even with [OH⁻] suppressed to ~10⁻⁵ M by NH₄Cl, K_sp(Fe(OH)₃) = 2.8 × 10⁻³⁹ is tiny enough that Q_ip = [Fe³⁺][OH⁻]³ >> K_sp, selectively precipitating Fe(OH)₃ while leaving Group IV/V cations dissolved.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Buffered Hydroxide ion', formula: 'OH⁻ (controlled)', reason: 'NH₄Cl suppresses NH₄OH ionization to supply just enough OH⁻ for Group III.' },
        electrophile: { species: 'Iron(III) cation', formula: 'Fe³⁺', reason: 'High +3 charge density gives ultra-low K_sp = 2.8 × 10⁻³⁹ for Fe(OH)₃.' },
        bondPolarity: 'Common Ion NH₄⁺ from NH₄Cl keeps [OH⁻] low via Le Chatelier’s principle.',
        resonanceAndStability: 'Gelatinous hydrated Fe₂O₃·xH₂O network traps water and settles as reddish-brown flocks.',
        drivingForce: 'Q_ip(Fe(OH)₃) >> K_sp(Fe(OH)₃) selectively under NH₄Cl/NH₄OH buffer.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Common Ion Buffering (NH₄Cl)',
          electronMoveSummary: 'NH₄Cl → NH₄⁺ + Cl⁻  suppresses  NH₄OH ⇌ NH₄⁺ + OH⁻',
          explanation: 'High [NH₄⁺] keeps [OH⁻] low so Group IV/V hydroxides cannot exceed their K_sp.',
          highlightRole: 'Common Ion Effect',
        },
        {
          stepNumber: 2,
          title: 'Selective Fe(OH)₃ Precipitation',
          electronMoveSummary: 'Fe³⁺ + 3OH⁻ → Fe(OH)₃↓ (reddish-brown)',
          explanation: 'Because K_sp(Fe(OH)₃) is 2.8 × 10⁻³⁹, Q_ip still exceeds K_sp massively, giving reddish-brown gelatinous flocks.',
          highlightRole: 'Group III Confirmed',
        },
      ],
      examNote: {
        boardTip: 'Reddish-brown gelatinous ppt = Fe³⁺; white gelatinous ppt = Al³⁺ (both in Group III with NH₄Cl + NH₄OH).',
        commonTrap: 'Adding NH₄OH before NH₄Cl — always add NH₄Cl first!',
        vivaQuestions: [
          { q: 'Why does Fe(OH)₃ precipitate despite low [OH⁻]?', a: 'Because Fe(OH)₃ has an extraordinarily low K_sp (2.8 × 10⁻³⁹), so even suppressed [OH⁻] makes Q_ip > K_sp.' },
        ],
      },
    };
  }

  // 8. SYSTEMATIC CATION GROUP V: Ba2+ / Ca2+ / Sr2+ + NH4Cl + NH4OH + (NH4)2CO3 -> White Carbonate Precipitate
  if (salt.cationGroup === 'Group V' && has('nh4cl') && has('nh4oh') && has('nh4_2co3')) {
    const kspMap: Record<string, { formula: string; ksp: number; display: string; qip: number; qipDisplay: string }> = {
      'Ba²⁺': { formula: 'BaCO₃', ksp: 5.1e-9, display: '5.1 × 10⁻⁹', qip: 2.2e-4, qipDisplay: '2.2 × 10⁻⁴' },
      'Ca²⁺': { formula: 'CaCO₃', ksp: 3.4e-9, display: '3.4 × 10⁻⁹', qip: 2.0e-4, qipDisplay: '2.0 × 10⁻⁴' },
      'Sr²⁺': { formula: 'SrCO₃', ksp: 5.6e-10, display: '5.6 × 10⁻¹⁰', qip: 2.1e-4, qipDisplay: '2.1 × 10⁻⁴' },
    };
    const info = kspMap[salt.cation] ?? kspMap['Ba²⁺'];
    const logRatio = Number(Math.log10(info.qip / info.ksp).toFixed(2));

    return {
      id: `salt_group5_${salt.id}`,
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: maskIdentity
        ? 'Group V Cation Positive: White Carbonate Precipitate'
        : `Group V Cation (${salt.cation}): White ${info.formula} Precipitate`,
      shortStatus: maskIdentity
        ? 'Group V white carbonate↓ — use Flame Test to identify Ba²⁺/Ca²⁺/Sr²⁺'
        : `White ${info.formula}↓ confirms Group V (${salt.cation})`,
      balancedEquation: maskIdentity
        ? 'M²⁺(aq) + (NH₄)₂CO₃(aq) —[NH₄Cl + NH₄OH]→ MCO₃↓ (white) + 2NH₄⁺(aq)'
        : `${salt.cation}(aq) + (NH₄)₂CO₃(aq) —[NH₄Cl + NH₄OH]→ ${info.formula}↓ (white) + 2NH₄⁺(aq)`,
      macroscopicObservation: maskIdentity
        ? 'In the presence of NH₄Cl and NH₄OH, adding (NH₄)₂CO₃ throws down a crisp white carbonate precipitate confirming Group V (Ba²⁺, Sr²⁺, or Ca²⁺). Use the Platinum Wire Flame Test to distinguish the exact cation!'
        : `Adding (NH₄)₂CO₃ to ${label} OS buffered with NH₄Cl + NH₄OH produces a crisp white precipitate of ${info.formula}, confirming Group V (${salt.cation}).`,
      effectType: 'white_precipitate',
      resultLiquidHex: '#e2e8f0',
      resultLiquidOpacity: 0.74,
      precipitateHex: '#f8fafc',
      precipitateDensity: 0.92,
      kspAnalysis: {
        saltFormula: maskIdentity ? 'MCO₃ (Group V)' : info.formula,
        ionExpression: maskIdentity ? '[M²⁺][CO₃²⁻]' : `[${salt.cation}][CO₃²⁻]`,
        kspValue: info.ksp,
        kspDisplay: info.display,
        qipValue: info.qip,
        qipDisplay: info.qipDisplay,
        logRatio,
        precipitates: true,
        explanation:
          'NH₄Cl suppresses [CO₃²⁻] hydrolysis/excess so MgCO₃ (Group VI) stays dissolved while Q_ip of Group V carbonate exceeds K_sp cleanly.',
      },
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Carbonate ion (from (NH₄)₂CO₃)', formula: 'CO₃²⁻', reason: 'Group V precipitant buffered by NH₄Cl + NH₄OH.' },
        electrophile: { species: maskIdentity ? 'Group V Alkaline-Earth Cation' : `${salt.cation} cation`, formula: maskIdentity ? 'M²⁺' : salt.cation, reason: 'Forms low-solubility white carbonate lattice.' },
        bondPolarity: 'NH₄Cl suppresses [CO₃²⁻] (via NH₄⁺ + CO₃²⁻ ⇌ NH₃ + HCO₃⁻) so Mg²⁺ does not co-precipitate.',
        resonanceAndStability: 'Flame test cleanly separates Ba²⁺ (apple-green), Sr²⁺ (crimson-red), and Ca²⁺ (brick-red).',
        drivingForce: 'Q_ip > K_sp for Group V carbonate in buffered ammoniacal medium.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Ammoniacal Common Ion Buffer',
          electronMoveSummary: 'NH₄Cl + NH₄OH controls [CO₃²⁻] & [OH⁻]',
          explanation: 'Prevents Group VI Mg²⁺ from precipitating as Mg(OH)₂ or MgCO₃.',
          highlightRole: 'Selectivity',
        },
        {
          stepNumber: 2,
          title: 'Group V Carbonate Precipitation',
          electronMoveSummary: 'M²⁺ + CO₃²⁻ → MCO₃↓ (white)',
          explanation: 'Q_ip surpasses K_sp, yielding a dense white Group V carbonate precipitate.',
          highlightRole: 'Group V Confirmed',
        },
      ],
      examNote: {
        boardTip: 'Confirm the exact Group V cation with the Platinum Wire Flame Test: Ba²⁺ = Apple-Green, Ca²⁺ = Brick-Red, Sr²⁺ = Crimson-Red!',
        commonTrap: 'Skipping NH₄Cl before NH₄OH + (NH₄)₂CO₃ causes Mg²⁺ to interfere.',
        vivaQuestions: [
          { q: 'Why is NH₄Cl added in Group V before (NH₄)₂CO₃?', a: 'NH₄⁺ suppresses carbonate concentration enough to prevent MgCO₃ from precipitating while allowing BaCO₃, SrCO₃, and CaCO₃ to precipitate.' },
        ],
      },
    };
  }

  // 9. Dissolved Original Solution (OS) ready status when only distilled water has dissolved the salt
  if (tube.dissolvedSaltId && has('water') && Object.keys(tube.contents).filter((k) => (tube.contents[k as ReagentId] ?? 0) >= 0.2).length === 1) {
    return {
      id: `salt_os_ready_${salt.id}`,
      isReaction: false,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: maskIdentity
        ? 'Original Solution (OS) Prepared — Unknown Salt #A'
        : `Original Solution (OS) Prepared — ${salt.formula}`,
      shortStatus: salt.osLiquidHex === '#2563eb'
        ? 'Blue OS formed (hints Cu²⁺) — add Anion or Cation reagents'
        : salt.osLiquidHex === '#d97706'
          ? 'Yellow-amber OS formed (hints Fe³⁺) — add Anion or Cation reagents'
          : 'Clear Original Solution (OS) ready for wet tests',
      balancedEquation: maskIdentity
        ? 'Unknown Salt #A (s) + H₂O(l) → Original Solution (aq)'
        : `${salt.formula}(s) + H₂O(l) → ${salt.cation}(aq) + ${salt.anion}(aq)`,
      macroscopicObservation:
        salt.osLiquidHex === '#2563eb'
          ? 'Solid blue crystals dissolved completely in distilled water to yield a clear royal-blue Original Solution (OS) — strong preliminary hint of Cu²⁺.'
          : salt.osLiquidHex === '#d97706'
            ? 'Yellow-brown crystals dissolved in distilled water to form a clear golden-amber Original Solution (OS) — strong preliminary hint of Fe³⁺.'
            : 'White solid crystals dissolved completely in distilled water to give a clear, colourless Original Solution (OS) ready for systematic Anion & Cation group tests.',
      effectType: 'color_change',
      resultLiquidHex: salt.osLiquidHex,
      resultLiquidOpacity: salt.osLiquidOpacity,
      diagramId: 'salt_precipitation',
      why: {
        nucleophile: { species: 'Water dipoles', formula: 'H₂O (O δ⁻)', reason: 'Hydrate cations via ion-dipole interactions.' },
        electrophile: { species: 'Water hydrogens', formula: 'H₂O (H δ⁺)', reason: 'Solvate anions, overcoming crystal lattice energy.' },
        bondPolarity: 'High dielectric constant of water (ε ≈ 80) weakens electrostatic attraction between lattice ions.',
        resonanceAndStability: 'Hydration enthalpy exceeds lattice enthalpy, releasing free aqueous ions for wet tests.',
        drivingForce: 'Ion-dipole solvation + entropy increase upon crystal dissolution.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Crystal Hydration',
          electronMoveSummary: 'Solid Lattice + H₂O → Hydrated Cation(aq) + Anion(aq)',
          explanation: 'Polar water molecules surround surface ions and pull them into clear aqueous solution.',
          highlightRole: 'OS Preparation',
        },
      ],
      examNote: {
        boardTip: 'Always note the colour of the Original Solution (OS) in your Observation Log: Blue → Cu²⁺, Yellow/Brown → Fe³⁺, Colourless → Pb²⁺/Ba²⁺/Ca²⁺/Sr²⁺/NH₄⁺.',
        commonTrap: 'Testing an insoluble carbonate (CaCO₃) in plain water — dissolve carbonates in dil. HCl after checking brisk CO₂ effervescence.',
        vivaQuestions: [
          { q: 'What is Original Solution (OS)?', a: 'A clear solution of the given inorganic salt in distilled water (or dilute acid if water-insoluble) used for systematic wet analysis.' },
        ],
      },
    };
  }

  // 10. Non-reactive wet test on a salt OS (helpful negative-test observation!)
  const reagentKeys = (Object.keys(tube.contents) as ReagentId[]).filter(
    (k) => k !== 'water' && (tube.contents[k] ?? 0) >= 0.2,
  );
  if (reagentKeys.length > 0) {
    const reagentLabel = reagentKeys.join(' + ');
    return {
      id: `salt_negative_${salt.id}_${reagentKeys.sort().join('_')}`,
      isReaction: false,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: `Negative Wet Test (${label} + ${reagentLabel})`,
      shortStatus: 'No precipitate or gas — Q_ip < K_sp (group/anion absent)',
      balancedEquation: `${label} + ${reagentLabel} → No observable reaction (Q_ip < K_sp)`,
      macroscopicObservation: `No precipitate, effervescence, or distinct colour change observed on adding ${reagentLabel} to ${label}. The tested anion or cation group is absent — move to the next systematic reagent.`,
      effectType: 'no_reaction',
      resultLiquidHex: salt.osLiquidHex,
      resultLiquidOpacity: salt.osLiquidOpacity,
      kspAnalysis: {
        saltFormula: 'No Insoluble Salt',
        ionExpression: 'Q_ip (current ions)',
        kspValue: 1e-5,
        kspDisplay: '> 10⁻⁵',
        qipValue: 1e-8,
        qipDisplay: '< K_sp',
        logRatio: -3.0,
        precipitates: false,
        explanation:
          'No ion combination in this tube exceeds its solubility product threshold (Q_ip < K_sp), ruling out this specific anion/cation group.',
      },
      diagramId: 'generic_no_rxn',
      why: {
        nucleophile: { species: 'Added test reagent', formula: reagentLabel, reason: 'Does not form an insoluble salt or volatile gas with the ions present.' },
        electrophile: { species: 'Ions in Original Solution', formula: maskIdentity ? 'Unknown ions' : `${salt.cation}, ${salt.anion}`, reason: 'Remaining hydrated ions stay completely soluble.' },
        bondPolarity: 'Hydration enthalpy of all possible ion pairs exceeds their crystal lattice enthalpy.',
        resonanceAndStability: 'A clean negative test is essential in NCERT systematic analysis—it eliminates a group before moving to the next!',
        drivingForce: 'Q_ip stays strictly below K_sp for all possible products.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Systematic Elimination',
          electronMoveSummary: 'Q_ip < K_sp → No precipitate',
          explanation: 'Record "Group / Anion Absent" in the Lab Observation Log and proceed to the next reagent in sequence.',
          highlightRole: 'Negative Test',
        },
      ],
      examNote: {
        boardTip: 'In MP Board / NCERT practicals, always record negative group tests in order (Group I absent → Group II absent → ...).',
        commonTrap: 'Skipping straight to Group V without checking Group I (dil. HCl) or Group III (NH₄Cl + NH₄OH).',
        vivaQuestions: [
          { q: 'Why do we test cation groups strictly in order I → II → III → V?', a: 'Later group reagents (like (NH₄)₂CO₃) would also precipitate earlier group cations (like Pb²⁺ or Cu²⁺), causing false positives.' },
        ],
      },
    };
  }

  return null;
}
