import * as THREE from 'three';
import { ReagentSpec } from '../chemistry/types';

export function createBenchTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Dark slate epoxy resin bench surface
  cCtx.fillStyle = '#151b26';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle mineral speckles & fine analytical bench grid
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.5 + rand() * 1.6;
    const v = 18 + Math.floor(rand() * 24);
    cCtx.fillStyle = `rgba(${v + 8}, ${v + 15}, ${v + 28}, 0.25)`;
    cCtx.fillRect(x, y, r, r);

    const bv = 110 + Math.floor(rand() * 36);
    bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    bCtx.fillRect(x, y, r, r);
  }

  // Faint lab bench seam grid
  cCtx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
  cCtx.lineWidth = 1;
  for (let i = 0; i <= size; i += 64) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i, size);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, i);
    cCtx.lineTo(size, i);
    cCtx.stroke();
  }

  const albedo = new THREE.CanvasTexture(colorCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(4, 3);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(4, 3);
  bump.anisotropy = maxAnisotropy;

  return { albedo, bump };
}

export function createBottleLabelTexture(
  reagent: ReagentSpec,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Crisp off-white scientific reagent label paper
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  // Subtle inner hairline frame
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  // Color-coded top category stripe matching bottle cap
  ctx.fillStyle = reagent.capHex;
  ctx.fillRect(10, 10, width - 20, 44);

  // Category text on stripe
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    reagent.category === 'organic' ? 'ORGANIC' : 'REAGENT · AR',
    width / 2,
    33,
  );

  // Main formula (bold, high contrast, auto-scaled for crisp front legibility)
  ctx.fillStyle = '#0f172a';
  const formulaSize = reagent.formula.length > 9 ? 36 : reagent.formula.length > 7 ? 42 : 48;
  ctx.font = `700 ${formulaSize}px "IBM Plex Mono", monospace`;
  ctx.fillText(reagent.formula, width / 2, 118);

  // Chemical name below
  ctx.fillStyle = '#334155';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(reagent.shortLabel, width / 2, 178);

  // Fine bottom spec rule
  ctx.fillStyle = '#64748b';
  ctx.font = '500 17px "IBM Plex Mono", monospace';
  ctx.fillText('NCERT XII · 100 mL', width / 2, 222);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createRackSlotTexture(
  label: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 122, 58);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 30px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 34);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSaltJarLabelTexture(
  shortLabel: string,
  subtitle: string,
  accentHex: string,
  maskedAsUnknown: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = maskedAsUnknown ? '#0f172a' : '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = maskedAsUnknown ? '#f59e0b' : '#cbd5e1';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = maskedAsUnknown ? '#d97706' : accentHex;
  ctx.fillRect(10, 10, width - 20, 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    maskedAsUnknown ? 'PRACTICAL EXAM SAMPLE' : 'SOLID SALT · AR',
    width / 2,
    35,
  );

  ctx.fillStyle = maskedAsUnknown ? '#fef3c7' : '#0f172a';
  const mainText = maskedAsUnknown ? 'Unknown Salt #A' : shortLabel;
  const mainSize = mainText.length > 11 ? 38 : mainText.length > 7 ? 46 : 54;
  ctx.font = `700 ${mainSize}px "IBM Plex Mono", monospace`;
  ctx.fillText(mainText, width / 2, 126);

  ctx.fillStyle = maskedAsUnknown ? '#fde68a' : '#475569';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    maskedAsUnknown ? 'Identify Cation & Anion' : subtitle,
    width / 2,
    186,
  );

  ctx.fillStyle = maskedAsUnknown ? '#94a3b8' : '#64748b';
  ctx.font = '500 17px "IBM Plex Mono", monospace';
  ctx.fillText('NCERT XII · SOLID', width / 2, 224);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createWashBottleLabelTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f0f9ff';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(10, 10, width - 20, 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASH BOTTLE · OS SOLVENT', width / 2, 35);

  ctx.fillStyle = '#0c4a6e';
  ctx.font = '700 54px "IBM Plex Mono", monospace';
  ctx.fillText('Dist. H₂O', width / 2, 126);

  ctx.fillStyle = '#0369a1';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Dissolve Salt → OS', width / 2, 186);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a razor-sharp transparent 50.0 mL graduated burette texture
 * with 0.1 mL minor ticks, 0.5 mL medium ticks, 1.0 mL major ticks, and
 * readable top-down numerals (0 at top -> 50 at bottom) for Meniscus Zoom.
 */
export function createBuretteScaleTexture(
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  // Subtle vertical translucent calibration strip on the front face (around u = 0.5)
  // Three.js CylinderGeometry wraps UV u=0.5 on +Z (front facing camera) when rotated appropriately
  const centerX = width * 0.5;
  const topPad = 48;
  const bottomPad = 48;
  const scaleSpan = height - topPad - bottomPad;

  // Draw crisp ticks from 0.0 mL (top) down to 50.0 mL (bottom) in 0.1 mL increments (500 intervals)
  for (let tenths = 0; tenths <= 500; tenths++) {
    const t = tenths / 500;
    const y = topPad + t * scaleSpan;
    const isMajor = tenths % 10 === 0;
    const isHalf = !isMajor && tenths % 5 === 0;

    const tickLen = isMajor ? 58 : isHalf ? 38 : 22;
    const lineWidth = isMajor ? 3.2 : isHalf ? 2.2 : 1.3;

    // Dark outline shadow for legibility against bright backgrounds
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = lineWidth + 1.8;
    ctx.beginPath();
    ctx.moveTo(centerX - tickLen * 0.55, y);
    ctx.lineTo(centerX + tickLen * 0.45, y);
    ctx.stroke();

    // Crisp etched white graduation mark
    ctx.strokeStyle = isMajor ? '#ffffff' : isHalf ? '#e2e8f0' : '#cbd5e1';
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(centerX - tickLen * 0.55, y);
    ctx.lineTo(centerX + tickLen * 0.45, y);
    ctx.stroke();

    if (isMajor) {
      const ml = tenths / 10;
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeText(String(ml), centerX + tickLen * 0.55 + 6, y);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(String(ml), centerX + tickLen * 0.55 + 6, y);
    }
  }

  // Top "50 mL · ±0.05" laboratory etching
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('50 mL · 20°C', centerX, 20);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

