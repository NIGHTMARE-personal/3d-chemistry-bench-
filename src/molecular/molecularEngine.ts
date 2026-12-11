import {
  AngleArcSpec,
  AtomElement,
  AtomRenderSpec,
  BondRenderSpec,
  EnergyProfileLandmark,
  HybridizationState,
  MolecularFrameState,
  MolecularMechanismId,
  MolecularMechanismMeta,
  MolecularQueryParams,
  OrbitalRenderSpec,
  Sn2SubstrateId,
  Vec3Tuple,
  VectorArrowSpec,
} from './types';

export const CPK_ELEMENT_STYLES: Record<
  AtomElement,
  { color: string; covalentRadius: number; vdwRadius: number; name: string }
> = {
  C: { color: '#3b4252', covalentRadius: 0.42, vdwRadius: 1.08, name: 'Carbon' },
  H: { color: '#e2e8f0', covalentRadius: 0.25, vdwRadius: 0.72, name: 'Hydrogen' },
  O: { color: '#ef4444', covalentRadius: 0.37, vdwRadius: 0.96, name: 'Oxygen' },
  Br: { color: '#a84725', covalentRadius: 0.52, vdwRadius: 1.24, name: 'Bromine' },
  Cl: { color: '#22c55e', covalentRadius: 0.46, vdwRadius: 1.14, name: 'Chlorine' },
  N: { color: '#3b82f6', covalentRadius: 0.39, vdwRadius: 1.02, name: 'Nitrogen' },
};

export const MECHANISM_METADATA: Record<MolecularMechanismId, MolecularMechanismMeta> = {
  sn2: {
    id: 'sn2',
    shortName: 'SN2 Backside',
    title: 'SN2 Backside Attack & Walden Inversion',
    equation: 'CH₃Br + OH⁻ → [HO···CH₃···Br]‡ → CH₃OH + Br⁻',
    ncertUnit: 'NCERT Class 12 · Haloalkanes',
    axisTitle: 'Reaction Coordinate (Concerted 1-Step)',
    defaultCameraPos: [0.4, 2.35, 7.2],
  },
  sn1: {
    id: 'sn1',
    shortName: 'SN1 Carbocation',
    title: 'SN1 Planar Carbocation & Racemization',
    equation: '(CH₃)₃C-Br → (CH₃)₃C⁺ (sp²) + Br⁻ → (±)-(CH₃)₃C-OH',
    ncertUnit: 'NCERT Class 12 · Haloalkanes',
    axisTitle: 'Reaction Coordinate (2-Step via 3° Carbocation)',
    defaultCameraPos: [0.6, 2.55, 7.6],
  },
  phenol_resonance: {
    id: 'phenol_resonance',
    shortName: 'Phenol Resonance',
    title: 'Phenol +R Delocalization & 2,4,6-Activation',
    equation: 'C₆H₅-OH ⇄ o/p-Carbanion Hybrid + 3 Br₂(aq) → 2,4,6-Tribromophenol',
    ncertUnit: 'NCERT Class 12 · Phenols',
    axisTitle: 'π-Electron Delocalization Coordinate',
    defaultCameraPos: [0.0, 1.35, 7.0],
  },
};

export const SN2_SUBSTRATE_INFO: Record<
  Sn2SubstrateId,
  {
    label: string;
    shortLabel: string;
    formula: string;
    methylCount: number;
    activationBarrierBump: number;
    relativeRate: string;
  }
> = {
  methyl: {
    label: 'Methyl (1°)',
    shortLabel: 'Methyl',
    formula: 'CH₃Br',
    methylCount: 0,
    activationBarrierBump: 0,
    relativeRate: '30× (Fastest)',
  },
  ethyl: {
    label: 'Ethyl (1°)',
    shortLabel: 'Ethyl',
    formula: 'CH₃CH₂Br',
    methylCount: 1,
    activationBarrierBump: 0.12,
    relativeRate: '1× (Moderate)',
  },
  tert_butyl: {
    label: 'Tert-Butyl (3°)',
    shortLabel: 'Tert-Butyl 3°',
    formula: '(CH₃)₃CBr',
    methylCount: 3,
    activationBarrierBump: 0.34,
    relativeRate: '< 0.001× (Sterically Blocked)',
  },
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gaussian(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d);
}

