import * as THREE from 'three';
import { SaltId, SaltSpec } from '../chemistry/types';
import { createGlassMaterial } from './geometries';
import {
  createSaltJarLabelTexture,
  createWashBottleLabelTexture,
} from './textures';

export interface FlameShaderUniforms {
  uTime: { value: number };
  uBaseColor: { value: THREE.Color };
  uEmissionColor: { value: THREE.Color };
  uEmissionMix: { value: number };
  uOpacity: { value: number };
  [uniform: string]: THREE.IUniform<unknown>;
}

/**
 * Custom GLSL Flame Shader supporting smooth atomic-emission spectrum transitions
 * (Ca2+ brick-red, Ba2+ apple-green, Cu2+ bluish-green, Sr2+ crimson-red, Na+ golden-yellow).
 */
export function createDynamicFlameShaderMaterial(
  baseHex: number,
  opacity: number,
): { material: THREE.ShaderMaterial; uniforms: FlameShaderUniforms } {
  const uniforms: FlameShaderUniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(baseHex) },
    uEmissionColor: { value: new THREE.Color(baseHex) },
    uEmissionMix: { value: 0 },
    uOpacity: { value: opacity },
  };

  const vertexShader = /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    varying float vHeight;

    void main() {
      vUv = uv;
      vHeight = clamp(position.y / 0.96, 0.0, 1.0);
      vec3 pos = position;

      // Subtle organic buoyancy sway higher up the flame cone
      float sway = sin(uTime * 12.5 + pos.y * 9.0) * 0.018 * vHeight;
      float swayZ = cos(uTime * 10.2 + pos.y * 8.2) * 0.014 * vHeight;
      float pulse = 1.0 + sin(uTime * 18.0 + pos.y * 6.0) * 0.045 * vHeight;
      pos.x = pos.x * pulse + sway;
      pos.z = pos.z * pulse + swayZ;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform vec3 uBaseColor;
    uniform vec3 uEmissionColor;
    uniform float uEmissionMix;
    uniform float uOpacity;
    varying vec2 vUv;
    varying float vHeight;

    void main() {
      // Animated upward turbulence wave
      float wave = 0.5 + 0.5 * sin(vHeight * 14.0 - uTime * 16.0 + sin(vUv.x * 12.566) * 1.4);
      float tipFade = smoothstep(1.0, 0.2, vHeight);
      float baseFade = smoothstep(0.0, 0.14, vHeight);

      // Blend from standard Bunsen flame color into the cation's atomic emission color
      float emissionWeight = clamp(uEmissionMix * (0.82 + 0.18 * vHeight), 0.0, 1.0);
      vec3 col = mix(uBaseColor, uEmissionColor, emissionWeight);

      // Bright incandescent core boost
      float coreBoost = (1.0 - vHeight * 0.55) * (0.85 + 0.25 * wave);
      col *= (0.9 + 0.45 * coreBoost);

      float alpha = uOpacity * baseFade * (0.35 + 0.65 * tipFade) * (0.86 + 0.14 * wave);
      gl_FragColor = vec4(col, alpha);
    }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return { material, uniforms };
}

export interface SaltJarRig {
  spec: SaltSpec;
  group: THREE.Group;
  homePos: THREE.Vector3;
  powderMesh: THREE.Mesh;
  powderMaterial: THREE.MeshStandardMaterial;
  labelMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
}

