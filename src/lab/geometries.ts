import * as THREE from 'three';
import { ReagentSpec } from '../chemistry/types';
import {
  createBottleLabelTexture,
  createRackSlotTexture,
} from './textures';
import {
  createDynamicFlameShaderMaterial,
  FlameShaderUniforms,
} from './saltGeometries';

export interface GlassMaterialOptions {
  isSoftwareGl: boolean;
  amber?: boolean;
  xray?: boolean;
}

export function createGlassMaterial({
  isSoftwareGl,
  amber = false,
  xray = false,
}: GlassMaterialOptions): THREE.MeshPhysicalMaterial {
  if (xray) {
    return new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.28,
      metalness: 0.1,
      roughness: 0.12,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  return new THREE.MeshPhysicalMaterial({
    color: amber ? 0xb45309 : 0xeef6ff,
    metalness: 0.04,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : amber ? 0.65 : 0.88,
    thickness: 0.35,
    ior: 1.51,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: isSoftwareGl ? (amber ? 0.48 : 0.22) : amber ? 0.92 : 0.96,
    depthWrite: false,
    envMapIntensity: 1.35,
    side: THREE.FrontSide,
  });
}

export interface TestTubeRig {
  id: number;
  group: THREE.Group;
  homePos: THREE.Vector3;
  glassMesh: THREE.Mesh;
  glassMaterial: THREE.MeshPhysicalMaterial;
  liquidGroup: THREE.Group;
  liquidCylinder: THREE.Mesh;
  liquidBottom: THREE.Mesh;
  meniscusMesh: THREE.Mesh;
  liquidMaterial: THREE.MeshPhysicalMaterial;
  silverMirrorMesh: THREE.Mesh;
  silverMirrorMaterial: THREE.MeshStandardMaterial;
  precipitatePoints: THREE.Points;
  precipitateMaterial: THREE.PointsMaterial;
  precipitateBasePositions: Float32Array;
  bubblePoints: THREE.Points;
  bubbleMaterial: THREE.PointsMaterial;
  bubblePositions: Float32Array;
  solidPowderMesh: THREE.Mesh;
  solidPowderMaterial: THREE.MeshStandardMaterial;
  highlightRing: THREE.Mesh;
  xrayOrbitalGroup: THREE.Group;
  proxyMesh: THREE.Mesh;
}

export const TUBE_RADIUS = 0.21;
export const TUBE_HEIGHT = 1.56;

export function buildTestTube(
  id: number,
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
  particleTex: THREE.Texture,
): TestTubeRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  // 1. Custom LatheGeometry borosilicate tube with round bottom & rolled rim
  const pts: THREE.Vector2[] = [];
  const r = TUBE_RADIUS;
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const theta = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.cos(theta) * r, r + Math.sin(theta) * r));
  }
  pts.push(new THREE.Vector2(r, TUBE_HEIGHT - 0.08));
  pts.push(new THREE.Vector2(r + 0.036, TUBE_HEIGHT - 0.02));
  pts.push(new THREE.Vector2(r + 0.032, TUBE_HEIGHT + 0.015));
  pts.push(new THREE.Vector2(r - 0.012, TUBE_HEIGHT + 0.005));

  const glassGeo = new THREE.LatheGeometry(pts, 28);
  const glassMaterial = createGlassMaterial({ isSoftwareGl });
  const glassMesh = new THREE.Mesh(glassGeo, glassMaterial);
  glassMesh.renderOrder = 4;
  group.add(glassMesh);

  // Subtle etched graduation ticks along the front wall
  const tickMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.35,
  });
  for (let i = 1; i <= 4; i++) {
    const tick = new THREE.Mesh(
      new THREE.TorusGeometry(r + 0.002, 0.004, 6, 20, Math.PI * 0.24),
      tickMat,
    );
    tick.rotation.x = Math.PI / 2;
    tick.rotation.z = -Math.PI * 0.12 + Math.PI / 2;
    tick.position.y = 0.24 + i * 0.24;
    group.add(tick);
  }

  // Subtle bright borosilicate rim highlight for crystal clarity
  const rimHighlight = new THREE.Mesh(
    new THREE.TorusGeometry(r + 0.014, 0.012, 10, 28),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.65,
    }),
  );
  rimHighlight.rotation.x = Math.PI / 2;
  rimHighlight.position.y = TUBE_HEIGHT;
  group.add(rimHighlight);

  // 2. Dynamic liquid volume inside tube
  const innerR = r - 0.026;
  const liquidMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xcbd5e1,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.55,
    depthWrite: true,
  });

  const liquidGroup = new THREE.Group();
  liquidGroup.visible = false;

  const liquidBottom = new THREE.Mesh(
    new THREE.SphereGeometry(innerR, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    liquidMaterial,
  );
  liquidBottom.position.y = innerR + 0.02;
  liquidBottom.renderOrder = 2;
  liquidGroup.add(liquidBottom);

  const cylGeo = new THREE.CylinderGeometry(innerR, innerR, 1, 22, 1, false);
  cylGeo.translate(0, 0.5, 0);
  const liquidCylinder = new THREE.Mesh(cylGeo, liquidMaterial);
  liquidCylinder.position.y = innerR + 0.02;
  liquidCylinder.renderOrder = 2;
  liquidGroup.add(liquidCylinder);

  const meniscusMesh = new THREE.Mesh(
    new THREE.RingGeometry(innerR * 0.55, innerR, 22),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  meniscusMesh.rotation.x = -Math.PI / 2;
  meniscusMesh.renderOrder = 3;
  liquidGroup.add(meniscusMesh);

  group.add(liquidGroup);

  // 3. Inner metallic silver mirror coating (Tollens' reaction)
  const mirrorPts: THREE.Vector2[] = [];
  const mirrorR = r - 0.015;
  for (let i = 0; i <= 8; i++) {
    const theta = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    mirrorPts.push(
      new THREE.Vector2(Math.cos(theta) * mirrorR, mirrorR + 0.01 + Math.sin(theta) * mirrorR),
    );
  }
  mirrorPts.push(new THREE.Vector2(mirrorR, 0.98));
  const mirrorGeo = new THREE.LatheGeometry(mirrorPts, 24);
  const silverMirrorMaterial = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.98,
    roughness: 0.06,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 1.8,
    depthWrite: false,
  });
  const silverMirrorMesh = new THREE.Mesh(mirrorGeo, silverMirrorMaterial);
  silverMirrorMesh.visible = false;
  silverMirrorMesh.renderOrder = 3;
  group.add(silverMirrorMesh);

  // 4. Lightweight Precipitate Particle System (white 2,4,6-tribromophenol / brick-red Cu2O)
  const pCount = 95;
  const pPos = new Float32Array(pCount * 3);
  const pBase = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const rad = Math.sqrt((i % 29) / 29) * (innerR * 0.82);
    const y = 0.06 + ((i * 17) % 100) / 100 * 0.42;
    pPos[i * 3] = Math.cos(angle) * rad;
    pPos[i * 3 + 1] = y;
    pPos[i * 3 + 2] = Math.sin(angle) * rad;
    pBase[i * 3] = pPos[i * 3];
    pBase[i * 3 + 1] = y;
    pBase[i * 3 + 2] = pPos[i * 3 + 2];
  }
  const precipGeo = new THREE.BufferGeometry();
  precipGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const precipitateMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.075,
    map: particleTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const precipitatePoints = new THREE.Points(precipGeo, precipitateMaterial);
  precipitatePoints.visible = false;
  precipitatePoints.renderOrder = 3;
  group.add(precipitatePoints);

  // 5. Boiling / Effervescence Bubble Particles
  const bCount = 44;
  const bPos = new Float32Array(bCount * 3);
  for (let i = 0; i < bCount; i++) {
    const a = (i * 1.9) % (Math.PI * 2);
    const rad = ((i % 7) / 7) * (innerR * 0.72);
    bPos[i * 3] = Math.cos(a) * rad;
    bPos[i * 3 + 1] = 0.1 + (i / bCount) * 0.9;
    bPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const bubbleMaterial = new THREE.PointsMaterial({
    color: 0xe0f2fe,
    size: 0.055,
    map: particleTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const bubblePoints = new THREE.Points(bubbleGeo, bubbleMaterial);
  bubblePoints.visible = false;
  bubblePoints.renderOrder = 3;
  group.add(bubblePoints);

  // 5b. Solid Crystalline Salt Mound at rounded bottom (shrinks smoothly as water dissolves it)
  const solidPowderMaterial = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.78,
    metalness: 0.05,
  });
  const solidPowderMesh = new THREE.Mesh(
    new THREE.ConeGeometry(innerR * 0.88, 0.22, 16),
    solidPowderMaterial,
  );
  solidPowderMesh.position.y = 0.14;
  solidPowderMesh.visible = false;
  solidPowderMesh.renderOrder = 2;
  group.add(solidPowderMesh);

  // 6. Pour-Target Highlight Rim Ring
  const highlightRing = new THREE.Mesh(
    new THREE.TorusGeometry(r + 0.07, 0.018, 10, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    }),
  );
  highlightRing.rotation.x = Math.PI / 2;
  highlightRing.position.y = TUBE_HEIGHT + 0.04;
  highlightRing.visible = false;
  group.add(highlightRing);

  // 7. X-Ray Molecular Polarity Halo (visible in X-Ray Mode when tube has chemicals)
  const xrayOrbitalGroup = new THREE.Group();
  xrayOrbitalGroup.position.y = 0.78;
  xrayOrbitalGroup.visible = false;

  const orb1 = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.008, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 }),
  );
  orb1.rotation.x = Math.PI * 0.35;
  xrayOrbitalGroup.add(orb1);

  const orb2 = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.008, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.68 }),
  );
  orb2.rotation.x = -Math.PI * 0.35;
  orb2.rotation.y = Math.PI * 0.4;
  xrayOrbitalGroup.add(orb2);

  // Small orbiting electron spheres
  const eSphereGeo = new THREE.SphereGeometry(0.032, 10, 10);
  const nucDot = new THREE.Mesh(
    eSphereGeo,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  nucDot.position.set(0.36, 0, 0);
  orb1.add(nucDot);

  const elecDot = new THREE.Mesh(
    eSphereGeo,
    new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  );
  elecDot.position.set(-0.36, 0, 0);
  orb2.add(elecDot);

  group.add(xrayOrbitalGroup);

  // Invisible hit-testing proxy matching actual tube glass tightly (never steals clicks from bottles behind)
  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.04, r + 0.04, TUBE_HEIGHT, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = TUBE_HEIGHT * 0.5;
  proxyMesh.userData = { interactableType: 'tube', tubeId: id };
  group.add(proxyMesh);

  return {
    id,
    group,
    homePos: homePos.clone(),
    glassMesh,
    glassMaterial,
    liquidGroup,
    liquidCylinder,
    liquidBottom,
    meniscusMesh,
    liquidMaterial,
    silverMirrorMesh,
    silverMirrorMaterial,
    precipitatePoints,
    precipitateMaterial,
    precipitateBasePositions: pBase,
    bubblePoints,
    bubbleMaterial,
    bubblePositions: bPos,
    solidPowderMesh,
    solidPowderMaterial,
    highlightRing,
    xrayOrbitalGroup,
    proxyMesh,
  };
}

