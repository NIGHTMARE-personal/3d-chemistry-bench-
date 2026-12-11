import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addAcidToFlask,
  applyFlaskSwirl,
  computeExpectedMolarityAndStrength,
  createInitialTitrationState,
  dispenseBuretteDrop,
  emptyAndRefillFlask,
  findConcordantVolume,
  generateEquivalenceVolume,
  pipetteAnalyteIntoFlask,
  stepTitrationPhysics,
} from './titrationEngine';

test("Mohr's Salt stoichiometry computes exact M1 and Strength (g/L) for 20.0 mL M/20 analyte", () => {
  // 2 MnO4- + 10 Fe2+ -> Ratio 1:5 => M1 = (0.05 * 20) / (5 * 20.0) = 0.0100 M
  const { molarityM, strengthGL } = computeExpectedMolarityAndStrength('mohrs_salt', 20.0);
  assert.equal(molarityM, 0.01);
  assert.equal(strengthGL, 1.58);
});

test('Oxalic Acid stoichiometry computes exact M1 and Strength (g/L) for 20.0 mL M/20 analyte', () => {
  // 2 MnO4- + 5 C2O4^2- -> Ratio 2:5 => M1 = (2 * 0.05 * 20) / (5 * 20.0) = 0.0200 M
  const { molarityM, strengthGL } = computeExpectedMolarityAndStrength('oxalic_acid', 20.0);
  assert.equal(molarityM, 0.02);
  assert.equal(strengthGL, 3.16);
});

test('Randomized equivalence volume always falls cleanly in [16.0, 24.0] mL on 0.05 mL steps', () => {
  for (let i = 0; i < 40; i++) {
    const v = generateEquivalenceVolume();
    assert.ok(v >= 16.0 && v <= 24.0, `Expected 16..24, got ${v}`);
    const remainder = Math.abs(Math.round(v * 20) - v * 20);
    assert.ok(remainder < 1e-6, `Expected 0.05 step, got ${v}`);
  }
});

test('Localized pink cloud does NOT vanish without swirling, DOES vanish on swirling, and lingers longer within 1.0 mL', () => {
  let s = createInitialTitrationState('mohrs_salt', 20.0);
  s = pipetteAnalyteIntoFlask(s, 'mohrs_salt');
  s = addAcidToFlask(s, 'dil_h2so4');

  // Drop 1 at 0.05 mL -> localized pink cloud builds
  s = dispenseBuretteDrop(s, 0.05);
  assert.ok(s.pinkCloudIntensity > 0.2);

  // Without swirling, physics step does NOT clear pink cloud
  const beforeSwirl = s.pinkCloudIntensity;
  s = stepTitrationPhysics(s, 1.0, false, 'off');
  assert.equal(s.pinkCloudIntensity, beforeSwirl);

  // With swirling, pink cloud vanishes completely
  s = applyFlaskSwirl(s, 1.0);
  s = stepTitrationPhysics(s, 0.6, false, 'off');
  assert.equal(s.pinkCloudIntensity, 0);

  // Near equivalence (19.50 mL, within 1.0 mL of 20.0 mL): pink cloud fades noticeably slower
  s = dispenseBuretteDrop(s, 19.45);
  assert.equal(s.endpointStatus, 'near_endpoint');
  const startNear = s.pinkCloudIntensity;
  s = applyFlaskSwirl(s, 0.8);
  s = stepTitrationPhysics(s, 0.3, false, 'off');
  assert.ok(s.pinkCloudIntensity > 0 && s.pinkCloudIntensity < startNear);
});

test('Exact endpoint (±0.10 mL) yields permanent pale pink; overshoot (> +0.15 mL) yields deep magenta and OVERSHOT status', () => {
  let s = createInitialTitrationState('mohrs_salt', 18.0);
  s = pipetteAnalyteIntoFlask(s, 'mohrs_salt');
  s = addAcidToFlask(s, 'dil_h2so4');

  // Reach 18.00 mL exactly
  s = dispenseBuretteDrop(s, 18.0);
  assert.equal(s.endpointStatus, 'endpoint_reached');
  assert.equal(s.flaskLiquidHex, '#f9c8dd');

  // Add 0.20 mL past equivalence -> OVERSHOT deep magenta
  s = dispenseBuretteDrop(s, 0.2);
  assert.equal(s.endpointStatus, 'overshot');
  assert.equal(s.flaskLiquidHex, '#86198f');
  assert.ok(s.errorFlags.some((f) => f.includes('Overshot')));

  // Empty & refill resets trial cleanly
  s = emptyAndRefillFlask(s, false);
  assert.equal(s.endpointStatus, 'preparing');
  assert.equal(s.volumeAddedThisTrialMl, 0);
  assert.equal(s.buretteInitialMl, 18.2);
});

