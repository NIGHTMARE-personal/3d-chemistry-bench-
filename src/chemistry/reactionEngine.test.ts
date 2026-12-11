import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIENT_TEMP_C,
  createInitialTubes,
  pourReagentIntoTube,
  pourTubeIntoTube,
  stepLabSimulation,
} from './reactionEngine';
import { GUIDED_PRACTICALS } from './practicals';

test('Phenol + Neutral FeCl3 produces instant deep violet complex', () => {
  const tubes = createInitialTubes();
  const afterPhenol = pourReagentIntoTube(tubes[0], 'phenol', 3.0);
  assert.equal(afterPhenol.tube.activeReaction, null);
  assert.equal(afterPhenol.tube.totalVolumeMl, 3.0);

  const afterFecl3 = pourReagentIntoTube(afterPhenol.tube, 'fecl3', 2.0);
  assert.equal(afterFecl3.newlyActivated, true);
  assert.equal(afterFecl3.reactionTriggered?.id, 'phenol_fecl3');
  assert.equal(afterFecl3.reactionTriggered?.isReaction, true);
  assert.equal(afterFecl3.reactionTriggered?.waitingForHeat, false);
  assert.equal(afterFecl3.reactionTriggered?.resultLiquidHex, '#4c1d95');
});

test('Phenol + Bromine Water produces white 2,4,6-Tribromophenol precipitate', () => {
  const tubes = createInitialTubes();
  const t1 = pourReagentIntoTube(tubes[1], 'phenol', 2.5).tube;
  const out = pourReagentIntoTube(t1, 'bromine', 2.5);

  assert.equal(out.reactionTriggered?.id, 'phenol_bromine');
  assert.equal(out.reactionTriggered?.effectType, 'white_precipitate');
  assert.equal(out.tube.precipitateHex, '#f8fafc');

  // Stepping simulation settles precipitate smoothly
  let state = [tubes[0], out.tube, tubes[2], tubes[3]];
  for (let i = 0; i < 25; i++) {
    state = stepLabSimulation(state, 0.1, null, 'off', null).tubes;
  }
  assert.ok(state[1].precipitateLevel > 0.85);
});

test('Phenol + NaOH produces clear sodium phenoxide with exothermic temperature rise', () => {
  const tubes = createInitialTubes();
  const t1 = pourReagentIntoTube(tubes[0], 'phenol', 2.0).tube;
  const out = pourReagentIntoTube(t1, 'naoh', 2.0);

  assert.equal(out.reactionTriggered?.id, 'phenol_naoh');
  assert.ok(out.tube.temperatureC > AMBIENT_TEMP_C + 5);
});

test("Acetaldehyde + Tollens' Reagent waits for heat, then forms silver mirror over blue flame", () => {
  const tubes = createInitialTubes();
  let tube = pourReagentIntoTube(tubes[0], 'acetaldehyde', 2.0).tube;
  const poured = pourReagentIntoTube(tube, 'tollens', 2.5);
  assert.equal(poured.reactionTriggered?.id, 'acetaldehyde_tollens');
  assert.equal(poured.reactionTriggered?.waitingForHeat, true);
  assert.equal(poured.tube.silverMirrorLevel, 0);

  let state = [poured.tube, tubes[1], tubes[2], tubes[3]];
  let activatedAtStep = false;
  for (let i = 0; i < 30; i++) {
    const res = stepLabSimulation(state, 0.1, 0, 'blue', null);
    state = res.tubes;
    if (res.newlyActivatedReaction?.id === 'acetaldehyde_tollens') {
      activatedAtStep = true;
    }
  }
  assert.equal(activatedAtStep, true);
  assert.ok(state[0].temperatureC >= 60);
  assert.equal(state[0].activeReaction?.waitingForHeat, false);
  assert.ok(state[0].silverMirrorLevel > 0.2);
});

test("Acetone + Tollens' Reagent heated explicitly returns No Reaction with ketone explanation", () => {
  const tubes = createInitialTubes();
  let tube = pourReagentIntoTube(tubes[2], 'acetone', 2.0).tube;
  tube = pourReagentIntoTube(tube, 'tollens', 2.0).tube;

  let state = [tubes[0], tubes[1], tube, tubes[3]];
  for (let i = 0; i < 30; i++) {
    state = stepLabSimulation(state, 0.1, 2, 'blue', null).tubes;
  }
  assert.ok(state[2].temperatureC >= 60);
  assert.equal(state[2].activeReaction?.id, 'acetone_tollens_no_rxn');
  assert.equal(state[2].activeReaction?.isReaction, false);
  assert.equal(state[2].silverMirrorLevel, 0);
});

test("Acetaldehyde + Fehling's Solution heated forms brick-red Cu2O precipitate", () => {
  const tubes = createInitialTubes();
  let tube = pourReagentIntoTube(tubes[0], 'acetaldehyde', 2.0).tube;
  tube = pourReagentIntoTube(tube, 'fehlings', 2.5).tube;
  assert.equal(tube.activeReaction?.waitingForHeat, true);

  let state = [tube, tubes[1], tubes[2], tubes[3]];
  for (let i = 0; i < 35; i++) {
    state = stepLabSimulation(state, 0.1, 0, 'blue', null).tubes;
  }
  assert.equal(state[0].activeReaction?.id, 'acetaldehyde_fehlings');
  assert.equal(state[0].activeReaction?.waitingForHeat, false);
  assert.equal(state[0].precipitateHex, '#b91c1c');
  assert.ok(state[0].precipitateLevel > 0.3);
});

test('Unknown non-reactive mix (Ethanol + Acetone) blends cleanly without crashing and explains why', () => {
  const tubes = createInitialTubes();
  let tube = pourReagentIntoTube(tubes[0], 'ethanol', 2.0).tube;
  const out = pourReagentIntoTube(tube, 'acetone', 2.0);
  assert.equal(out.reactionTriggered?.isReaction, false);
  assert.equal(out.reactionTriggered?.diagramId, 'generic_no_rxn');
  assert.ok(out.reactionTriggered!.why.bondPolarity.length > 20);
});

test('Pouring from one test tube into another transfers chemicals and triggers reaction', () => {
  const tubes = createInitialTubes();
  const src = pourReagentIntoTube(tubes[0], 'phenol', 3.0).tube;
  const dst = pourReagentIntoTube(tubes[1], 'fecl3', 2.0).tube;

  const transfer = pourTubeIntoTube(src, dst, 1.5);
  assert.ok(transfer.source.totalVolumeMl < 2.0);
  assert.equal(transfer.target.activeReaction?.id, 'phenol_fecl3');
});

test('Guided Practical checklist checks live tube and burner progress', () => {
  const tubes = createInitialTubes();
  const phenolPractical = GUIDED_PRACTICALS[0];
  assert.equal(phenolPractical.steps[0].check(tubes, 'off'), false);

  tubes[0] = pourReagentIntoTube(tubes[0], 'phenol', 2.0).tube;
  assert.equal(phenolPractical.steps[0].check(tubes, 'off'), true);
  assert.equal(phenolPractical.steps[1].check(tubes, 'off'), false);

  tubes[0] = pourReagentIntoTube(tubes[0], 'fecl3', 2.0).tube;
  assert.equal(phenolPractical.steps[1].check(tubes, 'off'), true);
});