export interface BottleRig {
  spec: ReagentSpec;
  group: THREE.Group;
  homePos: THREE.Vector3;
  liquidMesh: THREE.Mesh;
  highlightRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
}

export function buildReagentBottle(
  spec: ReagentSpec,
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): BottleRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  // 1. Shouldered lab reagent bottle via LatheGeometry
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.27, 0.04),
    new THREE.Vector2(0.27, 0.66),
    new THREE.Vector2(0.24, 0.77),
    new THREE.Vector2(0.115, 0.87),
    new THREE.Vector2(0.115, 1.02),
    new THREE.Vector2(0.135, 1.04),
    new THREE.Vector2(0.135, 1.07),
    new THREE.Vector2(0.105, 1.07),
  ];
  const bottleGeo = new THREE.LatheGeometry(pts, 24);
  const bottleMat = createGlassMaterial({ isSoftwareGl, amber: spec.amberGlass });
  const bottleMesh = new THREE.Mesh(bottleGeo, bottleMat);
  bottleMesh.renderOrder = 3;
  group.add(bottleMesh);

  // 2. Interior reagent liquid
  const liqGeo = new THREE.CylinderGeometry(0.238, 0.238, 0.52, 20);
  const liqMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(spec.liquidHex),
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: 0.8,
    transparent: true,
    opacity: Math.max(0.55, spec.liquidOpacity),
  });
  const liquidMesh = new THREE.Mesh(liqGeo, liqMat);
  liquidMesh.position.y = 0.29;
  liquidMesh.renderOrder = 2;
  group.add(liquidMesh);

  // 3. Ribbed color-coded screw cap
  const capMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.capHex),
    roughness: 0.42,
    metalness: 0.08,
  });
  const capBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.135, 0.142, 0.22, 18),
    capMat,
  );
  capBody.position.y = 1.13;
  capBody.castShadow = !isSoftwareGl;
  group.add(capBody);

  // Cap top bevel
  const capTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.135, 0.035, 18),
    capMat,
  );
  capTop.position.y = 1.255;
  group.add(capTop);

  // White safety neck ring
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.146, 0.035, 18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 }),
  );
  collar.position.y = 1.015;
  group.add(collar);

  // 4. Curved front procedural label (faces +Z toward viewer cleanly without edge wrap)
  const labelTex = createBottleLabelTexture(spec, maxAnisotropy);
  const labelGeo = new THREE.CylinderGeometry(
    0.274,
    0.274,
    0.42,
    20,
    1,
    true,
    -Math.PI * 0.36,
    Math.PI * 0.72,
  );
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.72,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.y = 0.36;
  labelMesh.renderOrder = 4;
  group.add(labelMesh);

  // 5. Base hover indicator ring
  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.29, 0.34, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.015;
  highlightRing.visible = false;
  group.add(highlightRing);

  // 6. Raycast hit proxy
  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.32, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.65;
  proxyMesh.userData = { interactableType: 'bottle', reagentId: spec.id };
  group.add(proxyMesh);

  return {
    spec,
    group,
    homePos: homePos.clone(),
    liquidMesh,
    highlightRing,
    proxyMesh,
  };
}

