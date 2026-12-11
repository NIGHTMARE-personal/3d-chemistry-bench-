import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTubes,
  pourReagentIntoTube,
  stepLabSimulation,
} from './reactionEngine';
import {
  addSolidSaltToTube,
  computePhotonEnergyEv,
  evaluateFlameTest,
  FLAME_SPECTRA,
} from './saltAnalysis';

test('Solid CuSO4 dissolves in distilled water into blue Original Solution (OS)', () => {
  let tube = createInitialTubes()[0];
  tube = addSolidSaltToTube(tube, 'cuso4', 0.8);
  assert.equal(tube.solidSaltId, 'cuso4');
  assert.ok((tube.solidAmount ?? 0) > 0.7);

  const afterWater = pourReagentIntoTube(tube, 'water', 3.5);
  assert.equal(afterWater.tube.dissolvedSaltId, 'cuso4');
  assert.ok((afterWater.tube.solidAmount ?? 1) < 0.8, 'solid mound should shrink as water pours');

  // Step simulation so solid fully dissolves
  let tubes = [afterWater.tube, ...createInitialTubes().slice(1)];
  for (let i = 0; i < 20; i++) {
    tubes = stepLabSimulation(tubes, 0.1, null, 'off', null, 0).tubes;
  }
  assert.equal(tubes[0].solidAmount, 0);
  assert.equal(tubes[0].activeReaction?.id, 'salt_os_ready_cuso4');
});

test('Anion Test: CO3^2- + dil. H2SO4 produces brisk CO2 effervescence and turns Lime Water milky', () => {
  let tube = addSolidSaltToTube(createInitialTubes()[0], 'caco3', 0.8);
  const acidOut = pourReagentIntoTube(tube, 'dil_h2so4', 2.5);
  assert.equal(acidOut.reactionTriggered?.id, 'salt_carbonate_effervescence');
  assert.equal(acidOut.reactionTriggered?.effervescence, true);
  assert.equal(acidOut.tube.co2Evolved, true);

  const limeOut = pourReagentIntoTube(acidOut.tube, 'lime_water', 2.5);
  assert.equal(limeOut.reactionTriggered?.id, 'salt_co2_lime_water');
  assert.equal(limeOut.reactionTriggered?.effectType, 'milky_suspension');
  assert.equal(limeOut.reactionTriggered?.kspAnalysis?.precipitates, true);
});

test('Anion Test: SO4^2- + BaCl2 forms heavy white BaSO4 insoluble even in conc. HCl', () => {
  let tube = addSolidSaltToTube(createInitialTubes()[0], 'cuso4', 0.8);
  tube = pourReagentIntoTube(tube, 'water', 2.5).tube;
  const baclOut = pourReagentIntoTube(tube, 'bacl2', 2.0);
  assert.equal(baclOut.reactionTriggered?.id, 'salt_sulphate_bacl2');
  assert.equal(baclOut.reactionTriggered?.effectType, 'white_precipitate');
  assert.equal(baclOut.reactionTriggered?.kspAnalysis?.precipitates, true);

  const hclOut = pourReagentIntoTube(baclOut.tube, 'hcl', 2.0);
  assert.equal(hclOut.reactionTriggered?.id, 'salt_sulphate_confirmed_hcl');
  assert.equal(hclOut.reactionTriggered?.kspAnalysis?.precipitates, true);
  assert.notEqual(hclOut.reactionTriggered?.dissolvesPrecipitate, true);
});

test('Anion Test: Cl- + AgNO3 forms curdy white AgCl which dissolves completely in excess NH4OH', () => {
  let tube = addSolidSaltToTube(createInitialTubes()[0], 'bacl2_salt', 0.8);
  tube = pourReagentIntoTube(tube, 'water', 2.5).tube;
  const agOut = pourReagentIntoTube(tube, 'agno3', 2.0);
  assert.equal(agOut.reactionTriggered?.id, 'salt_chloride_agcl_ppt');
  assert.equal(agOut.reactionTriggered?.kspAnalysis?.precipitates, true);

  // Let precipitate build up
  let tubes = [agOut.tube, ...createInitialTubes().slice(1)];
  for (let i = 0; i < 15; i++) {
    tubes = stepLabSimulation(tubes, 0.1, null, 'off', null, 0).tubes;
  }
  assert.ok(tubes[0].precipitateLevel > 0.4);

  // Pour excess NH4OH -> AgCl dissolves into clear [Ag(NH3)2]+ complex
  const nh4ohOut = pourReagentIntoTube(tubes[0], 'nh4oh', 3.0);
  assert.equal(nh4ohOut.reactionTriggered?.id, 'salt_chloride_agcl_dissolved');
  assert.equal(nh4ohOut.reactionTriggered?.dissolvesPrecipitate, true);
  assert.equal(nh4ohOut.reactionTriggered?.kspAnalysis?.precipitates, false);

  tubes = [nh4ohOut.tube, ...tubes.slice(1)];
  for (let i = 0; i < 20; i++) {
    tubes = stepLabSimulation(tubes, 0.1, null, 'off', null, 0).tubes;
  }
  assert.equal(tubes[0].precipitateLevel, 0, 'AgCl precipitate should dissolve completely to 0');
});

