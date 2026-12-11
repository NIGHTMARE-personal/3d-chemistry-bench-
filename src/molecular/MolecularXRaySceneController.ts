import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AngleArcSpec,
  AtomRenderSpec,
  BondRenderSpec,
  MolecularFrameState,
  MolecularMechanismId,
  MolecularRenderStyle,
  OrbitalRenderSpec,
  VectorArrowSpec,
} from './types';

export interface MolecularSceneOptions {
  renderStyle: MolecularRenderStyle;
  showOrbitals: boolean;
  showAngles: boolean;
  showVdwSterics: boolean;
  selectedAtomId: string | null;
}

export interface MolecularSceneCallbacks {
  onAtomSelect: (atom: AtomRenderSpec | null) => void;
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const vendor = String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) ?? '');
      const card = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
      if (/SwiftShader|llvmpipe|Software|Mesa OffScreen|ANGLE.*SwiftShader/i.test(`${vendor} ${card}`)) {
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * Builds a procedural teardrop LatheGeometry for p-orbitals, sp hybrid lobes, and pi-clouds.
 * Origin sits at the nodal nucleus (0,0,0) and swells smoothly along +Y to y = 1.25.
 */
function createTeardropOrbitalGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 28;
  const maxHeight = 1.24;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps; // 0..1
    const y = u * maxHeight;
    // Narrow nodal stem near u=0, full spherical rounded dome at u=1 (no pointed pinch)
    const stem = Math.pow(u, 0.72);
    const dome = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.58) / 0.42), 2)));
    const radius = i === 0 || i === steps ? 0.001 : 0.64 * stem * dome;
    points.push(new THREE.Vector2(Math.max(0.001, radius), y));
  }
  const geo = new THREE.LatheGeometry(points, 30);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lightweight Fresnel rim-glow ShaderMaterial for translucent orbital lobes & steric shells.
 * Strictly zero raymarching — runs effortlessly at 60 FPS on Intel UHD graphics.
 */
