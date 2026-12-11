import * as THREE from 'three';
import { createGlassMaterial } from './geometries';
import { createBuretteScaleTexture } from './textures';

export const BURETTE_BOTTOM_Y = 2.02; // 50.0 mL mark (world Y relative to retort stand base at y=0)
export const BURETTE_TOP_Y = 4.42; // 0.0 mL mark
export const BURETTE_SCALE_HEIGHT = BURETTE_TOP_Y - BURETTE_BOTTOM_Y; // 2.40 units (0.048 units per 1 mL)
export const BURETTE_NOZZLE_TIP_Y = 1.24;

export interface BuretteRig {
  group: THREE.Group;
  standPos: THREE.Vector3;
  buretteX: number;
  buretteZ: number;
  liquidMesh: THREE.Mesh;
  meniscusGroup: THREE.Group;
  stopcockHandleGroup: THREE.Group;
  stopcockProxyMesh: THREE.Mesh;
  buretteProxyMesh: THREE.Mesh;
  dropMesh: THREE.Mesh;
  streamMesh: THREE.Mesh;
  /** Returns world Y of the upper meniscus for a given burette reading (0..50 mL) */
  getMeniscusWorldY: (readingMl: number) => number;
}

export interface ConicalFlaskRig {
  group: THREE.Group;
  homePos: THREE.Vector3;
  liquidMesh: THREE.Mesh;
  liquidMaterial: THREE.MeshPhysicalMaterial;
  pinkCloudMesh: THREE.Mesh;
  pinkCloudMaterial: THREE.MeshBasicMaterial;
  precipitateMesh: THREE.Mesh;
  precipitateMaterial: THREE.MeshStandardMaterial;
  highlightRing: THREE.Mesh;
  proxyMesh: THREE.Mesh;
}

export interface VolumetricPipetteRig {
  group: THREE.Group;
  homePos: THREE.Vector3;
  liquidMesh: THREE.Mesh;
  liquidMaterial: THREE.MeshPhysicalMaterial;
  proxyMesh: THREE.Mesh;
}

/**
 * Builds the 100% procedural Retort Stand, Clamp, White Porcelain Tile,
 * 50.0 mL Graduated Glass Burette (with 0.1 mL ticks & dark curved upper meniscus),
 * and Interactive Rotatable Teflon Stopcock Valve.
 */