export interface DropperRig {
  group: THREE.Group;
  homePos: THREE.Vector3;
  liquidMesh: THREE.Mesh;
  liquidMaterial: THREE.MeshStandardMaterial;
  proxyMesh: THREE.Mesh;
  loadedReagentId: ReagentSpec['id'] | null;
}

export function buildGlassDropper(
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
): DropperRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  // Tapered glass pipette barrel
  const pts = [
    new THREE.Vector2(0.016, 0.0),
    new THREE.Vector2(0.022, 0.16),
    new THREE.Vector2(0.055, 0.42),
    new THREE.Vector2(0.058, 0.92),
    new THREE.Vector2(0.088, 0.96),
    new THREE.Vector2(0.088, 0.99),
    new THREE.Vector2(0.055, 0.99),
  ];
  const barrel = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 18),
    createGlassMaterial({ isSoftwareGl }),
  );
  barrel.renderOrder = 3;
  group.add(barrel);

  // Silicone squeeze bulb
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.72,
    metalness: 0.02,
  });
  const bulbNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.082, 0.12, 16),
    bulbMat,
  );
  bulbNeck.position.y = 1.04;
  group.add(bulbNeck);

  const bulbTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 16, 14),
    bulbMat,
  );
  bulbTop.scale.set(1, 1.38, 1);
  bulbTop.position.y = 1.19;
  group.add(bulbTop);

  // Internal liquid sample
  const liquidMaterial = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const liquidMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.014, 0.46, 14),
    liquidMaterial,
  );
  liquidMesh.position.y = 0.34;
  liquidMesh.visible = false;
  group.add(liquidMesh);

  // Raycast proxy
  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 1.4, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.68;
  proxyMesh.userData = { interactableType: 'dropper' };
  group.add(proxyMesh);

  return {
    group,
    homePos: homePos.clone(),
    liquidMesh,
    liquidMaterial,
    proxyMesh,
    loadedReagentId: null,
  };
}