export function buildSaltJar(
  spec: SaltSpec,
  homePos: THREE.Vector3,
  maskedAsUnknown: boolean,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): SaltJarRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  // 1. Wide-mouth squat borosilicate reagent jar via LatheGeometry
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.27, 0.04),
    new THREE.Vector2(0.27, 0.54),
    new THREE.Vector2(0.23, 0.63),
    new THREE.Vector2(0.20, 0.67),
    new THREE.Vector2(0.21, 0.72),
    new THREE.Vector2(0.18, 0.72),
  ];
  const jarGeo = new THREE.LatheGeometry(pts, 24);
  const jarMesh = new THREE.Mesh(
    jarGeo,
    createGlassMaterial({ isSoftwareGl, amber: false }),
  );
  jarMesh.renderOrder = 3;
  group.add(jarMesh);

  // 2. Internal crystalline solid salt mound + faceted crystal granules
  const powderColor = new THREE.Color(spec.solidHex);
  const powderMaterial = new THREE.MeshStandardMaterial({
    color: powderColor,
    roughness: 0.72,
    metalness: 0.06,
    emissive: powderColor.clone().multiplyScalar(0.08),
  });
  const powderBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.232, 0.238, 0.28, 20),
    powderMaterial,
  );
  powderBase.position.y = 0.16;
  powderBase.renderOrder = 2;
  group.add(powderBase);

  const powderCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.228, 0.16, 18),
    powderMaterial,
  );
  powderCone.position.y = 0.36;
  powderCone.renderOrder = 2;
  group.add(powderCone);

  // Procedural micro-crystal facet highlights on top of mound
  const crystalGeo = new THREE.DodecahedronGeometry(0.032, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const r = 0.07 + (i % 2) * 0.05;
    const grain = new THREE.Mesh(crystalGeo, powderMaterial);
    grain.position.set(Math.cos(a) * r, 0.32 + (i % 3) * 0.02, Math.sin(a) * r);
    grain.rotation.set(i * 0.8, i * 1.1, 0);
    group.add(grain);
  }

  // 3. Wide ribbed screw lid
  const lidMat = new THREE.MeshStandardMaterial({
    color: maskedAsUnknown ? 0xd97706 : 0x1e293b,
    roughness: 0.45,
    metalness: 0.14,
  });
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.222, 0.226, 0.14, 22),
    lidMat,
  );
  lid.position.y = 0.77;
  lid.castShadow = !isSoftwareGl;
  group.add(lid);

  const lidAccent = new THREE.Mesh(
    new THREE.TorusGeometry(0.222, 0.012, 8, 24),
    new THREE.MeshStandardMaterial({
      color: maskedAsUnknown ? 0xfbbf24 : new THREE.Color(spec.solidHex),
      roughness: 0.35,
    }),
  );
  lidAccent.rotation.x = Math.PI / 2;
  lidAccent.position.y = 0.835;
  group.add(lidAccent);

  // 4. Curved front label
  const accentHex =
    spec.solidHex === '#f8fafc' || spec.solidHex === '#f1f5f9'
      ? '#334155'
      : spec.solidHex;
  const labelTex = createSaltJarLabelTexture(
    spec.shortLabel,
    `${spec.cation} · ${spec.anion}`,
    accentHex,
    maskedAsUnknown,
    maxAnisotropy,
  );
  const labelGeo = new THREE.CylinderGeometry(
    0.274,
    0.274,
    0.34,
    20,
    1,
    true,
    -Math.PI * 0.38,
    Math.PI * 0.76,
  );
  const labelMesh = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  labelMesh.position.y = 0.30;
  labelMesh.renderOrder = 4;
  group.add(labelMesh);

  // 5. Base hover highlight ring
  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.29, 0.34, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.015;
  highlightRing.visible = false;
  group.add(highlightRing);

  // 6. Raycast proxy
  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.45;
  proxyMesh.userData = { interactableType: 'salt_jar', saltId: spec.id };
  group.add(proxyMesh);

  return {
    spec,
    group,
    homePos: homePos.clone(),
    powderMesh: powderBase,
    powderMaterial,
    labelMesh,
    highlightRing,
    proxyMesh,
  };
}

export interface WatchGlassRig {
  group: THREE.Group;
  position: THREE.Vector3;
  powderMesh: THREE.Mesh;
  powderMaterial: THREE.MeshStandardMaterial;
  highlightRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
  saltId: SaltId | null;
}