export function buildRetortStandAndBurette(
  standPos: THREE.Vector3,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): BuretteRig {
  const group = new THREE.Group();
  group.position.copy(standPos);

  // Materials with realistic roughness/metalness contrast
  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.72,
    metalness: 0.42,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.88,
  });
  const clampRubberMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.9,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a438,
    roughness: 0.3,
    metalness: 0.85,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.14,
    metalness: 0.02,
  });

  // Burette centerline sits at (0, y, +0.24); steel rod offsets to back-left (-0.56, y, -0.36) so it never cuts behind the conical flask!
  const buretteX = 0;
  const buretteZ = 0.24;
  const rodX = -0.56;
  const rodZ = -0.36;

  // 1. Heavy Cast-Iron Retort Base (grounded flush at y = 0)
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.075, 1.56), castIronMat);
  basePlate.position.set(-0.14, 0.0375, -0.02);
  basePlate.castShadow = !isSoftwareGl;
  basePlate.receiveShadow = !isSoftwareGl;
  group.add(basePlate);

  // Brass collar mounting socket for vertical steel rod
  const rodCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.12, 18), brassMat);
  rodCollar.position.set(rodX, 0.12, rodZ);
  group.add(rodCollar);

  // 2. White Porcelain Tile (placed directly beneath the burette nozzle for pale-pink visibility)
  const tile = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.048, 1.16), porcelainMat);
  tile.position.set(buretteX + 0.06, 0.098, buretteZ - 0.04);
  tile.receiveShadow = !isSoftwareGl;
  group.add(tile);

  // Crisp subtle edge trim on tile
  const tileRim = new THREE.Mesh(
    new THREE.BoxGeometry(1.38, 0.015, 1.18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.05 }),
  );
  tileRim.position.set(buretteX + 0.06, 0.08, buretteZ - 0.04);
  group.add(tileRim);

  // 3. Vertical Brushed Steel Retort Rod
  const rodHeight = 4.62;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, rodHeight, 16), brushedSteelMat);
  rod.position.set(rodX, 0.075 + rodHeight / 2, rodZ);
  rod.castShadow = !isSoftwareGl;
  group.add(rod);

  // 4. Burette Bosshead & Double-Jaw Clamp at y = 3.12
  const clampY = 3.12;
  const bosshead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), castIronMat);
  bosshead.position.set(rodX, clampY, rodZ);
  group.add(bosshead);

  const thumbScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14), brassMat);
  thumbScrew.rotation.z = Math.PI / 2;
  thumbScrew.position.set(rodX - 0.12, clampY, rodZ);
  group.add(thumbScrew);

  const armVec = new THREE.Vector3(buretteX - rodX, 0, buretteZ - rodZ);
  const fullDist = armVec.length();
  const clampArmLen = Math.max(0.2, fullDist - 0.11);
  const clampArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, clampArmLen, 12),
    brushedSteelMat,
  );
  const armMid = new THREE.Vector3(rodX, clampY, rodZ).addScaledVector(
    armVec.clone().normalize(),
    clampArmLen / 2,
  );
  clampArm.position.copy(armMid);
  clampArm.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    armVec.clone().normalize(),
  );
  group.add(clampArm);

  // Twin curved rubber-sleeved jaws gripping the burette tube
  for (const side of [-1, 1]) {
    const jaw = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.022, 10, 18, Math.PI * 0.72),
      clampRubberMat,
    );
    jaw.rotation.x = Math.PI / 2;
    jaw.rotation.z = side === -1 ? Math.PI * 0.12 : Math.PI * 1.16;
    jaw.position.set(buretteX, clampY, buretteZ);
    group.add(jaw);
  }

  // 5. 50.0 mL Graduated Borosilicate Glass Burette
  const buretteGroup = new THREE.Group();
  buretteGroup.position.set(buretteX, 0, buretteZ);
  group.add(buretteGroup);

  const glassMat = createGlassMaterial({ isSoftwareGl });
  const tubeRadius = 0.082;
  const tubeTotalH = BURETTE_SCALE_HEIGHT + 0.56; // extends slightly above 0.0 mL and below 50.0 mL
  const tubeCenterY = BURETTE_BOTTOM_Y - 0.28 + tubeTotalH / 2;

  const buretteGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(tubeRadius, tubeRadius, tubeTotalH, 24, 1, true),
    glassMat,
  );
  buretteGlass.position.y = tubeCenterY;
  buretteGlass.renderOrder = 5;
  buretteGroup.add(buretteGlass);

  // Flared top pouring funnel rim
  const rimTorus = new THREE.Mesh(
    new THREE.TorusGeometry(tubeRadius * 1.15, 0.014, 10, 22),
    glassMat,
  );
  rimTorus.rotation.x = Math.PI / 2;
  rimTorus.position.y = BURETTE_TOP_Y + 0.28;
  buretteGroup.add(rimTorus);

  // Crisp 0.1 mL etched graduation markings overlay cylinder spanning exact [BURETTE_BOTTOM_Y, BURETTE_TOP_Y]
  const scaleTex = createBuretteScaleTexture(maxAnisotropy);
  const scaleMat = new THREE.MeshBasicMaterial({
    map: scaleTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.FrontSide,
  });
  // Slight pad matches topPad/bottomPad (48/2048 = 2.34% each end)
  const paddedHeight = BURETTE_SCALE_HEIGHT / (1 - 96 / 2048);
  const scaleCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(tubeRadius + 0.004, tubeRadius + 0.004, paddedHeight, 24, 1, true),
    scaleMat,
  );
  scaleCylinder.position.y = BURETTE_BOTTOM_Y + BURETTE_SCALE_HEIGHT / 2;
  // Rotate so UV u=0.5 (ticks + labels) faces directly toward +Z camera!
  scaleCylinder.rotation.y = Math.PI;
  scaleCylinder.renderOrder = 7;
  buretteGroup.add(scaleCylinder);

  // Deep Purple KMnO4 Solution Column inside burette
  // Geometry anchored at bottom (y=0 in local space -> shifted up by 0.5) so scale.y scales cleanly from bottom up!
  const kmno4LiquidGeo = new THREE.CylinderGeometry(0.068, 0.068, 1, 20);
  kmno4LiquidGeo.translate(0, 0.5, 0);
  const kmno4LiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x580b6e,
    emissive: 0x260432,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.02,
    transparent: true,
    opacity: 0.94,
  });
  const liquidMesh = new THREE.Mesh(kmno4LiquidGeo, kmno4LiquidMat);
  // Liquid starts just above stopcock (y = 1.78) up to meniscusY
  liquidMesh.position.y = 1.78;
  liquidMesh.scale.y = BURETTE_TOP_Y - 1.78;
  liquidMesh.renderOrder = 3;
  buretteGroup.add(liquidMesh);

  // Dark Curved Upper Meniscus Cap (concave bowl + sharp dark upper-edge rim for eye-level reading!)
  const meniscusGroup = new THREE.Group();
  meniscusGroup.position.y = BURETTE_TOP_Y;

  const meniscusPts = [
    new THREE.Vector2(0.0, -0.024),
    new THREE.Vector2(0.035, -0.02),
    new THREE.Vector2(0.058, -0.009),
    new THREE.Vector2(0.069, 0.0), // Exact upper meniscus line at local y = 0!
  ];
  const meniscusBowl = new THREE.Mesh(
    new THREE.LatheGeometry(meniscusPts, 20),
    new THREE.MeshStandardMaterial({
      color: 0x2b0338,
      emissive: 0x4c0663,
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.1,
      side: THREE.DoubleSide,
    }),
  );
  meniscusBowl.renderOrder = 4;
  meniscusGroup.add(meniscusBowl);

  // Crisp bright violet-white specular upper meniscus ring right at y = 0 for crystal-clear reading in Meniscus Zoom
  const upperMeniscusRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.0045, 8, 22),
    new THREE.MeshBasicMaterial({ color: 0xf0abfc }),
  );
  upperMeniscusRim.rotation.x = Math.PI / 2;
  upperMeniscusRim.renderOrder = 6;
  meniscusGroup.add(upperMeniscusRim);
  buretteGroup.add(meniscusGroup);

  // Lower tapered glass nozzle below stopcock
  const nozzlePts = [
    new THREE.Vector2(0.015, BURETTE_NOZZLE_TIP_Y),
    new THREE.Vector2(0.024, 1.38),
    new THREE.Vector2(0.052, 1.54),
    new THREE.Vector2(0.08, 1.74),
  ];
  const nozzleGlass = new THREE.Mesh(new THREE.LatheGeometry(nozzlePts, 18), glassMat);
  nozzleGlass.renderOrder = 5;
  buretteGroup.add(nozzleGlass);

  // Liquid column inside nozzle tip
  const tipLiquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.011, 0.34, 12),
    kmno4LiquidMat,
  );
  tipLiquid.position.y = 1.44;
  buretteGroup.add(tipLiquid);

  // 6. Rotatable 3D Teflon (PTFE) Stopcock Valve at y = 1.66
  const stopcockY = 1.66;
  const ptfeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.36,
    metalness: 0.02,
  });
  const handleBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.32,
    metalness: 0.12,
  });

  // White Teflon barrel sleeve across glass bore
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.28, 18), ptfeMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(0, stopcockY, 0);
  buretteGroup.add(barrel);

  // Retaining nut on left side
  const retainNut = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 6), handleBlueMat);
  retainNut.rotation.z = Math.PI / 2;
  retainNut.position.set(-0.155, stopcockY, 0);
  buretteGroup.add(retainNut);

  // Rotatable butterfly valve handle on right side (rotates around X axis: 0° horiz = CLOSED, 25° = DROPWISE, 90° vert = STREAM)
  const stopcockHandleGroup = new THREE.Group();
  stopcockHandleGroup.position.set(0.18, stopcockY, 0);

  const handleStem = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.11, 14), ptfeMat);
  handleStem.rotation.z = Math.PI / 2;
  stopcockHandleGroup.add(handleStem);

  // Butterfly wing lever (aligned horizontally along Z when angle = 0° CLOSED, vertical along Y when angle = 90° OPEN)
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.068, 0.34), handleBlueMat);
  wing.position.set(0.055, 0, 0);
  stopcockHandleGroup.add(wing);

  // White grip dot on handle tip so rotation angle reads cleanly
  const tipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.052, 10), ptfeMat);
  tipCap.rotation.z = Math.PI / 2;
  tipCap.position.set(0.056, 0, 0.13);
  stopcockHandleGroup.add(tipCap);

  buretteGroup.add(stopcockHandleGroup);

  // 7. Falling Purple KMnO4 Droplet & Continuous Stream meshes
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0x9333ea,
    emissive: 0x581c87,
    emissiveIntensity: 0.45,
    roughness: 0.08,
    metalness: 0.02,
    transparent: true,
    opacity: 0.92,
  });
  const dropPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.026, 0.016),
    new THREE.Vector2(0.024, 0.038),
    new THREE.Vector2(0.011, 0.065),
    new THREE.Vector2(0.0, 0.082),
  ];
  const dropMesh = new THREE.Mesh(new THREE.LatheGeometry(dropPts, 12), dropMat);
  dropMesh.position.set(0, BURETTE_NOZZLE_TIP_Y - 0.08, 0);
  dropMesh.visible = false;
  buretteGroup.add(dropMesh);

  const streamGeo = new THREE.CylinderGeometry(0.012, 0.014, 1, 10);
  streamGeo.translate(0, -0.5, 0);
  const streamMesh = new THREE.Mesh(streamGeo, dropMat);
  streamMesh.position.set(0, BURETTE_NOZZLE_TIP_Y, 0);
  streamMesh.visible = false;
  buretteGroup.add(streamMesh);

  // Generous invisible raycast proxy for Stopcock Handle
  const stopcockProxyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.46, 0.52),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  stopcockProxyMesh.position.set(0.14, stopcockY, 0);
  stopcockProxyMesh.userData = { interactableType: 'stopcock' };
  buretteGroup.add(stopcockProxyMesh);

  // Invisible raycast proxy for Burette Body (hover inspection / click for Meniscus Zoom)
  const buretteProxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, BURETTE_SCALE_HEIGHT + 0.3, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  buretteProxyMesh.position.set(0, BURETTE_BOTTOM_Y + BURETTE_SCALE_HEIGHT / 2, 0);
  buretteProxyMesh.userData = { interactableType: 'burette' };
  buretteGroup.add(buretteProxyMesh);

  return {
    group,
    standPos: standPos.clone(),
    buretteX: standPos.x + buretteX,
    buretteZ: standPos.z + buretteZ,
    liquidMesh,
    meniscusGroup,
    stopcockHandleGroup,
    stopcockProxyMesh,
    buretteProxyMesh,
    dropMesh,
    streamMesh,
    getMeniscusWorldY: (readingMl: number) => {
      const clamped = Math.max(0, Math.min(50, readingMl));
      return standPos.y + BURETTE_TOP_Y - (clamped / 50) * BURETTE_SCALE_HEIGHT;
    },
  };
}