export interface BunsenBurnerRig {
  group: THREE.Group;
  position: THREE.Vector3;
  collarMesh: THREE.Mesh;
  outerFlame: THREE.Mesh;
  outerFlameMat: THREE.ShaderMaterial;
  outerFlameUniforms: FlameShaderUniforms;
  innerCone: THREE.Mesh;
  innerConeMat: THREE.ShaderMaterial;
  innerConeUniforms: FlameShaderUniforms;
  flameLight: THREE.PointLight;
  heatZoneRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
}

export function buildBunsenBurner(
  position: THREE.Vector3,
  isSoftwareGl: boolean,
): BunsenBurnerRig {
  const group = new THREE.Group();
  group.position.copy(position);

  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.68,
    metalness: 0.55,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29340,
    roughness: 0.28,
    metalness: 0.88,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.22,
    metalness: 0.92,
  });

  // 1. Hexagonal cast-iron base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.14, 6), castIronMat);
  base.position.y = 0.07;
  base.castShadow = !isSoftwareGl;
  base.receiveShadow = !isSoftwareGl;
  group.add(base);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.16, 16), castIronMat);
  plinth.position.y = 0.22;
  group.add(plinth);

  // 2. Knurled brass air-intake collar
  const collarMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.24, 18),
    brassMat,
  );
  collarMesh.position.y = 0.42;
  group.add(collarMesh);

  // Air vent cutout mark on collar
  const ventMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.12, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.9 }),
  );
  ventMark.position.set(0, 0, 0.14);
  collarMesh.add(ventMark);

  // 3. Tall nickel-chrome barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.112, 1.02, 20),
    chromeMat,
  );
  barrel.position.y = 0.96;
  barrel.castShadow = !isSoftwareGl;
  group.add(barrel);

  // Rim ring at nozzle mouth
  const nozzle = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.018, 10, 20),
    brassMat,
  );
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.y = 1.47;
  group.add(nozzle);

  // 4. Gas inlet barb & curved rubber gas hose
  const barb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.042, 0.32, 12),
    brassMat,
  );
  barb.rotation.z = Math.PI / 2;
  barb.position.set(0.26, 0.24, 0);
  group.add(barb);

  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.4, 0.24, 0),
    new THREE.Vector3(0.85, 0.12, -0.25),
    new THREE.Vector3(1.1, 0.06, -0.95),
    new THREE.Vector3(0.95, 0.06, -1.75),
  ]);
  const hose = new THREE.Mesh(
    new THREE.TubeGeometry(hoseCurve, 20, 0.038, 10, false),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.05 }),
  );
  group.add(hose);

  // 5. Dual-cone procedural flame (teardrop LatheGeometry)
  const flamePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.088, 0.08),
    new THREE.Vector2(0.115, 0.26),
    new THREE.Vector2(0.082, 0.56),
    new THREE.Vector2(0.032, 0.82),
    new THREE.Vector2(0.0, 0.96),
  ];
  const flameGeo = new THREE.LatheGeometry(flamePts, 18);

  const { material: outerFlameMat, uniforms: outerFlameUniforms } =
    createDynamicFlameShaderMaterial(0x38bdf8, 0.78);
  const outerFlame = new THREE.Mesh(flameGeo, outerFlameMat);
  outerFlame.position.y = 1.48;
  outerFlame.visible = false;
  outerFlame.renderOrder = 5;
  group.add(outerFlame);

  const { material: innerConeMat, uniforms: innerConeUniforms } =
    createDynamicFlameShaderMaterial(0xe0f2fe, 0.94);
  const innerCone = new THREE.Mesh(flameGeo, innerConeMat);
  innerCone.scale.set(0.54, 0.46, 0.54);
  innerCone.position.y = 1.48;
  innerCone.visible = false;
  innerCone.renderOrder = 6;
  group.add(innerCone);

  // Warm flame light
  const flameLight = new THREE.PointLight(0x38bdf8, 0, 5.5, 2);
  flameLight.position.set(0, 1.95, 0);
  group.add(flameLight);

  // Heat-zone snap indicator ring (visible when dragging a test tube or platinum wire)
  const heatZoneRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.015, 10, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
    }),
  );
  heatZoneRing.rotation.x = Math.PI / 2;
  heatZoneRing.position.y = 2.05;
  heatZoneRing.visible = false;
  group.add(heatZoneRing);

  // Hit proxy for clicking burner
  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.6, 1.65, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.82;
  proxyMesh.userData = { interactableType: 'burner' };
  group.add(proxyMesh);

  return {
    group,
    position: position.clone(),
    collarMesh,
    outerFlame,
    outerFlameMat,
    outerFlameUniforms,
    innerCone,
    innerConeMat,
    innerConeUniforms,
    flameLight,
    heatZoneRing,
    proxyMesh,
  };
}

