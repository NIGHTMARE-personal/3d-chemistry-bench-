import React from 'react';
import { Flame } from 'lucide-react';
import { FlameTestResult } from '../chemistry/types';

interface FlamePhysicsSvgProps {
  result: FlameTestResult;
}

export const FlamePhysicsSvg: React.FC<FlamePhysicsSvgProps> = ({ result }) => {
  const emission = result.emission;
  const photonColor = emission ? emission.hex : '#94a3b8';
  const coreColor = emission ? emission.coreHex : '#cbd5e1';

  return (
    <div
      data-testid="flame-physics-card"
      className="rounded-lg border border-slate-700/80 bg-[#080c14] p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
          <Flame className="w-3.5 h-3.5" style={{ color: photonColor }} />
          <span>Flame Test Atomic Emission Physics</span>
        </div>
        {emission && (
          <span
            className="font-mono-chem text-[11px] font-semibold px-2 py-0.5 rounded border"
            style={{
              color: coreColor,
              borderColor: `${photonColor}66`,
              backgroundColor: `${photonColor}1a`,
            }}
          >
            λ = {emission.wavelengthNm} nm · {emission.energyEv} eV
          </span>
        )}
      </div>

      {/* Energy-Level Electron Excitation & Radiative Decay SVG */}
      <svg
        viewBox="0 0 380 148"
        className="w-full h-auto rounded-md bg-[#0b111d] border border-slate-800/90"
        role="img"
        aria-label={
          emission
            ? `Energy level diagram for ${emission.flameName} at ${emission.wavelengthNm} nanometers`
            : 'Energy level diagram showing no visible atomic emission band'
        }
      >
        <defs>
          <marker
            id="arrow-up"
            markerWidth="7"
            markerHeight="7"
            refX="3.5"
            refY="3.5"
            orient="auto"
          >
            <path d="M0,0 L7,3.5 L0,7 Z" fill="#f59e0b" />
          </marker>
          <marker
            id="arrow-down"
            markerWidth="7"
            markerHeight="7"
            refX="3.5"
            refY="3.5"
            orient="auto"
          >
            <path d="M0,0 L7,3.5 L0,7 Z" fill={photonColor} />
          </marker>
        </defs>

        {/* Energy axis */}
        <line x1="26" y1="126" x2="26" y2="20" stroke="#475569" strokeWidth="1.2" />
        <polygon points="22,24 26,15 30,24" fill="#475569" />
        <text x="14" y="76" fill="#64748b" fontSize="9" fontFamily="monospace" transform="rotate(-90 14 76)">
          ENERGY (E)
        </text>

        {/* Excited State Level n2 */}
        <line x1="48" y1="36" x2="224" y2="36" stroke="#64748b" strokeWidth="1.6" strokeDasharray="4 3" />
        <text x="50" y="28" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
          Excited State (n₂)
        </text>

        {/* Ground State Level n1 */}
        <line x1="48" y1="116" x2="224" y2="116" stroke="#94a3b8" strokeWidth="2" />
        <text x="50" y="133" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          Ground State (n₁)
        </text>

        {/* Thermal Excitation Arrow (Flame Heat -> Up) */}
        <line
          x1="92"
          y1="112"
          x2="92"
          y2="44"
          stroke="#f59e0b"
          strokeWidth="2"
          markerEnd="url(#arrow-up)"
        />
        <circle cx="92" cy="116" r="4.5" fill="#38bdf8" />
        <text x="56" y="80" fill="#fbbf24" fontSize="9.5" fontFamily="sans-serif">
          Heat
        </text>
        <text x="48" y="92" fill="#f59e0b" fontSize="8.5" fontFamily="monospace">
          (Flame)
        </text>

        {/* Radiative Decay Arrow (Excited -> Ground) */}
        <line
          x1="176"
          y1="40"
          x2="176"
          y2="108"
          stroke={photonColor}
          strokeWidth="2.2"
          markerEnd="url(#arrow-down)"
        />
        <circle cx="176" cy="36" r="4.5" fill={coreColor} />

        {/* Wavy Emitted Photon Arrow */}
        <path
          d="M 184 74 Q 194 64, 204 74 T 224 74 T 244 74 T 264 74"
          fill="none"
          stroke={photonColor}
          strokeWidth="2.2"
          markerEnd="url(#arrow-down)"
        />

        {/* Formula & Spectrum Box on right */}
        <rect
          x="274"
          y="24"
          width="96"
          height="100"
          rx="6"
          fill="#0f172a"
          stroke={emission ? `${photonColor}88` : '#334155'}
          strokeWidth="1.2"
        />
        <text x="322" y="45" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
          ΔE = hc / λ
        </text>
        <text
          x="322"
          y="67"
          textAnchor="middle"
          fill={coreColor}
          fontSize="13"
          fontWeight="700"
          fontFamily="monospace"
        >
          {emission ? `${emission.energyEv} eV` : 'No Band'}
        </text>
        <text
          x="322"
          y="85"
          textAnchor="middle"
          fill={photonColor}
          fontSize="10"
          fontWeight="600"
          fontFamily="monospace"
        >
          {emission ? `${emission.wavelengthNm} nm` : 'UV / Non-vis'}
        </text>
        <rect
          x="288"
          y="96"
          width="68"
          height="16"
          rx="4"
          fill={emission ? photonColor : '#334155'}
          opacity={emission ? 0.9 : 0.45}
        />
        <text
          x="322"
          y="107"
          textAnchor="middle"
          fill={emission ? '#020617' : '#cbd5e1'}
          fontSize="8.5"
          fontWeight="700"
          fontFamily="sans-serif"
        >
          {emission ? (result.maskedAsUnknown ? 'Visible Line' : emission.cation) : 'No Colour'}
        </text>
      </svg>

      <div className="space-y-1 text-xs">
        <div className="font-medium text-slate-200">{result.observation}</div>
        <div className="text-slate-400">
          <span className="font-semibold text-sky-300">Inference: </span>
          {result.inference}
        </div>
        {emission && !result.maskedAsUnknown && (
          <div className="font-mono-chem text-[11px] text-slate-400">
            Transition: {emission.electronTransition}
          </div>
        )}
      </div>
    </div>
  );
};
