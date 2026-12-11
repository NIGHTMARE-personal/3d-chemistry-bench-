import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOTTOM_SHELF_REAGENTS,
  REAGENTS,
  SALT_SHELF_REAGENTS,
  TITRATION_SHELF_REAGENTS,
  TOP_SHELF_REAGENTS,
} from '../chemistry/reagents';
import {
  createInitialTubes,
  MAX_TUBE_VOLUME_ML,
  pourReagentIntoTube,
  pourTubeIntoTube,
  stepLabSimulation,
} from '../chemistry/reactionEngine';
import {
  addSolidSaltToTube,
  evaluateFlameTest,
  SALT_LIST,
  SALTS,
} from '../chemistry/saltAnalysis';
import {
  addAcidToFlask,
  applyFlaskSwirl,
  buildTitrationReactionResult,
  createInitialTitrationState,
  dispenseBuretteDrop,
  emptyAndRefillFlask,
  pipetteAnalyteIntoFlask,
  stepTitrationPhysics,
  TITRATION_PRACTICALS,
} from '../chemistry/titrationEngine';
import {
  BurnerMode,
  CameraPreset,
  FlameTestResult,
  ReactionResult,
  ReagentId,
  SaltId,
  TestTubeState,
  TitrationPracticalId,
  TitrationState,
  WorkspaceMode,
} from '../chemistry/types';
import { LabAudio } from './audio';
import {
  BottleRig,
  buildBunsenBurner,
  buildGlassDropper,
  buildReagentBottle,
  buildReagentShelf,
  buildTestTube,
  buildTestTubeRack,
  BunsenBurnerRig,
  DropperRig,
  TestTubeRig,
  TUBE_HEIGHT,
  TUBE_RADIUS,
} from './geometries';
import {
  buildPlatinumWire,
  buildSaltJar,
  buildSpatula,
  buildWashBottle,
  buildWatchGlass,
  PlatinumWireRig,
  SaltJarRig,
  SpatulaRig,
  WashBottleRig,
  WatchGlassRig,
} from './saltGeometries';
import {
  buildConicalFlask,
  buildRetortStandAndBurette,
  buildVolumetricPipette,
  BURETTE_NOZZLE_TIP_Y,
  BuretteRig,
  ConicalFlaskRig,
  VolumetricPipetteRig,
} from './titrationGeometries';
import {
  createBenchTextures,
  createContactShadowTexture,
  createSaltJarLabelTexture,
  createSoftParticleTexture,
} from './textures';

export interface HoverInfo {
  title: string;
  subtitle: string;
  extra?: string;
  x: number;
  y: number;
}

export interface LabSnapshot {
  workspaceMode: WorkspaceMode;
  tubes: TestTubeState[];
  selectedTubeId: number;
  burnerMode: BurnerMode;
  heatingTubeId: number | null;
  pouringLabel: string | null;
  heldItemLabel: string | null;
  pourReadyTargetTubeId: number | null;
  dropperReagentId: ReagentId | null;
  hoverInfo: HoverInfo | null;
  lastAction: string;
  // Salt Analysis live tool statuses
  spatulaSaltId: SaltId | null;
  watchGlassSaltId: SaltId | null;
  wireDippedHcl: boolean;
  wireSaltId: SaltId | null;
  wireInFlame: boolean;
  activeFlameTest: FlameTestResult | null;
  // Volumetric Titration live state
  titration: TitrationState;
  cameraPreset: CameraPreset;
}

export type LabActivityEvent =
  | {
      type: 'pour';
      tubeId: number;
      action: string;
      tube: TestTubeState;
    }
  | {
      type: 'solid_add';
      target: 'tube' | 'watch_glass';
      tubeId?: number;
      saltId: SaltId;
      maskedAsUnknown: boolean;
      action: string;
    }
  | {
      type: 'flame_test';
      result: FlameTestResult;
      action: string;
    }
  | {
      type: 'burner_toggle';
      burnerMode: BurnerMode;
      action: string;
    }
  | {
      type: 'temperature_change';
      tubeId: number;
      source: 'burner_heating' | 'exothermic_reaction';
      startTempC: number;
      currentTempC: number;
      burnerMode: BurnerMode;
      tube: TestTubeState;
      note: string;
    }
  | {
      type: 'wash_reset';
      action: string;
    };

export interface LabCallbacks {
  onSnapshot: (snapshot: LabSnapshot) => void;
  onReactionEvent: (tubeId: number, reaction: ReactionResult) => void;
  onTubeSelected: (tubeId: number) => void;
  onActivityEvent?: (event: LabActivityEvent) => void;
  onFlameTestEvent?: (result: FlameTestResult) => void;
  onTitrationEvent?: (state: TitrationState, reaction: ReactionResult) => void;
}

type HeldItem =
  | { kind: 'bottle'; reagentId: ReagentId }
  | { kind: 'tube'; tubeId: number }
  | { kind: 'dropper' }
  | { kind: 'spatula' }
  | { kind: 'wash_bottle' }
  | { kind: 'platinum_wire' }
  | { kind: 'pipette' }
  | { kind: 'conical_flask' }
  | { kind: 'stopcock' };

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  bench: {
    pos: new THREE.Vector3(0.16, 3.88, 8.15),
    target: new THREE.Vector3(0.12, 1.44, -0.3),
  },
  closeup: {
    pos: new THREE.Vector3(-0.78, 1.88, 3.38),
    target: new THREE.Vector3(-0.78, 0.92, 1.05),
  },
  orbit: {
    pos: new THREE.Vector3(4.0, 4.0, 6.4),
    target: new THREE.Vector3(0.15, 1.5, -0.2),
  },
  meniscus: {
    pos: new THREE.Vector3(-0.22, 4.42, 1.66),
    target: new THREE.Vector3(-0.22, 4.42, 0.96),
  },
};

// Reusable scratch math objects (zero per-frame GC allocation)
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _streamStart = new THREE.Vector3();
const _streamEnd = new THREE.Vector3();
const _colorScratch = new THREE.Color();
const _emissionColorScratch = new THREE.Color();
const _baseColorScratch = new THREE.Color();

export class LabSceneController {
  private container: HTMLElement;
  private callbacks: LabCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private maxAniso = 1;
  private audio = new LabAudio();

  // Workspace containers
  private workspaceMode: WorkspaceMode = 'organic';
  private examSaltId: SaltId = 'cuso4';
  private hudOpen = false;
  private organicGroup = new THREE.Group();
  private saltGroup = new THREE.Group();
  private titrationGroup = new THREE.Group();
  private sharedShelfGroup!: THREE.Group;
  private sharedRackGroup!: THREE.Group;

  // Shared & Organic equipment
  private tubesState: TestTubeState[] = createInitialTubes();
  private tubeRigs: TestTubeRig[] = [];
  private organicBottleRigs = new Map<ReagentId, BottleRig>();
  private saltBottleRigs = new Map<ReagentId, BottleRig>();
  private titrationBottleRigs = new Map<ReagentId, BottleRig>();
  private dropperRig!: DropperRig;
  private burnerRig!: BunsenBurnerRig;

  // Salt Analysis procedural tools
  private saltJarRigs = new Map<SaltId, SaltJarRig>();
  private examMysteryJarRig!: SaltJarRig;
  private watchGlassRig!: WatchGlassRig;
  private spatulaRig!: SpatulaRig;
  private washBottleRig!: WashBottleRig;
  private platinumWireRig!: PlatinumWireRig;

  // Volumetric Titration procedural apparatus & state
  private titrationState: TitrationState = createInitialTitrationState('mohrs_salt');
  private buretteRig!: BuretteRig;
  private conicalFlaskRig!: ConicalFlaskRig;
  private pipetteRig!: VolumetricPipetteRig;
  private pourReadyFlask = false;
  private heatingFlask = false;
  private keyDPressed = false;
  private keySPressed = false;
  private stopcockDragStartY = 0;
  private stopcockDragStartAngle = 0;
  private buretteDropAccumulator = 0;
  private dropAnimPhase = 0;
  private lastTitrationNotifiedKey = '';
  private lastFlaskHoverX = 0;

  private interactables: THREE.Object3D[] = [];

  // Pour stream visuals
  private streamMesh!: THREE.Mesh;
  private streamMaterial!: THREE.MeshPhysicalMaterial;
  private dropParticles!: THREE.Points;
  private dropPositions!: Float32Array;
  private dropMaterial!: THREE.PointsMaterial;