export function buildTestTubeRack(
  centerX: number,
  centerZ: number,
  tubeSpacing: number,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): THREE.Group {
  const rack = new THREE.Group();
  rack.position.set(centerX, 0, centerZ);

  const width = tubeSpacing * 4 + 0.55;
  const depth = 0.86;

  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x262d3d,
    roughness: 0.55,
    metalness: 0.28,
  });
  const metalRodMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.25,
    metalness: 0.88,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.05,
  });

  // Base deck
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, depth), walnutMat);
  basePlate.position.y = 0.07;
  basePlate.castShadow = !isSoftwareGl;
  basePlate.receiveShadow = !isSoftwareGl;
  rack.add(basePlate);

  // Upper perforated bar (built as front + back rails + cross dividers so tubes pass cleanly through open holes)
  const upperY = 0.84;
  const railThickness = 0.14;
  const frontRail = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.09, railThickness),
    walnutMat,
  );
  frontRail.position.set(0, upperY, depth * 0.34);
  frontRail.castShadow = !isSoftwareGl;
  rack.add(frontRail);

  const backRail = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.09, railThickness),
    walnutMat,
  );
  backRail.position.set(0, upperY, -depth * 0.34);
  backRail.castShadow = !isSoftwareGl;
  rack.add(backRail);

  // Cross bridges separating the 4 slots
  for (let i = 0; i <= 4; i++) {
    const x = -tubeSpacing * 2 + i * tubeSpacing;
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.09, depth * 0.68),
      walnutMat,
    );
    bridge.position.set(x, upperY, 0);
    rack.add(bridge);
  }

  // 4 brushed steel corner pillars
  const pillarOffsets = [
    [-width / 2 + 0.14, -depth / 2 + 0.14],
    [width / 2 - 0.14, -depth / 2 + 0.14],
    [-width / 2 + 0.14, depth / 2 - 0.14],
    [width / 2 - 0.14, depth / 2 - 0.14],
  ];
  for (const [px, pz] of pillarOffsets) {
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, upperY - 0.07, 12),
      metalRodMat,
    );
    rod.position.set(px, (upperY + 0.07) / 2, pz);
    rack.add(rod);
  }

  // Silicone cushions & slot labels T1..T4
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * tubeSpacing;

    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.25, 0.035, 20),
      padMat,
    );
    cushion.position.set(x, 0.155, 0);
    rack.add(cushion);

    const collarRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.265, 0.018, 8, 24),
      metalRodMat,
    );
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(x, upperY + 0.045, 0);
    rack.add(collarRing);

    const badgeTex = createRackSlotTexture(`T${i + 1}`, maxAnisotropy);
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.12),
      new THREE.MeshBasicMaterial({ map: badgeTex }),
    );
    badge.position.set(x, 0.072, depth / 2 + 0.004);
    rack.add(badge);
  }

  return rack;
}

