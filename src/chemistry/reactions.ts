import { REAGENTS } from './reagents';
import { ReactionResult, ReagentId } from './types';

interface ReactionRule {
  required: ReagentId[];
  build: (temperatureC: number) => ReactionResult;
}

export const REACTION_RULES: ReactionRule[] = [
  // 1. Phenol + Neutral FeCl3 -> Instant Deep Violet Complex
  {
    required: ['phenol', 'fecl3'],
    build: () => ({
      id: 'phenol_fecl3',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Ferric Chloride Test for Phenols',
      shortStatus: 'Violet Complex Formed',
      balancedEquation: '6 C₆H₅OH + FeCl₃ (neutral)  ⟶  [Fe(OC₆H₅)₆]³⁻ (Deep Violet) + 3 H⁺ + 3 HCl',
      macroscopicObservation:
        'Instant transformation from pale amber-yellow to an intense, royal deep-violet coloration throughout the solution.',
      effectType: 'color_change',
      resultLiquidHex: '#4c1d95',
      resultLiquidOpacity: 0.94,
      diagramId: 'phenol_fecl3',
      why: {
        nucleophile: {
          species: 'Phenoxide Oxygen (lone pairs on –OH)',
          formula: 'C₆H₅O⁻ / C₆H₅ÖH',
          reason:
            'Resonance with the benzene ring makes phenolic –OH acidic enough to deprotonate easily, generating an electron-rich phenoxide oxygen ligand.',
        },
        electrophile: {
          species: 'Ferric Ion (Lewis Acid)',
          formula: 'Fe³⁺ (3d⁵)',
          reason:
            'High +3 charge density and vacant d/s/p orbitals make Fe³⁺ strongly electron-deficient and eager to accept lone pairs from six oxygen donors.',
        },
        bondPolarity:
          'Phenolic O(δ⁻)–H(δ⁺) is polarized because the sp² aryl ring withdraws electron density by –I effect while stabilizing the conjugate base via resonance.',
        resonanceAndStability:
          'The resulting octahedral coordination complex [Fe(OC₆H₅)₆]³⁻ exhibits Ligand-to-Metal Charge Transfer (LMCT): electrons jump from filled π orbitals of phenoxide into half-filled 3d orbitals of Fe³⁺, absorbing yellow-green light and transmitting intense violet.',
        drivingForce:
          'Six strong Fe–O coordinate covalent bonds + high chelation/ligand-field stabilization energy make the violet complex thermodynamically favored immediately at room temperature.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Polarization & Phenoxide Ionization',
          electronMoveSummary: 'O–H σ-bond electrons shift onto Oxygen',
          explanation:
            'In neutral aqueous medium, phenol slightly ionizes to phenoxide ion (C₆H₅O⁻). The negative charge delocalizes into the ortho/para carbons of the aromatic ring.',
          highlightRole: 'Generates the active oxygen nucleophile',
        },
        {
          stepNumber: 2,
          title: 'Coordinate Nucleophilic Attack on Fe³⁺',
          electronMoveSummary: 'Phenoxide lone pair → vacant Fe³⁺ orbital',
          explanation:
            'Six phenoxide oxygen atoms donate electron pairs to the electron-deficient Fe³⁺ center, displacing chloride and aqua ligands in rapid succession.',
          highlightRole: 'Lewis acid–base coordination',
        },
        {
          stepNumber: 3,
          title: 'Charge-Transfer Violet Complex',
          electronMoveSummary: 'Phenoxide π → Fe(III) 3d (LMCT)',
          explanation:
            'The hexaphenoxidoferrate(III) complex [Fe(OC₆H₅)₆]³⁻ forms instantaneously. Ligand-to-Metal Charge Transfer absorbs visible light around 560 nm, giving the diagnostic deep violet hue.',
          highlightRole: 'Diagnostic optical signature',
        },
      ],
      examNote: {
        boardTip:
          'Write the exact complex formula [Fe(OC₆H₅)₆]³⁻ (or Fe(OC₆H₅)₃ in simplified MP Board keys) and specify "neutral FeCl₃" — not plain FeCl₃.',
        commonTrap:
          'Why must FeCl₃ be NEUTRAL? Commercial FeCl₃ contains free HCl from hydrolysis. Excess H⁺ suppresses phenol ionization (Le Chatelier’s principle), preventing phenoxide formation and ruining the violet test!',
        vivaQuestions: [
          {
            q: 'Does Ethanol (C₂H₅OH) give this violet coloration with neutral FeCl₃?',
            a: 'No. Aliphatic alcohols lack benzene-ring resonance stabilization, so they do not form sufficient alkoxide ions in neutral water to coordinate strongly with Fe³⁺.',
          },
          {
            q: 'How is neutral FeCl₃ prepared in the school lab?',
            a: 'By adding dilute NH₄OH dropwise to aqueous FeCl₃ until a faint brown Fe(OH)₃ precipitate just persists, then filtering or dissolving it with a minimal drop of FeCl₃.',
          },
        ],
      },
    }),
  },

  // 2. Phenol + Bromine Water -> White 2,4,6-Tribromophenol Precipitate
  {
    required: ['phenol', 'bromine'],
    build: () => ({
      id: 'phenol_bromine',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Bromination of Phenol (Bromine Water Test)',
      shortStatus: 'White Precipitate (2,4,6-Tribromophenol)',
      balancedEquation: 'C₆H₅OH + 3 Br₂ (aq)  ⟶  2,4,6-Tribromophenol (White ↓) + 3 HBr',
      macroscopicObservation:
        'Orange-brown bromine water immediately decolorizes as dense white flocculent crystals of 2,4,6-tribromophenol precipitate and settle at the bottom.',
      effectType: 'white_precipitate',
      resultLiquidHex: '#e2e8f0',
      resultLiquidOpacity: 0.72,
      precipitateHex: '#f8fafc',
      precipitateDensity: 1.0,
      diagramId: 'phenol_bromine',
      why: {
        nucleophile: {
          species: 'Electron-Rich Benzene Ring (C2, C4, C6)',
          formula: 'C₆H₅O⁻ (ortho & para carbons)',
          reason:
            'In polar water, phenol ionizes partly to phenoxide ion. The –O⁻ / –OH lone pairs push electron density strongly (+M resonance) onto the ortho and para positions.',
        },
        electrophile: {
          species: 'Polarized Bromine Molecule',
          formula: 'Br(δ⁺)–Br(δ⁻)',
          reason:
            'Even without a Lewis acid catalyst (like FeBr₃), the hyper-activated ring + polar H₂O solvent polarizes the Br–Br bond so Br(δ⁺) acts as a potent electrophile.',
        },
        bondPolarity:
          'Induced dipole in Br(δ⁺)–Br(δ⁻) aligns directly above the electron-dense π cloud at C2, C4, and C6 of phenol.',
        resonanceAndStability:
          'Attack at ortho/para generates a carbocation (arenium / σ-complex) that is heavily stabilized by an extra resonance structure where oxygen donates a lone pair to form a C=O⁺H double bond.',
        drivingForce:
          'Loss of H⁺ restores aromaticity (36 kcal/mol stabilization). Because activation is so strong in water, substitution does not stop at monobromo-phenol — all three activated sites (2, 4, 6) brominate instantly, yielding insoluble white 2,4,6-tribromophenol.',
      },
      steps: [
        {
          stepNumber: 1,
          title: '+M Ring Activation & Br₂ Polarization',
          electronMoveSummary: 'O lone pair → C=O π; ring π → Br(δ⁺)',
          explanation:
            'Phenoxide/phenol oxygen pushes electron density into the ring at ortho and para carbons. The electron-rich π cloud attacks Br(δ⁺)–Br(δ⁻), expelling Br⁻.',
          highlightRole: 'No FeBr₃ catalyst needed!',
        },
        {
          stepNumber: 2,
          title: 'Resonance-Stabilized Arenium σ-Complex',
          electronMoveSummary: 'Positive charge delocalizes onto O atom',
          explanation:
            'A temporary non-aromatic cyclohexadienyl cation forms, stabilized by oxygen’s lone pair forming a strong C=O⁺ resonance contributor.',
          highlightRole: 'Lowers activation energy dramatically',
        },
        {
          stepNumber: 3,
          title: 'Deprotonation & Triple Substitution',
          electronMoveSummary: 'C–H σ-bond → aromatic π-ring (×3)',
          explanation:
            'Br⁻/H₂O abstracts H⁺ to restore aromaticity. The same rapid sequence repeats at the remaining ortho and para positions, precipitating insoluble white 2,4,6-tribromophenol.',
          highlightRole: 'Insoluble white solid shifts equilibrium forward',
        },
      ],
      examNote: {
        boardTip:
          'Always contrast polar solvent (Br₂/H₂O → 2,4,6-tribromophenol white ppt) with non-polar solvent (Br₂ in CS₂/CHCl₃ at 273 K → predominantly p-bromophenol).',
        commonTrap:
          'Students frequently write monobromophenol for Bromine Water! In aqueous medium, phenol ionizes to the ultra-activating phenoxide ion (C₆H₅O⁻), making trisubstitution unavoidable.',
        vivaQuestions: [
          {
            q: 'Why is no Lewis acid catalyst like FeBr₃ required here, unlike benzene bromination?',
            a: 'The –OH group (and phenoxide ion in water) strongly activates the benzene ring via +M resonance, making the ring nucleophilic enough to polarize Br₂ on its own.',
          },
          {
            q: 'Why does Br₂ in CS₂ give only monobromination?',
            a: 'Non-polar CS₂ suppresses phenol ionization into phenoxide ion and reduces Br₂ polarization, moderating reactivity so only one Br enters (mainly para due to less steric hindrance).',
          },
        ],
      },
    }),
  },

  // 3. Phenol + NaOH -> Clear Homogeneous Salt + Slight Exothermic Rise
  {
    required: ['phenol', 'naoh'],
    build: () => ({
      id: 'phenol_naoh',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Acidic Nature of Phenol (Sodium Phenoxide Formation)',
      shortStatus: 'Sodium Phenoxide · Exothermic',
      balancedEquation: 'C₆H₅OH + NaOH (aq)  ⟶  C₆H₅O⁻Na⁺ (Clear Solution) + H₂O   (ΔH < 0)',
      macroscopicObservation:
        'Phenol dissolves completely into a crystal-clear, homogeneous aqueous solution accompanied by a mild exothermic temperature rise (+7°C).',
      effectType: 'exothermic_clear',
      resultLiquidHex: '#e0f2fe',
      resultLiquidOpacity: 0.56,
      exothermicDeltaC: 7,
      diagramId: 'phenol_naoh',
      why: {
        nucleophile: {
          species: 'Hydroxide Ion (Strong Brønsted Base)',
          formula: 'OH⁻',
          reason:
            'Concentrated negative charge on a small electronegative oxygen atom gives OH⁻ high proton affinity (pKa of H₂O = 15.7).',
        },
        electrophile: {
          species: 'Acidic Phenolic Proton',
          formula: 'H(δ⁺) on C₆H₅O–H',
          reason:
            'Because the phenolic oxygen lone pair delocalizes into the benzene ring, oxygen bears partial positive charge and pulls the O–H bond pair strongly toward itself.',
        },
        bondPolarity:
          'O(δ⁻)–H(δ⁺) in phenol (pKa ≈ 10) is far more polarized than in ethanol (pKa ≈ 16).',
        resonanceAndStability:
          'After H⁺ leaves, the phenoxide ion (C₆H₅O⁻) spreads its negative charge across oxygen AND three ring carbons (ortho/para) without charge separation — making phenoxide vastly more stable than neutral phenol’s charge-separated resonance forms.',
        drivingForce:
          'Stronger acid (Phenol, pKa 10) + Stronger base (OH⁻) → Weaker acid (H₂O, pKa 15.7) + Resonance-stabilized weaker base (C₆H₅O⁻), releasing heat.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Base Approach to Polarized O–H',
          electronMoveSummary: 'OH⁻ lone pair → phenolic H(δ⁺)',
          explanation:
            'Hydroxide ion approaches the electron-poor phenolic hydrogen, whose O–H bond is weakened by the sp² ring’s electron pull.',
          highlightRole: 'Fast proton transfer (diffusion-controlled)',
        },
        {
          stepNumber: 2,
          title: 'O–H Bond Cleavage & Water Release',
          electronMoveSummary: 'O–H σ-bond electrons → Phenolic O',
          explanation:
            'The O–H bond breaks heterolytically, forming a neutral H₂O molecule and leaving a negatively charged oxygen on the aromatic ring.',
          highlightRole: 'Exothermic H–OH bond formation',
        },
        {
          stepNumber: 3,
          title: 'Phenoxide Resonance Stabilization',
          electronMoveSummary: 'O⁻ lone pair delocalizes into C2, C4, C6',
          explanation:
            'The negative charge spreads across the aromatic π-system via 4 equivalent/low-energy resonance contributors, locking the salt C₆H₅O⁻Na⁺ stably in aqueous solution.',
          highlightRole: 'Explains why phenol dissolves in NaOH but ethanol does not react',
        },
      ],
      examNote: {
        boardTip:
          'In NCERT & MP Board exams, draw the 5 resonance structures of phenoxide ion and highlight NO charge separation vs phenol’s charge-separated contributors.',
        commonTrap:
          'Phenol reacts with NaOH (strong base) but does NOT liberate CO₂ with NaHCO₃ (weak base) — that is the classic test to distinguish Phenol from Carboxylic Acids!',
        vivaQuestions: [
          {
            q: 'Why is phenol acidic while ethanol is practically neutral toward NaOH?',
            a: 'Ethoxide ion (C₂H₅O⁻) has its negative charge localized on oxygen and destabilized by the +I ethyl group, whereas phenoxide ion delocalizes its negative charge over the benzene ring.',
          },
          {
            q: 'What happens if you add an electron-withdrawing group like –NO₂ at the para position?',
            a: 'Acidity increases dramatically (p-nitrophenol has pKa ≈ 7.1) because –NO₂ stabilizes the phenoxide negative charge by both –M and –I effects.',
          },
        ],
      },
    }),
  },

  // 4. Acetaldehyde + Tollens' Reagent (+ Heat) -> Silver Mirror
  {
    required: ['acetaldehyde', 'tollens'],
    build: (temperatureC: number) => {
      const heated = temperatureC >= 60;
      return {
        id: 'acetaldehyde_tollens',
        isReaction: true,
        requiresHeat: true,
        minTempC: 60,
        waitingForHeat: !heated,
        ncertName: "Tollens' Silver Mirror Test",
        shortStatus: heated
          ? 'Silver Mirror Deposited (Ag⁰)'
          : 'Heat Tube Over Burner (≥ 60°C)',
        balancedEquation:
          'CH₃CHO + 2 [Ag(NH₃)₂]⁺ + 3 OH⁻  —(Δ)⟶  CH₃COO⁻ + 2 Ag↓ (Silver Mirror) + 4 NH₃ + 2 H₂O',
        macroscopicObservation: heated
          ? 'A brilliant, reflective metallic silver mirror coats the inner borosilicate wall of the test tube as Ag⁺ reduces to elemental Ag(s).'
          : 'Clear, colorless solution at room temperature. Drag the test tube over the lit Bunsen burner (≥ 60°C) to supply the activation energy for silver mirror deposition.',
        effectType: 'silver_mirror',
        resultLiquidHex: heated ? '#cbd5e1' : '#e2e8f0',
        resultLiquidOpacity: heated ? 0.62 : 0.54,
        silverMirrorStrength: heated ? 0.94 : 0,
        diagramId: 'acetaldehyde_tollens',
        why: {
          nucleophile: {
            species: 'Hydroxide Ion & Aldehydic Hydride (H⁻)',
            formula: 'OH⁻ → gem-diol → H⁻ transfer',
            reason:
              'OH⁻ attacks the unhindered carbonyl carbon first, creating an electron-rich tetrahedral intermediate that readily donates electrons (via its C–H bond) to Ag⁺.',
          },
          electrophile: {
            species: 'Carbonyl Carbon & Diamminesilver(I) Ion',
            formula: 'C(δ⁺)=O and [Ag(NH₃)₂]⁺',
            reason:
              'The carbonyl carbon is strongly δ⁺ due to oxygen’s electronegativity and small H atom; subsequently Ag⁺ accepts two electrons (2 × 1e⁻) to form stable metallic silver.',
          },
          bondPolarity:
            'Aldehydes possess a relatively weak, polarizable aldehydic C–H bond attached directly to the C(δ⁺)=O carbon.',
        resonanceAndStability:
          'Oxidation produces the carboxylate anion (CH₃COO⁻), whose negative charge is symmetrically delocalized across two equivalent oxygen atoms — an exceptionally stable product.',
        drivingForce:
          'Gentle heating (~60°C) overcomes the activation barrier for two single-electron transfers to Ag⁺, precipitating metallic Ag⁰ mirror and resonance-stabilized acetate ion.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'Nucleophilic Addition of OH⁻ to Carbonyl',
            electronMoveSummary: 'OH⁻ lone pair → C(δ⁺)=O; π-bond → O⁻',
            explanation:
              'In alkaline Tollens’ reagent, OH⁻ attacks the unhindered electrophilic carbonyl carbon of CH₃CHO, pushing the C=O π-electrons onto oxygen to form a tetrahedral alkoxide.',
            highlightRole: 'Easy attack because H has minimal steric bulk',
          },
          {
            stepNumber: 2,
            title: 'Thermal Oxidation & Electron Transfer to Ag⁺',
            electronMoveSummary: 'C–H electrons → Ag⁺ (×2) via heat (Δ)',
            explanation:
              'Warming above 60°C drives cleavage of the aldehydic C–H bond as two [Ag(NH₃)₂]⁺ ions accept electrons, reducing Ag(I) to neutral metallic silver atoms Ag⁰.',
            highlightRole: 'Why aldehydes react under mild oxidation',
          },
          {
            stepNumber: 3,
            title: 'Silver Mirror Nucleation & Acetate Formation',
            electronMoveSummary: 'Ag⁰ deposits on glass; CH₃COO⁻ stabilizes',
            explanation:
              'Metallic Ag⁰ atoms nucleate uniformly along the clean glass wall as a mirror finish, while acetic acid is instantly neutralized to resonance-stabilized CH₃COO⁻.',
            highlightRole: 'Confirms presence of –CHO group',
          },
        ],
        examNote: {
          boardTip:
            'Always balance the equation with 2 [Ag(NH₃)₂]⁺ + 3 OH⁻ and mention "warm water bath / gentle heating" (Δ). Both aliphatic AND aromatic aldehydes (like benzaldehyde) give Tollens’ test!',
          commonTrap:
            'Formic acid (HCOOH) and α-hydroxy ketones also give a positive Tollens’ test because HCOOH contains a hidden –CHO fragment and α-hydroxy ketones tautomerize in base.',
          vivaQuestions: [
            {
              q: 'Why do we use ammoniacal AgNO₃ instead of plain AgNO₃ + NaOH?',
              a: 'Plain AgNO₃ + NaOH precipitates brown Ag₂O. Excess NH₃ complexes Ag⁺ as soluble [Ag(NH₃)₂]⁺, allowing slow, uniform metallic silver deposition as a mirror.',
            },
            {
              q: 'Why must the test tube be thoroughly washed before Tollens’ test?',
              a: 'Grease or dirt prevents silver atoms from adhering evenly, causing dull black powdered Ag instead of a shiny mirror.',
            },
          ],
        },
      };
    },
  },

  // 5. Acetone + Tollens' Reagent (+ Heat) -> No Reaction (Crucial Negative Control!)
  {
    required: ['acetone', 'tollens'],
    build: (temperatureC: number) => {
      const heated = temperatureC >= 60;
      return {
        id: 'acetone_tollens_no_rxn',
        isReaction: false,
        requiresHeat: true,
        minTempC: 60,
        waitingForHeat: !heated,
        ncertName: "Negative Tollens' Test (Ketone Resistance)",
        shortStatus: heated
          ? 'No Silver Mirror (Ketone Resists Oxidation)'
          : 'Heat Tube to Verify Ketone Resistance',
        balancedEquation: 'CH₃COCH₃ + [Ag(NH₃)₂]⁺ / OH⁻  —(Δ)⟶  No Reaction (No Silver Mirror)',
        macroscopicObservation: heated
          ? 'Even above 60°C, the solution stays completely clear with ZERO silver mirror on the glass — clearly distinguishing Acetone (ketone) from Acetaldehyde (aldehyde).'
          : 'Clear mixture at room temperature. Heat over the Bunsen burner (≥ 60°C) to verify that ketones still refuse to reduce Tollens’ reagent.',
        effectType: 'no_reaction',
        resultLiquidHex: '#e2e8f0',
        resultLiquidOpacity: 0.52,
        diagramId: 'acetone_tollens_no_rxn',
        why: {
          nucleophile: {
            species: 'Hydroxide Ion (Reversible Only)',
            formula: 'OH⁻',
            reason:
              'Although OH⁻ can transiently approach acetone’s carbonyl, the two bulky –CH₃ groups sterically shield the carbon and donate +I electron density, weakening its electrophilicity.',
          },
          electrophile: {
            species: 'Mild Oxidant [Ag(NH₃)₂]⁺ (Too Weak!)',
            formula: 'Ag⁺ (E° = +0.37 V in NH₃)',
            reason:
              'Ammoniacal Ag⁺ is a mild oxidizing agent. It lacks the thermodynamic redox potential required to cleave a strong C–C σ-bond.',
          },
          bondPolarity:
            'Acetone has TWO strong C–C σ-bonds flanking C=O and ZERO aldehydic C–H bonds.',
          resonanceAndStability:
            'To oxidize a ketone into a carboxylic acid, a strong carbon–carbon bond (≈ 348 kJ/mol) must be broken (Popoff’s rule). Mild Tollens’ reagent cannot overcome this huge activation barrier.',
          drivingForce:
            'No thermodynamically accessible low-energy pathway exists at bench conditions — so the reactants remain completely unchanged.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'Electronic & Steric Shielding of Ketone C=O',
            electronMoveSummary: 'Two +I CH₃ groups reduce C(δ⁺) charge',
            explanation:
              'Both methyl groups push electron density inductively (+I) toward the carbonyl carbon and physically crowd it, making nucleophilic addition much less favorable than in acetaldehyde.',
            highlightRole: 'Lower electrophilicity than aldehydes',
          },
          {
            stepNumber: 2,
            title: 'Missing Aldehydic C–H Bond',
            electronMoveSummary: 'Strong C–C bond blocks oxidation',
            explanation:
              'Even if OH⁻ adds transiently, there is no hydrogen attached to the carbonyl carbon to depart as electrons/H⁻. Oxidation would require snapping a strong C–CH₃ σ-bond.',
            highlightRole: 'Key structural difference vs aldehydes',
          },
          {
            stepNumber: 3,
            title: 'Ag⁺ Remains Unreduced',
            electronMoveSummary: 'No electron transfer → Clear solution',
            explanation:
              'Mild [Ag(NH₃)₂]⁺ cannot break C–C bonds. Only drastic oxidants like hot conc. HNO₃ or acidic K₂Cr₂O₇ can oxidize ketones to shorter carboxylic acids.',
            highlightRole: 'Diagnostic negative test for ketones',
          },
        ],
        examNote: {
          boardTip:
            'In MP Board / NCERT "Distinguish between Propanal and Propanone" (or Ethanal and Propanone), always pair Tollens’ test with the exact structural reason: absence of aldehydic C–H bond.',
          commonTrap:
            'Do NOT say "ketones can never be oxidized". Say "ketones resist MILD oxidizing agents like Tollens’ and Fehling’s reagents because oxidation requires C–C bond cleavage under vigorous conditions."',
          vivaQuestions: [
            {
              q: 'How else can you chemically confirm Acetone positively if Tollens’ is negative?',
              a: 'Acetone gives a positive Iodoform test (yellow CHI₃ ppt with I₂/NaOH) because it contains a CH₃–C(=O)– group, and an orange-red precipitate with 2,4-DNP confirming a carbonyl group.',
            },
          ],
        },
      };
    },
  },

  // 6. Acetaldehyde + Fehling's Solution (+ Heat) -> Brick-Red Cu2O Precipitate
  {
    required: ['acetaldehyde', 'fehlings'],
    build: (temperatureC: number) => {
      const heated = temperatureC >= 65;
      return {
        id: 'acetaldehyde_fehlings',
        isReaction: true,
        requiresHeat: true,
        minTempC: 65,
        waitingForHeat: !heated,
        ncertName: "Fehling's Test for Aliphatic Aldehydes",
        shortStatus: heated
          ? 'Brick-Red Cu₂O Precipitate'
          : 'Heat Tube Over Burner (≥ 65°C)',
        balancedEquation:
          'CH₃CHO + 2 Cu²⁺ (Blue) + 5 OH⁻  —(Δ)⟶  CH₃COO⁻ + Cu₂O↓ (Brick-Red) + 3 H₂O',
        macroscopicObservation: heated
          ? 'Deep royal-blue Cu(II) solution fades as dense brick-red cuprous oxide (Cu₂O) micro-crystals precipitate and settle at the base of the tube.'
          : 'Deep royal-blue solution at room temperature. Hold the test tube over the Bunsen burner (≥ 65°C) to trigger Cu²⁺ reduction.',
        effectType: 'brick_red_precipitate',
        resultLiquidHex: heated ? '#3b738f' : '#1d4ed8',
        resultLiquidOpacity: heated ? 0.78 : 0.88,
        precipitateHex: '#b91c1c',
        precipitateDensity: heated ? 1.0 : 0,
        diagramId: 'acetaldehyde_fehlings',
        why: {
          nucleophile: {
            species: 'OH⁻ & Aldehydic C–H Electron Pair',
            formula: 'OH⁻ + CH₃CHO',
            reason:
              'OH⁻ adds to the unhindered carbonyl carbon, priming the aldehydic C–H bond to surrender two electrons under thermal activation.',
          },
          electrophile: {
            species: 'Alkaline Cu(II) Tartrate Complex',
            formula: 'Cu²⁺ (blue d⁹)',
            reason:
              'Tartrate ions keep Cu²⁺ dissolved in strong alkali (preventing Cu(OH)₂ precipitation) while letting Cu²⁺ accept one electron each to form insoluble Cu⁺ oxide.',
          },
          bondPolarity:
            'Highly polarized C(δ⁺)=O with an exposed, oxidizable C–H bond makes aliphatic aldehydes readily attackable.',
          resonanceAndStability:
            'Acetate anion (CH₃COO⁻) is stabilized by equivalent C–O resonance, while insoluble crystalline Cu₂O (d¹⁰ filled-shell Cu⁺) locks the redox equilibrium irreversibly forward.',
          drivingForce:
            'Heating above 65°C provides activation energy for 2 Cu²⁺ → 2 Cu⁺ (Cu₂O↓ brick-red) coupled with oxidation of ethanal to ethanoate.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'OH⁻ Attack on Aliphatic Aldehyde',
            electronMoveSummary: 'OH⁻ lone pair → C(δ⁺)=O',
            explanation:
              'Hydroxide attacks the electrophilic carbonyl carbon of CH₃CHO, forming a hydrated tetrahedral alkoxide intermediate.',
            highlightRole: 'Aliphatic –CHO is unhindered and reactive',
          },
          {
            stepNumber: 2,
            title: 'Thermal Reduction of Cu(II) to Cu(I)',
            electronMoveSummary: '2 e⁻ from C–H → 2 Cu²⁺ (Δ ≥ 65°C)',
            explanation:
              'Upon heating, the aldehydic C–H bond breaks, transferring two electrons to two blue Cu²⁺ tartrate ions, reducing them to Cu⁺.',
            highlightRole: 'Color shifts from blue toward reddish-orange',
          },
          {
            stepNumber: 3,
            title: 'Precipitation of Brick-Red Cu₂O',
            electronMoveSummary: '2 Cu⁺ + 2 OH⁻ → Cu₂O↓ + H₂O',
            explanation:
              'Cu⁺ ions combine immediately with OH⁻ to precipitate insoluble brick-red Cu₂O solid while the oxidized aldehyde remains in solution as CH₃COO⁻.',
            highlightRole: 'Confirms aliphatic aldehyde specifically',
          },
        ],
        examNote: {
          boardTip:
            'Fehling’s A = aqueous CuSO₄; Fehling’s B = alkaline sodium potassium tartrate (Rochelle salt). Mixed in equal volumes right before the test.',
          commonTrap:
            'HUGE BOARD EXAM FAVORITE: Aromatic aldehydes (like Benzaldehyde, C₆H₅CHO) give Tollens’ test, but do NOT give Fehling’s test! Because the benzene ring donates electron density (+M) into C=O, lowering its reactivity enough that the weaker oxidant Cu²⁺ cannot oxidize it.',
          vivaQuestions: [
            {
              q: 'What is the oxidation state of copper in the brick-red precipitate?',
              a: '+1 in Cu₂O (cuprous oxide), reduced from +2 in Fehling’s blue complex.',
            },
            {
              q: 'Why is Rochelle salt (tartrate) included in Fehling’s B?',
              a: 'It chelates Cu²⁺ ions so they stay soluble in alkaline NaOH instead of immediately precipitating as insoluble blue Cu(OH)₂.',
            },
          ],
        },
      };
    },
  },

  // 7. Acetone + Fehling's Solution (+ Heat) -> No Reaction
  {
    required: ['acetone', 'fehlings'],
    build: (temperatureC: number) => {
      const heated = temperatureC >= 65;
      return {
        id: 'acetone_fehlings_no_rxn',
        isReaction: false,
        requiresHeat: true,
        minTempC: 65,
        waitingForHeat: !heated,
        ncertName: "Negative Fehling's Test (Ketone)",
        shortStatus: heated
          ? 'No Brick-Red Precipitate (Remains Blue)'
          : 'Heat Tube Over Burner (≥ 65°C)',
        balancedEquation: 'CH₃COCH₃ + 2 Cu²⁺ + 5 OH⁻  —(Δ)⟶  No Reaction (Solution stays Royal Blue)',
        macroscopicObservation: heated
          ? 'Even upon heating above 65°C, the deep blue Cu²⁺ coloration stays completely intact with zero Cu₂O precipitate.'
          : 'Deep royal-blue mixture. Heat over the burner to confirm Acetone cannot reduce Cu²⁺.',
        effectType: 'no_reaction',
        resultLiquidHex: '#1d4ed8',
        resultLiquidOpacity: 0.88,
        diagramId: 'acetone_fehlings_no_rxn',
        why: {
          nucleophile: {
            species: 'OH⁻ (Blocked from Oxidative Cleavage)',
            formula: 'OH⁻',
            reason:
              'Acetone’s carbonyl carbon is flanked by two +I electron-donating methyl groups and has no oxidizable hydrogen attached to it.',
          },
          electrophile: {
            species: 'Cu²⁺ Tartrate (Very Mild Oxidant)',
            formula: 'Cu²⁺',
            reason:
              'Fehling’s reagent is an even milder oxidizing agent than Tollens’ reagent — completely incapable of breaking a C–C σ-bond.',
          },
          bondPolarity: 'No aldehydic C–H bond exists on CH₃–C(=O)–CH₃.',
          resonanceAndStability:
            'Breaking a strong C–C bond requires high activation energy that mild Cu²⁺ cannot supply.',
          drivingForce: 'Zero net redox driving force; Cu²⁺ remains in its +2 blue complex.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'Shielded Ketone Carbonyl',
            electronMoveSummary: 'Two +I methyls stabilize C(δ⁺)=O',
            explanation:
              'Electron donation and steric bulk of two methyl groups make acetone far less susceptible to alkaline oxidation than acetaldehyde.',
            highlightRole: 'No labile C–H site',
          },
          {
            stepNumber: 2,
            title: 'Cu²⁺ Fails to Cleave C–C Bond',
            electronMoveSummary: 'Redox potential insufficient',
            explanation:
              'Fehling’s Cu²⁺ is too mild to oxidize ketones; no electron transfer occurs even at 70–85°C.',
            highlightRole: 'Distinguishes aliphatic aldehydes from ketones',
          },
          {
            stepNumber: 3,
            title: 'Blue Solution Persists',
            electronMoveSummary: 'No Cu₂O formed',
            explanation:
              'The royal-blue Cu(II) tartrate color remains unchanged, providing clear negative confirmation for ketones.',
            highlightRole: 'Negative diagnostic outcome',
          },
        ],
        examNote: {
          boardTip:
            'Both Tollens’ and Fehling’s tests distinguish Acetaldehyde (positive) from Acetone (negative).',
          commonTrap:
            'Remember: Fehling’s test ONLY works for aliphatic aldehydes (not benzaldehyde, not ketones).',
          vivaQuestions: [
            {
              q: 'Which is a stronger oxidizing agent: Tollens’ reagent or Fehling’s solution?',
              a: 'Tollens’ reagent (Ag⁺) is slightly stronger — that is why Benzaldehyde gives Tollens’ test but fails Fehling’s test.',
            },
          ],
        },
      };
    },
  },

  // 8. Ethanol + Acidified KMnO4 -> Purple Decolorization
  {
    required: ['ethanol', 'kmno4'],
    build: (temperatureC: number) => {
      const heated = temperatureC >= 45;
      return {
        id: 'ethanol_kmno4',
        isReaction: true,
        requiresHeat: true,
        minTempC: 45,
        waitingForHeat: !heated,
        ncertName: 'Oxidation of Primary Alcohol by Acidified KMnO₄',
        shortStatus: heated
          ? 'Purple KMnO₄ Decolorized'
          : 'Warm Gently Over Burner (≥ 45°C)',
        balancedEquation:
          '5 C₂H₅OH + 4 MnO₄⁻ (Purple) + 12 H⁺  —(Δ)⟶  5 CH₃COOH + 4 Mn²⁺ (Colorless) + 11 H₂O',
        macroscopicObservation: heated
          ? 'The intense purple permanganate color discharges completely into a crystal-clear, colorless solution as Mn(+7) reduces to Mn(+2) and ethanol oxidizes to acetic acid.'
          : 'Deep purple mixture. Warm gently over the Bunsen burner (≥ 45°C) to accelerate oxidation of ethanol’s α-CH₂ hydrogens.',
        effectType: 'decolorization',
        resultLiquidHex: heated ? '#e2e8f0' : '#7e1d7c',
        resultLiquidOpacity: heated ? 0.5 : 0.9,
        effervescence: heated,
        diagramId: 'ethanol_kmno4',
        why: {
          nucleophile: {
            species: 'Primary Alcohol Oxygen & α-C–H Bonds',
            formula: 'CH₃–CH₂–OH',
            reason:
              'Ethanol has TWO α-hydrogens on the carbon bearing –OH, enabling smooth formation of a manganate ester followed by β-elimination to ethanal and rapid further oxidation to ethanoic acid.',
          },
          electrophile: {
            species: 'Permanganate Ion in Acidic Medium',
            formula: 'MnO₄⁻ / H⁺ (Mn in +7 state)',
            reason:
              'Mn(+7) has a d⁰ configuration with huge oxidizing power (E° = +1.51 V), eagerly pulling 5 electrons per Mn atom to reach stable half-filled d⁵ Mn²⁺.',
          },
          bondPolarity:
            'Polarized C–O and labile α-C–H bonds allow sequential 2-electron oxidations.',
          resonanceAndStability:
            'Mn²⁺ (3d⁵ half-filled subshell) is colorless and extraordinarily stable, while acetic acid (CH₃COOH) is the fully oxidized carboxylic acid endpoint.',
          drivingForce:
            'Large positive redox cell potential drives complete conversion of purple MnO₄⁻ to colorless Mn²⁺.',
        },
        steps: [
          {
            stepNumber: 1,
            title: 'Manganate Ester Formation',
            electronMoveSummary: 'Ethanol O lone pair → Mn(+7) center',
            explanation:
              'Protonated HMnO₄ accepts the alcohol oxygen’s lone pair to form a short-lived permanganate ester intermediate.',
            highlightRole: 'Links alcohol to oxidizing metal',
          },
          {
            stepNumber: 2,
            title: 'α-C–H Cleavage → Acetaldehyde',
            electronMoveSummary: 'α-C–H electrons → C=O π-bond',
            explanation:
              'Warming causes elimination of an α-hydrogen, forming the C=O double bond of acetaldehyde (CH₃CHO) while reducing Mn(+7).',
            highlightRole: 'Requires at least one α-H atom',
          },
          {
            stepNumber: 3,
            title: 'Further Oxidation to Ethanoic Acid & Colorless Mn²⁺',
            electronMoveSummary: 'Aldehydic C–H oxidized → CH₃COOH + Mn²⁺',
            explanation:
              'Because acidified KMnO₄ is a strong oxidant, acetaldehyde immediately oxidizes further to ethanoic acid (CH₃COOH) and purple MnO₄⁻ discharges completely to colorless Mn²⁺.',
            highlightRole: 'Tertiary alcohols fail this due to zero α-H',
          },
        ],
        examNote: {
          boardTip:
            'To stop primary alcohol oxidation at the ALDEHYDE stage (CH₃CHO), use PCC (Pyridinium chlorochromate) in CH₂Cl₂ — NOT KMnO₄, which oxidizes straight to carboxylic acid!',
          commonTrap:
            'Tertiary alcohols like tert-butanol have NO α-hydrogen on the C–OH carbon, so they resist mild oxidation with KMnO₄.',
          vivaQuestions: [
            {
              q: 'Why does the purple color disappear completely?',
              a: 'Deep purple MnO₄⁻ (charge-transfer band in Mn+7) is reduced to Mn²⁺(aq), whose spin-forbidden d-d transitions appear practically colorless.',
            },
          ],
        },
      };
    },
  },

  // 9. Acetaldehyde + Acidified KMnO4 -> Instant Purple Decolorization
  {
    required: ['acetaldehyde', 'kmno4'],
    build: () => ({
      id: 'acetaldehyde_kmno4',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Rapid Permanganate Oxidation of Aldehyde',
      shortStatus: 'Instant Purple Decolorization',
      balancedEquation:
        '5 CH₃CHO + 2 MnO₄⁻ (Purple) + 6 H⁺  ⟶  5 CH₃COOH + 2 Mn²⁺ (Colorless) + 3 H₂O',
      macroscopicObservation:
        'Deep purple KMnO₄ rapidly decolorizes to clear colorless solution even at room temperature as acetaldehyde oxidizes swiftly to ethanoic acid.',
      effectType: 'decolorization',
      resultLiquidHex: '#e2e8f0',
      resultLiquidOpacity: 0.52,
      diagramId: 'acetaldehyde_kmno4',
      why: {
        nucleophile: {
          species: 'Hydrated Aldehyde (Gem-Diol) C–H Bond',
          formula: 'CH₃CH(OH)₂',
          reason:
            'In aqueous acid, acetaldehyde rapidly equilibrates with its hydrate whose C–H bond is exceptionally easy to oxidize.',
        },
        electrophile: {
          species: 'Acidified Permanganate (Mn⁺⁷)',
          formula: 'MnO₄⁻ / H⁺',
          reason:
            'Strong +7 manganese oxidant readily accepts electrons from the exposed aldehydic C–H bond with low activation energy.',
        },
        bondPolarity: 'Labile aldehydic C–H bond flanked by electron-withdrawing oxygen.',
        resonanceAndStability:
          'Forms stable acetic acid (CH₃COOH) and half-filled 3d⁵ Mn²⁺.',
        drivingForce:
          'Strong thermodynamic oxidation potential + low steric barrier allow rapid decolorization without requiring strong heat.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Aldehyde Hydration in Aqueous Acid',
          electronMoveSummary: 'H₂O adds to protonated C=O⁺H',
          explanation:
            'Water adds across the carbonyl double bond of acetaldehyde to create a reactive gem-diol intermediate.',
          highlightRole: 'Primes the C–H bond for oxidation',
        },
        {
          stepNumber: 2,
          title: 'Rapid Electron Transfer to MnO₄⁻',
          electronMoveSummary: 'C–H electrons reduce Mn(+7) → Mn(+2)',
          explanation:
            'Permanganate strips electrons from the aldehydic C–H bond cleanly, oxidizing the carbon to a carboxyl group.',
          highlightRole: 'Much faster than alcohol oxidation',
        },
        {
          stepNumber: 3,
          title: 'Colorless Acetic Acid + Mn²⁺',
          electronMoveSummary: 'Purple MnO₄⁻ discharged completely',
          explanation:
            'The purple hue vanishes completely as Mn²⁺(aq) and ethanoic acid (CH₃COOH) remain in clear solution.',
          highlightRole: 'Confirms strong reducing nature of aldehydes',
        },
      ],
      examNote: {
        boardTip:
          'Aldehydes are oxidized effortlessly by both strong (KMnO₄, K₂Cr₂O₇) and mild (Tollens’, Fehling’s) oxidants to carboxylic acids with the SAME number of carbon atoms.',
        commonTrap:
          'Ketones like acetone do NOT decolorize cold/warm acidified KMnO₄ rapidly; they need drastic prolonged boiling and split into smaller acids.',
        vivaQuestions: [
          {
            q: 'Does the carbon chain length change when acetaldehyde oxidizes to acetic acid?',
            a: 'No! Both have 2 carbons because only the aldehydic C–H bond is oxidized — no C–C bond breaks.',
          },
        ],
      },
    }),
  },

  // 10. Chlorobenzene + NaOH -> No Reaction at Bench Conditions (Classic NCERT Haloarene concept!)
  {
    required: ['chlorobenzene', 'naoh'],
    build: () => ({
      id: 'chlorobenzene_naoh_no_rxn',
      isReaction: false,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Inertness of Aryl Halides to Nucleophilic Substitution',
      shortStatus: 'No Reaction (Needs Dow’s Process: 623 K, 300 atm)',
      balancedEquation: 'C₆H₅Cl + NaOH (aq)  —(Bench Temp)⟶  No Reaction   [Requires 623 K, 300 atm]',
      macroscopicObservation:
        'Chlorobenzene and aqueous NaOH remain unreactive (faintly immiscible clear layer) even when heated over the Bunsen burner — NO phenol is formed at atmospheric pressure.',
      effectType: 'no_reaction',
      resultLiquidHex: '#d8ebe9',
      resultLiquidOpacity: 0.62,
      diagramId: 'chlorobenzene_naoh_no_rxn',
      why: {
        nucleophile: {
          species: 'Hydroxide Ion (Repelled by π-Cloud)',
          formula: 'OH⁻',
          reason:
            'OH⁻ is negatively charged and experiences strong electrostatic repulsion from the electron-rich π-electron cloud of the benzene ring.',
        },
        electrophile: {
          species: 'sp² Carbon of C–Cl Bond (Shielded & Strong)',
          formula: 'C(sp²)–Cl (169 pm)',
          reason:
            'Backside SN2 attack is geometrically blocked by the benzene ring, while SN1 fails because the phenyl cation (C₆H₅⁺) is highly unstable.',
        },
        bondPolarity:
          'Chlorine’s lone pair conjugates into the ring (+M resonance), giving the C–Cl bond partial double-bond character (169 pm vs 177 pm in chloroalkanes).',
        resonanceAndStability:
          'Three combined barriers prevent substitution: (1) Partial double-bond C=Cl⁺ character, (2) Stronger s-character of sp² carbon holding electrons tighter, (3) Instability of phenyl cation.',
        drivingForce:
          'Activation energy is far too high for a lab Bunsen burner. Industrially (Dow’s Process), conversion to phenol demands 623 K and 300 atm pressure!',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Resonance Creates Partial C=Cl Double Bond',
          electronMoveSummary: 'Cl lone pair delocalizes into benzene ring',
          explanation:
            'A lone pair on chlorine overlaps with the aromatic π-system, shortening and strengthening the C–Cl bond from 177 pm (haloalkane) to 169 pm.',
          highlightRole: 'Bond is far harder to break',
        },
        {
          stepNumber: 2,
          title: 'Electronic Repulsion & Blocked Backside',
          electronMoveSummary: 'OH⁻ repelled by ring π-cloud; SN2 impossible',
          explanation:
            'The incoming OH⁻ nucleophile cannot approach from the backside (blocked by the ring) and is electrostatically repelled by the benzene π-electrons.',
          highlightRole: 'Both SN1 and SN2 pathways are closed',
        },
        {
          stepNumber: 3,
          title: 'No Bond Cleavage at Lab Conditions',
          electronMoveSummary: 'Reactants remain intact (needs 623 K / 300 atm)',
          explanation:
            'Without extreme Dow’s Process conditions (or strong –NO₂ groups at ortho/para positions), C–Cl stays intact and zero phenol forms.',
          highlightRole: 'High-yield NCERT Unit 10 concept',
        },
      ],
      examNote: {
        boardTip:
          'MP Board & CBSE favorite 3-mark question: "Why are haloarenes less reactive towards nucleophilic substitution than haloalkanes?" List all 4 NCERT points: (1) Resonance partial double-bond character, (2) sp² hybridization of C–X carbon, (3) Instability of phenyl cation, (4) Electronic repulsion.',
        commonTrap:
          'Adding –NO₂ groups at ortho/para positions (e.g. 2,4,6-trinitrochlorobenzene / picryl chloride) lowers the temperature all the way to warm water because –NO₂ withdraws charge via –M effect!',
        vivaQuestions: [
          {
            q: 'What are the exact industrial conditions for Dow’s Process?',
            a: 'Heating chlorobenzene with aqueous NaOH at 623 K and 300 atm pressure, followed by acidification with HCl to yield phenol.',
          },
        ],
      },
    }),
  },

  // 11. Phenol + conc. HCl -> No Reaction (Resonance C-O bond strength)
  {
    required: ['phenol', 'hcl'],
    build: () => ({
      id: 'phenol_hcl_no_rxn',
      isReaction: false,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Resistance of Phenolic C–O Bond to HCl Substitution',
      shortStatus: 'No Reaction (Partial C=O Double Bond)',
      balancedEquation: 'C₆H₅OH + HCl (conc.)  ⟶  No Substitution (C₆H₅Cl NOT formed)',
      macroscopicObservation:
        'Solution stays clear with no oily chlorobenzene layer or turbidity — unlike aliphatic alcohols (Lucas test), phenol refuses to undergo –OH replacement by Cl⁻.',
      effectType: 'no_reaction',
      resultLiquidHex: '#f1e4ea',
      resultLiquidOpacity: 0.62,
      diagramId: 'phenol_hcl_no_rxn',
      why: {
        nucleophile: {
          species: 'Chloride Ion (Too Weak to Displace Phenolic O)',
          formula: 'Cl⁻',
          reason:
            'Cl⁻ cannot perform backside SN2 attack through the aromatic ring, nor can the strong C(sp²)–O bond break to give an unstable phenyl cation.',
        },
        electrophile: {
          species: 'Phenolic C(sp²)–OH Bond',
          formula: 'C₆H₅–OH',
          reason:
            'Oxygen’s lone pair conjugates into the benzene ring, giving the C–O bond strong partial double-bond character (136 pm vs 142 pm in methanol).',
        },
        bondPolarity:
          'Strong sp² C–O bond resists cleavage; instead, phenol favors O–H cleavage or ring substitution.',
        resonanceAndStability:
          'Cleaving the C–O bond would sacrifice resonance stabilization and attempt to form an ultra-unstable phenyl cation.',
        drivingForce:
          'Activation barrier is insurmountable; therefore phenol cannot be converted into chlorobenzene using conc. HCl.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Lone-Pair Conjugation Strengthens C–O',
          electronMoveSummary: 'O lone pair → Benzene π-system',
          explanation:
            'Resonance imparts partial double-bond character to the C–O bond of phenol, shortening and stiffening it compared to ethanol.',
          highlightRole: 'C–O cleavage blocked',
        },
        {
          stepNumber: 2,
          title: 'Cl⁻ Cannot Perform SN1 or SN2',
          electronMoveSummary: 'Phenyl cation unstable; backside blocked',
          explanation:
            'Even if H⁺ protonates –OH weakly, the benzene ring prevents SN2 inversion and refuses to form C₆H₅⁺.',
          highlightRole: 'Contrast with Lucas test for 3° alcohols',
        },
        {
          stepNumber: 3,
          title: 'No Chlorobenzene Formed',
          electronMoveSummary: 'Mixture remains clear & unreacted',
          explanation:
            'Phenol stays intact. To make chlorobenzene, chemists use Sandmeyer’s reaction (from aniline diazonium salt) or direct Cl₂/FeCl₃ chlorination of benzene.',
          highlightRole: 'Key NCERT synthesis distinction',
        },
      ],
      examNote: {
        boardTip:
          'NCERT Exercise Question: "Why can aryl halides not be prepared by reaction of phenol with HCl?" Answer: Partial double-bond character of C–O bond due to resonance makes it too strong to cleave.',
        commonTrap:
          'Do not confuse Phenol + HCl with Ethanol + HCl/ZnCl₂ (Lucas reagent) — aliphatic alcohols have pure single sp³ C–O bonds that can be substituted.',
        vivaQuestions: [
          {
            q: 'Which reagent CAN cleave the C–O bond of phenol to yield benzene?',
            a: 'Heating phenol with Zinc dust (Zn) reduces it to benzene + ZnO.',
          },
        ],
      },
    }),
  },

  // 12. NaOH + HCl -> Strong Acid-Base Neutralization (Exothermic)
  {
    required: ['naoh', 'hcl'],
    build: () => ({
      id: 'naoh_hcl',
      isReaction: true,
      requiresHeat: false,
      minTempC: 25,
      waitingForHeat: false,
      ncertName: 'Strong Acid–Base Neutralization',
      shortStatus: 'Exothermic Neutralization (+12°C)',
      balancedEquation: 'HCl (aq) + NaOH (aq)  ⟶  NaCl (aq) + H₂O (l)   (ΔH° = −57.3 kJ/mol)',
      macroscopicObservation:
        'Clear, colorless aqueous solution forms instantaneously with a distinct exothermic temperature jump (+12°C) visible on the temperature gauge.',
      effectType: 'exothermic_clear',
      resultLiquidHex: '#e2f1fc',
      resultLiquidOpacity: 0.48,
      exothermicDeltaC: 12,
      diagramId: 'naoh_hcl',
      why: {
        nucleophile: {
          species: 'Hydroxide Ion',
          formula: 'OH⁻',
          reason:
            'Three lone pairs and a full negative charge make OH⁻ an eager electron-pair donor to protons.',
        },
        electrophile: {
          species: 'Hydronium Proton',
          formula: 'H⁺ (as H₃O⁺)',
          reason:
            'Completely ionized HCl supplies bare electron-deficient protons seeking a lone pair.',
        },
        bondPolarity: 'Direct electrostatic attraction between opposite full charges (H⁺ and OH⁻).',
        resonanceAndStability:
          'Formation of strong, neutral covalent O–H bonds in liquid water (H₂O) releases −57.3 kJ/mol of enthalpy.',
        drivingForce:
          'Almost zero activation energy and strongly exothermic covalent bond formation drive the reaction quantitatively to completion.',
      },
      steps: [
        {
          stepNumber: 1,
          title: 'Complete Ionization in Water',
          electronMoveSummary: 'HCl → H⁺ + Cl⁻ ; NaOH → Na⁺ + OH⁻',
          explanation:
            'Both strong electrolytes dissociate completely into hydrated ions; Na⁺ and Cl⁻ act purely as spectator ions.',
          highlightRole: 'Net ionic reaction: H⁺ + OH⁻ → H₂O',
        },
        {
          stepNumber: 2,
          title: 'Instant Proton–Hydroxide Combination',
          electronMoveSummary: 'OH⁻ lone pair → H⁺',
          explanation:
            'Hydroxide donates a lone pair directly to H⁺, forging a strong covalent O–H bond.',
          highlightRole: 'Diffusion-controlled reaction rate',
        },
        {
          stepNumber: 3,
          title: 'Exothermic Energy Release',
          electronMoveSummary: 'ΔH = −57.3 kJ/mol warms the tube',
          explanation:
            'The enthalpy of neutralization transfers directly to the aqueous solution, producing a crisp temperature spike on the thermometer.',
          highlightRole: 'Constant enthalpy for all strong acid + strong base pairs',
        },
      ],
      examNote: {
        boardTip:
          'Enthalpy of neutralization of any strong acid with any strong base is always constant at −57.3 kJ/mol because the net ionic change is always H⁺ + OH⁻ → H₂O.',
        commonTrap:
          'If a weak acid (like phenol or CH₃COOH) is neutralized instead, |ΔH| is slightly less than 57.3 kJ/mol because part of the energy is consumed in ionizing the weak acid.',
        vivaQuestions: [
          {
            q: 'Why did the liquid remain completely colorless even though a vigorous reaction occurred?',
            a: 'Both reactants and products (Na⁺, Cl⁻, H₂O) absorb only in the UV region and have no visible chromophores, so the signature evidence is the exothermic temperature rise.',
          },
        ],
      },
    }),
  },
];