export function buildWatchGlass(
  position: THREE.Vector3,
  isSoftwareGl: boolean,
): WatchGlassRig {
  const group = new THREE.Group();
  group.position.copy(position);

  // Shallow concave borosilicate dish via LatheGeometry
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = t * 0.56;
    const y = 0.02 + t * t * 0.14;
    pts.push(new THREE.Vector2(r, y));
  }
  const dishGeo = new THREE.LatheGeometry(pts, 28);
  const dishMat = createGlassMaterial({ isSoftwareGl });
  dishMat.side = THREE.DoubleSide;
  const dishMesh = new THREE.Mesh(dishGeo, dishMat);
  dishMesh.renderOrder = 3;
  group.add(dishMesh);

  // Frosted rim ring for visual legibility on dark bench
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.012, 8, 32),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
    }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.16;
  group.add(rim);

  // Dynamic salt pile sitting in the center of the watch glass
  const powderMaterial = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.76,
    metalness: 0.05,
  });
  const powderMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.14, 18),
    powderMaterial,
  );
  powderMesh.position.y = 0.095;
  powderMesh.visible = false;
  group.add(powderMesh);

  // Highlight ring
  const highlightRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.61, 0.018, 8, 32),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    }),
  );
  highlightRing.rotation.x = Math.PI / 2;
  highlightRing.position.y = 0.16;
  highlightRing.visible = false;
  group.add(highlightRing);

  // Hit proxy
  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.34, 14),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.17;
  proxyMesh.userData = { interactableType: 'watch_glass' };
  group.add(proxyMesh);

  return {
    group,
    position: position.clone(),
    powderMesh,
    powderMaterial,
    highlightRing,
    proxyMesh,
    saltId: null,
  };
}

export interface SpatulaRig {
  group: THREE.Group;
  homePos: THREE.Vector3;
  powderTipMesh: THREE.Mesh;
  powderTipMaterial: THREE.MeshStandardMaterial;
  highlightRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
  carriedSaltId: SaltId | null;
}

export function buildSpatula(
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
): SpatulaRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.92,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.55,
    metalness: 0.12,
  });

  // Ergonomic insulated handle
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.044, 0.66, 14),
    gripMat,
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.34, 0.08, 0);
  handle.castShadow = !isSoftwareGl;
  group.add(handle);

  // Stainless steel stem
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.024, 0.58, 12),
    steelMat,
  );
  stem.rotation.z = Math.PI / 2;
  stem.position.set(0.24, 0.08, 0);
  group.add(stem);

  // Curved lab scoop spoon blade
  const scoop = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
    steelMat,
  );
  scoop.scale.set(1.45, 0.52, 0.85);
  scoop.position.set(0.62, 0.09, 0);
  group.add(scoop);

  // Carried pinch of solid crystalline salt on the scoop blade
  const powderTipMaterial = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.72,
    metalness: 0.05,
  });
  const powderTipMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.085, 12),
    powderTipMaterial,
  );
  powderTipMesh.position.set(0.62, 0.12, 0);
  powderTipMesh.visible = false;
  group.add(powderTipMesh);

  // Subtle base ring
  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.25, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.set(0.12, 0.015, 0);
  highlightRing.visible = false;
  group.add(highlightRing);

  // Generous clickable proxy
  const proxyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.34, 0.36),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.set(0.08, 0.12, 0);
  proxyMesh.userData = { interactableType: 'spatula' };
  group.add(proxyMesh);

  return {
    group,
    homePos: homePos.clone(),
    powderTipMesh,
    powderTipMaterial,
    highlightRing,
    proxyMesh,
    carriedSaltId: null,
  };
}

export interface WashBottleRig {
  group: THREE.Group;
  homePos: THREE.Vector3;
  nozzleTipLocal: THREE.Vector3;
  highlightRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
}