test('Failure modes: Missing H2SO4 -> muddy brown MnO2; HCl -> Cl2 interference; HNO3 -> oxidizer interference; Hot Mohr -> premature oxidation', () => {
  // 1. Missing dil. H2SO4
  let s1 = createInitialTitrationState('mohrs_salt', 20.0);
  s1 = pipetteAnalyteIntoFlask(s1, 'mohrs_salt');
  s1 = dispenseBuretteDrop(s1, 0.1);
  assert.equal(s1.activeFailure?.code, 'missing_h2so4');
  assert.equal(s1.flaskLiquidHex, '#6b4423');
  assert.ok(s1.flaskPrecipitateHex);

  // 2. Added HCl
  let s2 = createInitialTitrationState('mohrs_salt', 20.0);
  s2 = pipetteAnalyteIntoFlask(s2, 'mohrs_salt');
  s2 = addAcidToFlask(s2, 'dil_hcl');
  assert.equal(s2.activeFailure?.code, 'wrong_acid_hcl');
  assert.equal(s2.endpointStatus, 'failed_chemical');

  // 3. Added HNO3
  let s3 = createInitialTitrationState('mohrs_salt', 20.0);
  s3 = pipetteAnalyteIntoFlask(s3, 'mohrs_salt');
  s3 = addAcidToFlask(s3, 'conc_hno3');
  assert.equal(s3.activeFailure?.code, 'wrong_acid_hno3');
  assert.equal(s3.endpointStatus, 'failed_chemical');

  // 4. Heated Mohr's Salt over Bunsen burner > 42°C
  let s4 = createInitialTitrationState('mohrs_salt', 20.0);
  s4 = pipetteAnalyteIntoFlask(s4, 'mohrs_salt');
  s4 = addAcidToFlask(s4, 'dil_h2so4');
  s4 = stepTitrationPhysics(s4, 2.0, true, 'blue'); // 25 + 29 = 54°C
  assert.equal(s4.activeFailure?.code, 'mohrs_overheated');
});

test('Oxalic Acid stalls below 55°C and succeeds cleanly once heated to 60–70°C with Mn²⁺ autocatalysis', () => {
  let s = createInitialTitrationState('oxalic_acid', 19.5);
  s = pipetteAnalyteIntoFlask(s, 'oxalic_acid');
  s = addAcidToFlask(s, 'dil_h2so4');

  // Cold titration -> stalled kinetics
  s = dispenseBuretteDrop(s, 0.1);
  assert.equal(s.activeFailure?.code, 'oxalic_too_cold');

  // Heat conical flask over blue flame to ~65°C
  s = stepTitrationPhysics(s, 2.8, true, 'blue');
  assert.ok(s.flaskTempC >= 60);
  assert.equal(s.activeFailure, null);

  // Continue titrating to exact equivalence (19.50 mL total)
  s = dispenseBuretteDrop(s, 19.4);
  assert.equal(s.autocatalystActive, true);
  assert.equal(s.endpointStatus, 'endpoint_reached');
});

test('Concordant volume detector identifies two valid trials within ±0.10 mL and ignores overshot trials', () => {
  const concordant = findConcordantVolume([
    { id: '1', trialNumber: 1, initialReadingMl: 0, finalReadingMl: 20.8, volumeUsedMl: 20.8, status: 'overshot', note: '' },
    { id: '2', trialNumber: 2, initialReadingMl: 0, finalReadingMl: 19.4, volumeUsedMl: 19.4, status: 'endpoint', note: '' },
    { id: '3', trialNumber: 3, initialReadingMl: 19.4, finalReadingMl: 38.85, volumeUsedMl: 19.45, status: 'endpoint', note: '' },
  ]);
  assert.equal(concordant, 19.43);
});