function normalizeVec(v: Vec3Tuple): Vec3Tuple {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function addVec(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scaleVec(v: Vec3Tuple, s: number): Vec3Tuple {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function subVec(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function crossVec(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Computes the exact angle in degrees between two vectors radiating from vertex.
 */
export function computeBondAngleDeg(
  vertex: Vec3Tuple,
  a: Vec3Tuple,
  b: Vec3Tuple,
): number {
  const va = normalizeVec(subVec(a, vertex));
  const vb = normalizeVec(subVec(b, vertex));
  const dot = clamp(va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2], -1, 1);
  return Number(((Math.acos(dot) * 180) / Math.PI).toFixed(1));
}

function makeAtom(
  partial: Omit<AtomRenderSpec, 'cpkColor' | 'covalentRadius' | 'vdwRadius'>,
): AtomRenderSpec {
  const style = CPK_ELEMENT_STYLES[partial.element];
  return {
    ...partial,
    cpkColor: style.color,
    covalentRadius: style.covalentRadius,
    vdwRadius: style.vdwRadius,
  };
}

/**
 * Adds a procedural methyl (-CH3) substituent radiating from `origin` along `axisUnit`
 * with three tetrahedral C-H hydrogens around the methyl carbon.
 */
function appendMethylGroup(
  atoms: AtomRenderSpec[],
  bonds: BondRenderSpec[],
  prefix: string,
  centralId: string,
  origin: Vec3Tuple,
  axisUnit: Vec3Tuple,
  bondLen: number,
  options: {
    showStericShell: boolean;
    stericRoleNote: string;
    phaseOffsetRad?: number;
  },
): Vec3Tuple {
  const cPos = addVec(origin, scaleVec(axisUnit, bondLen));
  const cId = `${prefix}_C`;

  atoms.push(
    makeAtom({
      id: cId,
      element: 'C',
      label: `Methyl Carbon (${prefix.toUpperCase()})`,
      position: cPos,
      hybridization: 'sp3',
      bondAngleDeg: 109.5,
      partialCharge: '0',
      chargeIntensity: 0,
      roleNote: options.stericRoleNote,
      isStericBlocker: options.showStericShell,
      vdwShellRadius: options.showStericShell ? 1.48 : undefined,
    }),
  );

  bonds.push({
    id: `bond_${centralId}_${cId}`,
    fromId: centralId,
    toId: cId,
    order: 1,
    opacity: 1,
  });

  // Build orthonormal basis (u, v) perpendicular to axisUnit
  const ref: Vec3Tuple = Math.abs(axisUnit[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
  const u = normalizeVec(crossVec(axisUnit, ref));
  const v = normalizeVec(crossVec(axisUnit, u));

  const chLen = 0.86;
  const forwardComp = chLen * 0.34;
  const radialComp = chLen * 0.94;
  const phase = options.phaseOffsetRad ?? 0.35;

  for (let i = 0; i < 3; i++) {
    const theta = phase + (i * Math.PI * 2) / 3;
    const hOffset = addVec(
      scaleVec(axisUnit, forwardComp),
      addVec(
        scaleVec(u, Math.cos(theta) * radialComp),
        scaleVec(v, Math.sin(theta) * radialComp),
      ),
    );
    const hPos = addVec(cPos, hOffset);
    const hId = `${prefix}_H${i + 1}`;
    atoms.push(
      makeAtom({
        id: hId,
        element: 'H',
        label: `Methyl H (${prefix.toUpperCase()})`,
        position: hPos,
        hybridization: 's',
        bondAngleDeg: 109.5,
        partialCharge: '0',
        chargeIntensity: 0,
        roleNote: 'C–H σ bond of methyl substituent contributing steric bulk & hyperconjugation.',
      }),
    );
    bonds.push({
      id: `bond_${cId}_${hId}`,
      fromId: cId,
      toId: hId,
      order: 1,
      opacity: 1,
    });
  }

  return cPos;
}

/**
 * Evaluates normalized Potential Energy (0..1) for any mechanism & progress value.
 */
export function evaluateEnergyAt(
  mechanismId: MolecularMechanismId,
  progress: number,
  substrateId: Sn2SubstrateId,
  frontsideTest: boolean,
): number {
  const p = clamp(progress, 0, 100);

  if (mechanismId === 'sn2') {
    const baseSlope = lerp(0.32, 0.16, smoothstep(0, 100, p));
    const subBump = SN2_SUBSTRATE_INFO[substrateId].activationBarrierBump;
    const frontBump = frontsideTest ? 0.36 : 0;
    const peakHeight = clamp(0.42 + subBump + frontBump, 0.35, 0.78);
    return clamp(baseSlope + peakHeight * gaussian(p, 50, 16.5), 0.08, 0.96);
  }

  if (mechanismId === 'sn1') {
    // Classic 2-step SN1 curve: tall RDS peak (TS1 ~32%), Carbocation valley (~52%), lower TS2 (~76%), exothermic product
    const baseline = lerp(0.36, 0.16, smoothstep(0, 100, p));
    const ts1 = 0.56 * gaussian(p, 31, 11.5);
    const carbocationShelf = 0.24 * gaussian(p, 52, 13.5);
    const ts2 = 0.34 * gaussian(p, 76, 10.5);
    // Subtract gentle dip right at the carbocation intermediate valley (52%)
    const valleyCarve = -0.10 * gaussian(p, 52, 6.2);
    return clamp(baseline + ts1 + carbocationShelf + ts2 + valleyCarve, 0.1, 0.95);
  }

  // Phenol resonance: delocalization lowers energy smoothly toward the stabilized resonance hybrid
  const resonanceDrop = 0.44 * smoothstep(5, 92, p);
  const orthoPulse = 0.05 * gaussian(p, 35, 10) + 0.04 * gaussian(p, 62, 10);
  return clamp(0.72 - resonanceDrop + orthoPulse, 0.18, 0.85);
}

function sampleEnergyCurve(
  mechanismId: MolecularMechanismId,
  substrateId: Sn2SubstrateId,
  frontsideTest: boolean,
): Array<{ progress: number; energy: number }> {
  const pts: Array<{ progress: number; energy: number }> = [];
  for (let p = 0; p <= 100; p += 2) {
    pts.push({
      progress: p,
      energy: Number(evaluateEnergyAt(mechanismId, p, substrateId, frontsideTest).toFixed(3)),
    });
  }
  return pts;
}

function buildSn2Frame(params: MolecularQueryParams): MolecularFrameState {
  const p = clamp(params.progress, 0, 100);
  const t = p / 100;
  const sub = SN2_SUBSTRATE_INFO[params.substrateId];
  const isBlockedSterically = params.substrateId === 'tert_butyl';
  const isFrontside = params.frontsideTest;

  // Umbrella inversion parameter: -0.3338 (tetrahedral 109.5° pointing -X) -> 0 (flat 120° at 50%) -> +0.3338 (inverted 109.5° pointing +X)
  // If frontside attack or tert-butyl steric block is active, the umbrella resists inversion near TS
  const rawCos = lerp(-1 / 3, 1 / 3, smoothstep(0.08, 0.92, t));
  const cosAlpha = isFrontside
    ? lerp(-1 / 3, -0.18, gaussian(p, 50, 22))
    : isBlockedSterically
      ? lerp(-1 / 3, -0.08, smoothstep(0.12, 0.72, t))
      : rawCos;
  const sinAlpha = Math.sqrt(Math.max(0.001, 1 - cosAlpha * cosAlpha));

  const centralPos: Vec3Tuple = [0, 0, 0];

  // Leaving Br position (+X)
  const brX = isFrontside
    ? lerp(1.74, 1.88, gaussian(p, 50, 22))
    : isBlockedSterically
      ? lerp(1.74, 1.98, smoothstep(0.2, 0.8, t))
      : lerp(1.74, 3.65, smoothstep(0.24, 0.96, t));
  const brPos: Vec3Tuple = [brX, 0, 0];

  // Attacking OH- position
  let oPos: Vec3Tuple;
  let hNucPos: Vec3Tuple;
  if (isFrontside) {
    // Frontside attempt approaches the Br(δ-) side at ~42° above +X, causing severe electrostatic/steric clash
    const approach = gaussian(p, 50, 28);
    oPos = [lerp(3.15, 1.68, approach), lerp(2.05, 0.98, approach), 0.32];
    hNucPos = [oPos[0] + 0.56, oPos[1] + 0.54, oPos[2] + 0.14];
  } else {
    const oX = isBlockedSterically
      ? lerp(-3.65, -2.55, smoothstep(0.04, 0.55, t)) // physically halted by bulky tert-butyl VdW barrier
      : lerp(-3.65, -1.48, smoothstep(0.04, 0.82, t));
    oPos = [oX, 0, 0];
    hNucPos = [oX - 0.52, 0.68, 0.18];
  }

  // Substituent directions at 120° azimuths around the X axis
  const azimuths = [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3];
  const rDirs: Vec3Tuple[] = azimuths.map((phi) => [
    cosAlpha,
    sinAlpha * Math.sin(phi),
    sinAlpha * Math.cos(phi),
  ]);

  const atoms: AtomRenderSpec[] = [];
  const bonds: BondRenderSpec[] = [];
  const orbitals: OrbitalRenderSpec[] = [];
  const arrows: VectorArrowSpec[] = [];

  // Hybridization & angle readouts on central Carbon
  const tsCloseness = gaussian(p, 50, 14);
  const centralHybridization: HybridizationState =
    !isFrontside && !isBlockedSterically && p >= 38 && p <= 62 ? 'sp2' : 'sp3';

  const r1PosPreview = scaleVec(rDirs[0], 1.15);
  const r2PosPreview = scaleVec(rDirs[1], 1.15);
  const liveAngleDeg = computeBondAngleDeg(centralPos, r1PosPreview, r2PosPreview);

  atoms.push(
    makeAtom({
      id: 'C1',
      element: 'C',
      label: 'Electrophilic α-Carbon (C1)',
      position: centralPos,
      hybridization: centralHybridization,
      bondAngleDeg: liveAngleDeg,
      partialCharge: 'δ+',
      chargeIntensity: 0.75,
      roleNote:
        centralHybridization === 'sp2'
          ? 'Pentacoordinate trigonal bipyramidal transition state: three equatorial sp² bonds at 120° and a perpendicular p-orbital overlapping both OH⁻ and Br⁻.'
          : 'Electrophilic sp³ carbon polarized δ+ by the electronegative C–Br dipole; accepts backside attack into its σ* antibonding orbital.',
    }),
  );

  // Add the 3 substituents (H or CH3 depending on substrateId)
  const substituentAnchorPositions: Vec3Tuple[] = [];
  for (let i = 0; i < 3; i++) {
    const isMethyl = i < sub.methylCount;
    if (isMethyl) {
      const mPos = appendMethylGroup(atoms, bonds, `me${i + 1}`, 'C1', centralPos, rDirs[i], 1.38, {
        showStericShell: true,
        stericRoleNote:
          params.substrateId === 'tert_butyl'
            ? 'Bulky α-methyl group whose Van der Waals electron cloud physically blocks the 180° backside SN2 trajectory.'
            : 'Single α-methyl substituent adding moderate steric crowding compared to CH₃Br.',
        phaseOffsetRad: 0.4 + i * 0.6,
      });
      substituentAnchorPositions.push(mPos);
    } else {
      const hPos = scaleVec(rDirs[i], 1.12);
      const hId = `H${i + 1}`;
      atoms.push(
        makeAtom({
          id: hId,
          element: 'H',
          label: `Hydrogen (H${i + 1})`,
          position: hPos,
          hybridization: 's',
          bondAngleDeg: liveAngleDeg,
          partialCharge: '0',
          chargeIntensity: 0,
          roleNote:
            'Small hydrogen atom offering minimal steric hindrance; flips inside-out (Walden inversion) as OH⁻ forms the C–O bond.',
        }),
      );
      bonds.push({
        id: `bond_C1_${hId}`,
        fromId: 'C1',
        toId: hId,
        order: 1,
        opacity: 1,
      });
      substituentAnchorPositions.push(hPos);
    }
  }

  // Leaving Bromine atom
  atoms.push(
    makeAtom({
      id: 'Br1',
      element: 'Br',
      label: p > 72 && !isFrontside && !isBlockedSterically ? 'Bromide Ion (Br⁻)' : 'Bromine Leaving Group (Br)',
      position: brPos,
      hybridization: 'sp3',
      bondAngleDeg: 180,
      partialCharge: p > 72 && !isFrontside && !isBlockedSterically ? '-1' : 'δ-',
      chargeIntensity: -0.82,
      roleNote:
        'Polarizable leaving group carrying δ⁻ density; departs smoothly with the C–Br bonding electron pair as Br⁻.',
    }),
  );

  // Incoming Hydroxide Nucleophile (O + H)
  atoms.push(
    makeAtom({
      id: 'O_nuc',
      element: 'O',
      label: p > 72 && !isFrontside && !isBlockedSterically ? 'Hydroxyl Oxygen (–OH)' : 'Nucleophile Oxygen (OH⁻)',
      position: oPos,
      hybridization: 'sp3',
      bondAngleDeg: 104.5,
      partialCharge: p < 68 || isFrontside || isBlockedSterically ? 'δ-' : 'δ-',
      chargeIntensity: -0.92,
      roleNote: isFrontside
        ? 'Frontside approach clashes directly with the electron-rich Br(δ⁻) lone pairs and the filled C–Br σ bonding orbital.'
        : 'Strong nucleophile (OH⁻) donating its lone pair at 180° directly into the backside σ* antibonding lobe of C–Br.',
    }),
  );

  atoms.push(
    makeAtom({
      id: 'H_nuc',
      element: 'H',
      label: 'Hydroxyl Hydrogen',
      position: hNucPos,
      hybridization: 's',
      bondAngleDeg: 104.5,
      partialCharge: 'δ+',
      chargeIntensity: 0.3,
      roleNote: 'Hydroxyl proton bonded to the nucleophilic oxygen.',
    }),
  );

  bonds.push({
    id: 'bond_O_H_nuc',
    fromId: 'O_nuc',
    toId: 'H_nuc',
    order: 1,
    opacity: 1,
  });

  // Dynamic C-Br bond (solid -> dashed partial -> broken)
  if (isFrontside || isBlockedSterically) {
    bonds.push({
      id: 'bond_C1_Br1',
      fromId: 'C1',
      toId: 'Br1',
      order: 1,
      opacity: 1,
    });
  } else if (p < 32) {
    bonds.push({
      id: 'bond_C1_Br1',
      fromId: 'C1',
      toId: 'Br1',
      order: 1,
      opacity: 1,
    });
  } else if (p <= 76) {
    bonds.push({
      id: 'bond_C1_Br1',
      fromId: 'C1',
      toId: 'Br1',
      order: 'partial',
      opacity: clamp(1 - (p - 32) / 52, 0.25, 0.95),
      colorHex: '#f59e0b',
    });
  }

  // Dynamic O-C bond (none -> dashed partial -> solid)
  if (!isFrontside && !isBlockedSterically) {
    if (p >= 22 && p <= 70) {
      bonds.push({
        id: 'bond_O_C1',
        fromId: 'O_nuc',
        toId: 'C1',
        order: 'partial',
        opacity: clamp((p - 20) / 35, 0.28, 0.95),
        colorHex: '#38bdf8',
      });
    } else if (p > 70) {
      bonds.push({
        id: 'bond_O_C1',
        fromId: 'O_nuc',
        toId: 'C1',
        order: 1,
        opacity: 1,
      });
    }
  }

  // Procedural Orbital Lobes
  if (!isFrontside && !isBlockedSterically) {
    // Central p-orbital dumbbell peaking at TS (50%)
    const pOpacity = clamp(0.22 + 0.62 * tsCloseness, 0.2, 0.85);
    orbitals.push({
      id: 'orb_sn2_p_left',
      center: centralPos,
      direction: [-1, 0, 0],
      scale: lerp(0.95, 1.38, tsCloseness),
      polarity: 'positive_blue',
      opacity: p < 80 ? pOpacity : lerp(pOpacity, 0.12, (p - 80) / 20),
      kind: p >= 35 && p <= 65 ? 'p_lobe' : 'sp_lobe',
      label: 'σ* / p-orbital (δ+)',
    });
    orbitals.push({
      id: 'orb_sn2_p_right',
      center: centralPos,
      direction: [1, 0, 0],
      scale: lerp(0.65, 1.32, tsCloseness),
      polarity: 'negative_red',
      opacity: p >= 28 && p <= 74 ? 0.65 * tsCloseness + 0.15 : 0.14,
      kind: 'p_lobe',
      label: 'Leaving lobe (δ-)',
    });
    // Nucleophile lone-pair red lobe aimed along +X
    if (p < 76) {
      orbitals.push({
        id: 'orb_oh_lonepair',
        center: oPos,
        direction: [1, 0, 0],
        scale: 0.92,
        polarity: 'negative_red',
        opacity: lerp(0.68, 0.22, smoothstep(45, 76, p)),
        kind: 'lone_pair',
        label: 'OH⁻ Lone Pair',
      });
    }
  } else {
    // Repulsion orbitals on Br and O_nuc when frontside or sterically blocked
    orbitals.push({
      id: 'orb_br_repel',
      center: brPos,
      direction: normalizeVec(subVec(oPos, brPos)),
      scale: 1.15,
      polarity: 'negative_red',
      opacity: 0.72,
      kind: 'lone_pair',
    });
    orbitals.push({
      id: 'orb_oh_repel',
      center: oPos,
      direction: normalizeVec(subVec(centralPos, oPos)),
      scale: 1.05,
      polarity: 'negative_red',
      opacity: 0.74,
      kind: 'lone_pair',
    });
    orbitals.push({
      id: 'orb_c_sigma_star',
      center: centralPos,
      direction: [-1, 0, 0],
      scale: 1.02,
      polarity: 'positive_blue',
      opacity: 0.48,
      kind: 'sp_lobe',
    });
  }

  // Dipole & Attack / Clash Vectors
  if (p < 42 || isFrontside || isBlockedSterically) {
    arrows.push({
      id: 'arrow_c_br_dipole',
      from: [0.22, -0.78, 0],
      to: [Math.min(1.62, brX - 0.12), -0.78, 0],
      colorHex: '#f59e0b',
      label: 'C(δ+) → Br(δ-) Dipole',
      kind: 'dipole',
    });
  }

  if (isFrontside) {
    arrows.push({
      id: 'arrow_frontside_clash',
      from: [oPos[0] - 0.12, oPos[1] - 0.2, oPos[2]],
      to: [brPos[0] + 0.05, brPos[1] + 0.35, brPos[2]],
      colorHex: '#ef4444',
      label: 'FRONTSIDE REPULSION (δ- vs δ-)',
      kind: 'clash',
    });
  } else if (isBlockedSterically) {
    arrows.push({
      id: 'arrow_steric_clash',
      from: [oPos[0] + 0.35, 0.35, 0],
      to: [-1.18, 0.35, 0],
      colorHex: '#ef4444',
      label: '180° BACKSIDE STERIC BLOCK',
      kind: 'clash',
    });
  } else if (p < 66) {
    arrows.push({
      id: 'arrow_sn2_backside',
      from: [oPos[0] + 0.45, 0.52, 0],
      to: [-0.45, 0.52, 0],
      colorHex: '#38bdf8',
      label: '180° Backside Attack (σ*)',
      kind: 'attack',
    });
  }

  // Live 3D Angle Arcs (R1-C1-R2)
  const angleArcs: AngleArcSpec[] = [
    {
      id: 'arc_r1_c_r2',
      vertex: centralPos,
      armA: substituentAnchorPositions[0],
      armB: substituentAnchorPositions[1],
      angleDeg: liveAngleDeg,
      label: `${liveAngleDeg.toFixed(1)}°`,
      colorHex: centralHybridization === 'sp2' ? '#38bdf8' : '#fbbf24',
      radius: 0.72,
    },
  ];

  if (!isFrontside && !isBlockedSterically && p >= 25 && p <= 75) {
    angleArcs.push({
      id: 'arc_o_c_br',
      vertex: centralPos,
      armA: [-1.4, 0, 0],
      armB: [1.4, 0, 0],
      angleDeg: 180.0,
      label: '180°',
      colorHex: '#34d399',
      radius: 0.96,
    });
  }

  const stericClashActive = isFrontside || isBlockedSterically;
  const stericWarning = isFrontside
    ? 'Frontside Attack Blocked: Electron-rich OH⁻ is electrostatically repelled by Br(δ⁻) and cannot access the backside C–Br σ* antibonding lobe.'
    : isBlockedSterically
      ? 'Steric Hindrance Block (3° Tert-Butyl): Three bulky –CH₃ Van der Waals spheres seal the 180° backside path — SN2 activation barrier skyrockets (favors SN1 instead).'
      : null;

  let stageTitle = 'Tetrahedral Substrate (sp³ · 109.5°)';
  let stageSubtitle = `Polarized ${sub.formula} awaits nucleophilic attack opposite the C–Br dipole.`;
  let geometryName = 'Tetrahedral';

  if (isFrontside) {
    stageTitle = 'Frontside Clash — Electrostatic Repulsion';
    stageSubtitle = 'OH⁻ collides with the δ⁻ Bromine cloud; SN2 strictly requires 180° backside approach.';
    geometryName = 'Distorted Tetrahedral (Blocked)';
  } else if (isBlockedSterically) {
    stageTitle = 'Backside Sterically Shielded (3° Substrate)';
    stageSubtitle = 'Bulky methyl Van der Waals spheres physically obstruct the 180° σ* attack corridor.';
    geometryName = 'Crowded Tetrahedral (3°)';
  } else if (p < 32) {
    stageTitle = '0% Reactant State — Polarized Tetrahedral (sp³)';
    stageSubtitle = `C–Br bond is polarized C(δ+)–Br(δ-); OH⁻ aligns strictly 180° behind C1.`;
    geometryName = 'Tetrahedral';
  } else if (p <= 68) {
    stageTitle = '50% Transition State — Pentacoordinate Trigonal Bipyramidal';
    stageSubtitle = 'Carbon flattens to 120° equatorial plane with simultaneous partial O···C···Br bonds.';
    geometryName = 'Trigonal Bipyramidal (TS‡)';
  } else {
    stageTitle = '100% Walden Inversion — Inverted Tetrahedral (sp³)';
    stageSubtitle = 'Br⁻ departs completely while the three C–H/R bonds flip inside-out like an umbrella.';
    geometryName = 'Inverted Tetrahedral';
  }

  const energyCurve = sampleEnergyCurve('sn2', params.substrateId, params.frontsideTest);
  const energyNormalized = evaluateEnergyAt('sn2', p, params.substrateId, params.frontsideTest);
  const peakE = evaluateEnergyAt('sn2', 50, params.substrateId, params.frontsideTest);
  const energyLandmarks: EnergyProfileLandmark[] = [
    { progress: 0, energy: energyCurve[0].energy, label: 'Reactants', shortLabel: 'R' },
    {
      progress: 50,
      energy: peakE,
      label: stericClashActive ? 'Blocked TS‡ (High Ea)' : 'Pentacoordinate TS‡',
      shortLabel: 'TS‡',
    },
    {
      progress: 100,
      energy: energyCurve[energyCurve.length - 1].energy,
      label: 'Inverted Product',
      shortLabel: 'P',
    },
  ];

  return {
    mechanismId: 'sn2',
    progress: p,
    substrateId: params.substrateId,
    frontsideTest: params.frontsideTest,
    meta: MECHANISM_METADATA.sn2,
    atoms,
    bonds,
    orbitals,
    angleArcs,
    arrows,
    stageTitle,
    stageSubtitle,
    centralAtomId: 'C1',
    centralHybridization,
    centralAngleDeg: liveAngleDeg,
    geometryName,
    energyNormalized,
    energyCurve,
    energyLandmarks,
    stericClashActive,
    stericWarning,
    racemicSplitActive: false,
    activeHotspotIds: [],
  };
}

function buildSn1Frame(params: MolecularQueryParams): MolecularFrameState {
  const p = clamp(params.progress, 0, 100);
  const centralPos: Vec3Tuple = [0, 0, 0];

  // Step 1 (0..45%): C-Br stretches & cleaves, central carbon flattens from -0.3338 (sp3 109.5°) to 0.0 (planar sp2 120°)
  // Step 2 (62..100%): Carbocation stays planar during dual 50/50 approach, then slightly puckers on final capture
  const flattenT = smoothstep(4, 46, p);
  const captureT = smoothstep(66, 98, p);
  const cosAlpha = lerp(-0.3338, 0.0, flattenT) + lerp(0.0, 0.24, captureT);
  const sinAlpha = Math.sqrt(Math.max(0.001, 1 - cosAlpha * cosAlpha));

  const azimuths = [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3];
  const rDirs: Vec3Tuple[] = azimuths.map((phi) => [
    cosAlpha,
    sinAlpha * Math.sin(phi),
    sinAlpha * Math.cos(phi),
  ]);

  const atoms: AtomRenderSpec[] = [];
  const bonds: BondRenderSpec[] = [];
  const orbitals: OrbitalRenderSpec[] = [];
  const arrows: VectorArrowSpec[] = [];

  const isPlanarIntermediate = p >= 40 && p <= 68;
  const centralHybridization: HybridizationState = isPlanarIntermediate ? 'sp2' : 'sp3';
  const liveAngleDeg = computeBondAngleDeg(
    centralPos,
    scaleVec(rDirs[0], 1.38),
    scaleVec(rDirs[1], 1.38),
  );

  atoms.push(
    makeAtom({
      id: 'C1',
      element: 'C',
      label: isPlanarIntermediate ? '3° Carbocation Center (C⁺ · sp²)' : 'Tertiary Carbon (C1)',
      position: centralPos,
      hybridization: centralHybridization,
      bondAngleDeg: liveAngleDeg,
      partialCharge: isPlanarIntermediate ? '+1' : 'δ+',
      chargeIntensity: isPlanarIntermediate ? 1.0 : 0.65,
      roleNote: isPlanarIntermediate
        ? 'Trigonal planar sp² 3° carbocation (120°) stabilized by 9 α-C–H hyperconjugation bonds; empty perpendicular p-orbital is equally open from both faces.'
        : p < 40
          ? 'Rate-determining C–Br heterolysis stretches and breaks without OH⁻ assistance (Rate = k[RX]).'
          : 'Re-hybridizes back toward sp³ as OH⁻ captures either lobe equally (50% retention + 50% inversion = Racemic mixture).',
    }),
  );

  // Three bulky methyl groups
  const methylPositions: Vec3Tuple[] = [];
  for (let i = 0; i < 3; i++) {
    const mPos = appendMethylGroup(atoms, bonds, `me${i + 1}`, 'C1', centralPos, rDirs[i], 1.38, {
      showStericShell: p < 38,
      stericRoleNote:
        'Electron-donating –CH₃ group (+I effect and 3 α-C–H hyperconjugation bonds) stabilizing the 3° carbocation.',
      phaseOffsetRad: 0.3 + i * 0.55,
    });
    methylPositions.push(mPos);
  }

  // Leaving Bromine departing along +X during Step 1 (0..45%)
  const brX = lerp(1.76, 4.15, smoothstep(4, 48, p));
  const brPos: Vec3Tuple = [brX, p > 45 ? lerp(0, -0.55, smoothstep(45, 90, p)) : 0, 0];
  atoms.push(
    makeAtom({
      id: 'Br1',
      element: 'Br',
      label: p > 38 ? 'Departed Bromide Ion (Br⁻)' : 'Leaving Group (Br)',
      position: brPos,
      hybridization: 'sp3',
      bondAngleDeg: 180,
      partialCharge: p > 38 ? '-1' : 'δ-',
      chargeIntensity: -0.88,
      opacity: p > 72 ? lerp(1, 0.35, (p - 72) / 28) : 1,
      roleNote:
        'Heterolytic cleavage of C–Br is the slow rate-determining step (RDS), forming a solvated Br⁻ ion.',
    }),
  );

  if (p < 22) {
    bonds.push({
      id: 'bond_C1_Br1',
      fromId: 'C1',
      toId: 'Br1',
      order: 1,
      opacity: 1,
    });
  } else if (p <= 44) {
    bonds.push({
      id: 'bond_C1_Br1',
      fromId: 'C1',
      toId: 'Br1',
      order: 'partial',
      opacity: clamp(1 - (p - 22) / 24, 0.2, 0.95),
      colorHex: '#f59e0b',
    });
  }

  // Dual Racemization Nucleophiles (50% Backside -X, 50% Frontside +X) emerging from 58% -> 100%
  const racemicSplitActive = p >= 56;
  if (racemicSplitActive) {
    const capture = smoothstep(58, 96, p);
    const backOX = lerp(-3.35, -1.52, capture);
    const frontOX = lerp(3.35, 1.56, capture);

    // Backside (50% Inversion) OH-
    atoms.push(
      makeAtom({
        id: 'O_back',
        element: 'O',
        label: 'OH⁻ Backside Path (50% Inversion)',
        position: [backOX, 0.08, 0],
        hybridization: 'sp3',
        bondAngleDeg: 104.5,
        partialCharge: 'δ-',
        chargeIntensity: -0.9,
        roleNote: 'Attack from the rear p-orbital lobe yields 50% inverted enantiomer.',
      }),
    );
    atoms.push(
      makeAtom({
        id: 'H_back',
        element: 'H',
        label: 'Backside Hydroxyl H',
        position: [backOX - 0.52, 0.68, 0.16],
        hybridization: 's',
        bondAngleDeg: 104.5,
        partialCharge: 'δ+',
        chargeIntensity: 0.25,
        roleNote: 'Proton of the backside-attacking hydroxide ion.',
      }),
    );
    bonds.push({
      id: 'bond_O_H_back',
      fromId: 'O_back',
      toId: 'H_back',
      order: 1,
      opacity: 1,
    });

    // Frontside (50% Retention) Ghost OH-
    atoms.push(
      makeAtom({
        id: 'O_front',
        element: 'O',
        label: 'OH⁻ Frontside Path (50% Retention)',
        position: [frontOX, 0.28, 0.12],
        hybridization: 'sp3',
        bondAngleDeg: 104.5,
        partialCharge: 'δ-',
        chargeIntensity: -0.9,
        opacity: 0.68,
        roleNote:
          'Equal-probability attack from the front p-orbital lobe yields 50% retention — producing a (±) racemic mixture.',
      }),
    );
    atoms.push(
      makeAtom({
        id: 'H_front',
        element: 'H',
        label: 'Frontside Hydroxyl H',
        position: [frontOX + 0.52, 0.84, 0.22],
        hybridization: 's',
        bondAngleDeg: 104.5,
        partialCharge: 'δ+',
        chargeIntensity: 0.25,
        opacity: 0.68,
        roleNote: 'Proton of the frontside-attacking hydroxide ion (50% racemic path).',
      }),
    );
    bonds.push({
      id: 'bond_O_H_front',
      fromId: 'O_front',
      toId: 'H_front',
      order: 1,
      opacity: 0.68,
    });

    if (p >= 66 && p < 88) {
      bonds.push({
        id: 'bond_O_back_C1',
        fromId: 'O_back',
        toId: 'C1',
        order: 'partial',
        opacity: 0.8,
        colorHex: '#38bdf8',
      });
      bonds.push({
        id: 'bond_O_front_C1',
        fromId: 'O_front',
        toId: 'C1',
        order: 'partial',
        opacity: 0.55,
        colorHex: '#a855f7',
      });
    } else if (p >= 88) {
      bonds.push({
        id: 'bond_O_back_C1',
        fromId: 'O_back',
        toId: 'C1',
        order: 1,
        opacity: 1,
      });
      bonds.push({
        id: 'bond_O_front_C1',
        fromId: 'O_front',
        toId: 'C1',
        order: 'partial',
        opacity: 0.45,
        colorHex: '#a855f7',
      });
    }

    // Dual Racemic Attack Arrows (50% Backside + 50% Frontside)
    arrows.push({
      id: 'arrow_sn1_back',
      from: [Math.min(-2.1, backOX + 0.28), 0.72, 0],
      to: [-0.55, 0.42, 0],
      colorHex: '#38bdf8',
      label: '50% Backside Attack (Inversion)',
      kind: 'racemic',
    });
    arrows.push({
      id: 'arrow_sn1_front',
      from: [Math.max(2.1, frontOX - 0.28), 0.78, 0.08],
      to: [0.55, 0.46, 0.04],
      colorHex: '#c084fc',
      label: '50% Frontside Attack (Retention)',
      kind: 'racemic',
    });
  } else if (p < 42) {
    arrows.push({
      id: 'arrow_sn1_cleave',
      from: [0.32, -0.78, 0],
      to: [Math.min(2.35, brX - 0.12), -0.78, 0],
      colorHex: '#f59e0b',
      label: 'Slow RDS: C–Br Heterolysis',
      kind: 'dipole',
    });
  }

  // Glowing Empty Perpendicular p-Orbital (Blue) on the planar sp2 carbocation!
  const emptyPStrength =
    p < 25
      ? 0.08
      : p <= 55
        ? smoothstep(24, 48, p)
        : lerp(1.0, 0.22, smoothstep(64, 96, p));

  if (emptyPStrength > 0.12) {
    orbitals.push({
      id: 'orb_sn1_empty_p_pos',
      center: centralPos,
      direction: [1, 0, 0],
      scale: lerp(0.95, 1.56, emptyPStrength),
      polarity: 'positive_blue',
      opacity: clamp(emptyPStrength * 0.86, 0.15, 0.88),
      kind: 'p_lobe',
      label: 'Empty 2p Orbital (+)',
    });
    orbitals.push({
      id: 'orb_sn1_empty_p_neg',
      center: centralPos,
      direction: [-1, 0, 0],
      scale: lerp(0.95, 1.56, emptyPStrength),
      polarity: 'positive_blue',
      opacity: clamp(emptyPStrength * 0.86, 0.15, 0.88),
      kind: 'p_lobe',
      label: 'Empty 2p Orbital (+)',
    });
  }

  const angleArcs: AngleArcSpec[] = [
    {
      id: 'arc_sn1_me_c_me',
      vertex: centralPos,
      armA: methylPositions[0],
      armB: methylPositions[1],
      angleDeg: liveAngleDeg,
      label: `${liveAngleDeg.toFixed(1)}°`,
      colorHex: isPlanarIntermediate ? '#38bdf8' : '#fbbf24',
      radius: 0.78,
    },
  ];

  let stageTitle = 'Step 1 (RDS): Slow C–Br Bond Cleavage';
  let stageSubtitle = 'Unimolecular heterolysis stretches C–Br without nucleophile participation.';
  let geometryName = 'Tetrahedral (sp³)';

  if (p >= 40 && p <= 64) {
    stageTitle = '50% Planar 3° Carbocation Intermediate (sp² · 120°)';
    stageSubtitle =
      'Central carbon flattens into a 120° trigonal plane with a glowing blue empty perpendicular 2p orbital.';
    geometryName = 'Trigonal Planar (sp²)';
  } else if (p > 64) {
    stageTitle = 'Step 2: Dual 50/50 Nucleophilic Capture (Racemization)';
    stageSubtitle =
      'OH⁻ attacks both empty p-orbital lobes with equal probability → 50% Frontside (Retention) + 50% Backside (Inversion).';
    geometryName = 'Racemic Capture (±)';
  }

  const energyCurve = sampleEnergyCurve('sn1', 'tert_butyl', false);
  const energyNormalized = evaluateEnergyAt('sn1', p, 'tert_butyl', false);
  const energyLandmarks: EnergyProfileLandmark[] = [
    { progress: 0, energy: energyCurve[0].energy, label: '3° RX', shortLabel: 'RX' },
    { progress: 31, energy: evaluateEnergyAt('sn1', 31, 'tert_butyl', false), label: 'RDS TS1‡', shortLabel: 'TS1' },
    { progress: 52, energy: evaluateEnergyAt('sn1', 52, 'tert_butyl', false), label: 'sp² C⁺', shortLabel: 'C⁺' },
    { progress: 76, energy: evaluateEnergyAt('sn1', 76, 'tert_butyl', false), label: 'Capture TS2‡', shortLabel: 'TS2' },
    { progress: 100, energy: energyCurve[energyCurve.length - 1].energy, label: '(±) Racemate', shortLabel: '±P' },
  ];

  return {
    mechanismId: 'sn1',
    progress: p,
    substrateId: 'tert_butyl',
    frontsideTest: false,
    meta: MECHANISM_METADATA.sn1,
    atoms,
    bonds,
    orbitals,
    angleArcs,
    arrows,
    stageTitle,
    stageSubtitle,
    centralAtomId: 'C1',
    centralHybridization,
    centralAngleDeg: liveAngleDeg,
    geometryName,
    energyNormalized,
    energyCurve,
    energyLandmarks,
    stericClashActive: false,
    stericWarning: null,
    racemicSplitActive,
    activeHotspotIds: isPlanarIntermediate ? ['C1'] : [],
  };
}

function buildPhenolResonanceFrame(params: MolecularQueryParams): MolecularFrameState {
  const p = clamp(params.progress, 0, 100);
  const ringR = 1.44;

  // Regular hexagon in XY plane, C1 at top (90°), proceeding clockwise:
  // C1 (ipso, 90°), C2 (ortho, 30°), C3 (meta, -30°), C4 (para, -90°), C5 (meta, -150°), C6 (ortho, 150°)
  const ringAnglesDeg = [90, 30, -30, -90, -150, 150];
  const cPositions: Vec3Tuple[] = ringAnglesDeg.map((deg) => {
    const rad = (deg * Math.PI) / 180;
    return [Number((Math.cos(rad) * ringR).toFixed(3)), Number((Math.sin(rad) * ringR).toFixed(3)), 0];
  });

  // Delocalization waves as user scrubs 0% -> 100%
  const delocStrength = smoothstep(8, 86, p);
  const ortho2Heat = smoothstep(14, 42, p);
  const para4Heat = smoothstep(38, 66, p);
  const ortho6Heat = smoothstep(60, 86, p);
  const allHybridHeat = smoothstep(76, 98, p);

  const c2Charge = clamp(Math.max(ortho2Heat, allHybridHeat), 0, 1);
  const c4Charge = clamp(Math.max(para4Heat, allHybridHeat), 0, 1);
  const c6Charge = clamp(Math.max(ortho6Heat, allHybridHeat), 0, 1);

  const atoms: AtomRenderSpec[] = [];
  const bonds: BondRenderSpec[] = [];
  const orbitals: OrbitalRenderSpec[] = [];
  const arrows: VectorArrowSpec[] = [];

  const ringRoles: Array<{
    posLabel: string;
    heat: number;
    note: string;
  }> = [
    {
      posLabel: 'C1 (Ipso Carbon)',
      heat: 0,
      note: 'sp² carbon bonded to –OH; gains partial C=O⁺ double-bond character via +R resonance.',
    },
    {
      posLabel: 'C2 (Ortho Carbon · Hot δ⁻)',
      heat: c2Charge,
      note: 'Ortho position receives direct lone-pair π-electron density (δ⁻) from oxygen — prime target for Br⁺ electrophilic substitution.',
    },
    {
      posLabel: 'C3 (Meta Carbon · Node)',
      heat: 0,
      note: 'Meta position sits on a resonance node: no formal negative charge lands here, so Br₂ avoids C3.',
    },
    {
      posLabel: 'C4 (Para Carbon · Hot δ⁻)',
      heat: c4Charge,
      note: 'Para position receives strong +R electron density (δ⁻) across the conjugated ring — attacked rapidly by Br₂ water.',
    },
    {
      posLabel: 'C5 (Meta Carbon · Node)',
      heat: 0,
      note: 'Meta position receives no +R resonance density; remains unactivated relative to ortho/para sites.',
    },
    {
      posLabel: 'C6 (Ortho Carbon · Hot δ⁻)',
      heat: c6Charge,
      note: 'Second ortho carbon activated identically to C2 (δ⁻), completing triple bromination to 2,4,6-Tribromophenol.',
    },
  ];

  const activeHotspotIds: string[] = [];

  for (let i = 0; i < 6; i++) {
    const id = `C${i + 1}`;
    const info = ringRoles[i];
    const isHot = info.heat >= 0.38;
    if (isHot) activeHotspotIds.push(id);

    atoms.push(
      makeAtom({
        id,
        element: 'C',
        label: info.posLabel,
        position: cPositions[i],
        hybridization: 'sp2',
        bondAngleDeg: 120.0,
        partialCharge: isHot ? 'δ-' : i === 0 ? 'δ+' : '0',
        chargeIntensity: isHot ? -info.heat : i === 0 ? 0.25 : 0,
        roleNote: info.note,
        isHotspot: isHot,
        hotspotColor: isHot ? '#ef4444' : undefined,
      }),
    );

    // Aromatic ring bonds (1.5 resonant order)
    const nextIdx = (i + 1) % 6;
    bonds.push({
      id: `bond_C${i + 1}_C${nextIdx + 1}`,
      fromId: id,
      toId: `C${nextIdx + 1}`,
      order: delocStrength > 0.25 ? 1.5 : i % 2 === 0 ? 2 : 1,
      opacity: 1,
    });

    // Ring Hydrogens on C2..C6
    if (i > 0) {
      const dir = normalizeVec(cPositions[i]);
      const hPos = addVec(cPositions[i], scaleVec(dir, 1.02));
      const hId = `H${i + 1}`;
      atoms.push(
        makeAtom({
          id: hId,
          element: 'H',
          label: `Ring Hydrogen (H${i + 1})`,
          position: hPos,
          hybridization: 's',
          bondAngleDeg: 120.0,
          partialCharge: '0',
          chargeIntensity: 0,
          roleNote:
            i === 1 || i === 3 || i === 5
              ? 'Substituted by Br⁺ during electrophilic bromination with Br₂ water.'
              : 'Meta C–H bond untouched during bromination of phenol.',
        }),
      );
      bonds.push({
        id: `bond_${id}_${hId}`,
        fromId: id,
        toId: hId,
        order: 1,
        opacity: 1,
      });
    }
  }

  // Hydroxyl Oxygen & Hydrogen attached to C1 (top)
  const oPos: Vec3Tuple = [0, ringR + 1.32, 0];
  const hOhPos: Vec3Tuple = [0.84, ringR + 1.82, 0];
  const oIsPositive = delocStrength > 0.35;

  atoms.push(
    makeAtom({
      id: 'O_oh',
      element: 'O',
      label: oIsPositive ? 'Resonance Donor Oxygen (Oδ+)' : 'Phenolic Oxygen (–OH)',
      position: oPos,
      hybridization: delocStrength > 0.25 ? 'sp2' : 'sp3',
      bondAngleDeg: 109.0,
      partialCharge: oIsPositive ? 'δ+' : 'δ-',
      chargeIntensity: oIsPositive ? 0.65 : -0.65,
      roleNote:
        'Donates a 2p lone pair into the benzene π-system (+R effect), creating partial C=O⁺ character and flooding ortho (2,6) and para (4) carbons with negative charge.',
    }),
  );

  atoms.push(
    makeAtom({
      id: 'H_oh',
      element: 'H',
      label: 'Acidic Phenolic Proton',
      position: hOhPos,
      hybridization: 's',
      bondAngleDeg: 109.0,
      partialCharge: 'δ+',
      chargeIntensity: 0.45,
      roleNote: 'Positive charge on oxygen weakens O–H, explaining why phenol is more acidic than ethanol.',
    }),
  );

  bonds.push({
    id: 'bond_C1_O',
    fromId: 'C1',
    toId: 'O_oh',
    order: delocStrength > 0.3 ? 1.5 : 1,
    opacity: 1,
  });
  bonds.push({
    id: 'bond_O_H',
    fromId: 'O_oh',
    toId: 'H_oh',
    order: 1,
    opacity: 1,
  });

  // Procedural Orbital Lobes: Oxygen lone pair delocalizing into ±Z π-lobes at C2, C4, C6
  const oLonePairOpacity = lerp(0.84, 0.28, delocStrength);
  orbitals.push({
    id: 'orb_phenol_o_zpos',
    center: oPos,
    direction: [0, 0, 1],
    scale: lerp(1.18, 0.85, delocStrength),
    polarity: oIsPositive ? 'positive_blue' : 'negative_red',
    opacity: oLonePairOpacity,
    kind: 'lone_pair',
  });
  orbitals.push({
    id: 'orb_phenol_o_zneg',
    center: oPos,
    direction: [0, 0, -1],
    scale: lerp(1.18, 0.85, delocStrength),
    polarity: oIsPositive ? 'positive_blue' : 'negative_red',
    opacity: oLonePairOpacity,
    kind: 'lone_pair',
  });

  // Subtle C1-O π bridge lobe
  if (delocStrength > 0.2) {
    orbitals.push({
      id: 'orb_phenol_c1_bridge',
      center: [0, ringR + 0.66, 0],
      direction: [0, -1, 0],
      scale: 0.92 * delocStrength,
      polarity: 'negative_red',
      opacity: 0.46 * delocStrength,
      kind: 'pi_cloud',
    });
  }

  // Intense red δ⁻ perpendicular π-cloud hotspots on Ortho (C2, C6) and Para (C4)!
  const hotspotSpecs: Array<{ idx: number; heat: number; tag: string }> = [
    { idx: 1, heat: c2Charge, tag: 'o-C2' },
    { idx: 3, heat: c4Charge, tag: 'p-C4' },
    { idx: 5, heat: c6Charge, tag: 'o-C6' },
  ];

  for (const hs of hotspotSpecs) {
    if (hs.heat > 0.14) {
      orbitals.push({
        id: `orb_phenol_${hs.tag}_pos`,
        center: cPositions[hs.idx],
        direction: [0, 0, 1],
        scale: lerp(0.55, 1.38, hs.heat),
        polarity: 'negative_red',
        opacity: clamp(hs.heat * 0.86, 0.16, 0.88),
        kind: 'pi_cloud',
      });
      orbitals.push({
        id: `orb_phenol_${hs.tag}_neg`,
        center: cPositions[hs.idx],
        direction: [0, 0, -1],
        scale: lerp(0.55, 1.38, hs.heat),
        polarity: 'negative_red',
        opacity: clamp(hs.heat * 0.86, 0.16, 0.88),
        kind: 'pi_cloud',
      });
    }
  }

  // Electrophilic Br(δ+) attack vectors converging onto C2 (ortho), C4 (para), C6 (ortho) once hotspots glow!
  if (c2Charge > 0.45) {
    arrows.push({
      id: 'arrow_br_c2',
      from: [cPositions[1][0] + 1.55, cPositions[1][1] + 0.65, 0.65],
      to: [cPositions[1][0] + 0.35, cPositions[1][1] + 0.15, 0.2],
      colorHex: '#f97316',
      label: 'Br⁺ → Ortho (2)',
      kind: 'attack',
    });
  }
  if (c4Charge > 0.45) {
    arrows.push({
      id: 'arrow_br_c4',
      from: [0, cPositions[3][1] - 1.65, 0.65],
      to: [0, cPositions[3][1] - 0.38, 0.2],
      colorHex: '#f97316',
      label: 'Br⁺ → Para (4)',
      kind: 'attack',
    });
  }
  if (c6Charge > 0.45) {
    arrows.push({
      id: 'arrow_br_c6',
      from: [cPositions[5][0] - 1.55, cPositions[5][1] + 0.65, 0.65],
      to: [cPositions[5][0] - 0.35, cPositions[5][1] + 0.15, 0.2],
      colorHex: '#f97316',
      label: 'Br⁺ → Ortho (6)',
      kind: 'attack',
    });
  }

  // Bond Angle Arcs (120° sp² benzene ring + 109° C-O-H)
  const angleArcs: AngleArcSpec[] = [
    {
      id: 'arc_phenol_ring',
      vertex: cPositions[0],
      armA: cPositions[1],
      armB: cPositions[5],
      angleDeg: 120.0,
      label: '120.0°',
      colorHex: '#38bdf8',
      radius: 0.68,
    },
    {
      id: 'arc_phenol_coh',
      vertex: oPos,
      armA: cPositions[0],
      armB: hOhPos,
      angleDeg: 109.0,
      label: '109°',
      colorHex: '#fbbf24',
      radius: 0.56,
    },
  ];

  let stageTitle = 'Localized Lone Pair on Phenolic Oxygen';
  let stageSubtitle = 'Scrub right to push the oxygen 2p lone pair into the conjugated benzene π-ring (+R effect).';

  if (p >= 22 && p < 52) {
    stageTitle = 'Ortho-2 Activation — +R Electron Donation';
    stageSubtitle = 'Oxygen donates its lone pair into C1=O⁺, building intense red δ⁻ density at C2 (ortho).';
  } else if (p >= 52 && p < 78) {
    stageTitle = 'Para-4 Conjugation — π-Wave Reaches C4';
    stageSubtitle = 'Electron density leaps past meta C3 (node) to concentrate directly at para carbon C4 (δ⁻).';
  } else if (p >= 78) {
    stageTitle = '2,4,6-Activated Resonance Hybrid → 2,4,6-Tribromophenol';
    stageSubtitle =
      'Red δ⁻ hotspots glow exclusively at Ortho (2, 6) and Para (4) — proving why Br₂ water instantaneously tri-brominates phenol!';
  }

  const energyCurve = sampleEnergyCurve('phenol_resonance', 'methyl', false);
  const energyNormalized = evaluateEnergyAt('phenol_resonance', p, 'methyl', false);
  const energyLandmarks: EnergyProfileLandmark[] = [
    { progress: 0, energy: energyCurve[0].energy, label: 'Localized', shortLabel: 'Kekulé' },
    { progress: 35, energy: evaluateEnergyAt('phenol_resonance', 35, 'methyl', false), label: 'o-C2 δ⁻', shortLabel: 'C2' },
    { progress: 62, energy: evaluateEnergyAt('phenol_resonance', 62, 'methyl', false), label: 'p-C4 δ⁻', shortLabel: 'C4' },
    { progress: 100, energy: energyCurve[energyCurve.length - 1].energy, label: '2,4,6 Hybrid', shortLabel: 'Hybrid' },
  ];

  return {
    mechanismId: 'phenol_resonance',
    progress: p,
    substrateId: 'methyl',
    frontsideTest: false,
    meta: MECHANISM_METADATA.phenol_resonance,
    atoms,
    bonds,
    orbitals,
    angleArcs,
    arrows,
    stageTitle,
    stageSubtitle,
    centralAtomId: 'C1',
    centralHybridization: 'sp2',
    centralAngleDeg: 120.0,
    geometryName: 'Planar Aromatic Ring (sp² · 120°)',
    energyNormalized,
    energyCurve,
    energyLandmarks,
    stericClashActive: false,
    stericWarning: null,
    racemicSplitActive: false,
    activeHotspotIds,
  };
}

/**
 * Pure deterministic solver for the 3D Molecular X-Ray frame at any reaction coordinate.
 */
export function computeMolecularFrame(params: MolecularQueryParams): MolecularFrameState {
  switch (params.mechanismId) {
    case 'sn2':
      return buildSn2Frame(params);
    case 'sn1':
      return buildSn1Frame(params);
    case 'phenol_resonance':
      return buildPhenolResonanceFrame(params);
  }
}