/**
 * Builds the 250 mL Borosilicate Erlenmeyer Conical Flask with dynamic conical liquid,
 * localized swirl-dependent pink KMnO4 cloud, and muddy brown MnO2 precipitate disc.
 */
export function buildConicalFlask(
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
): ConicalFlaskRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  const glassMat = createGlassMaterial({ isSoftwareGl });

  // Authentic Erlenmeyer Conical Flask profile (bottom-center pivot at y = 0)
  const flaskPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.51, 0.045),
    new THREE.Vector2(0.48, 0.14),
    new THREE.Vector2(0.19, 0.72),
    new THREE.Vector2(0.17, 0.98),
    new THREE.Vector2(0.205, 1.03),
    new THREE.Vector2(0.18, 1.04),
  ];
  const flaskGlass = new THREE.Mesh(new THREE.LatheGeometry(flaskPts, 28), glassMat);
  flaskGlass.renderOrder = 6;
  group.add(flaskGlass);

  // Subtle etched volume graduation rings (100 mL & 150 mL)
  const etchMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.42,
  });
  for (const [ry, rad] of [
    [0.24, 0.435],
    [0.42, 0.345],
  ] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.004, 6, 26), etchMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    group.add(ring);
  }

  // Dynamic Conical Liquid Body (sits snugly inside lower cone)
  const liquidPts = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.44, 0.025),
    new THREE.Vector2(0.47, 0.065),
    new THREE.Vector2(0.445, 0.145),
    new THREE.Vector2(0.355, 0.34),
    new THREE.Vector2(0.0, 0.34),
  ];
  const liquidGeo = new THREE.LatheGeometry(liquidPts, 24);
  const liquidMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.12,
    metalness: 0.02,
    transparent: true,
    opacity: 0.4,
  });
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMaterial);
  liquidMesh.visible = false;
  liquidMesh.renderOrder = 3;
  group.add(liquidMesh);

  // Localized Pink KMnO4 Swirl Cloud (visible where drop hits; orbits & fades ONLY on swirling!)
  const pinkCloudGeo = new THREE.TorusKnotGeometry(0.14, 0.055, 28, 8, 2, 3);
  const pinkCloudMaterial = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const pinkCloudMesh = new THREE.Mesh(pinkCloudGeo, pinkCloudMaterial);
  pinkCloudMesh.position.set(0, 0.19, 0);
  pinkCloudMesh.scale.set(1.25, 0.42, 1.25);
  pinkCloudMesh.renderOrder = 4;
  group.add(pinkCloudMesh);

  // Settled Muddy Brown MnO2 Precipitate Layer (appears if dil. H2SO4 forgotten)
  const precipitateMaterial = new THREE.MeshStandardMaterial({
    color: 0x4a2c11,
    roughness: 0.92,
    metalness: 0.02,
    transparent: true,
    opacity: 0.94,
  });
  const precipitateMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.44, 0.065, 22),
    precipitateMaterial,
  );
  precipitateMesh.position.y = 0.055;
  precipitateMesh.visible = false;
  precipitateMesh.renderOrder = 2;
  group.add(precipitateMesh);

  // Subtle cyan floor highlight ring when flask is targeted for pipette/acid pour
  const highlightRing = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.59, 32),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    }),
  );
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.015;
  highlightRing.visible = false;
  group.add(highlightRing);

  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.56, 1.12, 14),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.56;
  proxyMesh.userData = { interactableType: 'conical_flask' };
  group.add(proxyMesh);

  return {
    group,
    homePos: homePos.clone(),
    liquidMesh,
    liquidMaterial,
    pinkCloudMesh,
    pinkCloudMaterial,
    precipitateMesh,
    precipitateMaterial,
    highlightRing,
    proxyMesh,
  };
}