export function buildUnknownMixExplanation(
  reagentIds: ReagentId[],
  mixedHex: string,
  mixedOpacity: number,
): ReactionResult {
  const names = reagentIds.map((id) => REAGENTS[id].name).join(' + ');
  const formulas = reagentIds.map((id) => REAGENTS[id].formula).join(' + ');

  const hasOrganicOnly = reagentIds.every((id) => REAGENTS[id].category === 'organic');
  const hasReagentOnly = reagentIds.every((id) => REAGENTS[id].category === 'reagent');
  const hasChlorobenzene = reagentIds.includes('chlorobenzene');
  const hasAcetone = reagentIds.includes('acetone');

  let specificWhy =
    'Neither species supplies a sufficiently polarized electrophile–nucleophile pair with an accessible low-energy transition state under bench conditions.';
  let barrier = 'High Activation Energy Barrier';

  if (hasOrganicOnly) {
    specificWhy =
      'Both liquids are neutral organic substrates with filled valence shells. Without an acid/base catalyst or an active electrophile/oxidant, they simply form a physical mixture with no covalent bond cleavage.';
    barrier = 'Neutral Substrates · No Catalyst or Oxidant';
  } else if (hasReagentOnly) {
    specificWhy =
      'These inorganic test reagents lack a complementary organic functional group (like –OH or –CHO) to undergo targeted redox, coordination, or electrophilic substitution here.';
    barrier = 'No Complementary Organic Substrate';
  } else if (hasChlorobenzene) {
    specificWhy =
      'Chlorobenzene’s C–Cl bond has strong partial double-bond character (+M resonance) and sp² carbon character, while the aromatic ring requires a strong Lewis acid catalyst (e.g., anhydrous AlCl₃/FeCl₃) for electrophilic substitution.';
    barrier = 'Resonance-Strengthened Aryl C–Cl Bond';
  } else if (hasAcetone) {
    specificWhy =
      'Acetone’s carbonyl is sterically and electronically shielded by two +I methyl groups and lacks an oxidizable aldehydic C–H bond, resisting mild reagents at bench conditions.';
    barrier = 'Steric Hindrance & Lack of Aldehydic C–H';
  }

  return {
    id: `no_rxn_${[...reagentIds].sort().join('_')}`,
    isReaction: false,
    requiresHeat: false,
    minTempC: 25,
    waitingForHeat: false,
    ncertName: 'Physical Mixture — No Chemical Reaction',
    shortStatus: `No Reaction · ${barrier}`,
    balancedEquation: `${formulas}  ⟶  Physical Mixture (No New Covalent Bonds)`,
    macroscopicObservation: `Mixing ${names} yields a blended physical mixture with no precipitate, no silver mirror, and no diagnostic chemical transformation.`,
    effectType: 'no_reaction',
    resultLiquidHex: mixedHex,
    resultLiquidOpacity: mixedOpacity,
    diagramId: 'generic_no_rxn',
    why: {
      nucleophile: {
        species: REAGENTS[reagentIds[0]].name,
        formula: REAGENTS[reagentIds[0]].formula,
        reason: `${REAGENTS[reagentIds[0]].polarityHint}. Insufficient nucleophilic drive against this partner.`,
      },
      electrophile: {
        species: REAGENTS[reagentIds[1] ?? reagentIds[0]].name,
        formula: REAGENTS[reagentIds[1] ?? reagentIds[0]].formula,
        reason: `${REAGENTS[reagentIds[1] ?? reagentIds[0]].polarityHint}. Lacks a low-barrier leaving group or redox sink here.`,
      },
      bondPolarity: specificWhy,
      resonanceAndStability:
        'Existing bonds in the reactants are already lower in free energy (more stable) than any intermediate these two species could form at ambient lab pressure.',
      drivingForce:
        'Because ΔG‡ (activation energy) is too high and no good leaving group or complementary redox pathway exists, molecules collide elastically without reacting.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Molecular Mixing & Elastic Collisions',
        electronMoveSummary: 'Intermolecular dispersion / dipole-dipole mixing only',
        explanation: `${names} mix physically in the test tube, encountering one another via thermal Brownian motion.`,
        highlightRole: 'No orbital overlap strong enough to break bonds',
      },
      {
        stepNumber: 2,
        title: 'Activation Barrier Check',
        electronMoveSummary: 'Collision energy < Eₐ (Activation Energy)',
        explanation: specificWhy,
        highlightRole: barrier,
      },
      {
        stepNumber: 3,
        title: 'Reactants Remain Chemically Unchanged',
        electronMoveSummary: 'Zero net electron transfer',
        explanation:
          'Try pairing a diagnostic Class 12 reagent with its matching functional group — e.g. Phenol + Neutral FeCl₃, Phenol + Br₂/H₂O, or Acetaldehyde + Tollens’ (+ Heat).',
        highlightRole: 'Experiment safely in Free Sandbox',
      },
    ],
    examNote: {
      boardTip:
        'Recognizing WHY two chemicals do NOT react is just as important in Class 12 Chemistry as memorizing reactions — NCERT questions routinely test selectivity!',
      commonTrap:
        'Never assume every pair of chemicals reacts. Always check: (1) Is there an electrophile + nucleophile match? (2) Is there a good leaving group or α/aldehydic C–H? (3) Does it need heat or a catalyst?',
      vivaQuestions: [
        {
          q: 'What three conditions are required for an organic reaction to occur?',
          a: 'Complementary electronic reactivity (nucleophile + electrophile or redox pair), proper collision orientation, and thermal energy exceeding the activation energy (Eₐ).',
        },
      ],
    },
  };
}