export function buildReagentShelf(
  width: number,
  zPos: number,
  isSoftwareGl: boolean,
): THREE.Group {
  const shelf = new THREE.Group();
  shelf.position.set(0, 0, zPos);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1a2232,
    roughness: 0.48,
    metalness: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.85,
  });

  // Lower tier elevated bench shelf (top surface at y = 1.32)
  const lowerDeck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, 0.88), frameMat);
  lowerDeck.position.set(0, 1.28, 0.42);
  lowerDeck.castShadow = !isSoftwareGl;
  lowerDeck.receiveShadow = !isSoftwareGl;
  shelf.add(lowerDeck);

  const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, 0.025), trimMat);
  lowerLip.position.set(0, 1.33, 0.86);
  shelf.add(lowerLip);

  // Upper tier shelf (top surface at y = 2.74)
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.09, 0.82), frameMat);
  upperDeck.position.set(0, 2.695, -0.34);
  upperDeck.castShadow = !isSoftwareGl;
  upperDeck.receiveShadow = !isSoftwareGl;
  shelf.add(upperDeck);

  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.025, 0.025), trimMat);
  upperLip.position.set(0, 2.75, 0.06);
  shelf.add(upperLip);

  // 3 vertical brushed steel risers from benchtop (y = 0) up to upper tier
  for (const rx of [-width * 0.46, 0, width * 0.46]) {
    const backRiser = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.14), trimMat);
    backRiser.position.set(rx, 1.35, -0.62);
    shelf.add(backRiser);

    const frontLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.28, 0.08), trimMat);
    frontLeg.position.set(rx, 0.64, 0.72);
    shelf.add(frontLeg);
  }

  return shelf;
}