export function buildWashBottle(
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): WashBottleRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  // Translucent LDPE squeeze body
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.30, 0.06),
    new THREE.Vector2(0.30, 0.86),
    new THREE.Vector2(0.25, 0.98),
    new THREE.Vector2(0.14, 1.04),
    new THREE.Vector2(0.14, 1.14),
  ];
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.36,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    clearcoat: 0.4,
    depthWrite: false,
  });
  const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), bodyMat);
  bodyMesh.renderOrder = 3;
  group.add(bodyMesh);

  // Internal distilled water volume
  const waterMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.66, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      transparent: true,
      opacity: 0.46,
    }),
  );
  waterMesh.position.y = 0.36;
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // Blue polypropylene cap
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.38,
    metalness: 0.08,
  });
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.155, 0.16, 0.16, 18),
    capMat,
  );
  cap.position.y = 1.18;
  cap.castShadow = !isSoftwareGl;
  group.add(cap);

  // Curved swan-neck dispensing nozzle
  const nozzleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.24, 0),
    new THREE.Vector3(0.04, 1.54, 0),
    new THREE.Vector3(0.26, 1.62, 0),
    new THREE.Vector3(0.46, 1.46, 0),
  ]);
  const nozzle = new THREE.Mesh(
    new THREE.TubeGeometry(nozzleCurve, 18, 0.024, 10, false),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.35 }),
  );
  group.add(nozzle);

  // Curved front label
  const labelTex = createWashBottleLabelTexture(maxAnisotropy);
  const labelGeo = new THREE.CylinderGeometry(
    0.304,
    0.304,
    0.46,
    20,
    1,
    true,
    -Math.PI * 0.36,
    Math.PI * 0.72,
  );
  const labelMesh = new THREE.Mesh(
    labelGeo,
    new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  labelMesh.position.y = 0.46;
  labelMesh.renderOrder = 4;
  group.add(labelMesh);

  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.38, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.015;
  highlightRing.visible = false;
  group.add(highlightRing);

  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.56, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.76;
  proxyMesh.userData = { interactableType: 'wash_bottle' };
  group.add(proxyMesh);

  return {
    group,
    homePos: homePos.clone(),
    nozzleTipLocal: new THREE.Vector3(0.46, 1.46, 0),
    highlightRing,
    proxyMesh,
  };
}

export interface PlatinumWireRig {
  group: THREE.Group;
  homePos: THREE.Vector3;
  loopMesh: THREE.Mesh;
  pasteBeadMesh: THREE.Mesh;
  pasteBeadMaterial: THREE.MeshStandardMaterial;
  highlightRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
  dippedInConcHcl: boolean;
  coatedSaltId: SaltId | null;
}

export function buildPlatinumWire(
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
): PlatinumWireRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  // Insulated borosilicate handle rod
  const glassHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.82, 14),
    createGlassMaterial({ isSoftwareGl }),
  );
  glassHandle.position.y = 0.46;
  glassHandle.renderOrder = 3;
  group.add(glassHandle);

  // Colored collar grip near bottom of glass rod so it's unmistakably visible
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.24, 14),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.4,
      metalness: 0.15,
    }),
  );
  collar.position.y = 0.22;
  group.add(collar);

  // Platinum metallic wire fused into glass rod tip
  const ptMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.96,
  });
  const wireStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.48, 10),
    ptMat,
  );
  wireStem.position.y = 1.09;
  group.add(wireStem);

  // Coiled Platinum Wire Loop at the tip
  const loopMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.01, 10, 20),
    ptMat,
  );
  loopMesh.position.y = 1.38;
  group.add(loopMesh);

  // Visible salt / HCl paste bead clinging inside the platinum loop
  const pasteBeadMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.35,
    metalness: 0.05,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.18,
  });
  const pasteBeadMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.044, 12, 10),
    pasteBeadMaterial,
  );
  pasteBeadMesh.position.y = 1.38;
  pasteBeadMesh.visible = false;
  group.add(pasteBeadMesh);

  // Highlight ring at base
  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.16, 0.21, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.02;
  highlightRing.visible = false;
  group.add(highlightRing);

  // Raycast proxy
  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 1.52, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.74;
  proxyMesh.userData = { interactableType: 'platinum_wire' };
  group.add(proxyMesh);

  return {
    group,
    homePos: homePos.clone(),
    loopMesh,
    pasteBeadMesh,
    pasteBeadMaterial,
    highlightRing,
    proxyMesh,
    dippedInConcHcl: false,
    coatedSaltId: null,
  };
}
