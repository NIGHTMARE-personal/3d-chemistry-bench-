import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialTubes,
  pourReagentIntoTube,
  stepLabSimulation,
} from '../chemistry/reactionEngine';
import {
  buildLabContextSnapshot,
  getNoReactionSignature,
  getSuccessSignature,
} from './labContext';

test('buildLabContextSnapshot flags NO_REACTION for Acetone + Tollens heated', () => {
  const tubes = createInitialTubes();
  let tube = pourReagentIntoTube(tubes[0], 'acetone', 3).tube;
  tube = pourReagentIntoTube(tube, 'tollens', 3).tube;
  tube = { ...tube, temperatureC: 85 };

  const ctx = buildLabContextSnapshot(
    tube,
    'blue',
    0,
    "Poured Tollens' Reagent into Acetone and heated to 85°C",
  );

  assert.equal(ctx.reactionStatus, 'NO_REACTION');
  assert.equal(ctx.burnerActive, true);
  assert.equal(ctx.isHeatingActiveTube, true);
  assert.equal(ctx.temperatureC, 85);
  assert.equal(ctx.reagents.length, 2);
  assert.ok(getNoReactionSignature(ctx) !== null);
  assert.equal(getSuccessSignature(ctx), null);
});

test('buildLabContextSnapshot marks unheated Acetaldehyde + Tollens as NO_REACTION waitingForHeat', () => {
  const tubes = createInitialTubes();
  let tube = pourReagentIntoTube(tubes[1], 'acetaldehyde', 3).tube;
  tube = pourReagentIntoTube(tube, 'tollens', 3).tube;

  const ctx = buildLabContextSnapshot(
    tube,
    'off',
    null,
    "Poured Tollens' Reagent into Tube 2 containing Acetaldehyde",
  );

  assert.equal(ctx.reactionStatus, 'NO_REACTION');
  assert.equal(ctx.waitingForHeat, true);
  assert.equal(ctx.minTempC, 60);
  const sig = getNoReactionSignature(ctx);
  assert.ok(sig?.includes('wait_heat|unheated'));
});

test('buildLabContextSnapshot marks heated Acetaldehyde + Tollens as REACTION_SUCCESS', () => {
  const tubes = createInitialTubes();
  let t = pourReagentIntoTube(tubes[0], 'acetaldehyde', 3).tube;
  t = pourReagentIntoTube(t, 'tollens', 3).tube;
  let list = [t, tubes[1], tubes[2], tubes[3]];
  for (let i = 0; i < 30; i++) {
    list = stepLabSimulation(list, 0.1, 0, 'blue', null, 0).tubes;
  }
  const heated = list[0];

  const ctx = buildLabContextSnapshot(
    heated,
    'blue',
    0,
    'Heated Tube 1 over Blue Flame to 82°C',
  );

  assert.equal(ctx.reactionStatus, 'REACTION_SUCCESS');
  assert.equal(ctx.waitingForHeat, false);
  assert.ok(ctx.reactionName?.includes('Tollens'));
  assert.equal(getNoReactionSignature(ctx), null);
  assert.ok(getSuccessSignature(ctx) !== null);
});

test('buildLabContextSnapshot marks Phenol + Neutral FeCl3 at room temp as REACTION_SUCCESS', () => {
  const tubes = createInitialTubes();
  let t = pourReagentIntoTube(tubes[2], 'phenol', 3).tube;
  t = pourReagentIntoTube(t, 'fecl3', 2).tube;

  const ctx = buildLabContextSnapshot(t, 'off', null, 'Poured Neutral FeCl₃ into Tube 3');

  assert.equal(ctx.reactionStatus, 'REACTION_SUCCESS');
  assert.equal(ctx.burnerActive, false);
  assert.equal(ctx.reagents.map((r) => r.id).join(','), 'fecl3,phenol');
});
