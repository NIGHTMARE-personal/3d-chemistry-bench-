export type MolecularMechanismId = 'sn2' | 'sn1' | 'phenol_resonance';

export type Sn2SubstrateId = 'methyl' | 'ethyl' | 'tert_butyl';

export type MolecularRenderStyle = 'ball_and_stick' | 'space_filling';

export type AtomElement = 'C' | 'H' | 'O' | 'Br' | 'Cl' | 'N';

export type HybridizationState = 'sp3' | 'sp2' | 'sp' | 's' | 'p';

export type PartialChargeLabel = 'δ+' | 'δ-' | '0' | '+1' | '-1';

export type Vec3Tuple = [number, number, number];

export interface AtomRenderSpec {
  id: string;
  element: AtomElement;
  label: string;
  position: Vec3Tuple;
  cpkColor: string;
  covalentRadius: number;
  vdwRadius: number;
  hybridization: HybridizationState;
  bondAngleDeg: number;
  partialCharge: PartialChargeLabel;
  /** Signed intensity -1 (strongly negative / electron-rich) to +1 (strongly positive / electron-poor) */
  chargeIntensity: number;
  roleNote: string;
  opacity?: number;
  isHotspot?: boolean;
  hotspotColor?: string;
  isStericBlocker?: boolean;
  vdwShellRadius?: number;
}

export interface BondRenderSpec {
  id: string;
  fromId: string;
  toId: string;
  order: 1 | 2 | 1.5 | 'partial';
  opacity: number;
  colorHex?: string;
}

export interface OrbitalRenderSpec {
  id: string;
  center: Vec3Tuple;
  /** Unit axis direction from center toward the fat tip of the teardrop lobe */
  direction: Vec3Tuple;
  scale: number;
  polarity: 'positive_blue' | 'negative_red';
  opacity: number;
  kind: 'p_lobe' | 'sp_lobe' | 'pi_cloud' | 'lone_pair';
  label?: string;
}

export interface AngleArcSpec {
  id: string;
  vertex: Vec3Tuple;
  armA: Vec3Tuple;
  armB: Vec3Tuple;
  angleDeg: number;
  label: string;
  colorHex: string;
  radius: number;
}

export interface VectorArrowSpec {
  id: string;
  from: Vec3Tuple;
  to: Vec3Tuple;
  colorHex: string;
  label: string;
  kind: 'dipole' | 'attack' | 'clash' | 'racemic';
}

export interface EnergyProfileLandmark {
  progress: number; // 0..100
  energy: number; // 0..1 normalized vertical height
  label: string;
  shortLabel: string;
}

export interface MolecularMechanismMeta {
  id: MolecularMechanismId;
  shortName: string;
  title: string;
  equation: string;
  ncertUnit: string;
  axisTitle: string;
  defaultCameraPos: Vec3Tuple;
}

export interface MolecularQueryParams {
  mechanismId: MolecularMechanismId;
  progress: number; // 0..100
  substrateId: Sn2SubstrateId;
  frontsideTest: boolean;
}

export interface MolecularFrameState {
  mechanismId: MolecularMechanismId;
  progress: number;
  substrateId: Sn2SubstrateId;
  frontsideTest: boolean;
  meta: MolecularMechanismMeta;
  atoms: AtomRenderSpec[];
  bonds: BondRenderSpec[];
  orbitals: OrbitalRenderSpec[];
  angleArcs: AngleArcSpec[];
  arrows: VectorArrowSpec[];
  stageTitle: string;
  stageSubtitle: string;
  centralAtomId: string;
  centralHybridization: HybridizationState;
  centralAngleDeg: number;
  geometryName: string;
  energyNormalized: number; // 0..1 at current progress
  energyCurve: Array<{ progress: number; energy: number }>;
  energyLandmarks: EnergyProfileLandmark[];
  stericClashActive: boolean;
  stericWarning: string | null;
  racemicSplitActive: boolean;
  activeHotspotIds: string[];
}

export interface MolecularAngleExplanation {
  headline: string;
  explanation: string;
  orbitalPrinciple: string;
}