  // Interaction state
  private raycaster = new THREE.Raycaster();
  private dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.05);
  private heldItem: HeldItem | null = null;
  private pointerDownPos = { x: 0, y: 0, time: 0 };
  private isPointerDown = false;
  private clickCarryMode = false;
  private spacePressed = false;
  private manualPourButtonHeld = false;
  private pourReadyTubeId: number | null = null;
  private pourReadyWatchGlass = false;
  private pourReadyHoverTime = 0;
  private isActivelyPouring = false;
  private heatingTubeId: number | null = null;
  private wireInFlame = false;
  private flameTestTriggeredForHold = false;
  private flameEmissionMix = 0;
  private flameLingerTimer = 0;
  private flameEmissionSaltId: SaltId | null = null;
  private activeFlameTest: FlameTestResult | null = null;
  private lastDragX = 0;
  private swirlImpulse = 0;
  private hoverInfo: HoverInfo | null = null;
  private lastHoverRaycastTime = 0;

  // Scene toggles & modes
  private burnerMode: BurnerMode = 'off';
  private xrayMode = false;
  private selectedTubeId = 0;
  private cameraPreset: CameraPreset = 'bench';
  private cameraTransitionActive = false;
  private cameraGoalPos = CAMERA_PRESETS.bench.pos.clone();
  private cameraGoalTarget = CAMERA_PRESETS.bench.target.clone();

  // Loop & lifecycle
  private disposed = false;
  private frameId = 0;
  private simIntervalId = 0;
  private lastFrameTime = performance.now();
  private lastSimTime = performance.now();
  private elapsed = 0;
  private lastSnapshotPush = 0;

  // Structured action & thermal logging state
  private lastAction = 'Workbench initialized at 25°C';
  private activePourLog: { tubeId: number; sourceLabel: string; addedMl: number } | null = null;
  private activeHeatLog: { tubeId: number; startTempC: number; lastReportedTempC: number } | null =
    null;

  // Bound event listeners
  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, callbacks: LabCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = LabSceneController.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1019);
    this.scene.fog = new THREE.FogExp2(0x0b1019, 0.04);

    // Procedural Studio Environment Reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 45);
    this.camera.position.copy(CAMERA_PRESETS.bench.pos);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.bench.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 0.55;
    this.controls.maxDistance = 12.0;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.enablePan = false;
    this.controls.enabled = false;
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });
    this.controls.update();

    this.setupLighting();
    this.buildLabEnvironment();
    this.buildPourStream();
    this.applyWorkspaceVisibility();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
    };

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);

    this.pushSnapshot(true);
    this.startLoop();
  }

  private static detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight(0xcbe2ff, 0x161d2a, 0.74);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.05);
    keyLight.position.set(4.5, 7.2, 5.2);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -5.8;
      keyLight.shadow.camera.right = 5.8;
      keyLight.shadow.camera.top = 4.8;
      keyLight.shadow.camera.bottom = -3.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    rimLight.position.set(-4.2, 4.4, -4.8);
    this.scene.add(rimLight);
  }

  private buildLabEnvironment() {
    const benchTex = createBenchTextures(this.maxAniso);
    const shadowTex = createContactShadowTexture();
    const particleTex = createSoftParticleTexture();

    // 1. Dark Epoxy Workbench Tabletop (top surface at y = 0)
    const benchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: benchTex.albedo,
      bumpMap: benchTex.bump,
      bumpScale: 0.012,
      roughness: 0.42,
      metalness: 0.14,
    });
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.28, 6.4), benchMat);
    benchTop.position.set(0, -0.14, -0.35);
    benchTop.receiveShadow = !this.isSoftwareGl;
    this.scene.add(benchTop);

    const frontTrim = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.07, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.8 }),
    );
    frontTrim.position.set(0, -0.04, 2.86);
    this.scene.add(frontTrim);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0f1522,
      roughness: 0.82,
      metalness: 0.08,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.5, 7.5, 0.2), wallMat);
    backWall.position.set(0, 3.2, -3.55);
    this.scene.add(backWall);

    const backStrip = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.08, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.78 }),
    );
    backStrip.position.set(0, 1.12, -3.42);
    this.scene.add(backStrip);

    const addContactShadow = (
      parent: THREE.Object3D,
      x: number,
      z: number,
      sx: number,
      sz: number,
      opacity = 0.5,
    ) => {
      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(sx, sz),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, 0.008, z);
      parent.add(disc);
    };

    // 2. Two-Tier Elevated Reagent Shelf (shared by Organic & Salt workspaces; hidden in Titration mode)
    const shelfZ = -2.05;
    const shelfWidth = 6.6;
    this.sharedShelfGroup = buildReagentShelf(shelfWidth, shelfZ, this.isSoftwareGl);
    this.scene.add(this.sharedShelfGroup);
    addContactShadow(this.sharedShelfGroup, 0, shelfZ + 0.2, 7.2, 1.5, 0.45);

    // --- ORGANIC WORKSPACE GROUP ---
    this.scene.add(this.organicGroup);

    const topSpacing = 0.88;
    const topStartX = -((TOP_SHELF_REAGENTS.length - 1) * topSpacing) / 2;
    TOP_SHELF_REAGENTS.forEach((spec, idx) => {
      const home = new THREE.Vector3(topStartX + idx * topSpacing, 2.74, shelfZ - 0.34);
      const rig = buildReagentBottle(spec, home, this.isSoftwareGl, this.maxAniso);
      this.organicGroup.add(rig.group);
      this.organicBottleRigs.set(spec.id, rig);
    });

    const bottomSpacing = 0.92;
    const bottomStartX = -2.28;
    BOTTOM_SHELF_REAGENTS.forEach((spec, idx) => {
      const home = new THREE.Vector3(bottomStartX + idx * bottomSpacing, 1.32, shelfZ + 0.42);
      const rig = buildReagentBottle(spec, home, this.isSoftwareGl, this.maxAniso);
      this.organicGroup.add(rig.group);
      this.organicBottleRigs.set(spec.id, rig);
    });

    const dropperHome = new THREE.Vector3(2.38, 1.4, shelfZ + 0.42);
    this.dropperRig = buildGlassDropper(dropperHome, this.isSoftwareGl);
    this.organicGroup.add(this.dropperRig.group);

    // Organic-only dropper stand holder on lower shelf right edge
    const holderBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.85 }),
    );
    holderBase.position.set(2.38, 1.36, shelfZ + 0.42);
    this.organicGroup.add(holderBase);

    const holderCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.09, 0.56, 16, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.35,
        metalness: 0.75,
        side: THREE.DoubleSide,
      }),
    );
    holderCup.position.set(2.38, 1.66, shelfZ + 0.42);
    this.organicGroup.add(holderCup);

    // --- SALT ANALYSIS WORKSPACE GROUP ---
    this.scene.add(this.saltGroup);

    // Upper Shelf: 10 Salt Analysis Liquid Reagents (dil. H2SO4, dil. HCl, conc. HCl, BaCl2, AgNO3, NH4Cl, NH4OH, H2S, (NH4)2CO3, Lime Water)
    const saltTopSpacing = 0.67;
    const saltTopStartX = -((SALT_SHELF_REAGENTS.length - 1) * saltTopSpacing) / 2;
    SALT_SHELF_REAGENTS.forEach((spec, idx) => {
      const home = new THREE.Vector3(saltTopStartX + idx * saltTopSpacing, 2.74, shelfZ - 0.34);
      const rig = buildReagentBottle(spec, home, this.isSoftwareGl, this.maxAniso);
      rig.group.scale.set(0.88, 0.96, 0.88);
      this.saltGroup.add(rig.group);
      this.saltBottleRigs.set(spec.id, rig);
    });

    // Lower Shelf (Sandbox): 8 Labeled Solid Salt Jars
    const jarSpacing = 0.78;
    const jarStartX = -((SALT_LIST.length - 1) * jarSpacing) / 2;
    SALT_LIST.forEach((saltSpec, idx) => {
      const home = new THREE.Vector3(jarStartX + idx * jarSpacing, 1.32, shelfZ + 0.42);
      const rig = buildSaltJar(saltSpec, home, false, this.isSoftwareGl, this.maxAniso);
      this.saltGroup.add(rig.group);
      this.saltJarRigs.set(saltSpec.id, rig);
    });

    // Lower Shelf (Exam Mode): Single Centered "Unknown Salt #A" Mystery Jar
    const mysteryHome = new THREE.Vector3(0, 1.32, shelfZ + 0.42);
    this.examMysteryJarRig = buildSaltJar(
      SALTS[this.examSaltId],
      mysteryHome,
      true,
      this.isSoftwareGl,
      this.maxAniso,
    );
    this.examMysteryJarRig.group.scale.set(1.18, 1.18, 1.18);
    this.examMysteryJarRig.group.visible = false;
    this.saltGroup.add(this.examMysteryJarRig.group);

    // Foreground Salt Tools (strategically placed in open bench slots with zero overlap)
    // 1) Distilled Water Wash Bottle (left of Test Tube Rack)
    const washHome = new THREE.Vector3(-3.26, 0, 0.92);
    this.washBottleRig = buildWashBottle(washHome, this.isSoftwareGl, this.maxAniso);
    this.saltGroup.add(this.washBottleRig.group);
    addContactShadow(this.saltGroup, washHome.x, washHome.z, 1.0, 1.0, 0.5);

    // 2) Concave Borosilicate Watch Glass (front center-right, cleanly clear of Tube 4 rack & Burner)
    const watchPos = new THREE.Vector3(1.34, 0, 1.98);
    this.watchGlassRig = buildWatchGlass(watchPos, this.isSoftwareGl);
    this.watchGlassRig.group.scale.set(0.84, 0.84, 0.84);
    this.saltGroup.add(this.watchGlassRig.group);
    addContactShadow(this.saltGroup, watchPos.x, watchPos.z, 1.05, 1.05, 0.42);

    // 3) Stainless Steel Interactive Spatula (front-left open bench)
    const spatulaHome = new THREE.Vector3(-2.45, 0.02, 1.98);
    this.spatulaRig = buildSpatula(spatulaHome, this.isSoftwareGl);
    this.saltGroup.add(this.spatulaRig.group);
    addContactShadow(this.saltGroup, spatulaHome.x + 0.1, spatulaHome.z, 1.4, 0.45, 0.35);

    // 4) Platinum Wire Loop in Brass Bench Holder (right beside Bunsen Burner)
    const wireHome = new THREE.Vector3(3.26, 0.06, 1.05);
    const wireStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.22, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0xc29340, roughness: 0.3, metalness: 0.85 }),
    );
    wireStand.position.set(wireHome.x, 0.04, wireHome.z);
    this.saltGroup.add(wireStand);
    this.platinumWireRig = buildPlatinumWire(wireHome, this.isSoftwareGl);
    this.saltGroup.add(this.platinumWireRig.group);
    addContactShadow(this.saltGroup, wireHome.x, wireHome.z, 0.72, 0.72, 0.45);

    // --- VOLUMETRIC REDOX TITRATION WORKSPACE GROUP ---
    this.scene.add(this.titrationGroup);
    this.titrationGroup.visible = false;

    // 1) Retort Stand, Clamp, White Porcelain Tile & 50.0 mL Graduated KMnO4 Burette (hero center)
    const standPos = new THREE.Vector3(0.08, 0, 0.72);
    this.buretteRig = buildRetortStandAndBurette(standPos, this.isSoftwareGl, this.maxAniso);
    this.titrationGroup.add(this.buretteRig.group);
    addContactShadow(this.titrationGroup, standPos.x, standPos.z, 2.25, 1.85, 0.55);

    // 2) 250 mL Erlenmeyer Conical Flask resting squarely on the White Porcelain Tile under burette nozzle
    const flaskHome = new THREE.Vector3(this.buretteRig.buretteX, 0.122, this.buretteRig.buretteZ);
    this.conicalFlaskRig = buildConicalFlask(flaskHome, this.isSoftwareGl);
    this.titrationGroup.add(this.conicalFlaskRig.group);

    // 3) Elevated Left-Back Titration Reagent Bench Caddy (5 bottles: Mohr's Salt, Oxalic Acid, dil. H2SO4, dil. HCl, conc. HNO3)
    const caddyPos = new THREE.Vector3(-2.35, 0, -0.95);
    const caddyDeck = new THREE.Mesh(
      new THREE.BoxGeometry(3.85, 0.14, 0.92),
      new THREE.MeshStandardMaterial({ color: 0x1a2232, roughness: 0.45, metalness: 0.45 }),
    );
    caddyDeck.position.set(caddyPos.x, 0.07, caddyPos.z);
    caddyDeck.receiveShadow = !this.isSoftwareGl;
    this.titrationGroup.add(caddyDeck);
    const caddyTrim = new THREE.Mesh(
      new THREE.BoxGeometry(3.85, 0.024, 0.024),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.28, metalness: 0.85 }),
    );
    caddyTrim.position.set(caddyPos.x, 0.145, caddyPos.z + 0.46);
    this.titrationGroup.add(caddyTrim);
    addContactShadow(this.titrationGroup, caddyPos.x, caddyPos.z, 4.1, 1.15, 0.48);

    const titBottleSpacing = 0.72;
    const titBottleStartX = caddyPos.x - ((TITRATION_SHELF_REAGENTS.length - 1) * titBottleSpacing) / 2;
    TITRATION_SHELF_REAGENTS.forEach((spec, idx) => {
      const home = new THREE.Vector3(titBottleStartX + idx * titBottleSpacing, 0.14, caddyPos.z);
      const rig = buildReagentBottle(spec, home, this.isSoftwareGl, this.maxAniso);
      rig.group.scale.set(0.9, 0.96, 0.9);
      this.titrationGroup.add(rig.group);
      this.titrationBottleRigs.set(spec.id, rig);
    });

    // 4) 20.0 mL Bulbous Glass Volumetric Pipette in brass bench stand (front-left)
    const pipetteHome = new THREE.Vector3(-1.82, 0.08, 0.98);
    const pipetteStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0xc29340, roughness: 0.3, metalness: 0.85 }),
    );
    pipetteStand.position.set(pipetteHome.x, 0.04, pipetteHome.z);
    this.titrationGroup.add(pipetteStand);
    this.pipetteRig = buildVolumetricPipette(pipetteHome, this.isSoftwareGl);
    this.titrationGroup.add(this.pipetteRig.group);
    addContactShadow(this.titrationGroup, pipetteHome.x, pipetteHome.z, 0.72, 0.72, 0.45);

    // 3. Shared Test Tube Rack + 4 Interactive Borosilicate Test Tubes (Organic & Salt modes; hidden in Titration)
    const rackX = -0.78;
    const rackZ = 1.05;
    const tubeSpacing = 0.86;
    this.sharedRackGroup = buildTestTubeRack(
      rackX,
      rackZ,
      tubeSpacing,
      this.isSoftwareGl,
      this.maxAniso,
    );
    this.scene.add(this.sharedRackGroup);
    addContactShadow(this.sharedRackGroup, rackX, rackZ, 4.4, 1.35, 0.55);

    for (let i = 0; i < 4; i++) {
      const tx = rackX + (i - 1.5) * tubeSpacing;
      const homePos = new THREE.Vector3(tx, 0.175, rackZ);
      const rig = buildTestTube(i, homePos, this.isSoftwareGl, particleTex);
      this.scene.add(rig.group);
      this.tubeRigs.push(rig);
    }

    // 4. Shared Interactive Bunsen Burner (right front of workbench — used in Organic, Salt, AND Titration!)
    const burnerPos = new THREE.Vector3(2.25, 0, 1.05);
    this.burnerRig = buildBunsenBurner(burnerPos, this.isSoftwareGl);
    this.scene.add(this.burnerRig.group);
    addContactShadow(this.scene, burnerPos.x, burnerPos.z, 1.55, 1.55, 0.58);
  }

  private getActiveBottleRigs(): Map<ReagentId, BottleRig> {
    if (this.workspaceMode === 'organic') return this.organicBottleRigs;
    if (this.workspaceMode === 'titration') return this.titrationBottleRigs;
    return this.saltBottleRigs;
  }

  private applyWorkspaceVisibility() {
    const isOrganic = this.workspaceMode === 'organic';
    const isSaltExam = this.workspaceMode === 'salt_exam';
    const isTitration = this.workspaceMode === 'titration';
    const isSalt = !isOrganic && !isTitration;

    this.organicGroup.visible = isOrganic;
    this.saltGroup.visible = isSalt;
    this.titrationGroup.visible = isTitration;

    // Shared shelf & 4-tube rack appear in Organic & Salt modes; hidden in Volumetric Titration
    this.sharedShelfGroup.visible = !isTitration;
    this.sharedRackGroup.visible = !isTitration;
    this.tubeRigs.forEach((rig) => {
      rig.group.visible = !isTitration;
    });

    // Show all 8 labeled salt jars in Sandbox, or ONLY the 1 "Unknown Salt #A" jar in Exam mode
    this.saltJarRigs.forEach((rig) => {
      rig.group.visible = isSalt && !isSaltExam;
    });
    this.examMysteryJarRig.group.visible = isSaltExam;

    // Update mystery jar crystal appearance & proxy saltId for the assigned exam salt
    const examSpec = SALTS[this.examSaltId];
    this.examMysteryJarRig.spec = examSpec;
    this.examMysteryJarRig.powderMaterial.color.set(examSpec.solidHex);
    this.examMysteryJarRig.powderMaterial.emissive
      .set(examSpec.solidHex)
      .multiplyScalar(0.08);
    this.examMysteryJarRig.proxyMesh.userData = {
      interactableType: 'salt_jar',
      saltId: this.examSaltId,
      isMystery: true,
    };

    // Refresh mystery label cleanly
    const labelMat = this.examMysteryJarRig.labelMesh.material as THREE.MeshStandardMaterial;
    if (labelMat.map) labelMat.map.dispose();
    labelMat.map = createSaltJarLabelTexture(
      'Unknown Salt #A',
      'Identify Cation & Anion',
      '#d97706',
      true,
      this.maxAniso,
    );
    labelMat.needsUpdate = true;

    // Rebuild active raycast interactables cleanly
    const list: THREE.Object3D[] = [this.burnerRig.proxyMesh];

    if (isTitration) {
      this.titrationBottleRigs.forEach((r) => list.push(r.proxyMesh));
      list.push(
        this.buretteRig.stopcockProxyMesh,
        this.buretteRig.buretteProxyMesh,
        this.conicalFlaskRig.proxyMesh,
        this.pipetteRig.proxyMesh,
      );
    } else {
      list.push(...this.tubeRigs.map((r) => r.proxyMesh));
      if (isOrganic) {
        this.organicBottleRigs.forEach((r) => list.push(r.proxyMesh));
        list.push(this.dropperRig.proxyMesh);
      } else {
        this.saltBottleRigs.forEach((r) => list.push(r.proxyMesh));
        if (isSaltExam) {
          list.push(this.examMysteryJarRig.proxyMesh);
        } else {
          this.saltJarRigs.forEach((r) => list.push(r.proxyMesh));
        }
        list.push(
          this.watchGlassRig.proxyMesh,
          this.spatulaRig.proxyMesh,
          this.washBottleRig.proxyMesh,
          this.platinumWireRig.proxyMesh,
        );
      }
    }

    this.interactables = list;
  }

  private buildPourStream() {
    const particleTex = createSoftParticleTexture();
    this.streamMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.12,
      metalness: 0.0,
      transparent: true,
      opacity: 0.85,
      clearcoat: 1.0,
    });
    const streamGeo = new THREE.CylinderGeometry(0.022, 0.016, 1, 10);
    streamGeo.translate(0, -0.5, 0);
    this.streamMesh = new THREE.Mesh(streamGeo, this.streamMaterial);
    this.streamMesh.visible = false;
    this.streamMesh.renderOrder = 5;
    this.scene.add(this.streamMesh);

    const dCount = 16;
    this.dropPositions = new Float32Array(dCount * 3);
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(this.dropPositions, 3));
    this.dropMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.085,
      map: particleTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.dropParticles = new THREE.Points(dGeo, this.dropMaterial);
    this.dropParticles.visible = false;
    this.dropParticles.renderOrder = 6;
    this.scene.add(this.dropParticles);
  }

  // --- Public API for React UI ---

  public setWorkspaceMode(mode: WorkspaceMode, examSaltId?: SaltId) {
    this.workspaceMode = mode;
    if (examSaltId) {
      this.examSaltId = examSaltId;
    }
    this.clearSaltTools();
    this.heldItem = null;
    this.clickCarryMode = false;
    this.pourReadyTubeId = null;
    this.pourReadyWatchGlass = false;
    this.pourReadyFlask = false;
    this.heatingTubeId = null;
    this.heatingFlask = false;
    this.wireInFlame = false;
    this.isActivelyPouring = false;
    this.audio.stopPour();
    this.tubesState = createInitialTubes();
    this.activeFlameTest = null;
    this.flameEmissionMix = 0;

    if (mode !== 'titration' && this.cameraPreset === 'meniscus') {
      this.setCameraPreset('bench');
    } else if (mode === 'titration') {
      this.setCameraPreset('bench');
    }

    this.applyWorkspaceVisibility();
    if (this.isSoftwareGl) {
      this.updateVisuals(0.016);
      this.renderer.render(this.scene, this.camera);
    }
    this.lastAction =
      mode === 'organic'
        ? 'Switched to Organic Mechanisms Workbench'
        : mode === 'salt_exam'
          ? 'Started Unknown Salt Practical Exam (Unknown Salt #A assigned)'
          : mode === 'titration'
            ? this.titrationState.lastAction
            : 'Switched to Class 12 Salt Analysis Sandbox';
    this.pushSnapshot(true);
  }

  public setExamSalt(saltId: SaltId) {
    this.examSaltId = saltId;
    if (this.workspaceMode === 'salt_exam') {
      this.setWorkspaceMode('salt_exam', saltId);
    }
  }

  // --- Volumetric Redox Titration Controls ---

  public setTitrationPractical(practicalId: TitrationPracticalId) {
    this.titrationState = createInitialTitrationState(practicalId);
    this.lastTitrationNotifiedKey = '';
    this.pipetteRig.liquidMesh.visible = false;
    this.lastAction = this.titrationState.lastAction;
    if (this.cameraPreset === 'meniscus') {
      this.updateMeniscusCameraGoal();
    }
    this.pushSnapshot(true);
  }

  public setStopcockAngle(angleDeg: number) {
    const clamped = Math.max(0, Math.min(90, Math.round(angleDeg)));
    this.titrationState = {
      ...this.titrationState,
      stopcockAngleDeg: clamped,
    };
    this.pushSnapshot(true);
  }

  public dispenseSingleDrop() {
    if (this.workspaceMode !== 'titration') return;
    this.applyTitrationDrop(0.05);
  }

  public swirlConicalFlask() {
    if (this.workspaceMode !== 'titration') return;
    this.titrationState = applyFlaskSwirl(this.titrationState, 0.72);
    this.audio.playGlassClink(1.18);
    this.pushSnapshot(true);
  }

  public emptyAndRefillTitrationFlask(forceRefillBurette = false) {
    this.titrationState = emptyAndRefillFlask(this.titrationState, forceRefillBurette);
    this.lastTitrationNotifiedKey = '';
    this.pipetteRig.liquidMesh.visible = false;
    this.audio.playWashSplash();
    this.lastAction = this.titrationState.lastAction;
    if (this.cameraPreset === 'meniscus') {
      this.updateMeniscusCameraGoal();
    }
    this.pushSnapshot(true);
  }

  public getTitrationState(): TitrationState {
    return this.titrationState;
  }

  private emitTitrationMilestoneIfNeeded() {
    const s = this.titrationState;
    const key = s.activeFailure
      ? `fail:${s.activeFailure.code}`
      : s.endpointStatus === 'endpoint_reached'
        ? `endpoint:${s.buretteInitialMl}`
        : s.endpointStatus === 'overshot'
          ? `overshot:${s.buretteInitialMl}`
          : '';
    if (key && key !== this.lastTitrationNotifiedKey) {
      this.lastTitrationNotifiedKey = key;
      const rxn = buildTitrationReactionResult(s);
      this.audio.playReactionChime(s.endpointStatus === 'endpoint_reached');
      this.callbacks.onTitrationEvent?.(s, rxn);
    }
  }

  private applyTitrationDrop(dropMl = 0.05) {
    this.titrationState = dispenseBuretteDrop(this.titrationState, dropMl);
    this.lastAction = this.titrationState.lastAction;
    this.dropAnimPhase = 0.01;
    this.audio.playGlassClink(1.42);
    if (this.cameraPreset === 'meniscus') {
      this.updateMeniscusCameraGoal();
    }
    this.emitTitrationMilestoneIfNeeded();
    this.pushSnapshot(true);
  }

  private updateMeniscusCameraGoal() {
    const meniscusY = this.buretteRig.getMeniscusWorldY(this.titrationState.buretteReadingMl);
    // Eye-level straight-on framing to read the dark curved upper meniscus against 0.1 mL ticks!
    this.cameraGoalPos.set(
      this.buretteRig.buretteX,
      meniscusY,
      this.buretteRig.buretteZ + 0.82,
    );
    this.cameraGoalTarget.set(
      this.buretteRig.buretteX,
      meniscusY,
      this.buretteRig.buretteZ,
    );
    if (this.isSoftwareGl) {
      this.camera.position.copy(this.cameraGoalPos);
      this.controls.target.copy(this.cameraGoalTarget);
      this.camera.lookAt(this.cameraGoalTarget);
      this.cameraTransitionActive = false;
      this.renderer.render(this.scene, this.camera);
    } else {
      this.cameraTransitionActive = true;
    }
  }

  private clearSaltTools() {
    this.spatulaRig.carriedSaltId = null;
    this.spatulaRig.powderTipMesh.visible = false;
    this.watchGlassRig.saltId = null;
    this.watchGlassRig.powderMesh.visible = false;
    this.platinumWireRig.dippedInConcHcl = false;
    this.platinumWireRig.coatedSaltId = null;
    this.platinumWireRig.pasteBeadMesh.visible = false;
    this.wireInFlame = false;
    this.flameTestTriggeredForHold = false;
  }

  public setHudOpen(open: boolean) {
    if (this.hudOpen === open) return;
    this.hudOpen = open;
    if (this.cameraPreset === 'bench') {
      this.setCameraPreset('bench');
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cameraPreset = preset;
    this.controls.enabled = preset === 'orbit';
    if (preset === 'meniscus' && this.workspaceMode === 'titration') {
      this.updateMeniscusCameraGoal();
      this.pushSnapshot(true);
      return;
    }
    const spec = CAMERA_PRESETS[preset];
    this.cameraGoalPos.copy(spec.pos);
    this.cameraGoalTarget.copy(spec.target);
    if (preset === 'bench' && this.workspaceMode === 'titration') {
      // Frame ENTIRE 50 mL burette (0 mL rim -> white tile -> conical flask) + 5 bottles + pipette + burner cleanly
      this.cameraGoalPos.set(this.hudOpen ? 1.55 : -0.35, 3.35, 10.2);
      this.cameraGoalTarget.set(this.hudOpen ? 1.55 : -0.35, 2.22, 0.15);
    } else if (preset === 'bench' && this.hudOpen) {
      // Pan bench leftward in viewport so the entire Bunsen Burner flame & Platinum Wire stay 100% clear of the right HUD
      this.cameraGoalPos.x += 2.15;
      this.cameraGoalPos.z += 0.45;
      this.cameraGoalTarget.x += 2.15;
    } else if (preset === 'closeup') {
      if (this.workspaceMode === 'titration') {
        this.cameraGoalPos.set(this.buretteRig.buretteX, 1.32, 3.05);
        this.cameraGoalTarget.set(this.buretteRig.buretteX, 0.56, this.buretteRig.buretteZ);
      } else {
        const focusedTube = this.tubeRigs[this.selectedTubeId];
        if (focusedTube) {
          this.cameraGoalPos.set(focusedTube.homePos.x, 1.98, 3.08);
          this.cameraGoalTarget.set(focusedTube.homePos.x, 1.04, focusedTube.homePos.z);
        }
      }
    }
    if (this.isSoftwareGl) {
      this.camera.position.copy(this.cameraGoalPos);
      this.controls.target.copy(this.cameraGoalTarget);
      this.camera.lookAt(this.cameraGoalTarget);
      this.cameraTransitionActive = false;
      this.renderer.render(this.scene, this.camera);
    } else {
      this.cameraTransitionActive = true;
    }
    this.pushSnapshot(true);
  }

  public focusTube(tubeId: number) {
    if (tubeId < 0 || tubeId >= this.tubeRigs.length) return;
    this.selectedTubeId = tubeId;
    this.callbacks.onTubeSelected(tubeId);
    if (this.cameraPreset === 'closeup') {
      this.setCameraPreset('closeup');
    }
    this.pushSnapshot(true);
  }

  public setXRayMode(enabled: boolean) {
    this.xrayMode = enabled;
    this.tubeRigs.forEach((rig) => {
      if (enabled) {
        rig.glassMaterial.color.setHex(0x38bdf8);
        rig.glassMaterial.emissive.setHex(0x0284c7);
        rig.glassMaterial.emissiveIntensity = 0.25;
        rig.glassMaterial.opacity = 0.28;
      } else {
        rig.glassMaterial.color.setHex(0xeef6ff);
        rig.glassMaterial.emissive.setHex(0x000000);
        rig.glassMaterial.emissiveIntensity = 0;
        rig.glassMaterial.opacity = this.isSoftwareGl ? 0.22 : 0.96;
      }
      rig.glassMaterial.needsUpdate = true;
    });
  }

  public cycleBurner(nextMode?: BurnerMode) {
    if (nextMode) {
      this.burnerMode = nextMode;
    } else {
      const order: BurnerMode[] = ['off', 'yellow', 'blue'];
      const idx = order.indexOf(this.burnerMode);
      this.burnerMode = order[(idx + 1) % order.length];
    }
    const modeLabel =
      this.burnerMode === 'off'
        ? 'Extinguished Bunsen burner'
        : this.burnerMode === 'yellow'
          ? 'Ignited Bunsen burner (Yellow Safety Flame)'
          : 'Switched Bunsen burner to Blue Oxidizing Flame';
    this.lastAction = modeLabel;
    this.callbacks.onActivityEvent?.({
      type: 'burner_toggle',
      burnerMode: this.burnerMode,
      action: modeLabel,
    });
    this.audio.playBurnerClick(this.burnerMode !== 'off');
    this.pushSnapshot(true);
  }

  public setMuted(muted: boolean) {
    this.audio.setMuted(muted);
  }

  public setManualPourHeld(held: boolean) {
    this.manualPourButtonHeld = held;
    if (!held) {
      this.audio.stopPour();
    }
  }

  public resetBench() {
    this.flushPourLog();
    this.flushHeatLog();
    this.heldItem = null;
    this.clickCarryMode = false;
    this.pourReadyTubeId = null;
    this.pourReadyWatchGlass = false;
    this.heatingTubeId = null;
    this.wireInFlame = false;
    this.isActivelyPouring = false;
    this.audio.stopPour();
    this.tubesState = createInitialTubes();
    this.dropperRig.loadedReagentId = null;
    this.dropperRig.liquidMesh.visible = false;
    this.clearSaltTools();
    this.activeFlameTest = null;
    this.flameEmissionMix = 0;
    this.burnerMode = 'off';
    this.lastAction = 'Washed glassware and reset workbench to 25°C';
    this.callbacks.onActivityEvent?.({
      type: 'wash_reset',
      action: this.lastAction,
    });
    this.audio.playGlassClink(1.15);
    this.pushSnapshot(true);
  }

  private flushPourLog() {
    if (!this.activePourLog) return;
    const { tubeId, sourceLabel, addedMl } = this.activePourLog;
    this.activePourLog = null;
    if (addedMl < 0.08) return;
    const tube = this.tubesState[tubeId];
    if (!tube) return;
    const action = `Poured ${sourceLabel} (${addedMl.toFixed(1)} mL) into ${tube.label}`;
    this.lastAction = action;
    this.callbacks.onActivityEvent?.({
      type: 'pour',
      tubeId,
      action,
      tube: { ...tube },
    });
  }

  private flushHeatLog() {
    if (!this.activeHeatLog) return;
    const { tubeId, startTempC, lastReportedTempC } = this.activeHeatLog;
    this.activeHeatLog = null;
    const tube = this.tubesState[tubeId];
    if (!tube) return;
    if (tube.temperatureC - startTempC >= 1.5 && Math.abs(tube.temperatureC - lastReportedTempC) >= 0.5) {
      const flameName = this.burnerMode === 'blue' ? 'Blue Flame' : 'Yellow Flame';
      const note = `Heated ${tube.label} over ${flameName} from ${startTempC.toFixed(0)}°C to ${tube.temperatureC.toFixed(0)}°C`;
      this.lastAction = note;
      this.callbacks.onActivityEvent?.({
        type: 'temperature_change',
        tubeId,
        source: 'burner_heating',
        startTempC,
        currentTempC: tube.temperatureC,
        burnerMode: this.burnerMode,
        tube: { ...tube },
        note,
      });
    }
  }

  public getTubesState(): TestTubeState[] {
    return this.tubesState;
  }

  /**
   * Projects a 3D world item to viewport CSS coordinates for deterministic verification.
   */
  public getItemScreenPoint(
    kind:
      | 'bottle'
      | 'tube'
      | 'burner'
      | 'dropper'
      | 'salt_jar'
      | 'watch_glass'
      | 'spatula'
      | 'wash_bottle'
      | 'platinum_wire'
      | 'stopcock'
      | 'burette'
      | 'conical_flask'
      | 'pipette',
    key?: string | number,
  ): { x: number; y: number } | null {
    const pos = new THREE.Vector3();
    if (kind === 'bottle' && typeof key === 'string') {
      const rig = this.getActiveBottleRigs().get(key as ReagentId);
      if (!rig) return null;
      rig.group.getWorldPosition(pos);
      pos.y += 0.55;
    } else if (kind === 'tube' && typeof key === 'number') {
      const rig = this.tubeRigs[key];
      if (!rig) return null;
      rig.group.getWorldPosition(pos);
      pos.y += 1.05;
    } else if (kind === 'burner') {
      this.burnerRig.group.getWorldPosition(pos);
      pos.y += 1.05;
    } else if (kind === 'dropper') {
      this.dropperRig.group.getWorldPosition(pos);
      pos.y += 0.7;
    } else if (kind === 'salt_jar') {
      const rig =
        this.workspaceMode === 'salt_exam' || key === 'unknown'
          ? this.examMysteryJarRig
          : this.saltJarRigs.get(key as SaltId);
      if (!rig) return null;
      rig.group.getWorldPosition(pos);
      pos.y += 0.42;
    } else if (kind === 'watch_glass') {
      this.watchGlassRig.group.getWorldPosition(pos);
      pos.y += 0.14;
    } else if (kind === 'spatula') {
      this.spatulaRig.group.getWorldPosition(pos);
      pos.x += 0.08;
      pos.y += 0.1;
    } else if (kind === 'wash_bottle') {
      this.washBottleRig.group.getWorldPosition(pos);
      pos.y += 0.65;
    } else if (kind === 'platinum_wire') {
      this.platinumWireRig.group.getWorldPosition(pos);
      pos.y += 0.72;
    } else if (kind === 'stopcock') {
      this.buretteRig.stopcockProxyMesh.getWorldPosition(pos);
    } else if (kind === 'burette') {
      pos.set(
        this.buretteRig.buretteX,
        this.buretteRig.getMeniscusWorldY(this.titrationState.buretteReadingMl),
        this.buretteRig.buretteZ,
      );
    } else if (kind === 'conical_flask') {
      this.conicalFlaskRig.group.getWorldPosition(pos);
      pos.y += 0.48;
    } else if (kind === 'pipette') {
      this.pipetteRig.group.getWorldPosition(pos);
      pos.y += 0.85;
    } else {
      return null;
    }

    pos.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((pos.x + 1) / 2) * rect.width,
      y: rect.top + (-(pos.y - 1) / 2) * rect.height,
    };
  }

  // --- Pointer & Keyboard Tactile Interactions ---

  private updateNdc(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getDragPlanePoint(clientX: number, clientY: number, out: THREE.Vector3): boolean {
    this.updateNdc(clientX, clientY);
    this.raycaster.setFromCamera(_ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.dragPlane, out);
    if (!hit) return false;
    out.x = THREE.MathUtils.clamp(out.x, -4.6, 4.6);
    out.y = THREE.MathUtils.clamp(out.y, 0.25, 4.1);
    out.z = 1.05;
    return true;
  }

  private depositSpatulaSalt(): boolean {
    const saltId = this.spatulaRig.carriedSaltId;
    if (!saltId) return false;
    const isExam = this.workspaceMode === 'salt_exam';
    const saltName = isExam ? 'Unknown Salt #A' : `${SALTS[saltId].name} (${SALTS[saltId].formula})`;

    if (this.pourReadyTubeId !== null) {
      const targetIdx = this.pourReadyTubeId;
      this.tubesState[targetIdx] = addSolidSaltToTube(this.tubesState[targetIdx], saltId, 0.8);
      this.spatulaRig.carriedSaltId = null;
      this.spatulaRig.powderTipMesh.visible = false;
      const action = `Scooped solid ${saltName} into Tube ${targetIdx + 1}`;
      this.lastAction = action;
      this.audio.playGlassClink(1.22);
      this.callbacks.onActivityEvent?.({
        type: 'solid_add',
        target: 'tube',
        tubeId: targetIdx,
        saltId,
        maskedAsUnknown: isExam,
        action,
      });
      this.pushSnapshot(true);
      return true;
    }

    if (this.pourReadyWatchGlass) {
      this.watchGlassRig.saltId = saltId;
      this.watchGlassRig.powderMaterial.color.set(SALTS[saltId].solidHex);
      this.watchGlassRig.powderMesh.visible = true;
      this.spatulaRig.carriedSaltId = null;
      this.spatulaRig.powderTipMesh.visible = false;
      const action = `Placed solid ${saltName} onto Watch Glass for dry / flame test`;
      this.lastAction = action;
      this.audio.playGlassClink(1.28);
      this.callbacks.onActivityEvent?.({
        type: 'solid_add',
        target: 'watch_glass',
        saltId,
        maskedAsUnknown: isExam,
        action,
      });
      this.pushSnapshot(true);
      return true;
    }

    return false;
  }

  private handlePointerDown(e: PointerEvent) {
    if (e.button !== 0) return;

    this.isPointerDown = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
    this.lastDragX = e.clientX;

    // If already carrying an item in click-carry mode:
    if (this.heldItem && this.clickCarryMode) {
      if (this.workspaceMode === 'titration') {
        this.updateNdc(e.clientX, e.clientY);
        this.raycaster.setFromCamera(_ndc, this.camera);
        const carryHits = this.raycaster.intersectObjects(this.interactables, false);
        const hitMeta = carryHits[0]?.object.userData;

        if (this.heldItem.kind === 'pipette') {
          if (
            hitMeta?.interactableType === 'bottle' &&
            (hitMeta.reagentId === 'mohrs_salt' || hitMeta.reagentId === 'oxalic_acid')
          ) {
            const analyteId = hitMeta.reagentId as TitrationPracticalId;
            this.titrationState = {
              ...this.titrationState,
              pipetteLoadedReagent: analyteId,
              lastAction: `Drew 20.0 mL of M/20 ${TITRATION_PRACTICALS[analyteId].analyteName} into Volumetric Pipette`,
            };
            this.pipetteRig.liquidMaterial.color.set(
              analyteId === 'mohrs_salt' ? '#dcfce7' : '#f8fafc',
            );
            this.pipetteRig.liquidMesh.visible = true;
            this.lastAction = this.titrationState.lastAction;
            this.audio.playGlassClink(1.32);
            this.pushSnapshot(true);
            return;
          }
          if (
            this.titrationState.pipetteLoadedReagent &&
            (this.pourReadyFlask || hitMeta?.interactableType === 'conical_flask')
          ) {
            this.titrationState = pipetteAnalyteIntoFlask(
              this.titrationState,
              this.titrationState.pipetteLoadedReagent,
            );
            this.pipetteRig.liquidMesh.visible = false;
            this.lastAction = this.titrationState.lastAction;
            this.audio.playWashSplash();
            this.releaseHeldItem();
            return;
          }
        } else if (
          this.heldItem.kind === 'bottle' &&
          (this.pourReadyFlask || hitMeta?.interactableType === 'conical_flask')
        ) {
          const rid = this.heldItem.reagentId;
          if (rid === 'mohrs_salt' || rid === 'oxalic_acid') {
            this.titrationState = pipetteAnalyteIntoFlask(this.titrationState, rid);
            this.lastAction = this.titrationState.lastAction;
            this.audio.playWashSplash();
            this.releaseHeldItem();
            return;
          }
          if (rid === 'dil_h2so4' || rid === 'dil_hcl' || rid === 'conc_hno3') {
            this.titrationState = addAcidToFlask(this.titrationState, rid);
            this.lastAction = this.titrationState.lastAction;
            this.audio.playWashSplash();
            this.emitTitrationMilestoneIfNeeded();
            this.releaseHeldItem();
            return;
          }
        }
      }

      if (this.heldItem.kind === 'spatula' && this.spatulaRig.carriedSaltId) {
        if (this.depositSpatulaSalt()) {
          this.releaseHeldItem();
          return;
        }
      }
      if (this.pourReadyTubeId !== null) {
        this.pourReadyHoverTime = 1.0;
        return;
      }
      if (this.heatingTubeId !== null || this.wireInFlame) {
        return;
      }
      this.releaseHeldItem();
      return;
    }

    this.updateNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(_ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);

    if (hits.length === 0) {
      return;
    }

    const meta = hits[0].object.userData;
    if (meta.interactableType === 'burner') {
      this.cycleBurner();
      return;
    }

    if (meta.interactableType === 'bottle') {
      const reagentId = meta.reagentId as ReagentId;
      this.heldItem = { kind: 'bottle', reagentId };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.audio.playGlassClink(1.08);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'dropper') {
      this.heldItem = { kind: 'dropper' };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.audio.playGlassClink(1.25);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'salt_jar') {
      // Direct tactile scoop: picking from a Salt Jar loads the Spatula immediately!
      const saltId = meta.saltId as SaltId;
      this.loadSpatulaWithSalt(saltId);
      this.heldItem = { kind: 'spatula' };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'spatula') {
      this.heldItem = { kind: 'spatula' };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.audio.playGlassClink(1.3);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'wash_bottle') {
      this.heldItem = { kind: 'wash_bottle' };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.audio.playGlassClink(1.0);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'platinum_wire') {
      this.heldItem = { kind: 'platinum_wire' };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.flameTestTriggeredForHold = false;
      this.audio.playGlassClink(1.38);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'stopcock') {
      this.heldItem = { kind: 'stopcock' };
      this.stopcockDragStartY = e.clientY;
      this.stopcockDragStartAngle = this.titrationState.stopcockAngleDeg;
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'burette') {
      // Clicking the graduated burette toggles Meniscus Zoom eye-level inspection
      this.setCameraPreset(this.cameraPreset === 'meniscus' ? 'bench' : 'meniscus');
      return;
    } else if (meta.interactableType === 'pipette') {
      this.heldItem = { kind: 'pipette' };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.audio.playGlassClink(1.22);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'conical_flask') {
      this.heldItem = { kind: 'conical_flask' };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.audio.playGlassClink(0.95);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    } else if (meta.interactableType === 'tube') {
      const tubeId = meta.tubeId as number;
      this.selectedTubeId = tubeId;
      this.callbacks.onTubeSelected(tubeId);
      this.heldItem = { kind: 'tube', tubeId };
      this.hoverInfo = null;
      this.clickCarryMode = false;
      this.controls.enabled = false;
      this.audio.playGlassClink(0.92);
      this.updateHeldItemTargets(e.clientX, e.clientY);
      this.pushSnapshot(true);
    }
  }

  private loadSpatulaWithSalt(saltId: SaltId) {
    if (this.spatulaRig.carriedSaltId !== saltId) {
      this.spatulaRig.carriedSaltId = saltId;
      this.spatulaRig.powderTipMaterial.color.set(SALTS[saltId].solidHex);
      this.spatulaRig.powderTipMesh.visible = true;
      const label =
        this.workspaceMode === 'salt_exam'
          ? 'Unknown Salt #A'
          : `${SALTS[saltId].shortLabel}`;
      this.lastAction = `Scooped a pinch of ${label} onto Spatula`;
      this.audio.playGlassClink(1.32);
    }
  }

  private handlePointerMove(e: PointerEvent) {
    if (this.heldItem) {
      if (this.heldItem.kind === 'stopcock') {
        const dy = this.stopcockDragStartY - e.clientY;
        const nextAngle = Math.max(0, Math.min(90, Math.round(this.stopcockDragStartAngle + dy * 1.1)));
        if (nextAngle !== this.titrationState.stopcockAngleDeg) {
          this.titrationState = { ...this.titrationState, stopcockAngleDeg: nextAngle };
          this.pushSnapshot(true);
        }
        return;
      }
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      if (this.heldItem.kind === 'tube' && Math.abs(dx) > 10) {
        this.swirlImpulse = Math.min(1, this.swirlImpulse + Math.abs(dx) * 0.015);
      } else if (this.heldItem.kind === 'conical_flask' && Math.abs(dx) > 6) {
        this.titrationState = applyFlaskSwirl(this.titrationState, Math.abs(dx) * 0.025);
      }
      this.updateHeldItemTargets(e.clientX, e.clientY);
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverRaycastTime < 50) return;
    this.lastHoverRaycastTime = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      this.clearHover();
      return;
    }

    this.updateNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(_ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);

    this.clearHighlights();

    if (hits.length === 0) {
      this.clearHover();
      return;
    }

    const meta = hits[0].object.userData;
    this.renderer.domElement.style.cursor = 'grab';

    if (meta.interactableType === 'bottle') {
      const id = meta.reagentId as ReagentId;
      const rig = this.getActiveBottleRigs().get(id);
      if (rig) {
        rig.highlightRing.visible = true;
        this.hoverInfo = {
          title: `${rig.spec.name} (${rig.spec.formula})`,
          subtitle: rig.spec.functionalGroup,
          extra: 'Drag over a test tube · Hold click or Space to pour',
          x: e.clientX,
          y: e.clientY,
        };
      }
    } else if (meta.interactableType === 'salt_jar') {
      const saltId = meta.saltId as SaltId;
      const isExam = this.workspaceMode === 'salt_exam';
      const rig = isExam ? this.examMysteryJarRig : this.saltJarRigs.get(saltId);
      if (rig) {
        rig.highlightRing.visible = true;
        const spec = SALTS[saltId];
        this.hoverInfo = {
          title: isExam ? 'Unknown Salt #A (Practical Exam)' : `${spec.name} (${spec.formula})`,
          subtitle: isExam
            ? `Appearance: ${spec.crystalAppearance}`
            : `${spec.cationLabel} · ${spec.anionLabel}`,
          extra: 'Click & drag to scoop a pinch onto a Test Tube or Watch Glass',
          x: e.clientX,
          y: e.clientY,
        };
      }
    } else if (meta.interactableType === 'spatula') {
      this.spatulaRig.highlightRing.visible = true;
      const carried = this.spatulaRig.carriedSaltId
        ? this.workspaceMode === 'salt_exam'
          ? 'Unknown Salt #A'
          : SALTS[this.spatulaRig.carriedSaltId].shortLabel
        : 'Empty';
      this.hoverInfo = {
        title: `Lab Spatula (${carried})`,
        subtitle: 'Solid crystalline salt scoop',
        extra: 'Hover over any Salt Jar to scoop · Drop into Test Tube or Watch Glass',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'watch_glass') {
      this.watchGlassRig.highlightRing.visible = true;
      const salt = this.watchGlassRig.saltId;
      this.hoverInfo = {
        title: 'Borosilicate Watch Glass',
        subtitle: salt
          ? `Holds: ${this.workspaceMode === 'salt_exam' ? 'Unknown Salt #A' : SALTS[salt].formula}`
          : 'Empty dry-test / flame-test dish',
        extra: 'Drop solid salt here, then touch with HCl-dipped Platinum Wire Loop',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'wash_bottle') {
      this.washBottleRig.highlightRing.visible = true;
      this.hoverInfo = {
        title: 'Distilled Water Wash Bottle (H₂O)',
        subtitle: 'Original Solution (OS) solvent',
        extra: 'Drag over a test tube with solid salt to dissolve into OS',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'platinum_wire') {
      this.platinumWireRig.highlightRing.visible = true;
      const statusParts: string[] = [];
      if (this.platinumWireRig.dippedInConcHcl) statusParts.push('HCl dipped');
      if (this.platinumWireRig.coatedSaltId) {
        statusParts.push(
          this.workspaceMode === 'salt_exam'
            ? 'Unknown Salt #A'
            : SALTS[this.platinumWireRig.coatedSaltId].shortLabel,
        );
      }
      this.hoverInfo = {
        title: `Platinum Wire Loop (${statusParts.length ? statusParts.join(' + ') : 'Clean'})`,
        subtitle: 'Atomic Emission Flame Test probe',
        extra: 'Dip in conc. HCl → touch salt on Watch Glass → hold in Blue Flame',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'tube') {
      const id = meta.tubeId as number;
      const tube = this.tubesState[id];
      const rig = this.tubeRigs[id];
      rig.highlightRing.visible = true;
      const reagentNames = Object.keys(tube.contents)
        .map((r) => REAGENTS[r as ReagentId].shortLabel)
        .join(' + ');
      const saltTag = tube.dissolvedSaltId || tube.solidSaltId;
      const saltText = saltTag
        ? this.workspaceMode === 'salt_exam'
          ? 'Unknown Salt #A'
          : SALTS[saltTag].shortLabel
        : '';
      const contentLabel = [saltText, reagentNames].filter(Boolean).join(' + ');
      this.hoverInfo = {
        title: `${tube.label} · ${tube.temperatureC.toFixed(0)}°C`,
        subtitle:
          contentLabel || tube.totalVolumeMl > 0.1
            ? `${contentLabel}${tube.totalVolumeMl > 0.1 ? ` (${tube.totalVolumeMl.toFixed(1)} mL)` : ' (solid)'}`
            : 'Empty borosilicate tube',
        extra:
          tube.totalVolumeMl > 0.1
            ? 'Drag over Bunsen burner to heat · Wiggle to swirl'
            : 'Drop solid salt or reagent bottle above rim',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'burner') {
      this.renderer.domElement.style.cursor = 'pointer';
      const flameLabel =
        this.burnerMode === 'off'
          ? 'Off (Click to ignite)'
          : this.burnerMode === 'yellow'
            ? 'Yellow Safety Flame (Click for Hot Blue Flame)'
            : 'Blue Oxidizing Flame · High Heat (Click to extinguish)';
      this.hoverInfo = {
        title: 'Bunsen Burner',
        subtitle: flameLabel,
        extra:
          this.workspaceMode === 'organic'
            ? 'Drag any filled test tube over the flame to heat'
            : 'Hold salt-coated Platinum Wire Loop in Blue Flame for Flame Test',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'stopcock') {
      this.renderer.domElement.style.cursor = 'ns-resize';
      const angle = this.titrationState.stopcockAngleDeg;
      const modeText = angle === 0 ? 'Closed (0°)' : angle <= 35 ? `Dropwise (${angle}°)` : `Fast Stream (${angle}°)`;
      this.hoverInfo = {
        title: `Teflon Stopcock Valve · ${modeText}`,
        subtitle: '50.0 mL KMnO₄ Burette Flow Control',
        extra: 'Click to cycle (0°/25°/90°) · Drag up/down · Hold D (dropwise) or Space (stream)',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'burette') {
      this.renderer.domElement.style.cursor = 'zoom-in';
      this.hoverInfo = {
        title: '50.0 mL Graduated KMnO₄ Burette',
        subtitle: 'Read UPPER meniscus manually at eye level',
        extra: 'Click burette or press Meniscus Zoom to read exact 0.1 mL graduations',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'conical_flask') {
      // Wiggling the mouse directly over the conical flask swirls the liquid!
      const dxHover = Math.abs(e.clientX - this.lastFlaskHoverX);
      this.lastFlaskHoverX = e.clientX;
      if (dxHover > 3 && dxHover < 120 && this.titrationState.flaskHasAnalyte) {
        this.titrationState = applyFlaskSwirl(this.titrationState, Math.min(0.45, dxHover * 0.025));
      }
      this.conicalFlaskRig.highlightRing.visible = true;
      const s = this.titrationState;
      this.hoverInfo = {
        title: `Conical Flask · ${s.flaskTempC.toFixed(0)}°C`,
        subtitle: s.flaskHasAnalyte
          ? `${TITRATION_PRACTICALS[s.flaskAnalyteId ?? s.practicalId].analyteName} (${s.flaskAcid === 'none' ? 'No Acid' : REAGENTS[s.flaskAcid].shortLabel})`
          : 'Empty 250 mL flask on white porcelain tile',
        extra: 'Wiggle mouse or press S to swirl · Drag onto Bunsen Burner to heat',
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'pipette') {
      const loaded = this.titrationState.pipetteLoadedReagent
        ? TITRATION_PRACTICALS[this.titrationState.pipetteLoadedReagent].shortTitle
        : 'Empty';
      this.hoverInfo = {
        title: `20.0 mL Volumetric Pipette (${loaded})`,
        subtitle: 'Precision M/20 Standard Analyte Transfer',
        extra: "Hover over Mohr's Salt or Oxalic Acid bottle to draw 20.0 mL → drop into Conical Flask",
        x: e.clientX,
        y: e.clientY,
      };
    } else if (meta.interactableType === 'dropper') {
      const loaded = this.dropperRig.loadedReagentId
        ? REAGENTS[this.dropperRig.loadedReagentId].shortLabel
        : 'Empty';
      this.hoverInfo = {
        title: `Glass Dropper (${loaded})`,
        subtitle: 'Precision drop dispenser',
        extra: 'Hover over any reagent bottle to draw · Hover over tube to drip',
        x: e.clientX,
        y: e.clientY,
      };
    }
    this.pushSnapshot(false);
  }

  private clearHighlights() {
    this.organicBottleRigs.forEach((b) => (b.highlightRing.visible = false));
    this.saltBottleRigs.forEach((b) => (b.highlightRing.visible = false));
    this.tubeRigs.forEach((t) => (t.highlightRing.visible = false));
    this.saltJarRigs.forEach((j) => (j.highlightRing.visible = false));
    this.examMysteryJarRig.highlightRing.visible = false;
    this.watchGlassRig.highlightRing.visible = false;
    this.spatulaRig.highlightRing.visible = false;
    this.washBottleRig.highlightRing.visible = false;
    this.platinumWireRig.highlightRing.visible = false;
  }

  private clearHover() {
    this.renderer.domElement.style.cursor =
      this.cameraPreset === 'orbit' ? 'move' : 'default';
    if (this.hoverInfo !== null) {
      this.hoverInfo = null;
      this.pushSnapshot(false);
    }
  }

  private updateHeldItemTargets(clientX: number, clientY: number) {
    if (!this.heldItem) return;
    if (!this.getDragPlanePoint(clientX, clientY, _hitPoint)) return;

    this.renderer.domElement.style.cursor = 'grabbing';

    // 1. Check Pour/Drop target Test Tube (for bottles, tubes, dropper, wash_bottle, spatula)
    let nearestTubeId: number | null = null;
    if (this.heldItem.kind !== 'platinum_wire') {
      let nearestDx = 0.52;
      for (const rig of this.tubeRigs) {
        if (this.heldItem.kind === 'tube' && this.heldItem.tubeId === rig.id) {
          continue;
        }
        const dx = Math.abs(_hitPoint.x - rig.homePos.x);
        const withinY =
          _hitPoint.y >= rig.homePos.y - 0.15 &&
          _hitPoint.y <= rig.homePos.y + TUBE_HEIGHT + 1.45;
        if (withinY && dx < nearestDx) {
          nearestDx = dx;
          nearestTubeId = rig.id;
        }
      }
    }

    // 2. Spatula hovering over Salt Jar (to scoop) or Watch Glass (to deposit)
    let nearWatchGlass = false;
    if (this.heldItem.kind === 'spatula') {
      this.updateNdc(clientX, clientY);
      this.raycaster.setFromCamera(_ndc, this.camera);
      const jarProxies =
        this.workspaceMode === 'salt_exam'
          ? [this.examMysteryJarRig.proxyMesh]
          : Array.from(this.saltJarRigs.values()).map((j) => j.proxyMesh);
      const jHits = this.raycaster.intersectObjects(jarProxies, false);
      if (jHits.length > 0) {
        const saltId = jHits[0].object.userData.saltId as SaltId;
        this.loadSpatulaWithSalt(saltId);
        this.pushSnapshot(true);
      }

      // Check Watch Glass proximity
      const wgHits = this.raycaster.intersectObject(this.watchGlassRig.proxyMesh, false);
      const dxWg = Math.abs(_hitPoint.x - this.watchGlassRig.position.x);
      if (wgHits.length > 0 || (dxWg < 0.72 && _hitPoint.y < 1.25)) {
        nearWatchGlass = true;
        nearestTubeId = null;
      }
    }
    this.pourReadyWatchGlass = nearWatchGlass;
    this.watchGlassRig.highlightRing.visible = nearWatchGlass;

    // 3. Dropper hovering over organic bottle to draw
    if (this.heldItem.kind === 'dropper') {
      this.updateNdc(clientX, clientY);
      this.raycaster.setFromCamera(_ndc, this.camera);
      const bottleProxies = Array.from(this.getActiveBottleRigs().values()).map(
        (b) => b.proxyMesh,
      );
      const bHits = this.raycaster.intersectObjects(bottleProxies, false);
      if (bHits.length > 0) {
        const rid = bHits[0].object.userData.reagentId as ReagentId;
        if (this.dropperRig.loadedReagentId !== rid) {
          this.dropperRig.loadedReagentId = rid;
          this.dropperRig.liquidMaterial.color.set(REAGENTS[rid].liquidHex);
          this.dropperRig.liquidMesh.visible = true;
          this.audio.playGlassClink(1.35);
          this.pushSnapshot(true);
        }
      }
    }

    // 4. Platinum Wire Loop: Dip in conc. HCl -> Touch Salt on Watch Glass / Jar -> Enter Bunsen Flame!
    let wireNearBurner = false;
    if (this.heldItem.kind === 'platinum_wire') {
      this.updateNdc(clientX, clientY);
      this.raycaster.setFromCamera(_ndc, this.camera);

      // Dip into conc. HCl bottle
      const concHclRig = this.saltBottleRigs.get('hcl');
      if (concHclRig) {
        const hclHits = this.raycaster.intersectObject(concHclRig.proxyMesh, false);
        if (hclHits.length > 0 && !this.platinumWireRig.dippedInConcHcl) {
          this.platinumWireRig.dippedInConcHcl = true;
          this.platinumWireRig.pasteBeadMesh.visible = true;
          if (!this.platinumWireRig.coatedSaltId) {
            this.platinumWireRig.pasteBeadMaterial.color.setHex(0xe0f2fe);
          }
          this.lastAction = 'Dipped Platinum Wire Loop in conc. HCl (ready to touch salt)';
          this.audio.playGlassClink(1.42);
          this.pushSnapshot(true);
        }
      }

      // Touch solid salt on Watch Glass
      const wgHits = this.raycaster.intersectObject(this.watchGlassRig.proxyMesh, false);
      const dxWg = Math.abs(_hitPoint.x - this.watchGlassRig.position.x);
      if ((wgHits.length > 0 || (dxWg < 0.65 && _hitPoint.y < 1.1)) && this.watchGlassRig.saltId) {
        const sId = this.watchGlassRig.saltId;
        if (this.platinumWireRig.coatedSaltId !== sId) {
          this.platinumWireRig.coatedSaltId = sId;
          this.platinumWireRig.pasteBeadMesh.visible = true;
          this.platinumWireRig.pasteBeadMaterial.color.set(SALTS[sId].solidHex);
          this.flameTestTriggeredForHold = false;
          const label =
            this.workspaceMode === 'salt_exam' ? 'Unknown Salt #A' : SALTS[sId].shortLabel;
          this.lastAction = `Coated Platinum Wire Loop with ${label} paste — hold inside Blue Flame`;
          this.audio.playGlassClink(1.36);
          this.pushSnapshot(true);
        }
      }

      // Or touch directly over a Salt Jar
      const jarProxies =
        this.workspaceMode === 'salt_exam'
          ? [this.examMysteryJarRig.proxyMesh]
          : Array.from(this.saltJarRigs.values()).map((j) => j.proxyMesh);
      const jHits = this.raycaster.intersectObjects(jarProxies, false);
      if (jHits.length > 0) {
        const sId = jHits[0].object.userData.saltId as SaltId;
        if (this.platinumWireRig.coatedSaltId !== sId) {
          this.platinumWireRig.coatedSaltId = sId;
          this.platinumWireRig.pasteBeadMesh.visible = true;
          this.platinumWireRig.pasteBeadMaterial.color.set(SALTS[sId].solidHex);
          this.flameTestTriggeredForHold = false;
          const label =
            this.workspaceMode === 'salt_exam' ? 'Unknown Salt #A' : SALTS[sId].shortLabel;
          this.lastAction = `Coated Platinum Wire Loop with ${label} — hold inside Blue Flame`;
          this.audio.playGlassClink(1.36);
          this.pushSnapshot(true);
        }
      }

      // Check Bunsen Burner flame zone!
      const bx = Math.abs(_hitPoint.x - this.burnerRig.position.x);
      const by = Math.abs(_hitPoint.y - 1.95);
      if (bx < 1.05 && by < 1.35) {
        wireNearBurner = true;
      }
    }

    if (wireNearBurner !== this.wireInFlame) {
      this.wireInFlame = wireNearBurner;
      if (wireNearBurner) {
        if (this.burnerMode === 'off') {
          this.lastAction = 'Click the Bunsen Burner to ignite a Blue Flame for the Flame Test!';
        } else if (this.platinumWireRig.coatedSaltId && !this.flameTestTriggeredForHold) {
          this.flameTestTriggeredForHold = true;
          const result = evaluateFlameTest(
            this.platinumWireRig.coatedSaltId,
            this.platinumWireRig.dippedInConcHcl,
            this.workspaceMode === 'salt_exam',
          );
          this.activeFlameTest = result;
          this.lastAction = result.emission
            ? `Flame Test: ${result.emission.flameName} (λ = ${result.emission.wavelengthNm} nm, ΔE = ${result.emission.energyEv} eV)`
            : 'Flame Test: No characteristic visible flame emission observed';
          this.audio.playReactionChime(Boolean(result.emission));
          this.callbacks.onFlameTestEvent?.(result);
          this.callbacks.onActivityEvent?.({
            type: 'flame_test',
            result,
            action: this.lastAction,
          });
        }
      }
      this.pushSnapshot(true);
    }

    // 5. Test Tube / Conical Flask proximity to Bunsen burner heat zone
    let nearBurner = false;
    if (this.heldItem.kind === 'tube' || this.heldItem.kind === 'conical_flask') {
      const bx = Math.abs(_hitPoint.x - this.burnerRig.position.x);
      const by = Math.abs(_hitPoint.y - 2.05);
      if (bx < 1.1 && by < 1.35) {
        nearBurner = true;
        nearestTubeId = null;
      }
    }

    // 6. Volumetric Titration interactions: Pipette drawing from analyte bottle, Bottle/Pipette pouring into Conical Flask
    let nextPourReadyFlask = false;
    if (this.workspaceMode === 'titration') {
      if (this.heldItem.kind === 'pipette') {
        // Draw 20.0 mL when pipette hovers over Standard Mohr's Salt or Standard Oxalic Acid bottle
        for (const analyteId of ['mohrs_salt', 'oxalic_acid'] as const) {
          const bRig = this.titrationBottleRigs.get(analyteId);
          if (!bRig) continue;
          const dxB = Math.abs(_hitPoint.x - bRig.homePos.x);
          const dyB = Math.abs(_hitPoint.y - (bRig.homePos.y + 0.72));
          if (dxB < 0.42 && dyB < 0.65 && this.titrationState.pipetteLoadedReagent !== analyteId) {
            this.titrationState = {
              ...this.titrationState,
              pipetteLoadedReagent: analyteId,
              lastAction: `Drew 20.0 mL of ${REAGENTS[analyteId].name} into Volumetric Pipette.`,
            };
            this.pipetteRig.liquidMaterial.color.set(REAGENTS[analyteId].liquidHex);
            this.pipetteRig.liquidMesh.visible = true;
            this.audio.playGlassClink(1.3);
            this.pushSnapshot(true);
            break;
          }
        }
      }

      if (this.heldItem.kind === 'pipette' || this.heldItem.kind === 'bottle') {
        const dxF = Math.abs(_hitPoint.x - this.conicalFlaskRig.homePos.x);
        const dyF = Math.abs(_hitPoint.y - (this.conicalFlaskRig.homePos.y + 0.95));
        if (dxF < 0.85 && dyF < 0.95) {
          nextPourReadyFlask = true;
        }
      }
    }
    this.pourReadyFlask = nextPourReadyFlask;
    this.conicalFlaskRig.highlightRing.visible = nextPourReadyFlask;
    this.heatingFlask = nearBurner && this.heldItem.kind === 'conical_flask';

    if (nearestTubeId !== this.pourReadyTubeId) {
      this.pourReadyTubeId = nearestTubeId;
      this.pourReadyHoverTime = 0;
      if (nearestTubeId !== null) {
        this.selectedTubeId = nearestTubeId;
        this.callbacks.onTubeSelected(nearestTubeId);
      }
      this.pushSnapshot(true);
    }

    const nextHeating =
      nearBurner && this.heldItem.kind === 'tube' ? this.heldItem.tubeId : null;
    if (nextHeating !== this.heatingTubeId) {
      this.heatingTubeId = nextHeating;
      this.pushSnapshot(true);
    }

    // Highlight target tube rim & burner heat zone
    this.tubeRigs.forEach((rig) => {
      rig.highlightRing.visible = rig.id === this.pourReadyTubeId;
    });
    this.burnerRig.heatZoneRing.visible =
      this.heldItem.kind === 'tube' ||
      this.heldItem.kind === 'platinum_wire' ||
      this.heldItem.kind === 'conical_flask';
  }

  private handlePointerUp(e: PointerEvent) {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;

    if (!this.heldItem) return;

    // Stopcock click cycles 0° -> 25° -> 90° -> 0°; drag keeps continuous angle
    if (this.heldItem.kind === 'stopcock') {
      const moveDist = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y,
      );
      if (moveDist < 7) {
        const cur = this.titrationState.stopcockAngleDeg;
        const nextAngle = cur === 0 ? 25 : cur <= 35 ? 90 : 0;
        this.titrationState = { ...this.titrationState, stopcockAngleDeg: nextAngle };
        this.audio.playGlassClink(1.35);
      }
      this.releaseHeldItem();
      return;
    }

    // Titration: releasing Pipette or Reagent Bottle directly over Conical Flask dispenses immediately!
    if (this.workspaceMode === 'titration' && this.pourReadyFlask) {
      if (this.heldItem.kind === 'pipette' && this.titrationState.pipetteLoadedReagent) {
        this.titrationState = pipetteAnalyteIntoFlask(
          this.titrationState,
          this.titrationState.pipetteLoadedReagent,
        );
        this.pipetteRig.liquidMesh.visible = false;
        this.lastAction = this.titrationState.lastAction;
        this.audio.playWashSplash();
        this.releaseHeldItem();
        return;
      }
      if (this.heldItem.kind === 'bottle') {
        const rid = this.heldItem.reagentId;
        if (rid === 'mohrs_salt' || rid === 'oxalic_acid') {
          this.titrationState = pipetteAnalyteIntoFlask(this.titrationState, rid);
          this.lastAction = this.titrationState.lastAction;
          this.audio.playWashSplash();
          this.releaseHeldItem();
          return;
        }
        if (rid === 'dil_h2so4' || rid === 'dil_hcl' || rid === 'conc_hno3') {
          this.titrationState = addAcidToFlask(this.titrationState, rid);
          this.lastAction = this.titrationState.lastAction;
          this.audio.playWashSplash();
          this.emitTitrationMilestoneIfNeeded();
          this.releaseHeldItem();
          return;
        }
      }
    }

    // If dragging Spatula carrying salt and dropped directly over a Tube or Watch Glass -> deposit immediately!
    if (
      this.heldItem.kind === 'spatula' &&
      this.spatulaRig.carriedSaltId &&
      (this.pourReadyTubeId !== null || this.pourReadyWatchGlass)
    ) {
      this.depositSpatulaSalt();
      this.releaseHeldItem();
      return;
    }

    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y,
    );
    const duration = performance.now() - this.pointerDownPos.time;

    if (!this.clickCarryMode && moveDist < 8 && duration < 240) {
      this.clickCarryMode = true;
      this.pushSnapshot(true);
      return;
    }

    if (this.clickCarryMode) {
      this.audio.stopPour();
      this.isActivelyPouring = false;
      return;
    }

    this.releaseHeldItem();
  }

  private releaseHeldItem() {
    this.flushPourLog();
    this.flushHeatLog();
    if (this.heldItem && this.heldItem.kind !== 'stopcock') {
      this.audio.playGlassClink(0.96);
    }
    this.heldItem = null;
    this.clickCarryMode = false;
    this.pourReadyTubeId = null;
    this.pourReadyWatchGlass = false;
    this.pourReadyFlask = false;
    this.pourReadyHoverTime = 0;
    this.heatingTubeId = null;
    this.heatingFlask = false;
    this.wireInFlame = false;
    this.isActivelyPouring = false;
    this.audio.stopPour();
    this.tubeRigs.forEach((r) => (r.highlightRing.visible = false));
    this.watchGlassRig.highlightRing.visible = false;
    this.conicalFlaskRig.highlightRing.visible = false;
    this.burnerRig.heatZoneRing.visible = false;
    this.controls.enabled = this.cameraPreset === 'orbit';
    this.renderer.domElement.style.cursor =
      this.cameraPreset === 'orbit' ? 'move' : 'default';
    this.pushSnapshot(true);
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (e.code === 'Space') {
      if (this.workspaceMode === 'titration' && !this.heldItem) {
        e.preventDefault();
        this.spacePressed = true;
        if (this.titrationState.stopcockAngleDeg < 90) {
          this.titrationState = { ...this.titrationState, stopcockAngleDeg: 90 };
          this.pushSnapshot(true);
        }
      } else if (this.heldItem && this.pourReadyTubeId !== null) {
        e.preventDefault();
        this.spacePressed = true;
      }
    } else if (e.code === 'KeyD' && this.workspaceMode === 'titration') {
      e.preventDefault();
      if (!this.keyDPressed) {
        this.keyDPressed = true;
        this.titrationState = { ...this.titrationState, stopcockAngleDeg: 25 };
        this.buretteDropAccumulator = 0;
        this.applyTitrationDrop(0.05);
      }
    } else if (e.code === 'KeyS' && this.workspaceMode === 'titration') {
      e.preventDefault();
      this.keySPressed = true;
      this.titrationState = applyFlaskSwirl(this.titrationState, 0.55);
    } else if (e.code === 'Escape') {
      if (this.heldItem) {
        this.releaseHeldItem();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    if (e.code === 'Space') {
      this.spacePressed = false;
      if (this.workspaceMode === 'titration' && this.titrationState.stopcockAngleDeg > 0) {
        this.titrationState = { ...this.titrationState, stopcockAngleDeg: 0 };
        this.pushSnapshot(true);
      }
    } else if (e.code === 'KeyD') {
      this.keyDPressed = false;
      if (this.workspaceMode === 'titration' && this.titrationState.stopcockAngleDeg > 0) {
        this.titrationState = { ...this.titrationState, stopcockAngleDeg: 0 };
        this.pushSnapshot(true);
      }
    } else if (e.code === 'KeyS') {
      this.keySPressed = false;
    }
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  // --- Main Simulation & Render Loop ---

  private paused = false;

  public setPaused(paused: boolean) {
    this.paused = paused;
    this.lastFrameTime = performance.now();
    this.lastSimTime = performance.now();
  }

  private startLoop() {
    this.lastSimTime = performance.now();
    this.simIntervalId = window.setInterval(() => {
      if (this.disposed || this.paused) return;
      const now = performance.now();
      const simDt = Math.min(0.15, Math.max(0.01, (now - this.lastSimTime) / 1000));
      this.lastSimTime = now;
      this.stepChemistryPhysics(simDt);
    }, 60);

    const tick = () => {
      if (this.disposed) return;

      if (this.paused) {
        this.frameId = window.setTimeout(tick, 180);
        return;
      }

      const now = performance.now();
      const animDt = Math.min(0.1, Math.max(0.004, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.elapsed += animDt;

      this.updateVisuals(animDt);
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
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private stepChemistryPhysics(simDt: number) {
    // --- VOLUMETRIC TITRATION PHYSICS TICK ---
    if (this.workspaceMode === 'titration') {
      if (this.keySPressed) {
        this.titrationState = applyFlaskSwirl(this.titrationState, simDt * 2.4);
      }

      // Burette flow based on Stopcock Angle (0° closed, 1..40° dropwise, 41..90° fast stream)
      const angle = this.titrationState.stopcockAngleDeg;
      if (angle > 2 && this.titrationState.buretteReadingMl < 50.0) {
        // Drop cadence: 25° => ~0.30s per 0.05 mL drop; 90° => ~0.045s per 0.05 mL drop (~1.1 mL/s)
        const dropsPerSec =
          angle <= 35 ? 1.5 + (angle / 35) * 2.2 : 4.5 + ((angle - 35) / 55) * 18.0;
        this.buretteDropAccumulator += simDt * dropsPerSec;
        if (this.buretteDropAccumulator >= 1) {
          const count = Math.min(4, Math.floor(this.buretteDropAccumulator));
          this.buretteDropAccumulator -= count;
          this.applyTitrationDrop(count * 0.05);
        }
      } else {
        this.buretteDropAccumulator = 0;
      }

      const prevFail = this.titrationState.activeFailure?.code ?? null;
      const nextTitration = stepTitrationPhysics(
        this.titrationState,
        simDt,
        this.heatingFlask,
        this.burnerMode,
      );
      if (nextTitration !== this.titrationState) {
        this.titrationState = nextTitration;
        if (nextTitration.activeFailure?.code && nextTitration.activeFailure.code !== prevFail) {
          this.emitTitrationMilestoneIfNeeded();
        }
      }

      this.pushSnapshot(false);
      return;
    }

    const maskSaltIdentity = this.workspaceMode === 'salt_exam';

    let shouldPour = false;
    if (this.heldItem && this.pourReadyTubeId !== null) {
      this.pourReadyHoverTime += simDt;
      const isPourableKind =
        this.heldItem.kind === 'bottle' ||
        this.heldItem.kind === 'dropper' ||
        this.heldItem.kind === 'tube' ||
        this.heldItem.kind === 'wash_bottle';

      const canPourDropper =
        this.heldItem.kind !== 'dropper' || this.dropperRig.loadedReagentId !== null;
      const canPourTube =
        this.heldItem.kind !== 'tube' ||
        this.tubesState[this.heldItem.tubeId].totalVolumeMl > 0.08;

      if (isPourableKind && canPourDropper && canPourTube) {
        const dragHolding = !this.clickCarryMode && this.isPointerDown;
        const clickCarryHolding = this.clickCarryMode && this.isPointerDown;
        shouldPour =
          dragHolding || clickCarryHolding || this.spacePressed || this.manualPourButtonHeld;
      }
    }

    this.isActivelyPouring = shouldPour;
    if (shouldPour && this.heldItem && this.pourReadyTubeId !== null) {
      this.audio.startPour();
      const targetIdx = this.pourReadyTubeId;
      const beforeTemp = this.tubesState[targetIdx].temperatureC;
      let sourceLabel = '';
      let deltaMl = 0;

      if (this.heldItem.kind === 'bottle' || this.heldItem.kind === 'wash_bottle') {
        const reagentId: ReagentId =
          this.heldItem.kind === 'wash_bottle' ? 'water' : this.heldItem.reagentId;
        sourceLabel = REAGENTS[reagentId].name;
        deltaMl = simDt * (reagentId === 'water' ? 2.6 : 2.2);
        const out = pourReagentIntoTube(
          this.tubesState[targetIdx],
          reagentId,
          deltaMl,
          maskSaltIdentity,
        );
        this.tubesState[targetIdx] = out.tube;
        this.lastAction = `Poured ${sourceLabel} into ${out.tube.label}`;
        if (out.newlyActivated && out.reactionTriggered) {
          this.audio.playReactionChime(out.reactionTriggered.isReaction);
          this.callbacks.onReactionEvent(targetIdx, out.reactionTriggered);
          if (out.tube.temperatureC - beforeTemp >= 1.5) {
            this.callbacks.onActivityEvent?.({
              type: 'temperature_change',
              tubeId: targetIdx,
              source: 'exothermic_reaction',
              startTempC: beforeTemp,
              currentTempC: out.tube.temperatureC,
              burnerMode: this.burnerMode,
              tube: { ...out.tube },
              note: `Exothermic reaction in ${out.tube.label}: ${out.reactionTriggered.ncertName} (+${(out.tube.temperatureC - beforeTemp).toFixed(1)}°C)`,
            });
          }
        }
      } else if (
        this.heldItem.kind === 'dropper' &&
        this.dropperRig.loadedReagentId
      ) {
        sourceLabel = `${REAGENTS[this.dropperRig.loadedReagentId].name} (Dropper)`;
        deltaMl = simDt * 1.4;
        const out = pourReagentIntoTube(
          this.tubesState[targetIdx],
          this.dropperRig.loadedReagentId,
          deltaMl,
          maskSaltIdentity,
        );
        this.tubesState[targetIdx] = out.tube;
        this.lastAction = `Added ${sourceLabel} to ${out.tube.label}`;
        if (out.newlyActivated && out.reactionTriggered) {
          this.audio.playReactionChime(out.reactionTriggered.isReaction);
          this.callbacks.onReactionEvent(targetIdx, out.reactionTriggered);
        }
      } else if (this.heldItem.kind === 'tube') {
        const srcIdx = this.heldItem.tubeId;
        sourceLabel = `Tube ${srcIdx + 1} contents`;
        deltaMl = simDt * 3.0;
        const out = pourTubeIntoTube(
          this.tubesState[srcIdx],
          this.tubesState[targetIdx],
          deltaMl,
          maskSaltIdentity,
        );
        this.tubesState[srcIdx] = out.source;
        this.tubesState[targetIdx] = out.target;
        this.lastAction = `Transferred ${sourceLabel} into ${out.target.label}`;
        if (out.newlyActivated && out.reactionTriggered) {
          this.audio.playReactionChime(out.reactionTriggered.isReaction);
          this.callbacks.onReactionEvent(targetIdx, out.reactionTriggered);
        }
      }

      if (sourceLabel && deltaMl > 0) {
        if (
          this.activePourLog &&
          this.activePourLog.tubeId === targetIdx &&
          this.activePourLog.sourceLabel === sourceLabel
        ) {
          this.activePourLog.addedMl += deltaMl;
        } else {
          this.flushPourLog();
          this.activePourLog = { tubeId: targetIdx, sourceLabel, addedMl: deltaMl };
        }
      }
    } else {
      this.audio.stopPour();
      if (this.activePourLog) {
        this.flushPourLog();
      }
    }

    const swirlingTubeId =
      this.heldItem?.kind === 'tube' && this.swirlImpulse > 0.05
        ? this.heldItem.tubeId
        : null;
    const prevTemps = this.tubesState.map((t) => t.temperatureC);
    const simResult = stepLabSimulation(
      this.tubesState,
      simDt,
      this.heatingTubeId,
      this.burnerMode,
      swirlingTubeId,
      this.swirlImpulse,
      maskSaltIdentity,
    );
    this.tubesState = simResult.tubes;
    this.swirlImpulse = Math.max(0, this.swirlImpulse - simDt * 2.5);

    if (this.heatingTubeId !== null && this.burnerMode !== 'off') {
      const hTube = this.tubesState[this.heatingTubeId];
      if (!this.activeHeatLog || this.activeHeatLog.tubeId !== this.heatingTubeId) {
        this.flushHeatLog();
        this.activeHeatLog = {
          tubeId: this.heatingTubeId,
          startTempC: prevTemps[this.heatingTubeId] ?? hTube.temperatureC,
          lastReportedTempC: prevTemps[this.heatingTubeId] ?? hTube.temperatureC,
        };
      }
      if (hTube.temperatureC - this.activeHeatLog.lastReportedTempC >= 5) {
        const flameName = this.burnerMode === 'blue' ? 'Blue Flame' : 'Yellow Flame';
        const note = `Heated ${hTube.label} over ${flameName} to ${hTube.temperatureC.toFixed(0)}°C`;
        this.lastAction = note;
        this.activeHeatLog.lastReportedTempC = hTube.temperatureC;
        this.callbacks.onActivityEvent?.({
          type: 'temperature_change',
          tubeId: this.heatingTubeId,
          source: 'burner_heating',
          startTempC: this.activeHeatLog.startTempC,
          currentTempC: hTube.temperatureC,
          burnerMode: this.burnerMode,
          tube: { ...hTube },
          note,
        });
      }
    } else if (this.activeHeatLog) {
      this.flushHeatLog();
    }

    if (
      simResult.newlyActivatedTubeId !== null &&
      simResult.newlyActivatedReaction !== null
    ) {
      const heatedTube = this.tubesState[simResult.newlyActivatedTubeId];
      this.lastAction = `Heated ${heatedTube.label} to ${heatedTube.temperatureC.toFixed(0)}°C — ${simResult.newlyActivatedReaction.ncertName}`;
      this.audio.playReactionChime(simResult.newlyActivatedReaction.isReaction);
      this.callbacks.onReactionEvent(
        simResult.newlyActivatedTubeId,
        simResult.newlyActivatedReaction,
      );
    }

    const now = performance.now();
    if (now - this.lastSnapshotPush > 110) {
      this.pushSnapshot(false);
    }
  }

  private updateVisuals(dt: number) {
    if (this.cameraTransitionActive) {
      const damp = 1 - Math.exp(-7 * dt);
      this.camera.position.lerp(this.cameraGoalPos, damp);
      this.controls.target.lerp(this.cameraGoalTarget, damp);
      if (
        this.camera.position.distanceTo(this.cameraGoalPos) < 0.015 &&
        this.controls.target.distanceTo(this.cameraGoalTarget) < 0.015
      ) {
        this.cameraTransitionActive = false;
      }
    }
    if (this.cameraPreset === 'orbit') {
      this.controls.update();
    } else {
      this.camera.lookAt(this.controls.target);
    }

    const dampFast = 1 - Math.exp(-13 * dt);

    // Animate active reagent bottles
    this.getActiveBottleRigs().forEach((rig, id) => {
      const isHeld = this.heldItem?.kind === 'bottle' && this.heldItem.reagentId === id;
      let targetRotZ = 0;

      if (isHeld) {
        if (this.pourReadyFlask && this.workspaceMode === 'titration') {
          _targetPos.set(
            this.conicalFlaskRig.homePos.x + 0.56,
            this.conicalFlaskRig.homePos.y + 1.24,
            this.conicalFlaskRig.homePos.z,
          );
          targetRotZ = 0.96;
        } else if (this.pourReadyTubeId !== null) {
          const tRig = this.tubeRigs[this.pourReadyTubeId];
          _targetPos.set(
            tRig.homePos.x + 0.58,
            tRig.homePos.y + TUBE_HEIGHT + 0.36,
            tRig.homePos.z,
          );
          targetRotZ = this.isActivelyPouring ? 1.12 : 0.88;
        } else {
          _targetPos.copy(_hitPoint);
          _targetPos.y = Math.max(0.55, _targetPos.y - 0.45);
          targetRotZ = 0.08;
        }
      } else {
        _targetPos.copy(rig.homePos);
      }

      rig.group.position.lerp(_targetPos, dampFast);
      rig.group.rotation.z = THREE.MathUtils.lerp(rig.group.rotation.z, targetRotZ, dampFast);
    });

    // Animate Volumetric Titration Apparatus (Burette Liquid/Meniscus, Stopcock Valve, Drops, Conical Flask & Pipette)
    if (this.workspaceMode === 'titration') {
      const s = this.titrationState;

      // 1) Burette purple KMnO4 column & dark curved upper meniscus
      const meniscusY = this.buretteRig.getMeniscusWorldY(s.buretteReadingMl);
      const localMeniscusY = meniscusY - this.buretteRig.standPos.y;
      const colHeight = Math.max(0.02, localMeniscusY - 1.78);
      this.buretteRig.liquidMesh.scale.y = THREE.MathUtils.lerp(
        this.buretteRig.liquidMesh.scale.y,
        colHeight,
        dampFast,
      );
      this.buretteRig.meniscusGroup.position.y = THREE.MathUtils.lerp(
        this.buretteRig.meniscusGroup.position.y,
        localMeniscusY,
        dampFast,
      );

      // 2) Rotatable 3D Teflon Stopcock butterfly handle (0° horizontal -> 90° vertical)
      const targetValveRad = THREE.MathUtils.degToRad(s.stopcockAngleDeg);
      this.buretteRig.stopcockHandleGroup.rotation.x = THREE.MathUtils.lerp(
        this.buretteRig.stopcockHandleGroup.rotation.x,
        targetValveRad,
        dampFast,
      );

      // 3) Falling Purple Droplet / Continuous Stream from burette nozzle tip
      const liquidSurfaceWorldY = this.conicalFlaskRig.homePos.y + 0.32;
      const fallDist = Math.max(0.25, BURETTE_NOZZLE_TIP_Y - liquidSurfaceWorldY);
      if (s.stopcockAngleDeg > 40 && s.buretteReadingMl < 50) {
        this.buretteRig.streamMesh.visible = true;
        this.buretteRig.streamMesh.scale.set(1, fallDist, 1);
        this.buretteRig.dropMesh.visible = false;
      } else {
        this.buretteRig.streamMesh.visible = false;
        if (this.dropAnimPhase > 0 || s.stopcockAngleDeg > 2) {
          this.dropAnimPhase += dt * 3.8;
          if (this.dropAnimPhase >= 1) {
            this.dropAnimPhase = s.stopcockAngleDeg > 2 ? 0.01 : 0;
          }
          if (this.dropAnimPhase > 0) {
            this.buretteRig.dropMesh.visible = true;
            this.buretteRig.dropMesh.position.y =
              BURETTE_NOZZLE_TIP_Y - 0.04 - this.dropAnimPhase * this.dropAnimPhase * fallDist;
          } else {
            this.buretteRig.dropMesh.visible = false;
          }
        } else {
          this.buretteRig.dropMesh.visible = false;
        }
      }

      // 4) Conical Flask position (on white tile OR held over Bunsen Burner) + swirl wobble + color physics
      const flaskHeld = this.heldItem?.kind === 'conical_flask';
      let flaskRotZ = 0;
      if (flaskHeld) {
        if (this.heatingFlask) {
          _targetPos.set(this.burnerRig.position.x, 1.92, this.burnerRig.position.z);
          flaskRotZ = Math.sin(this.elapsed * 6) * 0.05;
        } else {
          _targetPos.copy(_hitPoint);
          _targetPos.y = Math.max(0.25, _targetPos.y - 0.45);
          flaskRotZ = Math.sin(this.elapsed * 16) * s.swirlEnergy * 0.16;
        }
      } else {
        _targetPos.copy(this.conicalFlaskRig.homePos);
        // Subtle tactile circular swirl orbit right on the white porcelain tile when swirling!
        if (s.swirlEnergy > 0.02) {
          const amp = s.swirlEnergy * 0.075;
          _targetPos.x += Math.cos(this.elapsed * 20) * amp;
          _targetPos.z += Math.sin(this.elapsed * 20) * amp * 0.6;
          flaskRotZ = Math.sin(this.elapsed * 20) * s.swirlEnergy * 0.085;
        }
      }
      this.conicalFlaskRig.group.position.lerp(_targetPos, dampFast);
      this.conicalFlaskRig.group.rotation.z = THREE.MathUtils.lerp(
        this.conicalFlaskRig.group.rotation.z,
        flaskRotZ,
        dampFast,
      );

      // Update conical liquid visibility, height, color, localized pink swirl cloud, & MnO2 precipitate
      const hasLiquid = s.flaskVolumeMl > 0.5;
      this.conicalFlaskRig.liquidMesh.visible = hasLiquid;
      if (hasLiquid) {
        const fillScale = THREE.MathUtils.clamp(0.45 + (s.flaskVolumeMl / 70) * 0.65, 0.45, 1.15);
        this.conicalFlaskRig.liquidMesh.scale.y = THREE.MathUtils.lerp(
          this.conicalFlaskRig.liquidMesh.scale.y,
          fillScale,
          dampFast,
        );
        _colorScratch.set(s.flaskLiquidHex);
        this.conicalFlaskRig.liquidMaterial.color.lerp(_colorScratch, dampFast);
        this.conicalFlaskRig.liquidMaterial.opacity = THREE.MathUtils.lerp(
          this.conicalFlaskRig.liquidMaterial.opacity,
          s.flaskLiquidOpacity,
          dampFast,
        );
      }

      // Localized Pink Cloud (only dissipates on swirling!)
      const cloudVis = hasLiquid && s.pinkCloudIntensity > 0.01 && !s.flaskPrecipitateHex;
      this.conicalFlaskRig.pinkCloudMesh.visible = cloudVis;
      if (cloudVis) {
        this.conicalFlaskRig.pinkCloudMaterial.opacity = s.pinkCloudIntensity * 0.72;
        this.conicalFlaskRig.pinkCloudMesh.rotation.y += dt * (1.2 + s.swirlEnergy * 11.5);
        const pulse = 1 + Math.sin(this.elapsed * 8) * 0.06;
        const spread = 0.85 + s.swirlEnergy * 0.55;
        this.conicalFlaskRig.pinkCloudMesh.scale.set(1.15 * spread * pulse, 0.36, 1.15 * spread * pulse);
      }

      // Brown MnO2 precipitate disc if dil. H2SO4 was forgotten
      this.conicalFlaskRig.precipitateMesh.visible = Boolean(s.flaskPrecipitateHex);
      if (s.flaskPrecipitateHex) {
        this.conicalFlaskRig.precipitateMaterial.color.set(s.flaskPrecipitateHex);
      }

      // 5) 20.0 mL Volumetric Pipette animation
      const pipHeld = this.heldItem?.kind === 'pipette';
      let pipRotZ = 0;
      if (pipHeld) {
        if (this.pourReadyFlask) {
          _targetPos.set(
            this.conicalFlaskRig.homePos.x,
            this.conicalFlaskRig.homePos.y + 1.08,
            this.conicalFlaskRig.homePos.z,
          );
          pipRotZ = 0;
        } else {
          _targetPos.copy(_hitPoint);
          _targetPos.y = Math.max(0.28, _targetPos.y - 0.82);
          pipRotZ = -0.14;
        }
      } else {
        _targetPos.copy(this.pipetteRig.homePos);
      }
      this.pipetteRig.group.position.lerp(_targetPos, dampFast);
      this.pipetteRig.group.rotation.z = THREE.MathUtils.lerp(
        this.pipetteRig.group.rotation.z,
        pipRotZ,
        dampFast,
      );
    }

    // Animate Glass Dropper (Organic mode)
    if (this.workspaceMode === 'organic') {
      const isHeld = this.heldItem?.kind === 'dropper';
      let targetRotZ = 0;
      if (isHeld) {
        if (this.pourReadyTubeId !== null) {
          const tRig = this.tubeRigs[this.pourReadyTubeId];
          _targetPos.set(tRig.homePos.x, tRig.homePos.y + TUBE_HEIGHT + 0.25, tRig.homePos.z);
        } else {
          _targetPos.copy(_hitPoint);
          _targetPos.y = Math.max(0.5, _targetPos.y - 0.4);
          targetRotZ = -0.15;
        }
      } else {
        _targetPos.copy(this.dropperRig.homePos);
      }
      this.dropperRig.group.position.lerp(_targetPos, dampFast);
      this.dropperRig.group.rotation.z = THREE.MathUtils.lerp(
        this.dropperRig.group.rotation.z,
        targetRotZ,
        dampFast,
      );
    }

    // Animate Salt Analysis tools (Spatula, Distilled Water Wash Bottle, Platinum Wire Loop)
    if (this.workspaceMode === 'salt_sandbox' || this.workspaceMode === 'salt_exam') {
      // Spatula
      {
        const isHeld = this.heldItem?.kind === 'spatula';
        let targetRotZ = 0;
        if (isHeld) {
          if (this.pourReadyTubeId !== null) {
            const tRig = this.tubeRigs[this.pourReadyTubeId];
            _targetPos.set(
              tRig.homePos.x - 0.56,
              tRig.homePos.y + TUBE_HEIGHT + 0.24,
              tRig.homePos.z,
            );
            targetRotZ = -0.35;
          } else if (this.pourReadyWatchGlass) {
            _targetPos.set(
              this.watchGlassRig.position.x - 0.55,
              this.watchGlassRig.position.y + 0.52,
              this.watchGlassRig.position.z,
            );
            targetRotZ = -0.32;
          } else {
            _targetPos.copy(_hitPoint);
            _targetPos.x -= 0.35;
            _targetPos.y = Math.max(0.35, _targetPos.y);
            targetRotZ = -0.06;
          }
        } else {
          _targetPos.copy(this.spatulaRig.homePos);
        }
        this.spatulaRig.group.position.lerp(_targetPos, dampFast);
        this.spatulaRig.group.rotation.z = THREE.MathUtils.lerp(
          this.spatulaRig.group.rotation.z,
          targetRotZ,
          dampFast,
        );
      }

      // Wash Bottle
      {
        const isHeld = this.heldItem?.kind === 'wash_bottle';
        let targetRotZ = 0;
        if (isHeld) {
          if (this.pourReadyTubeId !== null) {
            const tRig = this.tubeRigs[this.pourReadyTubeId];
            _targetPos.set(
              tRig.homePos.x - 0.62,
              tRig.homePos.y + TUBE_HEIGHT - 0.92,
              tRig.homePos.z,
            );
            targetRotZ = this.isActivelyPouring ? -0.38 : -0.22;
          } else {
            _targetPos.copy(_hitPoint);
            _targetPos.y = Math.max(0.45, _targetPos.y - 0.5);
            targetRotZ = -0.05;
          }
        } else {
          _targetPos.copy(this.washBottleRig.homePos);
        }
        this.washBottleRig.group.position.lerp(_targetPos, dampFast);
        this.washBottleRig.group.rotation.z = THREE.MathUtils.lerp(
          this.washBottleRig.group.rotation.z,
          targetRotZ,
          dampFast,
        );
      }

      // Platinum Wire Loop
      {
        const isHeld = this.heldItem?.kind === 'platinum_wire';
        let targetRotZ = 0;
        if (isHeld) {
          if (this.wireInFlame) {
            // Hold loop tip squarely inside the Bunsen burner flame!
            _targetPos.set(
              this.burnerRig.position.x + 1.02,
              1.68,
              this.burnerRig.position.z,
            );
            targetRotZ = 1.32;
          } else {
            _targetPos.copy(_hitPoint);
            _targetPos.y = Math.max(0.32, _targetPos.y - 0.65);
            targetRotZ = 0.65;
          }
        } else {
          _targetPos.copy(this.platinumWireRig.homePos);
        }
        this.platinumWireRig.group.position.lerp(_targetPos, dampFast);
        this.platinumWireRig.group.rotation.z = THREE.MathUtils.lerp(
          this.platinumWireRig.group.rotation.z,
          targetRotZ,
          dampFast,
        );
      }
    }

    // Animate Test Tubes + Dynamic Liquids + Solid Salt Mounds + Precipitates + Bubbles
    for (let i = 0; i < this.tubeRigs.length; i++) {
      const rig = this.tubeRigs[i];
      const state = this.tubesState[i];
      const isHeld = this.heldItem?.kind === 'tube' && this.heldItem.tubeId === i;

      let targetRotZ = 0;
      if (isHeld) {
        if (this.heatingTubeId === i) {
          _targetPos.set(this.burnerRig.position.x - 0.36, 1.88, this.burnerRig.position.z);
          targetRotZ = -0.44;
        } else if (this.pourReadyTubeId !== null) {
          const dst = this.tubeRigs[this.pourReadyTubeId];
          _targetPos.set(
            dst.homePos.x + 0.56,
            dst.homePos.y + TUBE_HEIGHT + 0.28,
            dst.homePos.z,
          );
          targetRotZ = this.isActivelyPouring ? 1.15 : 0.86;
        } else {
          _targetPos.copy(_hitPoint);
          _targetPos.y = Math.max(0.45, _targetPos.y - 0.8);
          targetRotZ = Math.sin(this.elapsed * 18) * state.swirlEnergy * 0.26;
        }
      } else {
        _targetPos.copy(rig.homePos);
      }

      rig.group.position.lerp(_targetPos, dampFast);
      rig.group.rotation.z = THREE.MathUtils.lerp(rig.group.rotation.z, targetRotZ, dampFast);

      // Solid crystalline salt mound shrinking smoothly as distilled water dissolves it
      const solidAmt = state.solidAmount ?? 0;
      if (state.solidSaltId && solidAmt > 0.02) {
        rig.solidPowderMesh.visible = true;
        rig.solidPowderMaterial.color.set(SALTS[state.solidSaltId].solidHex);
        const s = 0.25 + solidAmt * 0.85;
        rig.solidPowderMesh.scale.set(s, s, s);
      } else {
        rig.solidPowderMesh.visible = false;
      }

      // Dynamic Liquid Level & Color
      if (state.totalVolumeMl > 0.05) {
        rig.liquidGroup.visible = true;
        const fillFraction = THREE.MathUtils.clamp(
          state.totalVolumeMl / MAX_TUBE_VOLUME_ML,
          0.02,
          1,
        );
        const colHeight = 0.06 + fillFraction * 0.96;
        rig.liquidCylinder.scale.y = colHeight;
        rig.meniscusMesh.position.y =
          TUBE_RADIUS - 0.005 + colHeight + Math.sin(this.elapsed * 14) * state.swirlEnergy * 0.014;

        _colorScratch.set(state.liquidHex);
        rig.liquidMaterial.color.copy(_colorScratch);
        rig.liquidMaterial.opacity = state.liquidOpacity;
      } else {
        rig.liquidGroup.visible = false;
      }

      // Metallic Silver Mirror Coating
      if (state.silverMirrorLevel > 0.01) {
        rig.silverMirrorMesh.visible = true;
        rig.silverMirrorMaterial.opacity = state.silverMirrorLevel;
      } else {
        rig.silverMirrorMesh.visible = false;
      }

      // Precipitate Particles (settling smoothly or clearing on complexation)
      if (state.precipitateLevel > 0.01 && state.precipitateHex) {
        rig.precipitatePoints.visible = true;
        rig.precipitateMaterial.color.set(state.precipitateHex);
        rig.precipitateMaterial.opacity = Math.min(0.95, state.precipitateLevel * 1.15);

        const posAttr = rig.precipitatePoints.geometry.getAttribute(
          'position',
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const settleFactor = 1 - state.precipitateLevel * 0.62;
        for (let p = 0; p < arr.length; p += 3) {
          const baseY = rig.precipitateBasePositions[p + 1];
          const swirlLift = state.swirlEnergy * 0.35 * Math.sin(this.elapsed * 8 + p);
          arr[p + 1] = Math.max(0.06, baseY * settleFactor + Math.abs(swirlLift));
        }
        posAttr.needsUpdate = true;
      } else {
        rig.precipitatePoints.visible = false;
      }

      // Boiling & Effervescence Bubbles (brisk CO2 effervescence!)
      const showBubbles =
        state.totalVolumeMl > 0.15 &&
        (state.isBoiling ||
          state.activeReaction?.effervescence ||
          state.swirlEnergy > 0.2);
      if (showBubbles) {
        rig.bubblePoints.visible = true;
        rig.bubbleMaterial.opacity =
          state.activeReaction?.effervescence || state.isBoiling ? 0.85 : 0.48;
        const maxLiquidY = 0.25 + (state.totalVolumeMl / MAX_TUBE_VOLUME_ML) * 1.12;
        const posAttr = rig.bubblePoints.geometry.getAttribute(
          'position',
        ) as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const speed = state.activeReaction?.effervescence ? 1.45 : state.isBoiling ? 1.15 : 0.55;
        for (let b = 0; b < arr.length; b += 3) {
          arr[b + 1] += dt * speed * (0.7 + ((b % 5) * 0.15));
          if (arr[b + 1] > maxLiquidY) {
            arr[b + 1] = 0.08 + Math.random() * 0.12;
          }
        }
        posAttr.needsUpdate = true;
      } else {
        rig.bubblePoints.visible = false;
      }

      rig.xrayOrbitalGroup.visible = this.xrayMode && state.totalVolumeMl > 0.1;
      if (rig.xrayOrbitalGroup.visible) {
        rig.xrayOrbitalGroup.rotation.y += dt * (state.activeReaction?.isReaction ? 2.4 : 0.9);
        rig.xrayOrbitalGroup.rotation.x = Math.sin(this.elapsed * 1.4 + i) * 0.2;
      }
    }

    // Animate Pouring Liquid Stream & Falling Droplets
    if (this.isActivelyPouring && this.heldItem && this.pourReadyTubeId !== null) {
      const targetRig = this.tubeRigs[this.pourReadyTubeId];
      const targetState = this.tubesState[this.pourReadyTubeId];
      const liquidSurfaceY =
        targetRig.homePos.y +
        0.2 +
        (targetState.totalVolumeMl / MAX_TUBE_VOLUME_ML) * 0.96;

      let streamHex = '#38bdf8';
      if (this.heldItem.kind === 'bottle') {
        streamHex = REAGENTS[this.heldItem.reagentId].liquidHex;
        _streamStart.set(
          targetRig.homePos.x + 0.02,
          targetRig.homePos.y + TUBE_HEIGHT + 0.34,
          targetRig.homePos.z,
        );
      } else if (this.heldItem.kind === 'wash_bottle') {
        streamHex = '#bae6fd';
        _streamStart.set(
          targetRig.homePos.x - 0.02,
          targetRig.homePos.y + TUBE_HEIGHT + 0.34,
          targetRig.homePos.z,
        );
      } else if (
        this.heldItem.kind === 'dropper' &&
        this.dropperRig.loadedReagentId
      ) {
        streamHex = REAGENTS[this.dropperRig.loadedReagentId].liquidHex;
        _streamStart.set(
          targetRig.homePos.x,
          targetRig.homePos.y + TUBE_HEIGHT + 0.24,
          targetRig.homePos.z,
        );
      } else if (this.heldItem.kind === 'tube') {
        streamHex = this.tubesState[this.heldItem.tubeId].liquidHex;
        _streamStart.set(
          targetRig.homePos.x + 0.02,
          targetRig.homePos.y + TUBE_HEIGHT + 0.25,
          targetRig.homePos.z,
        );
      }
      _streamEnd.set(targetRig.homePos.x, liquidSurfaceY, targetRig.homePos.z);

      const length = Math.max(0.15, _streamStart.y - _streamEnd.y);
      const isDropper = this.heldItem.kind === 'dropper';

      this.streamMaterial.color.set(streamHex);
      this.streamMesh.visible = !isDropper;
      this.streamMesh.position.copy(_streamStart);
      this.streamMesh.scale.set(1, length, 1);

      this.dropMaterial.color.set(streamHex);
      this.dropParticles.visible = true;
      const dAttr = this.dropParticles.geometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute;
      const dArr = dAttr.array as Float32Array;
      const count = dArr.length / 3;
      for (let d = 0; d < count; d++) {
        const phase = (this.elapsed * (isDropper ? 2.4 : 4.2) + d / count) % 1;
        dArr[d * 3] = _streamStart.x + Math.sin(this.elapsed * 20 + d) * 0.012;
        dArr[d * 3 + 1] = THREE.MathUtils.lerp(_streamStart.y, _streamEnd.y, phase);
        dArr[d * 3 + 2] = _streamStart.z + Math.cos(this.elapsed * 17 + d) * 0.012;
      }
      dAttr.needsUpdate = true;
    } else {
      this.streamMesh.visible = false;
      this.dropParticles.visible = false;
    }

    // Animate Bunsen Burner Dynamic GLSL Flame Test Shader & Air Collar
    const targetCollarRot =
      this.burnerMode === 'off' ? 0 : this.burnerMode === 'yellow' ? 0.65 : 1.55;
    this.burnerRig.collarMesh.rotation.y = THREE.MathUtils.lerp(
      this.burnerRig.collarMesh.rotation.y,
      targetCollarRot,
      dampFast,
    );

    if (this.burnerMode !== 'off' && this.wireInFlame && this.platinumWireRig.coatedSaltId) {
      this.flameEmissionSaltId = this.platinumWireRig.coatedSaltId;
      this.flameLingerTimer = 2.6;
    } else if (this.flameLingerTimer > 0) {
      this.flameLingerTimer = Math.max(0, this.flameLingerTimer - dt);
    }

    const activeEmission =
      this.burnerMode !== 'off' &&
      this.flameLingerTimer > 0 &&
      this.flameEmissionSaltId
        ? SALTS[this.flameEmissionSaltId].flameEmission
        : null;

    const targetEmissionMix = activeEmission ? 1.0 : 0.0;
    this.flameEmissionMix = THREE.MathUtils.lerp(
      this.flameEmissionMix,
      targetEmissionMix,
      1 - Math.exp(-8.5 * dt),
    );

    if (this.burnerMode === 'off') {
      this.burnerRig.outerFlame.visible = false;
      this.burnerRig.innerCone.visible = false;
      this.burnerRig.flameLight.intensity = 0;
    } else {
      const flicker = 1 + Math.sin(this.elapsed * 32) * 0.06 + Math.cos(this.elapsed * 47) * 0.04;
      this.burnerRig.outerFlame.visible = true;
      this.burnerRig.innerCone.visible = true;

      this.burnerRig.outerFlameUniforms.uTime.value = this.elapsed;
      this.burnerRig.innerConeUniforms.uTime.value = this.elapsed * 1.15;

      if (activeEmission) {
        this.burnerRig.outerFlameUniforms.uEmissionColor.value.set(activeEmission.hex);
        this.burnerRig.innerConeUniforms.uEmissionColor.value.set(activeEmission.coreHex);
      }

      this.burnerRig.outerFlameUniforms.uEmissionMix.value = this.flameEmissionMix;
      this.burnerRig.innerConeUniforms.uEmissionMix.value = this.flameEmissionMix * 0.92;

      if (this.burnerMode === 'blue') {
        _baseColorScratch.setHex(0x38bdf8);
        this.burnerRig.outerFlameUniforms.uBaseColor.value.copy(_baseColorScratch);
        this.burnerRig.outerFlameUniforms.uOpacity.value = 0.78;
        this.burnerRig.innerConeUniforms.uBaseColor.value.setHex(0xe0f2fe);
        this.burnerRig.outerFlame.scale.set(
          0.98 + this.flameEmissionMix * 0.22,
          (0.95 + this.flameEmissionMix * 0.28) * flicker,
          0.98 + this.flameEmissionMix * 0.22,
        );
        this.burnerRig.innerCone.scale.set(0.56, 0.54 * flicker, 0.56);
      } else {
        _baseColorScratch.setHex(0xf59e0b);
        this.burnerRig.outerFlameUniforms.uBaseColor.value.copy(_baseColorScratch);
        this.burnerRig.outerFlameUniforms.uOpacity.value = 0.86;
        this.burnerRig.innerConeUniforms.uBaseColor.value.setHex(0xfef08a);
        this.burnerRig.outerFlame.scale.set(1.15, 1.18 * flicker, 1.15);
        this.burnerRig.innerCone.scale.set(0.62, 0.45 * flicker, 0.62);
      }

      // Blend point light color seamlessly into the cation's atomic emission spectrum!
      _emissionColorScratch.copy(this.burnerRig.outerFlameUniforms.uEmissionColor.value);
      this.burnerRig.flameLight.color
        .copy(_baseColorScratch)
        .lerp(_emissionColorScratch, this.flameEmissionMix);
      this.burnerRig.flameLight.intensity =
        (this.burnerMode === 'blue' ? 2.2 : 2.6) *
        (1 + this.flameEmissionMix * 0.55) *
        flicker;
    }

    const now = performance.now();
    if (now - this.lastSnapshotPush > 110) {
      this.pushSnapshot(false);
    }
  }

  private pushSnapshot(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastSnapshotPush < 90) return;
    this.lastSnapshotPush = now;

    let heldItemLabel: string | null = null;
    let pouringLabel: string | null = null;

    if (this.heldItem) {
      if (this.heldItem.kind === 'bottle') {
        heldItemLabel = `${REAGENTS[this.heldItem.reagentId].shortLabel} Bottle`;
      } else if (this.heldItem.kind === 'tube') {
        heldItemLabel = `Tube ${this.heldItem.tubeId + 1}`;
      } else if (this.heldItem.kind === 'wash_bottle') {
        heldItemLabel = 'Distilled Water Wash Bottle';
      } else if (this.heldItem.kind === 'spatula') {
        const sId = this.spatulaRig.carriedSaltId;
        heldItemLabel = sId
          ? `Spatula (${this.workspaceMode === 'salt_exam' ? 'Unknown Salt #A' : SALTS[sId].shortLabel})`
          : 'Empty Spatula';
      } else if (this.heldItem.kind === 'platinum_wire') {
        const parts: string[] = [];
        if (this.platinumWireRig.dippedInConcHcl) parts.push('HCl');
        if (this.platinumWireRig.coatedSaltId) {
          parts.push(
            this.workspaceMode === 'salt_exam'
              ? 'Unknown #A'
              : SALTS[this.platinumWireRig.coatedSaltId].shortLabel,
          );
        }
        heldItemLabel = `Platinum Wire (${parts.length ? parts.join('+') : 'Clean'})`;
      } else if (this.heldItem.kind === 'pipette') {
        heldItemLabel = this.titrationState.pipetteLoadedReagent
          ? `20.0 mL Pipette (${TITRATION_PRACTICALS[this.titrationState.pipetteLoadedReagent].shortTitle})`
          : '20.0 mL Volumetric Pipette (Empty)';
      } else if (this.heldItem.kind === 'conical_flask') {
        heldItemLabel = `Conical Flask (${this.titrationState.flaskTempC.toFixed(0)}°C)`;
      } else if (this.heldItem.kind === 'stopcock') {
        heldItemLabel = `Stopcock Valve (${this.titrationState.stopcockAngleDeg}°)`;
      } else {
        heldItemLabel = this.dropperRig.loadedReagentId
          ? `Dropper (${REAGENTS[this.dropperRig.loadedReagentId].shortLabel})`
          : 'Empty Dropper';
      }

      if (this.isActivelyPouring && this.pourReadyTubeId !== null) {
        pouringLabel = `Pouring ${heldItemLabel} → Tube ${this.pourReadyTubeId + 1}`;
      } else if (this.pourReadyFlask && this.workspaceMode === 'titration') {
        pouringLabel = `Release to add ${heldItemLabel} into Conical Flask`;
      } else if (this.heatingFlask && this.workspaceMode === 'titration') {
        pouringLabel =
          this.burnerMode === 'off'
            ? 'Ignite Bunsen Burner (Blue Flame) to heat Conical Flask'
            : `Heating Conical Flask · ${this.titrationState.flaskTempC.toFixed(0)}°C (Target 60–70°C for Oxalic Acid)`;
      } else if (this.heldItem.kind === 'spatula' && this.spatulaRig.carriedSaltId) {
        if (this.pourReadyTubeId !== null) {
          pouringLabel = `Release to drop salt into Tube ${this.pourReadyTubeId + 1}`;
        } else if (this.pourReadyWatchGlass) {
          pouringLabel = 'Release to place salt onto Watch Glass';
        }
      } else if (this.heldItem.kind === 'platinum_wire' && this.wireInFlame) {
        pouringLabel =
          this.burnerMode === 'off'
            ? 'Ignite Bunsen Burner (Blue Flame) to run Flame Test'
            : this.activeFlameTest?.emission
              ? `${this.activeFlameTest.emission.flameName} (${this.activeFlameTest.emission.wavelengthNm} nm)`
              : 'Testing Platinum Wire in Bunsen Flame';
      }
    }

    this.callbacks.onSnapshot({
      workspaceMode: this.workspaceMode,
      tubes: this.tubesState.map((t) => ({ ...t })),
      selectedTubeId: this.selectedTubeId,
      burnerMode: this.burnerMode,
      heatingTubeId: this.heatingTubeId,
      pouringLabel,
      heldItemLabel,
      pourReadyTargetTubeId: this.pourReadyTubeId,
      dropperReagentId: this.dropperRig.loadedReagentId,
      hoverInfo: this.hoverInfo,
      lastAction: this.lastAction,
      spatulaSaltId: this.spatulaRig.carriedSaltId,
      watchGlassSaltId: this.watchGlassRig.saltId,
      wireDippedHcl: this.platinumWireRig.dippedInConcHcl,
      wireSaltId: this.platinumWireRig.coatedSaltId,
      wireInFlame: this.wireInFlame,
      activeFlameTest: this.activeFlameTest,
      titration: { ...this.titrationState },
      cameraPreset: this.cameraPreset,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    clearInterval(this.simIntervalId);

    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);

    this.audio.dispose();
    this.controls.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