test('Group I (Pb2+) + dil. HCl -> white PbCl2 precipitate', () => {
  let tube = addSolidSaltToTube(createInitialTubes()[0], 'pbno3', 0.8);
  tube = pourReagentIntoTube(tube, 'water', 2.5).tube;
  const out = pourReagentIntoTube(tube, 'dil_hcl', 2.0);
  assert.equal(out.reactionTriggered?.id, 'salt_group1_pbcl2');
  assert.equal(out.reactionTriggered?.effectType, 'white_precipitate');
});

test('Group II (Cu2+) requires dil. HCl before H2S; skipping dil. HCl triggers Common Ion warning', () => {
  let tube = addSolidSaltToTube(createInitialTubes()[0], 'cuso4', 0.8);
  tube = pourReagentIntoTube(tube, 'water', 2.5).tube;

  // Without dil. HCl -> Common Ion Warning
  const wrongOut = pourReagentIntoTube(tube, 'h2s', 2.0);
  assert.equal(wrongOut.reactionTriggered?.id, 'salt_group2_missing_hcl');
  assert.ok(wrongOut.reactionTriggered?.commonIonWarning);

  // With dil. HCl + H2S -> Dense black CuS
  let tube2 = addSolidSaltToTube(createInitialTubes()[1], 'cuso4', 0.8);
  tube2 = pourReagentIntoTube(tube2, 'water', 2.5).tube;
  tube2 = pourReagentIntoTube(tube2, 'dil_hcl', 1.5).tube;
  const rightOut = pourReagentIntoTube(tube2, 'h2s', 2.0);
  assert.equal(rightOut.reactionTriggered?.id, 'salt_group2_cus');
  assert.equal(rightOut.reactionTriggered?.effectType, 'black_precipitate');
});

test('Group III (Fe3+): Skipping NH4Cl before NH4OH triggers Common Ion Trap; correct order gives reddish-brown Fe(OH)3', () => {
  // Wrong order: NH4OH without NH4Cl
  let tubeWrong = addSolidSaltToTube(createInitialTubes()[0], 'fecl3_salt', 0.8);
  tubeWrong = pourReagentIntoTube(tubeWrong, 'water', 2.5).tube;
  const trapOut = pourReagentIntoTube(tubeWrong, 'nh4oh', 2.0);
  assert.equal(trapOut.reactionTriggered?.id, 'salt_common_ion_trap_nh4oh');
  assert.ok(trapOut.reactionTriggered?.commonIonWarning?.includes('NH₄Cl'));
  assert.equal(trapOut.reactionTriggered?.commonIonMissingReagent, 'NH₄Cl');

  // Correct order: NH4Cl first, then NH4OH
  let tubeRight = addSolidSaltToTube(createInitialTubes()[1], 'fecl3_salt', 0.8);
  tubeRight = pourReagentIntoTube(tubeRight, 'water', 2.5).tube;
  tubeRight = pourReagentIntoTube(tubeRight, 'nh4cl', 1.5).tube;
  const okOut = pourReagentIntoTube(tubeRight, 'nh4oh', 2.0);
  assert.equal(okOut.reactionTriggered?.id, 'salt_group3_feoh3');
  assert.equal(okOut.reactionTriggered?.effectType, 'reddish_brown_precipitate');
  assert.equal(okOut.reactionTriggered?.commonIonWarning, undefined);
});

test('Group V (Ba2+ / Ca2+ / Sr2+): NH4Cl + NH4OH + (NH4)2CO3 gives white carbonate precipitate', () => {
  let tube = addSolidSaltToTube(createInitialTubes()[0], 'bacl2_salt', 0.8);
  tube = pourReagentIntoTube(tube, 'water', 2.0).tube;
  tube = pourReagentIntoTube(tube, 'nh4cl', 1.5).tube;
  tube = pourReagentIntoTube(tube, 'nh4oh', 1.5).tube;
  const out = pourReagentIntoTube(tube, 'nh4_2co3', 2.0);
  assert.equal(out.reactionTriggered?.id, 'salt_group5_bacl2_salt');
  assert.equal(out.reactionTriggered?.effectType, 'white_precipitate');
  assert.equal(out.reactionTriggered?.kspAnalysis?.precipitates, true);
});

test('Flame Test physics computes ΔE = hc/λ accurately for all 5 cations', () => {
  assert.equal(computePhotonEnergyEv(622), 1.99);
  assert.equal(computePhotonEnergyEv(524), 2.37);
  assert.equal(computePhotonEnergyEv(510), 2.43);
  assert.equal(computePhotonEnergyEv(674), 1.84);
  assert.equal(computePhotonEnergyEv(589), 2.1);

  assert.equal(FLAME_SPECTRA['Ca2+'].flameName, 'Brick-Red Flame');
  assert.equal(FLAME_SPECTRA['Ba2+'].flameName, 'Apple-Green Flame');
  assert.equal(FLAME_SPECTRA['Cu2+'].flameName, 'Bluish-Green Flame');
  assert.equal(FLAME_SPECTRA['Sr2+'].flameName, 'Crimson-Red Flame');
  assert.equal(FLAME_SPECTRA['Na+'].flameName, 'Persistent Golden-Yellow Flame');

  const res = evaluateFlameTest('bacl2_salt', true, true);
  assert.equal(res.emission?.wavelengthNm, 524);
  assert.ok(!res.observation.includes('Barium Chloride'), 'masked exam flame test should not leak salt name');
});
