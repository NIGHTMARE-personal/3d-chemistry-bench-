import { GuidedPractical } from './types';

export const GUIDED_PRACTICALS: GuidedPractical[] = [
  {
    id: 'phenol_identification',
    title: 'Functional Group Test for Phenol',
    syllabusTag: 'NCERT Unit 11 · Alcohols, Phenols & Ethers',
    objective:
      'Confirm the phenolic -OH group using Neutral FeCl₃ (violet complex), Bromine Water (white 2,4,6-tribromophenol ppt.), and aqueous NaOH (acidic character).',
    steps: [
      {
        id: 'ph-1',
        instruction: 'Pour Phenol (C₆H₅OH) into Test Tube 1.',
        hint: 'Drag the crimson-capped Phenol bottle over Tube 1 and hold click or Spacebar to pour.',
        check: (tubes) => (tubes[0]?.contents.phenol ?? 0) >= 0.8,
      },
      {
        id: 'ph-2',
        instruction: 'Add Neutral FeCl₃ to Tube 1 and observe the instant violet complex.',
        hint: 'Drag the amber-liquid Neutral FeCl₃ bottle from the upper shelf over Tube 1.',
        check: (tubes) => tubes[0]?.activeReaction?.id === 'phenol_fecl3',
      },
      {
        id: 'ph-3',
        instruction: 'In Tube 2, combine Phenol with Bromine Water (Br₂/H₂O) to precipitate 2,4,6-Tribromophenol.',
        hint: 'Pour Phenol then Br₂/H₂O into Tube 2 to see white crystals settle.',
        check: (tubes) =>
          tubes.some((t) => t.activeReaction?.id === 'phenol_bromine'),
      },
      {
        id: 'ph-4',
        instruction: 'In Tube 3, mix Phenol with NaOH (aq) to verify its acidic proton transfer.',
        hint: 'Pour Phenol and NaOH into Tube 3 and watch the exothermic temperature bump.',
        check: (tubes) =>
          tubes.some((t) => t.activeReaction?.id === 'phenol_naoh'),
      },
    ],
  },
  {
    id: 'aldehyde_vs_ketone',
    title: 'Distinguish Between Aldehyde & Ketone',
    syllabusTag: 'NCERT Unit 12 · Aldehydes, Ketones & Carboxylic Acids',
    objective:
      'Differentiate Acetaldehyde (CH₃CHO) from Acetone (CH₃COCH₃) using Tollens’ Silver Mirror Test and Fehling’s Test under gentle Bunsen heating.',
    steps: [
      {
        id: 'ak-1',
        instruction: 'Turn on the Bunsen Burner to a blue oxidizing flame.',
        hint: 'Click the Bunsen burner base or barrel twice to switch from Off → Yellow → Blue flame.',
        check: (_tubes, burnerMode) => burnerMode === 'blue',
      },
      {
        id: 'ak-2',
        instruction: "Pour Acetaldehyde + Tollens' Reagent into Tube 1, then drag Tube 1 over the flame (≥ 60°C).",
        hint: 'Watch the temperature gauge climb until metallic silver coats the inner glass wall.',
        check: (tubes) =>
          tubes.some(
            (t) =>
              t.activeReaction?.id === 'acetaldehyde_tollens' &&
              !t.activeReaction.waitingForHeat,
          ),
      },
      {
        id: 'ak-3',
        instruction: "Test Acetone + Tollens' Reagent in Tube 2 and heat it to confirm ketones do NOT form a mirror.",
        hint: 'Drag Tube 2 over the flame — read the Molecular X-Ray HUD to see why the C–C bond refuses to break.',
        check: (tubes) =>
          tubes.some(
            (t) =>
              t.activeReaction?.id === 'acetone_tollens_no_rxn' &&
              !t.activeReaction.waitingForHeat,
          ),
      },
      {
        id: 'ak-4',
        instruction: "Confirm with Fehling's Test: mix Acetaldehyde + Fehling's Solution in Tube 3 and heat (≥ 65°C).",
        hint: 'Blue Cu²⁺ reduces to a dense brick-red Cu₂O precipitate.',
        check: (tubes) =>
          tubes.some(
            (t) =>
              t.activeReaction?.id === 'acetaldehyde_fehlings' &&
              !t.activeReaction.waitingForHeat,
          ),
      },
    ],
  },
  {
    id: 'aryl_halide_inertness',
    title: 'Why Chlorobenzene Resists NaOH',
    syllabusTag: 'NCERT Unit 10 · Haloalkanes & Haloarenes',
    objective:
      'Compare nucleophilic substitution resistance in Chlorobenzene against Ethanol oxidation to master resonance and bond-order effects.',
    steps: [
      {
        id: 'ah-1',
        instruction: 'Mix Chlorobenzene (C₆H₅Cl) and NaOH (aq) in Tube 1.',
        hint: 'Drag Chlorobenzene (teal cap) and NaOH (blue cap) into Tube 1.',
        check: (tubes) =>
          tubes.some((t) => t.activeReaction?.id === 'chlorobenzene_naoh_no_rxn'),
      },
      {
        id: 'ah-2',
        instruction: 'Heat Tube 1 over the Bunsen burner — observe that C–Cl still refuses to break at lab pressure.',
        hint: 'Turn on the burner and hold Tube 1 in the flame until temperature exceeds 60°C.',
        check: (tubes) =>
          tubes.some(
            (t) =>
              t.activeReaction?.id === 'chlorobenzene_naoh_no_rxn' &&
              t.temperatureC >= 60,
          ),
      },
      {
        id: 'ah-3',
        instruction: 'In Tube 2, test Ethanol + Acidified KMnO₄ and heat gently to see α-C–H oxidation decolorize purple MnO₄⁻.',
        hint: 'Pour Ethanol and purple KMnO₄ into Tube 2, then warm it over the flame.',
        check: (tubes) =>
          tubes.some(
            (t) =>
              t.activeReaction?.id === 'ethanol_kmno4' &&
              !t.activeReaction.waitingForHeat,
          ),
      },
    ],
  },
];
