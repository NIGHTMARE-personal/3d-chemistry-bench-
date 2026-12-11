<div align="center">

<img src="docs/screenshots/banner.jpg" alt="ChemBench 3D — 3D Virtual Lab & Molecular X-Ray Engine" width="100%" />

### Interactive 3D Virtual Chemistry Laboratory & First-Principles Molecular X-Ray Engine

[![Runtime](https://img.shields.io/badge/Runtime-React_19_+_Three.js-0ea5e9?style=for-the-badge&logo=threedotjs&logoColor=white)](#architecture-overview)
[![Engine](https://img.shields.io/badge/Physics-Qualitative_+_Titration_+_X--Ray-10b981?style=for-the-badge)](#three-laboratory-workspaces)
[![Syllabus](https://img.shields.io/badge/Curriculum-NCERT_&_MP_Board_Class_12-ddb568?style=for-the-badge)](#three-laboratory-workspaces)
[![License](https://img.shields.io/badge/License-MIT-64748b?style=for-the-badge)](LICENSE)

*Tactile pick-up-and-pour 3D glassware, real-time thermal kinetics, spectroscopic flame tests, volumetric KMnO₄ redox titrations, and continuous 3D Molecular X-Ray reaction coordinate inspection.*

</div>

---

## Live 3D Laboratory Showcase

| Organic Functional-Group Bench | Qualitative Salt Analysis & Flame Lab |
| :---: | :---: |
| <img src="docs/screenshots/01-organic-workbench.png" alt="Organic Chemistry 3D Bench with Lit Bunsen Burner" width="100%" /> | <img src="docs/screenshots/02-salt-flame-lab.png" alt="Qualitative Salt Analysis Bench & Physical Chemistry HUD" width="100%" /> |
| **Volumetric `KMnO₄` Redox Titration Rig** | **3D Molecular X-Ray Engine (`S_N2` Transition State `‡`)** |
| <img src="docs/screenshots/03-titration-rig.png" alt="Volumetric KMnO4 Titration Rig & Concordant Record Log" width="100%" /> | <img src="docs/screenshots/04-molecular-xray.png" alt="3D Molecular X-Ray Planar sp2 Transition State with Orbitals" width="100%" /> |

---

## Architecture Overview

**ChemBench 3D** replaces static multiple-choice chemistry apps with a stateful WebGL benchtop built on **Three.js**, **React 19**, and an **Express + Gemini AI** reasoning server (`server.ts`). Every macroscopic observation — color shifts, precipitates, silver mirror deposition, gas evolution, flame emission lines, and titration overshoot — is computed deterministically by pure TypeScript chemistry engines before optional AI viva grading or mechanistic interrogation.

```text
src/
├── chemistry/
│   ├── reactionEngine.ts      # Thermal & stoichiometric rules for organic functional-group bench
│   ├── reactions.ts           # 12 organic reaction rules (FeCl₃, Br₂/H₂O, Tollens', Fehling's, KMnO₄, etc.)
│   ├── saltAnalysis.ts        # 8 salts, Group 0–V cation/anion dry & wet tests, Planck eV flame spectra
│   ├── titrationEngine.ts     # 50 mL burette 0.05 mL drop physics, Mohr's salt & heated Oxalic acid rules
│   ├── practicals.ts          # Guided multi-step NCERT board practicals
│   └── reagents.ts            # Physical reagent metadata, colors, molarities & shelf topology
├── lab/
│   ├── LabSceneController.ts  # 3,287-line Three.js WebGL scene, raycast pickup/pour, Burner & Meniscus physics
│   ├── geometries.ts          # Glassware rigs (test tubes, rack, reagent bottles, droppers, Bunsen burner)
│   ├── saltGeometries.ts      # Salt jars, platinum wire loop, watch glass, spatula & wash bottle rigs
│   ├── titrationGeometries.ts # Retort stand, burette stopcock, volumetric pipette & swirling conical flask
│   └── audio.ts               # Zero-dependency procedural Web Audio lab foley (glass clinks, pouring, burner)
├── molecular/
│   ├── molecularEngine.ts     # 1,453-line 3D atomic kinematics & reaction coordinate engine (SN2, SN1, Phenol +R)
│   └── MolecularXRaySceneController.ts # WebGL orbital lobes, bond-order interpolation & angle-arc renderer
├── tutor/ & report/
│   ├── labContext.ts          # Serializes live glassware, thermal & molecular state into structured LLM context
│   └── labReport.ts           # Temperature logs, salt observation capture & downloadable lab record export
└── server.ts                  # Express API with 7 structured JSON-schema endpoints powered by @google/genai
```

---

## Three Laboratory Workspaces

### 1. Organic Functional Group Bench
- **Interactive 3D Glassware**: Raycast drag-and-drop reagent bottles, dropper pipettes, test tubes, and a dual-stage Bunsen burner (`Off → Yellow Luminous → Blue Oxidizing`).
- **Thermal Gates & Non-Reactions**: Models reactions requiring sustained heat (e.g., Acetaldehyde Tollens' Silver Mirror & Fehling's Cu₂O brick-red precipitate) alongside explicit mechanistic non-reactions (Acetone vs Tollens'/Fehling's, Chlorobenzene vs NaOH).
- **Curved-Arrow SVG Diagrams**: Step-by-step electron flow (`MechanismSvg.tsx`) pairing nucleophile, electrophile, bond polarity, resonance stability, and common board exam traps.

### 2. Qualitative Salt Analysis & Flame Emission Lab
- **8 NCERT Salt Profiles**: `CuSO₄·5H₂O`, `FeCl₃`, `CaCO₃`, `Pb(NO₃)₂`, `BaCl₂·2H₂O`, `NH₄Cl`, `SrCl₂·6H₂O`, and `NaCl`.
- **Planck Spectroscopy (`computePhotonEnergyEv`)**: Platinum wire flame tests compute photon transition energies ($E = hc / \lambda$) across diagnostic wavelengths (`Ca²⁺` 622 nm brick-red, `Ba²⁺` 524 nm apple-green, `Cu²⁺` 510 nm bluish-green, `Sr²⁺` 674 nm crimson, `Na⁺` 589 nm D-doublet).
- **Unknown Salt Practical Exam (`UnknownSaltExamModal.tsx`)**: Blind salt assignment with wet Group 0–V reagent testing, observation logging, and AI viva evaluation.

### 3. Volumetric KMnO₄ Redox Titration Rig
- **Burette Drop Resolution**: Interactive stopcock dispensing down to `0.05 mL` single drops on a `50.0 mL` graduated burette into a `20.0 mL` pipetted analyte flask.
- **Kinetics & Failure Modes**: Supports room-temperature `M/20` Mohr's Salt (`1:5` ratio) and `60°C–70°C` Oxalic Acid (`2:5` autocatalytic `Mn²⁺` titration), explicitly modeling brown `MnO₂` precipitation when dil. `H₂SO₄` is omitted.
- **Concordant Record Panel (`TitrationRecordPanel.tsx`)**: Computes molarity ($M_1V_1 / n_1 = M_2V_2 / n_2$) and strength in $\text{g/L}$.

### 4. First-Principles Molecular X-Ray Engine
- Scrub continuously across reaction coordinates (`0 → 1`) for **$\text{S}_\text{N}2$ Backside Attack & Walden Inversion** (`CH₃Br` through steric 2° substrates), **$\text{S}_\text{N}1$ Planar $sp^2$ Carbocation Formation**, and **Phenol $+\text{R}$ Delocalization** with live hybridization state readouts, angle arcs, orbital lobes, and energy-profile landmarks.

---

## AI Viva & Diagnostics API (`server.ts`)

| Endpoint | Responsibility | Structured Output |
| :--- | :--- | :--- |
| `POST /api/tutor/diagnose` | Failed experiment diagnostician | Physical chemistry principles, missing condition, 1-line fix hint |
| `POST /api/tutor/quiz` | Socratic mechanism quizzer | Contextual MCQ tied to the exact glassware state |
| `POST /api/tutor/grade` | Written mechanism answer grader | Analytical critique & conceptual rubric score |
| `POST /api/tutor/chat` | Context-aware follow-up mentor | Socratic dialogue anchored to `LabContextSnapshot` |
| `POST /api/tutor/salt-exam-grade` | Unknown salt practical examiner | Verifies cation/anion identification against wet/flame observations |
| `POST /api/tutor/titration-grade` | Volumetric calculation examiner | Audits concordant volume math, molarity & viva reasoning |
| `POST /api/tutor/molecular-angle` | 3D X-Ray geometry explainer | Explains exact bond angle/hybridization shift at current reaction coordinate |

---

## Local Setup & Verification

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Set GEMINI_API_KEY inside .env for AI Lab Mentor endpoints

# 3. Typecheck, run deterministic chemistry/physics tests, and build
npm run lint
npm run build

# 4. Launch full-stack dev server (Express + Vite HMR)
npm run dev
```

<div align="center">

<sub>Engineered by <b>NIGHTMARE</b> &bull; Built under <b>NIGHTMARE-PROJECTS</b> &bull; MIT Licensed</sub>

</div>