function createFresnelOrbitalMaterial(
  coreHex: string,
  rimHex: string,
  opacity: number,
  fresnelPower = 2.1,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uOpacity: { value: opacity },
      uPower: { value: fresnelPower },
      uPulse: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform float uOpacity;
      uniform float uPower;
      uniform float uPulse;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), uPower);
        vec3 col = mix(uCoreColor, uRimColor, clamp(fresnel * 1.15, 0.0, 1.0)) * uPulse;
        float alpha = clamp(uOpacity * (0.26 + 0.78 * fresnel), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createBadgeTexture(text: string, borderColor: string, textColor = '#f8fafc'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 88;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Rounded dark plate
  const pad = 8;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  const r = 18;
  ctx.fillStyle = 'rgba(10, 15, 28, 0.88)';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  ctx.lineTo(pad + w, pad + h - r);
  ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
  ctx.lineTo(pad + r, pad + h);
  ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '700 32px "JetBrains Mono", "Inter", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class MolecularXRaySceneController {
  private container: HTMLElement;
  private callbacks: MolecularSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl = false;
  private disposed = false;
  private frameId = 0;
  private elapsed = 0;
  private lastTime = performance.now();

  // Root groups
  private moleculeRoot = new THREE.Group();
  private atomsGroup = new THREE.Group();
  private bondsGroup = new THREE.Group();
  private orbitalsGroup = new THREE.Group();
  private vdwGroup = new THREE.Group();
  private overlaysGroup = new THREE.Group();
  private selectionRing: THREE.Mesh;

  // Shared geometries (allocated once, zero GC churn)
  private atomGeo = new THREE.SphereGeometry(1, 28, 22);
  private vdwGeo = new THREE.SphereGeometry(1, 24, 18);
  private bondGeo = new THREE.CylinderGeometry(0.088, 0.088, 1, 16, 1);
  private thinBondGeo = new THREE.CylinderGeometry(0.056, 0.056, 1, 14, 1);
  private dashGeo = new THREE.CylinderGeometry(0.068, 0.068, 1, 12, 1);
  private orbitalGeo = createTeardropOrbitalGeometry();
  private arrowShaftGeo = new THREE.CylinderGeometry(0.042, 0.042, 1, 12, 1);
  private arrowConeGeo = new THREE.ConeGeometry(0.145, 0.34, 14);
  private selectionRingGeo = new THREE.TorusGeometry(1.22, 0.055, 12, 40);

  // Shared PBR bond materials
  private solidBondMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.22,
  });
  private aromaticBondMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.36,
    metalness: 0.25,
  });

  // Dynamic tracking for raycasting & animations
  private atomMeshes: Array<{ mesh: THREE.Mesh; spec: AtomRenderSpec }> = [];
  private orbitalMaterials: THREE.ShaderMaterial[] = [];
  private vdwMaterials: THREE.ShaderMaterial[] = [];
  private hotspotMeshes: Array<{ mesh: THREE.Mesh; baseEmissive: number }> = [];
  private spriteTextures = new Map<string, THREE.CanvasTexture>();
  private currentFrame: MolecularFrameState | null = null;
  private currentOptions: MolecularSceneOptions = {
    renderStyle: 'ball_and_stick',
    showOrbitals: true,
    showAngles: true,
    showVdwSterics: true,
    selectedAtomId: null,
  };
  private lastMechanismId: MolecularMechanismId | null = null;

  // Raycaster & pointer tracking
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private scratchUp = new THREE.Vector3(0, 1, 0);
  private scratchDir = new THREE.Vector3();
  private scratchMid = new THREE.Vector3();
  private scratchA = new THREE.Vector3();
  private scratchB = new THREE.Vector3();
  private scratchQuat = new THREE.Quaternion();
  private scratchProj = new THREE.Vector3();

  // Bound event listeners
  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, callbacks: MolecularSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
    this.isSoftwareGl = detectSoftwareWebGL(this.renderer);

    // Strictly cap DPR <= 1.5 for Intel UHD 60 FPS target (1.0 on software WebGL)
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070b14');
    this.scene.fog = new THREE.FogExp2('#070b14', 0.032);

    // Studio PBR environment reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    this.camera.position.set(0.55, 2.2, 9.1);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 3.5;
    this.controls.maxDistance = 16.5;
    this.controls.target.set(-0.75, -0.25, 0);
    this.controls.update();

    this.setupLightingAndStage();

    // Selection halo ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    this.selectionRing = new THREE.Mesh(this.selectionRingGeo, ringMat);
    this.selectionRing.visible = false;

    this.moleculeRoot.add(
      this.bondsGroup,
      this.atomsGroup,
      this.vdwGroup,
      this.orbitalsGroup,
      this.overlaysGroup,
      this.selectionRing,
    );
    this.scene.add(this.moleculeRoot);

    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);

    this.startLoop();
  }

  private setupLightingAndStage() {
    // 3-point warm/cool studio rig
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.55);
    keyLight.position.set(5.5, 8.0, 6.5);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-6.0, 3.0, -5.5);
    this.scene.add(rimLight);

    const bottomBounce = new THREE.DirectionalLight(0x6366f1, 0.35);
    bottomBounce.position.set(0, -6.0, 2.0);
    this.scene.add(bottomBounce);

    // Subtle scientific polar stage ring beneath the floating molecule (depth anchor)
    const stageGroup = new THREE.Group();
    stageGroup.position.y = -2.75;

    const outerRingGeo = new THREE.RingGeometry(3.45, 3.5, 64);
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    stageGroup.add(new THREE.Mesh(outerRingGeo, outerRingMat));

    const innerRingGeo = new THREE.RingGeometry(1.72, 1.75, 48);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    stageGroup.add(new THREE.Mesh(innerRingGeo, innerRingMat));

    // Faint axis hairlines on the stage disc
    const axisPts = [
      new THREE.Vector3(-3.5, 0.005, 0),
      new THREE.Vector3(3.5, 0.005, 0),
      new THREE.Vector3(0, 0.005, -3.5),
      new THREE.Vector3(0, 0.005, 3.5),
    ];
    const axisGeo = new THREE.BufferGeometry().setFromPoints(axisPts);
    const axisMat = new THREE.LineBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0.5,
    });
    stageGroup.add(new THREE.LineSegments(axisGeo, axisMat));

    this.scene.add(stageGroup);
  }

  public resetCamera(mechanismId?: MolecularMechanismId) {
    if (mechanismId === 'phenol_resonance') {
      // Frame the full vertical C6H5-OH ring + top -OH + bottom para-4 hotspot cleanly above the bottom dock
      this.camera.position.set(-0.55, 1.95, 10.6);
      this.controls.target.set(-0.75, 0.05, 0);
    } else if (mechanismId === 'sn1') {
      this.camera.position.set(0.75, 2.3, 9.5);
      this.controls.target.set(-0.78, -0.32, 0);
    } else {
      this.camera.position.set(0.55, 2.2, 9.1);
      this.controls.target.set(-0.75, -0.25, 0);
    }
    this.controls.update();
  }

  public updateFrame(frame: MolecularFrameState, options: MolecularSceneOptions) {
    this.currentFrame = frame;
    this.currentOptions = options;

    if (this.lastMechanismId !== frame.mechanismId) {
      this.lastMechanismId = frame.mechanismId;
      this.resetCamera(frame.mechanismId);
    }

    this.rebuildSceneFromFrame(frame, options);
  }

  private clearGroupMaterials(group: THREE.Group, sharedGeos: Set<THREE.BufferGeometry>, sharedMats: Set<THREE.Material>) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
          if (obj.geometry && !sharedGeos.has(obj.geometry)) {
            obj.geometry.dispose();
          }
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => {
              if (!sharedMats.has(m)) m.dispose();
            });
          } else if (obj.material && !sharedMats.has(obj.material)) {
            obj.material.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.dispose();
        }
      });
    }
  }

  private getOrCreateBadgeTexture(key: string, text: string, borderColor: string, textColor?: string): THREE.CanvasTexture {
    const existing = this.spriteTextures.get(key);
    if (existing) return existing;
    const tex = createBadgeTexture(text, borderColor, textColor);
    this.spriteTextures.set(key, tex);
    return tex;
  }

  private rebuildSceneFromFrame(frame: MolecularFrameState, options: MolecularSceneOptions) {
    const sharedGeos = new Set<THREE.BufferGeometry>([
      this.atomGeo,
      this.vdwGeo,
      this.bondGeo,
      this.thinBondGeo,
      this.dashGeo,
      this.orbitalGeo,
      this.arrowShaftGeo,
      this.arrowConeGeo,
    ]);
    const sharedMats = new Set<THREE.Material>([this.solidBondMat, this.aromaticBondMat]);

    this.clearGroupMaterials(this.atomsGroup, sharedGeos, sharedMats);
    this.clearGroupMaterials(this.bondsGroup, sharedGeos, sharedMats);
    this.clearGroupMaterials(this.orbitalsGroup, sharedGeos, sharedMats);
    this.clearGroupMaterials(this.vdwGroup, sharedGeos, sharedMats);
    this.clearGroupMaterials(this.overlaysGroup, sharedGeos, sharedMats);

    this.atomMeshes = [];
    this.orbitalMaterials = [];
    this.vdwMaterials = [];
    this.hotspotMeshes = [];

    const atomMap = new Map<string, AtomRenderSpec>();
    const isSpaceFilling = options.renderStyle === 'space_filling';

    // 1. Atoms (CPK spheres + ortho/para hotspot emissive glow + Van der Waals steric shells)
    for (const atom of frame.atoms) {
      atomMap.set(atom.id, atom);

      const radius = isSpaceFilling ? atom.vdwRadius * 0.86 : atom.covalentRadius;
      const baseColor = new THREE.Color(atom.cpkColor);
      const isSelected = options.selectedAtomId === atom.id;

      let emissiveHex = 0x000000;
      let emissiveIntensity = 0;

      if (atom.isHotspot && atom.hotspotColor) {
        emissiveHex = new THREE.Color(atom.hotspotColor).getHex();
        emissiveIntensity = 0.62;
      } else if (atom.partialCharge === '+1') {
        emissiveHex = 0x38bdf8;
        emissiveIntensity = 0.45;
      } else if (isSelected) {
        emissiveHex = 0x0ea5e9;
        emissiveIntensity = 0.35;
      }

      const opacity = atom.opacity ?? 1;
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: atom.element === 'H' ? 0.28 : atom.element === 'C' ? 0.36 : 0.24,
        metalness: atom.element === 'C' ? 0.18 : 0.12,
        emissive: emissiveHex,
        emissiveIntensity,
        transparent: opacity < 0.99,
        opacity,
      });

      const mesh = new THREE.Mesh(this.atomGeo, mat);
      mesh.position.set(atom.position[0], atom.position[1], atom.position[2]);
      mesh.scale.setScalar(radius);
      mesh.userData.atomId = atom.id;
      this.atomsGroup.add(mesh);
      this.atomMeshes.push({ mesh, spec: atom });

      if (atom.isHotspot) {
        this.hotspotMeshes.push({ mesh, baseEmissive: emissiveIntensity });
      }

      // Translucent Van der Waals steric hindrance sphere around bulky methyl substituents
      if (options.showVdwSterics && atom.isStericBlocker && atom.vdwShellRadius && !isSpaceFilling) {
        const isSevere = frame.stericClashActive && frame.mechanismId === 'sn2' && frame.substrateId === 'tert_butyl';
        const vdwMat = createFresnelOrbitalMaterial(
          isSevere ? '#dc2626' : '#f59e0b',
          isSevere ? '#fda4af' : '#fde68a',
          isSevere ? 0.42 : 0.26,
          2.0,
        );
        const vdwMesh = new THREE.Mesh(this.vdwGeo, vdwMat);
        vdwMesh.position.set(atom.position[0], atom.position[1], atom.position[2]);
        vdwMesh.scale.setScalar(atom.vdwShellRadius);
        this.vdwGroup.add(vdwMesh);
        this.vdwMaterials.push(vdwMat);
      }

      // Subtle charge / hotspot badge on key atoms
      if (atom.isHotspot && frame.mechanismId === 'phenol_resonance') {
        const tag = atom.id === 'C2' ? 'o-2 δ⁻' : atom.id === 'C4' ? 'p-4 δ⁻' : 'o-6 δ⁻';
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.getOrCreateBadgeTexture(`hs_${tag}`, tag, '#ef4444', '#fecaca'),
            transparent: true,
            depthTest: false,
          }),
        );
        sprite.position.set(atom.position[0], atom.position[1], atom.position[2] + 0.72);
        sprite.scale.set(0.95, 0.33, 1);
        this.overlaysGroup.add(sprite);
      }
    }

    // Update selection ring around active clicked atom
    const selectedAtom = options.selectedAtomId ? atomMap.get(options.selectedAtomId) : null;
    if (selectedAtom) {
      const r = isSpaceFilling ? selectedAtom.vdwRadius * 0.86 : selectedAtom.covalentRadius;
      this.selectionRing.position.set(
        selectedAtom.position[0],
        selectedAtom.position[1],
        selectedAtom.position[2],
      );
      this.selectionRing.scale.setScalar(r);
      this.selectionRing.visible = true;
    } else {
      this.selectionRing.visible = false;
    }

    // 2. Bonds (hidden in pure space-filling except partial transition-state bonds)
    for (const bond of frame.bonds) {
      if (isSpaceFilling && bond.order !== 'partial') continue;
      const a = atomMap.get(bond.fromId);
      const b = atomMap.get(bond.toId);
      if (!a || !b) continue;
      this.addBondMesh(bond, a, b);
    }

    // 3. Procedural Orbital Lobes (LatheGeometry + lightweight Fresnel rim-glow shader)
    if (options.showOrbitals) {
      for (const orb of frame.orbitals) {
        this.addOrbitalMesh(orb);
      }
    }

    // 4. 3D Bond Angle Arcs (109.5° <-> 120° <-> 180°)
    if (options.showAngles) {
      for (const arc of frame.angleArcs) {
        this.addAngleArc(arc);
      }
    }

    // 5. 3D Dipole, Attack, Racemization & Frontside Clash Arrows
    for (const arrow of frame.arrows) {
      this.addVectorArrow(arrow);
    }
  }

  private addBondMesh(bond: BondRenderSpec, a: AtomRenderSpec, b: AtomRenderSpec) {
    this.scratchA.set(a.position[0], a.position[1], a.position[2]);
    this.scratchB.set(b.position[0], b.position[1], b.position[2]);
    this.scratchDir.subVectors(this.scratchB, this.scratchA);
    const length = this.scratchDir.length();
    if (length < 0.05) return;

    this.scratchMid.addVectors(this.scratchA, this.scratchB).multiplyScalar(0.5);
    const unitDir = this.scratchDir.clone().normalize();
    this.scratchQuat.setFromUnitVectors(this.scratchUp, unitDir);

    if (bond.order === 'partial') {
      // Render 5 crisp glowing dashes along the partial bond (O···C···Br transition state)
      const dashCount = 5;
      const dashLen = (length * 0.56) / dashCount;
      const dashMat = new THREE.MeshStandardMaterial({
        color: bond.colorHex ?? '#38bdf8',
        emissive: bond.colorHex ?? '#38bdf8',
        emissiveIntensity: 0.45,
        roughness: 0.3,
        transparent: true,
        opacity: bond.opacity,
      });

      for (let i = 0; i < dashCount; i++) {
        const frac = (i + 0.5) / dashCount;
        const pos = new THREE.Vector3().lerpVectors(this.scratchA, this.scratchB, frac);
        const dash = new THREE.Mesh(this.dashGeo, dashMat);
        dash.position.copy(pos);
        dash.quaternion.copy(this.scratchQuat);
        dash.scale.set(1, dashLen, 1);
        this.bondsGroup.add(dash);
      }
      return;
    }

    if (bond.order === 2 || bond.order === 1.5) {
      // Perpendicular offset vector for double or 1.5 aromatic resonance bonds
      const perp = new THREE.Vector3(0, 0, 1);
      if (Math.abs(unitDir.dot(perp)) > 0.9) perp.set(0, 1, 0);
      perp.crossVectors(unitDir, perp).normalize().multiplyScalar(0.11);

      const mat1 = bond.opacity < 0.99
        ? new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            roughness: 0.32,
            metalness: 0.22,
            transparent: true,
            opacity: bond.opacity,
          })
        : this.solidBondMat;

      const c1 = new THREE.Mesh(this.thinBondGeo, mat1);
      c1.position.copy(this.scratchMid).add(perp);
      c1.quaternion.copy(this.scratchQuat);
      c1.scale.set(1, length, 1);
      this.bondsGroup.add(c1);

      if (bond.order === 2) {
        const c2 = new THREE.Mesh(this.thinBondGeo, mat1);
        c2.position.copy(this.scratchMid).sub(perp);
        c2.quaternion.copy(this.scratchQuat);
        c2.scale.set(1, length, 1);
        this.bondsGroup.add(c2);
      } else {
        // 1.5 resonant aromatic bond: second strand rendered as dashed sky/rose resonance line
        const resMat = new THREE.MeshStandardMaterial({
          color: 0xf87171,
          emissive: 0xef4444,
          emissiveIntensity: 0.35,
          roughness: 0.35,
          transparent: true,
          opacity: 0.85,
        });
        const segs = 4;
        const segLen = (length * 0.5) / segs;
        for (let i = 0; i < segs; i++) {
          const frac = (i + 0.5) / segs;
          const pos = new THREE.Vector3().lerpVectors(this.scratchA, this.scratchB, frac).sub(perp);
          const seg = new THREE.Mesh(this.dashGeo, resMat);
          seg.position.copy(pos);
          seg.quaternion.copy(this.scratchQuat);
          seg.scale.set(0.65, segLen, 0.65);
          this.bondsGroup.add(seg);
        }
      }
      return;
    }

    // Standard single covalent bond
    const mat =
      bond.opacity < 0.99
        ? new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            roughness: 0.32,
            metalness: 0.22,
            transparent: true,
            opacity: bond.opacity,
          })
        : this.solidBondMat;
    const cyl = new THREE.Mesh(this.bondGeo, mat);
    cyl.position.copy(this.scratchMid);
    cyl.quaternion.copy(this.scratchQuat);
    cyl.scale.set(1, length, 1);
    this.bondsGroup.add(cyl);
  }

  private addOrbitalMesh(orb: OrbitalRenderSpec) {
    const isBlue = orb.polarity === 'positive_blue';
    const mat = createFresnelOrbitalMaterial(
      isBlue ? '#1d4ed8' : '#dc2626',
      isBlue ? '#7dd3fc' : '#fda4af',
      orb.opacity,
      1.95,
    );
    const mesh = new THREE.Mesh(this.orbitalGeo, mat);
    mesh.position.set(orb.center[0], orb.center[1], orb.center[2]);

    const dir = new THREE.Vector3(orb.direction[0], orb.direction[1], orb.direction[2]).normalize();
    mesh.quaternion.setFromUnitVectors(this.scratchUp, dir);
    mesh.scale.setScalar(orb.scale);
    mesh.renderOrder = 3;

    this.orbitalsGroup.add(mesh);
    this.orbitalMaterials.push(mat);
  }

  private addAngleArc(arc: AngleArcSpec) {
    const v = new THREE.Vector3(arc.vertex[0], arc.vertex[1], arc.vertex[2]);
    const dirA = new THREE.Vector3(arc.armA[0], arc.armA[1], arc.armA[2]).sub(v).normalize();
    const dirB = new THREE.Vector3(arc.armB[0], arc.armB[1], arc.armB[2]).sub(v).normalize();

    const segments = 24;
    const pts: THREE.Vector3[] = [];
    const dot = THREE.MathUtils.clamp(dirA.dot(dirB), -1, 1);

    if (dot < -0.995) {
      // Exact 180° collinear arc: swing gracefully through +Y
      const archUp = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i <= segments; i++) {
        const theta = (i / segments) * Math.PI;
        const p = dirA
          .clone()
          .multiplyScalar(Math.cos(theta) * arc.radius)
          .addScaledVector(archUp, Math.sin(theta) * arc.radius)
          .add(v);
        pts.push(p);
      }
    } else {
      const totalAngle = Math.acos(dot);
      const axis = new THREE.Vector3().crossVectors(dirA, dirB).normalize();
      for (let i = 0; i <= segments; i++) {
        const q = new THREE.Quaternion().setFromAxisAngle(axis, (i / segments) * totalAngle);
        const p = dirA.clone().applyQuaternion(q).multiplyScalar(arc.radius).add(v);
        pts.push(p);
      }
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.028, 8, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: arc.colorHex,
      transparent: true,
      opacity: 0.92,
    });
    this.overlaysGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    // Crisp degree badge right outside the midpoint of the arc
    const midPt = pts[Math.floor(pts.length / 2)].clone();
    const outward = midPt.clone().sub(v).normalize();
    const badgePos = midPt.addScaledVector(outward, 0.36);

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.getOrCreateBadgeTexture(`ang_${arc.label}_${arc.colorHex}`, arc.label, arc.colorHex),
        transparent: true,
        depthTest: false,
      }),
    );
    sprite.position.copy(badgePos);
    sprite.scale.set(0.92, 0.32, 1);
    this.overlaysGroup.add(sprite);
  }

  private addVectorArrow(arrow: VectorArrowSpec) {
    const start = new THREE.Vector3(arrow.from[0], arrow.from[1], arrow.from[2]);
    const end = new THREE.Vector3(arrow.to[0], arrow.to[1], arrow.to[2]);
    const diff = end.clone().sub(start);
    const totalLen = diff.length();
    if (totalLen < 0.25) return;

    const dir = diff.clone().normalize();
    const coneLen = 0.34;
    const shaftLen = Math.max(0.08, totalLen - coneLen);

    const mat = new THREE.MeshStandardMaterial({
      color: arrow.colorHex,
      emissive: arrow.colorHex,
      emissiveIntensity: arrow.kind === 'clash' ? 0.72 : 0.42,
      roughness: 0.3,
    });

    const quat = new THREE.Quaternion().setFromUnitVectors(this.scratchUp, dir);

    const shaft = new THREE.Mesh(this.arrowShaftGeo, mat);
    shaft.position.copy(start).addScaledVector(dir, shaftLen * 0.5);
    shaft.quaternion.copy(quat);
    shaft.scale.set(1, shaftLen, 1);
    this.overlaysGroup.add(shaft);

    const cone = new THREE.Mesh(this.arrowConeGeo, mat);
    cone.position.copy(start).addScaledVector(dir, shaftLen + coneLen * 0.5);
    cone.quaternion.copy(quat);
    this.overlaysGroup.add(cone);

    // Compact label for racemic 50/50 split & clash warnings
    if (arrow.kind === 'racemic' || arrow.kind === 'clash') {
      const shortTag =
        arrow.kind === 'clash'
          ? 'CLASH!'
          : arrow.label.includes('Frontside')
            ? '50% Front'
            : '50% Back';
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.getOrCreateBadgeTexture(
            `arr_${shortTag}_${arrow.colorHex}`,
            shortTag,
            arrow.colorHex,
            arrow.kind === 'clash' ? '#fecaca' : '#f8fafc',
          ),
          transparent: true,
          depthTest: false,
        }),
      );
      sprite.position.copy(start).addScaledVector(dir, totalLen * 0.45).add(new THREE.Vector3(0, 0.34, 0));
      sprite.scale.set(1.06, 0.34, 1);
      this.overlaysGroup.add(sprite);
    }
  }

  private handlePointerDown(e: PointerEvent) {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  private handlePointerUp(e: PointerEvent) {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return; // Was an orbit drag, not a click

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.atomMeshes.map((entry) => entry.mesh),
      false,
    );

    if (hits.length > 0) {
      const hitMesh = hits[0].object as THREE.Mesh;
      const found = this.atomMeshes.find((entry) => entry.mesh === hitMesh);
      if (found) {
        this.callbacks.onAtomSelect(found.spec);
        return;
      }
    }
    this.callbacks.onAtomSelect(null);
  }

  public getAtomScreenPoint(atomId: string): { x: number; y: number } | null {
    const entry = this.atomMeshes.find((m) => m.spec.id === atomId);
    if (!entry) return null;
    this.camera.updateMatrixWorld();
    entry.mesh.getWorldPosition(this.scratchProj);
    this.scratchProj.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: Math.round(rect.left + ((this.scratchProj.x + 1) / 2) * rect.width),
      y: Math.round(rect.top + ((-this.scratchProj.y + 1) / 2) * rect.height),
    };
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.004, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsed += dt;

      this.controls.update();

      // Subtle living breathing motion on orbital lobes & ortho/para hotspots
      const pulse = 0.94 + 0.08 * Math.sin(this.elapsed * 2.6);
      for (const mat of this.orbitalMaterials) {
        mat.uniforms.uPulse.value = pulse;
      }
      for (const hs of this.hotspotMeshes) {
        const m = hs.mesh.material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = hs.baseEmissive * (0.85 + 0.25 * Math.sin(this.elapsed * 3.4));
      }

      // Keep selection ring facing camera cleanly
      if (this.selectionRing.visible) {
        this.selectionRing.quaternion.copy(this.camera.quaternion);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 70);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  public dispose() {
    this.disposed = true;
    if (this.isSoftwareGl) {
      window.clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);

    this.controls.dispose();

    const empty = new Set<THREE.BufferGeometry>();
    const emptyM = new Set<THREE.Material>();
    this.clearGroupMaterials(this.atomsGroup, empty, emptyM);
    this.clearGroupMaterials(this.bondsGroup, empty, emptyM);
    this.clearGroupMaterials(this.orbitalsGroup, empty, emptyM);
    this.clearGroupMaterials(this.vdwGroup, empty, emptyM);
    this.clearGroupMaterials(this.overlaysGroup, empty, emptyM);

    this.atomGeo.dispose();
    this.vdwGeo.dispose();
    this.bondGeo.dispose();
    this.thinBondGeo.dispose();
    this.dashGeo.dispose();
    this.orbitalGeo.dispose();
    this.arrowShaftGeo.dispose();
    this.arrowConeGeo.dispose();
    this.selectionRingGeo.dispose();
    this.solidBondMat.dispose();
    this.aromaticBondMat.dispose();
    (this.selectionRing.material as THREE.Material).dispose();

    this.spriteTextures.forEach((t) => t.dispose());
    this.spriteTextures.clear();

    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
