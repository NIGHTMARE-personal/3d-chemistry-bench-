import assert from 'node:assert/strict';
import test from 'node:test';
import { computeMolecularFrame, evaluateEnergyAt } from './molecularEngine';

test('SN2 methyl progresses from sp3 109.5° through planar sp2 120° TS to Walden inversion', () => {
  const start = computeMolecularFrame({
    mechanismId: 'sn2',
    progress: 0,
    substrateId: 'methyl',
    frontsideTest: false,
  });
  const ts = computeMolecularFrame({
    mechanismId: 'sn2',
    progress: 50,
    substrateId: 'methyl',
    frontsideTest: false,
  });
  const end = computeMolecularFrame({
    mechanismId: 'sn2',
    progress: 100,
    substrateId: 'methyl',
    frontsideTest: false,
  });

  assert.equal(start.centralHybridization, 'sp3');
  assert.ok(Math.abs(start.centralAngleDeg - 109.5) < 0.3, `Expected ~109.5°, got ${start.centralAngleDeg}`);

  assert.equal(ts.centralHybridization, 'sp2');
  assert.ok(Math.abs(ts.centralAngleDeg - 120.0) < 0.2, `Expected 120.0° at TS, got ${ts.centralAngleDeg}`);
  assert.ok(
    ts.bonds.some((b) => b.id === 'bond_O_C1' && b.order === 'partial') &&
      ts.bonds.some((b) => b.id === 'bond_C1_Br1' && b.order === 'partial'),
    'Expected dashed partial O···C···Br bonds at 50% TS',
  );

  // Check Walden umbrella inversion: H1 x flips sign from negative (< -0.25) to positive (> +0.25)
  const h1Start = start.atoms.find((a) => a.id === 'H1')!;
  const h1End = end.atoms.find((a) => a.id === 'H1')!;
  assert.ok(h1Start.position[0] < -0.25, 'H1 should point toward -X before attack');
  assert.ok(h1End.position[0] > 0.25, 'H1 should invert toward +X after Walden inversion');
  assert.equal(end.centralHybridization, 'sp3');
  assert.ok(Math.abs(end.centralAngleDeg - 109.5) < 0.3);
});

test('SN2 Frontside Attack and Tert-Butyl (3°) trigger steric/electrostatic clash & raise Ea', () => {
  const cleanPeak = evaluateEnergyAt('sn2', 50, 'methyl', false);
  const frontPeak = evaluateEnergyAt('sn2', 50, 'methyl', true);
  const tertPeak = evaluateEnergyAt('sn2', 50, 'tert_butyl', false);

  assert.ok(frontPeak > cleanPeak + 0.15, 'Frontside attack must raise activation barrier');
  assert.ok(tertPeak > cleanPeak + 0.15, 'Tert-butyl 3° must raise activation barrier');

  const frontFrame = computeMolecularFrame({
    mechanismId: 'sn2',
    progress: 50,
    substrateId: 'methyl',
    frontsideTest: true,
  });
  assert.equal(frontFrame.stericClashActive, true);
  assert.ok(frontFrame.stericWarning && /frontside/i.test(frontFrame.stericWarning));
  assert.ok(frontFrame.arrows.some((a) => a.kind === 'clash'));

  const tertFrame = computeMolecularFrame({
    mechanismId: 'sn2',
    progress: 50,
    substrateId: 'tert_butyl',
    frontsideTest: false,
  });
  assert.equal(tertFrame.stericClashActive, true);
  const blockers = tertFrame.atoms.filter((a) => a.isStericBlocker);
  assert.equal(blockers.length, 3, 'Tert-butyl must render 3 Van der Waals steric methyl spheres');
});

test('SN1 forms planar sp2 120° 3° carbocation with empty blue p-orbital and dual 50/50 racemic attack', () => {
  const rdsStart = computeMolecularFrame({
    mechanismId: 'sn1',
    progress: 0,
    substrateId: 'tert_butyl',
    frontsideTest: false,
  });
  const intermediate = computeMolecularFrame({
    mechanismId: 'sn1',
    progress: 52,
    substrateId: 'tert_butyl',
    frontsideTest: false,
  });
  const capture = computeMolecularFrame({
    mechanismId: 'sn1',
    progress: 78,
    substrateId: 'tert_butyl',
    frontsideTest: false,
  });

  assert.equal(rdsStart.centralHybridization, 'sp3');
  assert.ok(Math.abs(rdsStart.centralAngleDeg - 109.5) < 0.3);

  assert.equal(intermediate.centralHybridization, 'sp2');
  assert.ok(Math.abs(intermediate.centralAngleDeg - 120.0) < 0.3);
  const blueLobes = intermediate.orbitals.filter(
    (o) => o.kind === 'p_lobe' && o.polarity === 'positive_blue',
  );
  assert.equal(blueLobes.length, 2, 'Planar carbocation must display top & bottom empty blue p-orbital lobes');

  // Verify 2-step energy curve: TS1 (31%) > Carbocation Valley (52%) < TS2 (76%)
  const eTs1 = evaluateEnergyAt('sn1', 31, 'tert_butyl', false);
  const eInt = evaluateEnergyAt('sn1', 52, 'tert_butyl', false);
  const eTs2 = evaluateEnergyAt('sn1', 76, 'tert_butyl', false);
  assert.ok(eTs1 > eInt + 0.1, 'TS1 must be higher than carbocation intermediate valley');
  assert.ok(eTs2 > eInt + 0.05, 'TS2 must form a second energy peak after carbocation valley');

  // Verify racemization dual arrows
  assert.equal(capture.racemicSplitActive, true);
  const racemicArrows = capture.arrows.filter((a) => a.kind === 'racemic');
  assert.equal(racemicArrows.length, 2, 'SN1 capture must show both 50% Frontside and 50% Backside attack arrows');
});

test('Phenol Resonance lights up exclusively Ortho (C2, C6) and Para (C4) δ- hotspots', () => {
  const hybrid = computeMolecularFrame({
    mechanismId: 'phenol_resonance',
    progress: 92,
    substrateId: 'methyl',
    frontsideTest: false,
  });

  assert.deepEqual(
    [...hybrid.activeHotspotIds].sort(),
    ['C2', 'C4', 'C6'],
    'Only ortho (C2, C6) and para (C4) carbons must glow as δ- hotspots',
  );
  assert.ok(!hybrid.activeHotspotIds.includes('C3'), 'Meta C3 must remain unactivated');
  assert.ok(!hybrid.activeHotspotIds.includes('C5'), 'Meta C5 must remain unactivated');
  assert.equal(hybrid.arrows.length, 3, 'Three electrophilic Br+ arrows must target C2, C4, and C6');
  assert.equal(hybrid.centralHybridization, 'sp2');
  assert.equal(hybrid.centralAngleDeg, 120.0);
});
