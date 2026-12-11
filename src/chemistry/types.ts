export type WorkspaceMode = 'organic' | 'salt_sandbox' | 'salt_exam' | 'titration' | 'molecular_xray';

export type ReagentId =
  | 'phenol'
  | 'acetaldehyde'
  | 'acetone'
  | 'chlorobenzene'
  | 'ethanol'
  | 'naoh'
  | 'hcl'
  | 'fecl3'
  | 'tollens'
  | 'bromine'
  | 'fehlings'
  | 'kmno4'
  // Salt Analysis Module reagents
  | 'water'
  | 'dil_h2so4'
  | 'dil_hcl'
  | 'bacl2'
  | 'agno3'
  | 'nh4cl'
  | 'nh4oh'
  | 'h2s'
  | 'nh4_2co3'
  | 'lime_water'
  // Volumetric Titration Module reagents
  | 'mohrs_salt'
  | 'oxalic_acid'
  | 'conc_hno3';

export type SaltId =
  | 'cuso4'
  | 'fecl3_salt'
  | 'caco3'
  | 'pbno3'
  | 'bacl2_salt'
  | 'nh4cl_salt'
  | 'srcl2'
  | 'nacl';

export type ReagentCategory =
  | 'organic'
  | 'reagent'
  | 'salt_reagent'
  | 'titration_reagent'
  | 'solvent';

export interface ReagentSpec {
  id: ReagentId;
  name: string;
  shortLabel: string;
  formula: string;
  category: ReagentCategory;
  labScope: 'organic' | 'salt' | 'titration' | 'both';
  liquidHex: string;
  liquidOpacity: number;
  capHex: string;
  amberGlass: boolean;
  shelfRow: 'top' | 'bottom' | 'bench';
  shelfIndex: number;
  saltShelfIndex?: number;
  summary: string;
  functionalGroup: string;
  polarityHint: string;
}

export interface FlameEmissionSpec {
  cation: string;
  flameName: string;
  hex: string;
  coreHex: string;
  wavelengthNm: number;
  energyEv: number;
  electronTransition: string;
  ncertNote: string;
}

export interface SaltSpec {
  id: SaltId;
  name: string;
  formula: string;
  shortLabel: string;
  cation: string;
  cationLabel: string;
  cationGroup: string;
  anion: string;
  anionLabel: string;
  solidHex: string;
  crystalAppearance: string;
  waterSoluble: boolean;
  osLiquidHex: string;
  osLiquidOpacity: number;
  shelfIndex: number;
  flameEmission: FlameEmissionSpec | null;
  dryTestNote: string;
}

export interface KspAnalysis {
  saltFormula: string;
  ionExpression: string;
  kspValue: number;
  kspDisplay: string;
  qipValue: number;
  qipDisplay: string;
  /** Signed log10(Q_ip / K_sp): positive means Q_ip > K_sp (precipitates) */
  logRatio: number;
  precipitates: boolean;
  dissolvedByComplex?: boolean;
  explanation: string;
}

export interface FlameTestResult {
  id: string;
  timestamp: string;
  saltId: SaltId;
  maskedAsUnknown: boolean;
  dippedInConcHcl: boolean;
  emission: FlameEmissionSpec | null;
  observation: string;
  inference: string;
}

export interface SaltObservationEntry {
  id: string;
  timestamp: string;
  category: 'dry' | 'dissolution' | 'flame' | 'anion' | 'cation' | 'warning';
  experiment: string;
  observation: string;
  inference: string;
}

export interface SaltExamGradeResponse {
  cationCorrect: boolean;
  anionCorrect: boolean;
  overallVerdict: 'PASS' | 'PARTIAL' | 'FAIL';
  scoreOutOf10: number;
  skippedMandatoryReagents: string[];
  proceduralAudit: string;
  conceptualFeedback: string;
}

export type MechanismDiagramId =
  | 'phenol_fecl3'
  | 'phenol_bromine'
  | 'phenol_naoh'
  | 'acetaldehyde_tollens'
  | 'acetone_tollens_no_rxn'
  | 'acetaldehyde_fehlings'
  | 'acetone_fehlings_no_rxn'
  | 'ethanol_kmno4'
  | 'acetaldehyde_kmno4'
  | 'chlorobenzene_naoh_no_rxn'
  | 'phenol_hcl_no_rxn'
  | 'naoh_hcl'
  | 'generic_no_rxn'
  | 'salt_precipitation'
  | 'titration_redox';

export interface MechanismStep {
  stepNumber: number;
  title: string;
  electronMoveSummary: string;
  explanation: string;
  highlightRole: string;
}

export interface ExamNote {
  boardTip: string;
  commonTrap: string;
  vivaQuestions: Array<{
    q: string;
    a: string;
  }>;
}

export interface FirstPrinciplesWhy {
  nucleophile: {
    species: string;
    formula: string;
    reason: string;
  };
  electrophile: {
    species: string;
    formula: string;
    reason: string;
  };
  bondPolarity: string;
  resonanceAndStability: string;
  drivingForce: string;
}

export type MacroscopicEffectType =
  | 'color_change'
  | 'white_precipitate'
  | 'brick_red_precipitate'
  | 'black_precipitate'
  | 'reddish_brown_precipitate'
  | 'effervescence'
  | 'milky_suspension'
  | 'precipitate_dissolved'
  | 'silver_mirror'
  | 'exothermic_clear'
  | 'decolorization'
  | 'no_reaction';