/**
 * Builds a 20.0 mL Bulbous Glass Volumetric Pipette with rubber suction bulb
 * and 20 mL calibration ring.
 */
export function buildVolumetricPipette(
  homePos: THREE.Vector3,
  isSoftwareGl: boolean,
): VolumetricPipetteRig {
  const group = new THREE.Group();
  group.position.copy(homePos);

  const glassMat = createGlassMaterial({ isSoftwareGl });

  // Bulbous volumetric pipette profile (bottom tip at y = 0 -> top at y = 1.62)
  const pipettePts = [
    new THREE.Vector2(0.012, 0.0),
    new THREE.Vector2(0.024, 0.14),
    new THREE.Vector2(0.028, 0.48),
    new THREE.Vector2(0.092, 0.64),
    new THREE.Vector2(0.095, 0.94),
    new THREE.Vector2(0.03, 1.1),
    new THREE.Vector2(0.03, 1.56),
  ];
  const glassBody = new THREE.Mesh(new THREE.LatheGeometry(pipettePts, 18), glassMat);
  glassBody.renderOrder = 5;
  group.add(glassBody);

  // White 20.0 mL calibration ring on upper stem
  const markRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.033, 0.005, 8, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  markRing.rotation.x = Math.PI / 2;
  markRing.position.y = 1.32;
  group.add(markRing);

  // Teal rubber pipette filler bulb at top
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 14, 12),
    new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  bulb.scale.set(0.95, 1.32, 0.95);
  bulb.position.y = 1.66;
  group.add(bulb);

  // Internal liquid bulb mesh (visible when loaded with 20.0 mL Mohr's Salt or Oxalic Acid)
  const liquidPts = [
    new THREE.Vector2(0.012, 0.08),
    new THREE.Vector2(0.022, 0.48),
    new THREE.Vector2(0.078, 0.65),
    new THREE.Vector2(0.08, 0.93),
    new THREE.Vector2(0.022, 1.1),
    new THREE.Vector2(0.022, 1.32),
    new THREE.Vector2(0.0, 1.32),
  ];
  const liquidMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xdff4ec,
    roughness: 0.14,
    metalness: 0.02,
    transparent: true,
    opacity: 0.78,
  });
  const liquidMesh = new THREE.Mesh(new THREE.LatheGeometry(liquidPts, 16), liquidMaterial);
  liquidMesh.visible = false;
  liquidMesh.renderOrder = 3;
  group.add(liquidMesh);

  const proxyMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 1.82, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proxyMesh.position.y = 0.9;
  proxyMesh.userData = { interactableType: 'pipette' };
  group.add(proxyMesh);

  return {
    group,
    homePos: homePos.clone(),
    liquidMesh,
    liquidMaterial,
    proxyMesh,
  };
}
