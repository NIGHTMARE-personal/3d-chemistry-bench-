import React from 'react';
import { MechanismDiagramId } from '../chemistry/types';

interface MechanismSvgProps {
  diagramId: MechanismDiagramId;
  stepIndex: number; // 0, 1, 2
}

/**
 * Clean scientific SVG curved-arrow electron-movement diagrams for Class 12 NCERT reactions.
 * Cyan (#38bdf8) = Nucleophile / electron pair flow; Amber-Orange (#f97316) = Electrophile / δ+;
 * Emerald (#34d399) = Stabilized product.
 */
export const MechanismSvg: React.FC<MechanismSvgProps> = ({ diagramId, stepIndex }) => {
  const renderBenzene = (cx: number, cy: number, r = 26, aromaticCircle = true) => {
    const pts: string[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
    }
    return (
      <g>
        <polygon
          points={pts.join(' ')}
          fill="rgba(30, 41, 59, 0.45)"
          stroke="#cbd5e1"
          strokeWidth="1.8"
        />
        {aromaticCircle && (
          <circle
            cx={cx}
            cy={cy}
            r={r * 0.56}
            fill="none"
            stroke="#64748b"
            strokeWidth="1.3"
            strokeDasharray="3 2"
          />
        )}
      </g>
    );
  };

  const renderContent = () => {
    switch (diagramId) {
      case 'phenol_fecl3':
        if (stepIndex === 0) {
          return (
            <g>
              {renderBenzene(82, 84, 28)}
              <line x1="110" y1="84" x2="142" y2="84" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="148" y="89" fill="#38bdf8" fontSize="14" fontWeight="700">O</text>
              <circle cx="151" cy="72" r="2" fill="#38bdf8" />
              <circle cx="158" cy="72" r="2" fill="#38bdf8" />
              <line x1="163" y1="84" x2="188" y2="84" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="193" y="89" fill="#f97316" fontSize="14" fontWeight="700">H</text>
              <text x="144" y="64" fill="#38bdf8" fontSize="10">δ⁻</text>
              <text x="192" y="69" fill="#f97316" fontSize="10">δ⁺</text>
              {/* Curved arrow from O-H bond to O */}
              <path
                d="M 176 80 Q 168 58 157 70"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.8"
                markerEnd="url(#arrow-cyan)"
              />
              <text x="224" y="89" fill="#94a3b8" fontSize="14">⇌</text>
              {renderBenzene(278, 84, 24)}
              <line x1="302" y1="84" x2="326" y2="84" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="330" y="89" fill="#38bdf8" fontSize="14" fontWeight="700">O⁻</text>
              <text x="285" y="136" fill="#94a3b8" fontSize="10" textAnchor="middle">
                Resonance-stabilized Phenoxide
              </text>
            </g>
          );
        }
        if (stepIndex === 1) {
          return (
            <g>
              {renderBenzene(72, 84, 25)}
              <line x1="97" y1="84" x2="124" y2="84" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="128" y="89" fill="#38bdf8" fontSize="14" fontWeight="700">O⁻</text>
              <circle cx="144" cy="74" r="2" fill="#38bdf8" />
              <circle cx="151" cy="74" r="2" fill="#38bdf8" />
              <text x="116" y="122" fill="#38bdf8" fontSize="10">Nucleophile (×6)</text>

              {/* Curved arrow to Fe3+ */}
              <path
                d="M 152 72 Q 204 42 246 72"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                markerEnd="url(#arrow-cyan)"
              />
              <text x="200" y="48" fill="#38bdf8" fontSize="10" textAnchor="middle">
                Lone pair donation
              </text>

              <circle cx="272" cy="84" r="24" fill="rgba(249,115,22,0.16)" stroke="#f97316" strokeWidth="1.8" />
              <text x="272" y="89" fill="#f97316" fontSize="14" fontWeight="700" textAnchor="middle">Fe³⁺</text>
              <text x="272" y="124" fill="#f97316" fontSize="10" textAnchor="middle">
                Vacant d-orbitals
              </text>
            </g>
          );
        }
        return (
          <g>
            <circle cx="180" cy="78" r="46" fill="rgba(124, 58, 237, 0.28)" stroke="#a78bfa" strokeWidth="1.8" />
            <circle cx="180" cy="78" r="18" fill="rgba(139, 92, 246, 0.45)" stroke="#c4b5fd" strokeWidth="1.5" />
            <text x="180" y="83" fill="#f8fafc" fontSize="13" fontWeight="700" textAnchor="middle">Fe³⁺</text>
            {[0, 60, 120, 180, 240, 300].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x1 = 180 + Math.cos(rad) * 20;
              const y1 = 78 + Math.sin(rad) * 20;
              const x2 = 180 + Math.cos(rad) * 44;
              const y2 = 78 + Math.sin(rad) * 44;
              const lx = 180 + Math.cos(rad) * 60;
              const ly = 82 + Math.sin(rad) * 56;
              return (
                <g key={deg}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#38bdf8" strokeWidth="1.6" />
                  <text x={lx} y={ly} fill="#cbd5e1" fontSize="10" textAnchor="middle">OPh</text>
                </g>
              );
            })}
            <text x="268" y="42" fill="#c4b5fd" fontSize="12" fontWeight="700">[Fe(OC₆H₅)₆]³⁻</text>
            <text x="268" y="60" fill="#a78bfa" fontSize="10">Deep Violet LMCT</text>
            <text x="180" y="148" fill="#cbd5e1" fontSize="10" textAnchor="middle">
              Octahedral Ligand-to-Metal Charge Transfer Complex
            </text>
          </g>
        );

      case 'phenol_bromine':
        if (stepIndex === 0) {
          return (
            <g>
              {renderBenzene(92, 86, 28)}
              <line x1="92" y1="58" x2="92" y2="36" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="86" y="30" fill="#38bdf8" fontSize="13" fontWeight="700">OH</text>
              <path
                d="M 84 28 Q 62 46 72 68"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="1.7"
                markerEnd="url(#arrow-cyan)"
              />
              <path
                d="M 118 76 Q 160 52 198 76"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                markerEnd="url(#arrow-cyan)"
              />
              <text x="206" y="88" fill="#f97316" fontSize="14" fontWeight="700">Br</text>
              <text x="206" y="70" fill="#f97316" fontSize="10">δ⁺</text>
              <line x1="226" y1="83" x2="256" y2="83" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="262" y="88" fill="#94a3b8" fontSize="14" fontWeight="700">Br</text>
              <text x="264" y="70" fill="#94a3b8" fontSize="10">δ⁻</text>
              <path
                d="M 242 80 Q 256 60 270 74"
                fill="none"
                stroke="#f97316"
                strokeWidth="1.7"
                markerEnd="url(#arrow-amber)"
              />
              <text x="180" y="140" fill="#94a3b8" fontSize="10" textAnchor="middle">
                +M ring activation polarizes Br–Br without FeBr₃ catalyst
              </text>
            </g>
          );
        }
        if (stepIndex === 1) {
          return (
            <g>
              {renderBenzene(132, 86, 30, false)}
              <line x1="129" y1="56" x2="129" y2="32" stroke="#38bdf8" strokeWidth="1.8" />
              <line x1="135" y1="56" x2="135" y2="32" stroke="#38bdf8" strokeWidth="1.8" />
              <text x="122" y="26" fill="#38bdf8" fontSize="13" fontWeight="700">O⁺H</text>
              <line x1="158" y1="72" x2="188" y2="62" stroke="#f97316" strokeWidth="1.8" />
              <text x="192" y="65" fill="#f97316" fontSize="13" fontWeight="700">Br</text>
              <line x1="158" y1="72" x2="186" y2="92" stroke="#cbd5e1" strokeWidth="1.6" />
              <text x="190" y="98" fill="#e2e8f0" fontSize="13">H</text>
              <text x="132" y="92" fill="#f97316" fontSize="15" fontWeight="700" textAnchor="middle">+</text>
              <text x="262" y="82" fill="#cbd5e1" fontSize="11" textAnchor="middle">
                Arenium σ-Complex
              </text>
              <text x="262" y="98" fill="#38bdf8" fontSize="10" textAnchor="middle">
                Stabilized by C=O⁺H
              </text>
            </g>
          );
        }
        return (
          <g>
            {renderBenzene(140, 82, 28)}
            <line x1="140" y1="54" x2="140" y2="34" stroke="#cbd5e1" strokeWidth="1.8" />
            <text x="132" y="28" fill="#38bdf8" fontSize="13" fontWeight="700">OH</text>
            {/* 2, 4, 6 Br atoms */}
            <line x1="164" y1="68" x2="188" y2="56" stroke="#f8fafc" strokeWidth="1.8" />
            <text x="192" y="58" fill="#f8fafc" fontSize="12" fontWeight="700">Br</text>
            <line x1="116" y1="68" x2="92" y2="56" stroke="#f8fafc" strokeWidth="1.8" />
            <text x="72" y="58" fill="#f8fafc" fontSize="12" fontWeight="700">Br</text>
            <line x1="140" y1="110" x2="140" y2="132" stroke="#f8fafc" strokeWidth="1.8" />
            <text x="132" y="146" fill="#f8fafc" fontSize="12" fontWeight="700">Br</text>

            <text x="268" y="72" fill="#f8fafc" fontSize="12" fontWeight="700" textAnchor="middle">
              2,4,6-Tribromophenol
            </text>
            <text x="268" y="90" fill="#cbd5e1" fontSize="10" textAnchor="middle">
              White Precipitate (↓)
            </text>
            <text x="268" y="108" fill="#94a3b8" fontSize="10" textAnchor="middle">
              + 3 HBr (decolorized)
            </text>
          </g>
        );

      case 'phenol_naoh':
        if (stepIndex === 0) {
          return (
            <g>
              {renderBenzene(82, 82, 26)}
              <line x1="108" y1="82" x2="134" y2="82" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="138" y="87" fill="#cbd5e1" fontSize="14" fontWeight="700">O</text>
              <line x1="154" y1="82" x2="180" y2="82" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="184" y="87" fill="#f97316" fontSize="14" fontWeight="700">H</text>
              <text x="184" y="68" fill="#f97316" fontSize="10">δ⁺</text>

              <text x="256" y="87" fill="#38bdf8" fontSize="14" fontWeight="700">⁻OH</text>
              <path
                d="M 252 74 Q 224 44 196 72"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                markerEnd="url(#arrow-cyan)"
              />
              <text x="225" y="48" fill="#38bdf8" fontSize="10" textAnchor="middle">
                Base grabs H⁺
              </text>
            </g>
          );
        }
        if (stepIndex === 1) {
          return (
            <g>
              {renderBenzene(82, 82, 26)}
              <line x1="108" y1="82" x2="136" y2="82" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="140" y="87" fill="#38bdf8" fontSize="14" fontWeight="700">O</text>
              <line x1="156" y1="82" x2="188" y2="82" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="3 3" />
              <path
                d="M 172 78 Q 160 56 149 72"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                markerEnd="url(#arrow-cyan)"
              />
              <text x="200" y="87" fill="#34d399" fontSize="14" fontWeight="700">H–OH</text>
              <text x="268" y="87" fill="#f59e0b" fontSize="12" fontWeight="600">+ Heat (ΔH &lt; 0)</text>
              <text x="180" y="138" fill="#94a3b8" fontSize="10" textAnchor="middle">
                Heterolytic O–H cleavage forms neutral H₂O
              </text>
            </g>
          );
        }
        return (
          <g>
            {renderBenzene(104, 82, 28)}
            <line x1="132" y1="82" x2="164" y2="82" stroke="#38bdf8" strokeWidth="2" />
            <text x="168" y="87" fill="#38bdf8" fontSize="15" fontWeight="700">O⁻ Na⁺</text>
            <path
              d="M 172 70 Q 145 44 124 62"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.7"
              markerEnd="url(#arrow-cyan)"
            />
            <text x="284" y="72" fill="#34d399" fontSize="12" fontWeight="700" textAnchor="middle">
              Sodium Phenoxide
            </text>
            <text x="284" y="90" fill="#cbd5e1" fontSize="10" textAnchor="middle">
              Charge delocalized across
            </text>
            <text x="284" y="106" fill="#38bdf8" fontSize="10" textAnchor="middle">
              O, C2, C4, and C6
            </text>
          </g>
        );

      case 'acetaldehyde_tollens':
      case 'acetaldehyde_fehlings': {
        const isTollens = diagramId === 'acetaldehyde_tollens';
        const oxidant = isTollens ? '2 [Ag(NH₃)₂]⁺' : '2 Cu²⁺ (Blue)';
        const solidOut = isTollens ? '2 Ag⁰ Mirror ↓' : 'Cu₂O Brick-Red ↓';
        const solidColor = isTollens ? '#e2e8f0' : '#ef4444';

        if (stepIndex === 0) {
          return (
            <g>
              <text x="58" y="92" fill="#cbd5e1" fontSize="14" fontWeight="600">CH₃</text>
              <line x1="92" y1="87" x2="118" y2="87" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="122" y="92" fill="#f97316" fontSize="15" fontWeight="700">C</text>
              <text x="120" y="110" fill="#f97316" fontSize="10">δ⁺</text>
              {/* C=O */}
              <line x1="125" y1="75" x2="125" y2="48" stroke="#cbd5e1" strokeWidth="1.8" />
              <line x1="131" y1="75" x2="131" y2="48" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="122" y="42" fill="#38bdf8" fontSize="14" fontWeight="700">O</text>
              <text x="139" y="38" fill="#38bdf8" fontSize="10">δ⁻</text>
              {/* C-H */}
              <line x1="138" y1="87" x2="168" y2="87" stroke="#cbd5e1" strokeWidth="1.8" />
              <text x="174" y="92" fill="#34d399" fontSize="14" fontWeight="700">H</text>
              <text x="170" y="108" fill="#34d399" fontSize="9">(labile)</text>

              {/* OH- nucleophilic attack */}
              <text x="234" y="116" fill="#38bdf8" fontSize="14" fontWeight="700">⁻OH</text>
              <path
                d="M 230 108 Q 186 128 136 96"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                markerEnd="url(#arrow-cyan)"
              />
              <path
                d="M 134 62 Q 152 50 140 38"
                fill="none"
                stroke="#f97316"
                strokeWidth="1.7"
                markerEnd="url(#arrow-amber)"
              />
              <text x="278" y="64" fill="#cbd5e1" fontSize="10" textAnchor="middle">
                Unhindered aldehyde
              </text>
              <text x="278" y="80" fill="#38bdf8" fontSize="10" textAnchor="middle">
                accepts OH⁻ readily
              </text>
            </g>
          );
        }
        if (stepIndex === 1) {
          return (
            <g>
              <text x="48" y="88" fill="#cbd5e1" fontSize="13">CH₃–CH(O⁻)(OH)</text>
              <path
                d="M 162 82 Q 204 48 242 78"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.1"
                markerEnd="url(#arrow-cyan)"
              />
              <text x="202" y="48" fill="#f59e0b" fontSize="11" fontWeight="700" textAnchor="middle">
                2 e⁻ + Heat (Δ)
              </text>
              <rect
                x="244"
                y="62"
                width="98"
                height="40"
                rx="6"
                fill="rgba(249, 115, 22, 0.14)"
                stroke="#f97316"
                strokeWidth="1.5"
              />
              <text x="293" y="86" fill="#f97316" fontSize="12" fontWeight="700" textAnchor="middle">
                {oxidant}
              </text>
              <text x="180" y="138" fill="#94a3b8" fontSize="10" textAnchor="middle">
                Aldehydic C–H bond surrenders 2 electrons under gentle heating
              </text>
            </g>
          );
        }
        return (
          <g>
            <rect x="28" y="54" width="128" height="48" rx="6" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="1.4" />
            <text x="92" y="76" fill="#38bdf8" fontSize="14" fontWeight="700" textAnchor="middle">CH₃COO⁻</text>
            <text x="92" y="93" fill="#94a3b8" fontSize="9" textAnchor="middle">Resonance-stabilized</text>

            <text x="176" y="84" fill="#cbd5e1" fontSize="16">+</text>

            <rect x="196" y="54" width="140" height="48" rx="6" fill="rgba(255,255,255,0.08)" stroke={solidColor} strokeWidth="1.6" />
            <text x="266" y="82" fill={solidColor} fontSize="13" fontWeight="700" textAnchor="middle">
              {solidOut}
            </text>
            <text x="180" y="136" fill="#34d399" fontSize="10" textAnchor="middle">
              Positive diagnostic test for Aldehyde (–CHO)
            </text>
          </g>
        );
      }

      case 'acetone_tollens_no_rxn':
      case 'acetone_fehlings_no_rxn':
        return (
          <g>
            <text x="58" y="88" fill="#f59e0b" fontSize="14" fontWeight="700">CH₃</text>
            <line x1="92" y1="83" x2="124" y2="83" stroke="#f97316" strokeWidth="2.4" />
            <text x="130" y="88" fill="#cbd5e1" fontSize="15" fontWeight="700">C</text>
            <line x1="133" y1="71" x2="133" y2="44" stroke="#cbd5e1" strokeWidth="1.8" />
            <line x1="139" y1="71" x2="139" y2="44" stroke="#cbd5e1" strokeWidth="1.8" />
            <text x="130" y="38" fill="#38bdf8" fontSize="14" fontWeight="700">O</text>
            <line x1="146" y1="83" x2="178" y2="83" stroke="#f97316" strokeWidth="2.4" />
            <text x="184" y="88" fill="#f59e0b" fontSize="14" fontWeight="700">CH₃</text>

            {/* Cross mark over strong C-C bond */}
            <line x1="156" y1="73" x2="168" y2="93" stroke="#ef4444" strokeWidth="2.2" />
            <line x1="168" y1="73" x2="156" y2="93" stroke="#ef4444" strokeWidth="2.2" />

            <text x="278" y="68" fill="#ef4444" fontSize="12" fontWeight="700" textAnchor="middle">
              NO Aldehydic C–H
            </text>
            <text x="278" y="86" fill="#cbd5e1" fontSize="10" textAnchor="middle">
              Strong C–C σ-bond
            </text>
            <text x="278" y="102" fill="#94a3b8" fontSize="10" textAnchor="middle">
              (~348 kJ/mol)
            </text>
            <text x="180" y="138" fill="#f59e0b" fontSize="10" textAnchor="middle">
              {stepIndex === 0
                ? 'Two +I methyl groups crowd & stabilize ketone C=O'
                : stepIndex === 1
                  ? 'Mild oxidant cannot cleave a C–C bond'
                  : 'Zero electron transfer → No reaction'}
            </text>
          </g>
        );

      case 'chlorobenzene_naoh_no_rxn':
      case 'phenol_hcl_no_rxn': {
        const isChloro = diagramId === 'chlorobenzene_naoh_no_rxn';
        const groupLabel = isChloro ? 'Cl' : 'OH';
        const nucLabel = isChloro ? '⁻OH' : 'Cl⁻';
        return (
          <g>
            {renderBenzene(98, 84, 28)}
            {/* Partial double bond */}
            <line x1="126" y1="81" x2="162" y2="81" stroke="#38bdf8" strokeWidth="2" />
            <line x1="126" y1="87" x2="162" y2="87" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4 3" />
            <text x="168" y="89" fill="#38bdf8" fontSize="14" fontWeight="700">{groupLabel}</text>

            <path
              d="M 168 72 Q 146 46 124 66"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.7"
              markerEnd="url(#arrow-cyan)"
            />

            {/* Repelled nucleophile */}
            <text x="242" y="89" fill="#ef4444" fontSize="14" fontWeight="700">{nucLabel}</text>
            <path
              d="M 234 84 L 204 84"
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.8"
              strokeDasharray="3 3"
            />
            <line x1="208" y1="74" x2="222" y2="94" stroke="#ef4444" strokeWidth="2" />
            <line x1="222" y1="74" x2="208" y2="94" stroke="#ef4444" strokeWidth="2" />

            <text x="180" y="140" fill="#f59e0b" fontSize="10" textAnchor="middle">
              {isChloro
                ? 'Partial C=Cl double-bond character + π-cloud repulsion block SN2'
                : 'Partial C=O double-bond character prevents HCl substitution'}
            </text>
          </g>
        );
      }

      case 'ethanol_kmno4':
      case 'acetaldehyde_kmno4':
        return (
          <g>
            <text x="64" y="84" fill="#cbd5e1" fontSize="13" fontWeight="700" textAnchor="middle">
              {diagramId === 'ethanol_kmno4' ? 'CH₃–CH₂–OH' : 'CH₃–CHO'}
            </text>
            <text x="64" y="102" fill="#34d399" fontSize="9.5" textAnchor="middle">
              α-C–H oxidizable
            </text>

            <path
              d="M 118 78 Q 168 42 214 78"
              fill="none"
              stroke="#a855f7"
              strokeWidth="2"
              markerEnd="url(#arrow-cyan)"
            />
            <text x="166" y="48" fill="#c084fc" fontSize="10.5" fontWeight="700" textAnchor="middle">
              MnO₄⁻ / H⁺ (Mn +7 → +2)
            </text>

            <text x="278" y="78" fill="#38bdf8" fontSize="13" fontWeight="700" textAnchor="middle">
              CH₃COOH + Mn²⁺
            </text>
            <text x="278" y="96" fill="#cbd5e1" fontSize="10" textAnchor="middle">
              Colorless (3d⁵)
            </text>
            <text x="180" y="138" fill="#94a3b8" fontSize="10" textAnchor="middle">
              {stepIndex === 0
                ? 'Substrate coordinates to acidic permanganate'
                : stepIndex === 1
                  ? 'C–H bond electrons reduce purple Mn(+7)'
                  : 'Complete decolorization to ethanoic acid + colorless Mn²⁺'}
            </text>
          </g>
        );

      case 'naoh_hcl':
        return (
          <g>
            <text x="82" y="86" fill="#38bdf8" fontSize="16" fontWeight="700" textAnchor="middle">H–Ö:⁻</text>
            <path
              d="M 114 74 Q 160 40 198 74"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.2"
              markerEnd="url(#arrow-cyan)"
            />
            <text x="218" y="86" fill="#f97316" fontSize="16" fontWeight="700" textAnchor="middle">H⁺</text>
            <text x="252" y="86" fill="#94a3b8" fontSize="15">⟶</text>
            <text x="304" y="86" fill="#34d399" fontSize="15" fontWeight="700" textAnchor="middle">H₂O</text>
            <text x="180" y="136" fill="#f59e0b" fontSize="10.5" textAnchor="middle">
              Diffusion-controlled proton transfer · ΔH° = −57.3 kJ/mol
            </text>
          </g>
        );

      case 'salt_precipitation':
        return (
          <g>
            {/* Hydrated Cation & Anion */}
            <circle cx="72" cy="76" r="20" fill="#0ea5e9" fillOpacity="0.18" stroke="#38bdf8" strokeWidth="1.8" />
            <text x="72" y="81" fill="#38bdf8" fontSize="13" fontWeight="700" textAnchor="middle">
              Mⁿ⁺
            </text>
            <text x="108" y="81" fill="#94a3b8" fontSize="14" textAnchor="middle">
              +
            </text>
            <circle cx="144" cy="76" r="20" fill="#f97316" fillOpacity="0.18" stroke="#f97316" strokeWidth="1.8" />
            <text x="144" y="81" fill="#fb923c" fontSize="13" fontWeight="700" textAnchor="middle">
              Xᵐ⁻
            </text>

            {/* Equilibrium / Nucleation Arrow */}
            <path
              d="M 172 72 L 222 72"
              fill="none"
              stroke="#34d399"
              strokeWidth="2.2"
              markerEnd="url(#arrow-cyan)"
            />
            <text x="197" y="60" fill="#fbbf24" fontSize="9.5" fontWeight="700" textAnchor="middle">
              Qᵢₚ &gt; Kₛₚ
            </text>

            {/* Crystal Lattice Precipitate */}
            <rect
              x="236"
              y="48"
              width="86"
              height="56"
              rx="6"
              fill="#1e293b"
              stroke="#34d399"
              strokeWidth="1.6"
            />
            <circle cx="256" cy="66" r="5" fill="#38bdf8" />
            <circle cx="279" cy="66" r="5" fill="#fb923c" />
            <circle cx="302" cy="66" r="5" fill="#38bdf8" />
            <circle cx="256" cy="86" r="5" fill="#fb923c" />
            <circle cx="279" cy="86" r="5" fill="#38bdf8" />
            <circle cx="302" cy="86" r="5" fill="#fb923c" />

            <text x="180" y="136" fill="#cbd5e1" fontSize="10" textAnchor="middle">
              {stepIndex === 0
                ? 'Hydrated ions collide & shed hydration shells when Qᵢₚ exceeds Kₛₚ'
                : 'Ionic lattice enthalpy dominates → insoluble crystalline precipitate settles'}
            </text>
          </g>
        );

      case 'titration_redox':
        if (stepIndex === 0) {
          return (
            <g>
              <rect x="22" y="28" width="94" height="46" rx="8" fill="#3b0764" stroke="#c026d3" strokeWidth="1.5" />
              <text x="69" y="49" fill="#f5d0fe" fontSize="13" fontWeight="700" textAnchor="middle">MnO₄⁻ (+7)</text>
              <text x="69" y="64" fill="#e879f9" fontSize="9.5" textAnchor="middle">Intense Purple</text>

              {/* Acidic 5e- path */}
              <path d="M 118 44 Q 175 24 234 40" fill="none" stroke="#38bdf8" strokeWidth="2.2" markerEnd="url(#arrow-cyan)" />
              <text x="176" y="23" fill="#38bdf8" fontSize="9.5" fontWeight="700" textAnchor="middle">+ 8 H⁺ (dil. H₂SO₄) + 5 e⁻</text>
              <rect x="240" y="24" width="98" height="38" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="289" y="42" fill="#e0f2fe" fontSize="12" fontWeight="700" textAnchor="middle">Mn²⁺ (+2)</text>
              <text x="289" y="55" fill="#7dd3fc" fontSize="9" textAnchor="middle">Colorless (3d⁵)</text>

              {/* Neutral 3e- failure path */}
              <path d="M 118 66 Q 174 102 234 106" fill="none" stroke="#f97316" strokeWidth="1.8" strokeDasharray="4 3" markerEnd="url(#arrow-amber)" />
              <text x="174" y="122" fill="#fdba74" fontSize="9" textAnchor="middle">No H₂SO₄ (only 3 e⁻)</text>
              <rect x="240" y="88" width="98" height="40" rx="8" fill="#451a03" stroke="#f97316" strokeWidth="1.5" />
              <text x="289" y="106" fill="#fed7aa" fontSize="12" fontWeight="700" textAnchor="middle">MnO₂↓ (+4)</text>
              <text x="289" y="120" fill="#fb923c" fontSize="9" textAnchor="middle">Muddy Brown Ppt</text>
            </g>
          );
        }
        if (stepIndex === 1) {
          return (
            <g>
              <rect x="22" y="34" width="112" height="54" rx="8" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="78" y="56" fill="#e0f2fe" fontSize="12" fontWeight="700" textAnchor="middle">Fe²⁺ / C₂O₄²⁻</text>
              <text x="78" y="74" fill="#7dd3fc" fontSize="9.5" textAnchor="middle">Electron Donor</text>

              <path d="M 138 56 Q 180 34 222 56" fill="none" stroke="#38bdf8" strokeWidth="2.4" markerEnd="url(#arrow-cyan)" />
              <text x="180" y="36" fill="#38bdf8" fontSize="10" fontWeight="700" textAnchor="middle">5 e⁻ transfer</text>

              <rect x="228" y="34" width="112" height="54" rx="8" fill="#4a044e" stroke="#e879f9" strokeWidth="1.5" />
              <text x="284" y="56" fill="#fae8ff" fontSize="12" fontWeight="700" textAnchor="middle">MnO₄⁻ → Mn²⁺</text>
              <text x="284" y="74" fill="#f0abfc" fontSize="9.5" textAnchor="middle">ΔE° &gt; +0.74 V</text>

              <rect x="64" y="106" width="232" height="36" rx="7" fill="#172554" stroke="#60a5fa" strokeWidth="1.2" />
              <text x="180" y="122" fill="#bfdbfe" fontSize="10" fontWeight="700" textAnchor="middle">
                Oxalic Acid: Heat 60–70°C → Mn²⁺ Autocatalyst
              </text>
              <text x="180" y="135" fill="#93c5fd" fontSize="9" textAnchor="middle">
                Mohr&apos;s Salt: Instant at 25°C (Do NOT heat!)
              </text>
            </g>
          );
        }
        return (
          <g>
            {/* Burette Upper Meniscus Visual */}
            <rect x="44" y="24" width="54" height="106" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.6" />
            <path d="M 46 58 Q 71 70 96 58 L 96 128 L 46 128 Z" fill="#6b0f6b" opacity="0.88" />
            <line x1="34" y1="58" x2="108" y2="58" stroke="#f0abfc" strokeWidth="1.5" strokeDasharray="3 2" />
            <text x="114" y="56" fill="#f0abfc" fontSize="10" fontWeight="700">Read UPPER Meniscus</text>
            <text x="114" y="70" fill="#cbd5e1" fontSize="9">(Opaque dark KMnO₄)</text>

            {/* Endpoint Pale Pink Flask Card */}
            <rect x="136" y="88" width="202" height="46" rx="8" fill="#fdf2f8" stroke="#f472b6" strokeWidth="1.8" />
            <text x="237" y="108" fill="#9d174d" fontSize="11.5" fontWeight="700" textAnchor="middle">
              +1 Drop (0.05 mL) Excess MnO₄⁻
            </text>
            <text x="237" y="124" fill="#be185d" fontSize="9.5" textAnchor="middle">
              Permanent Pale Pink on White Porcelain Tile
            </text>
          </g>
        );

      default:
        // Generic Activation Energy Barrier SVG for unknown non-reactive mixes
        return (
          <g>
            <line x1="44" y1="126" x2="320" y2="126" stroke="#475569" strokeWidth="1.5" />
            <line x1="44" y1="126" x2="44" y2="28" stroke="#475569" strokeWidth="1.5" />
            <text x="34" y="42" fill="#94a3b8" fontSize="9" textAnchor="end">E</text>
            <path
              d="M 56 104 Q 112 104 148 40 Q 186 24 222 86 Q 254 110 306 106"
              fill="none"
              stroke="#f97316"
              strokeWidth="2.2"
            />
            <line x1="56" y1="104" x2="180" y2="104" stroke="#64748b" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="176" y1="104" x2="176" y2="34" stroke="#ef4444" strokeWidth="1.6" />
            <text x="186" y="68" fill="#ef4444" fontSize="10.5" fontWeight="700">High Eₐ Barrier</text>
            <text x="86" y="118" fill="#38bdf8" fontSize="9.5" textAnchor="middle">Reactants</text>
            <text x="278" y="120" fill="#94a3b8" fontSize="9.5" textAnchor="middle">Unreached</text>
          </g>
        );
    }
  };

  return (
    <div className="w-full rounded-lg border border-slate-800 bg-[#0b111d] p-2">
      <svg
        viewBox="0 0 360 162"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Electron movement diagram for step ${stepIndex + 1}`}
      >
        <defs>
          <marker
            id="arrow-cyan"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
          </marker>
          <marker
            id="arrow-amber"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f97316" />
          </marker>
        </defs>
        {renderContent()}
      </svg>
    </div>
  );
};