export interface ReactionResult {
  id: string;
  isReaction: boolean;
  requiresHeat: boolean;
  minTempC: number;
  waitingForHeat: boolean;
  ncertName: string;
  shortStatus: string;
  balancedEquation: string;
  macroscopicObservation: string;
  effectType: MacroscopicEffectType;
  resultLiquidHex: string;
  resultLiquidOpacity: number;
  precipitateHex?: string;
  precipitateDensity?: number; // 0..1
  dissolvesPrecipitate?: boolean;
  silverMirrorStrength?: number; // 0..1
  exothermicDeltaC?: number;
  effervescence?: boolean;
  co2Produced?: boolean;
  kspAnalysis?: KspAnalysis;
  commonIonWarning?: string;
  commonIonMissingReagent?: string;
  diagramId: MechanismDiagramId;
  why: FirstPrinciplesWhy;
  steps: MechanismStep[];
  examNote: ExamNote;
}

export interface TestTubeState {
  id: number; // 0..3
  label: string;
  contents: Partial<Record<ReagentId, number>>; // volume in mL
  totalVolumeMl: number; // max 12 mL
  temperatureC: number; // ambient 25 C
  liquidHex: string;
  liquidOpacity: number;
  precipitateHex: string | null;
  precipitateLevel: number; // 0..1 settled visual progress
  silverMirrorLevel: number; // 0..1 inner coating opacity
  swirlEnergy: number; // 0..1 agitation
  isBoiling: boolean;
  activeReaction: ReactionResult | null;
  reactionProgress: number; // 0..1 smooth animation progress
  // Salt Analysis solid & solution fields
  solidSaltId?: SaltId | null;
  solidAmount?: number; // 0..1 visual pile size at tube bottom
  dissolvedSaltId?: SaltId | null;
  dissolveProgress?: number; // 0..1 dissolution into Original Solution (OS)
  reagentOrder?: ReagentId[]; // tracks sequence for Common Ion Effect enforcement
  co2Evolved?: boolean; // tracks active CO2 gas generation for Lime Water test
}

export type BurnerMode = 'off' | 'yellow' | 'blue';

export type CameraPreset = 'bench' | 'closeup' | 'orbit' | 'meniscus';

export type LabMode = 'sandbox' | 'guided';

// --- Volumetric Redox Titration Types ---

export type TitrationPracticalId = 'mohrs_salt' | 'oxalic_acid';

export type TitrationAcidAdded = 'none' | 'dil_h2so4' | 'dil_hcl' | 'conc_hno3';

export type TitrationEndpointStatus =
  | 'preparing'
  | 'titrating'
  | 'near_endpoint'
  | 'endpoint_reached'
  | 'overshot'
  | 'failed_chemical';

export type TitrationFailureCode =
  | 'missing_h2so4'
  | 'wrong_acid_hcl'
  | 'wrong_acid_hno3'
  | 'oxalic_too_cold'
  | 'mohrs_overheated';

export interface TitrationFailureInfo {
  code: TitrationFailureCode;
  title: string;
  shortObservation: string;
  mechanismWhy: string;
  fixItHint: string;
  liquidHex: string;
  precipitateHex?: string;
  gasEvolved?: string;
}

export interface TitrationTrialRecord {
  id: string;
  trialNumber: number;
  initialReadingMl: number;
  finalReadingMl: number;
  volumeUsedMl: number;
  status: 'concordant' | 'endpoint' | 'overshot' | 'invalid';
  note: string;
}

export interface TitrationState {
  practicalId: TitrationPracticalId;
  pipetteVolumeMl: number; // 20.0 mL standard
  analyteMolarity: number; // 0.05 M (M/20)
  trueEquivalenceMl: number; // randomized 16.0 - 24.0 mL
  buretteInitialMl: number; // 0.00 - 50.00
  buretteReadingMl: number; // current upper meniscus reading (0.00 = full 50mL, 50.00 = empty)
  volumeAddedThisTrialMl: number; // buretteReadingMl - buretteInitialMl
  stopcockAngleDeg: number; // 0 (closed), 25 (dropwise), 90 (fast stream)
  flaskHasAnalyte: boolean;
  flaskAnalyteId: TitrationPracticalId | null;
  flaskAcid: TitrationAcidAdded;
  flaskTempC: number;
  flaskVolumeMl: number;
  flaskLiquidHex: string;
  flaskLiquidOpacity: number;
  flaskPrecipitateHex: string | null;
  pinkCloudIntensity: number; // 0..1 localized pink drop cloud that only fades on swirling
  swirlEnergy: number; // 0..1
  endpointStatus: TitrationEndpointStatus;
  activeFailure: TitrationFailureInfo | null;
  errorFlags: string[];
  autocatalystActive: boolean;
  dropCountThisTrial: number;
  pipetteLoadedReagent: TitrationPracticalId | null;
  lastAction: string;
}

export interface TitrationVivaQuestion {
  id: string;
  question: string;
  expectedConcept: string;
  vivaTip: string;
}

export interface TitrationGradeResponse {
  molarityCorrect: boolean;
  strengthCorrect: boolean;
  concordantCorrect: boolean;
  trueMolarity: number;
  trueStrengthGL: number;
  trueEquivalenceMl: number;
  overallVerdict: 'PASS' | 'PARTIAL' | 'FAIL';
  scoreOutOf10: number;
  calculationAudit: string;
  proceduralAudit: string;
  vivaQuestions: TitrationVivaQuestion[];
}

export interface GuidedStep {
  id: string;
  instruction: string;
  hint: string;
  check: (tubes: TestTubeState[], burnerMode: BurnerMode) => boolean;
}

export interface GuidedPractical {
  id: string;
  title: string;
  syllabusTag: string;
  objective: string;
  steps: GuidedStep[];
}
