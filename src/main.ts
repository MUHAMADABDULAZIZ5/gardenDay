import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CROP_META, EXPERT_RULES, SYMPTOMS, getCropSellPrice } from './knowledgeBase';
import {
  getNextGuidedQuestion,
  getTrueReadingsForPlot,
  getVisualDescription,
  runExpertDiagnosis,
} from './expertSystem';
import {
  CropType,
  HarvestBag,
  MissionProgress,
  PlotState,
  QualityGrade,
  ToolSlot,
  TreatmentTool,
  WeatherType,
} from './types';
import { buildWorldBackdrop } from './worldBackdrop';
import { audio } from './audio';
import { getUnclaimedMissionRewards } from './missionSystem';
import {
  addCameraRelativeMovementInput,
  type BoxCollider,
  type CircleCollider,
  resolveFarmerPosition,
} from './movement';
import { resetPlotAfterHarvest } from './plotSystem';
import {
  type CharacterAnimation,
  type EmoteAction,
  EMOTE_ANIMATION_DURATIONS,
  getCharacterActionPose,
  type WorkAction,
  WORK_ANIMATION_DURATIONS,
} from './characterAnimation';

// --- Game State ---
interface GameState {
  day: number;
  weather: WeatherType;
  money: number;
  water: number;
  maxWater: number;
  selectedTool: ToolSlot;
  selectedSeed: CropType;
  seeds: Record<CropType, number>;
  supplies: Record<TreatmentTool, number>;
  harvestBag: HarvestBag;
  missions: MissionProgress;
  compostTakenToday: boolean;
  livestockFedToday: boolean;
  plots: PlotState[];
}

// 3x3 plot coordinates matching Blender -> Three.js Y-up (threeX = px, threeZ = -py)
const PLOT_COORDS: Array<{ x: number; z: number }> = [];
const TOOL_ACTION_LABELS: Record<ToolSlot, string> = {
  hoe: 'Cangkul tanah',
  seed: 'Tanam bibit',
  water: 'Siram tanaman',
  inspect: 'Periksa tanaman',
  shears: 'Pangkas tanaman',
  fertilizer: 'Beri pupuk',
  fungicide: 'Semprot fungisida',
  insecticide: 'Semprot insektisida',
};
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 3; col++) {
    const px = 0.65 + (col - 1) * 0.78;
    const py = 0.25 + (1 - row) * 0.78;
    PLOT_COORDS.push({ x: px, z: -py });
  }
}

const state: GameState = {
  day: 1,
  weather: 'cerah',
  money: 250,
  water: 10,
  maxWater: 10,
  selectedTool: 'inspect',
  selectedSeed: 'chili',
  seeds: { chili: 3, tomato: 3, strawberry: 3 },
  supplies: { shears: 99, fungicide: 3, insecticide: 3, fertilizer: 3 },
  harvestBag: {
    chili: { A: 0, B: 0, C: 0 },
    tomato: { A: 0, B: 0, C: 0 },
    strawberry: { A: 0, B: 0, C: 0 },
  },
  missions: {
    inspectedWithTool: false,
    diagnosedCount: 0,
    curedCount: 0,
    soldCount: 0,
    plantedCount: 0,
    daysCompleted: 0,
    rewardClaimed: {},
    daily: {
      plantedCount: 0,
      inspectedCount: 0,
      soldCount: 0,
      rewardClaimed: {},
    },
    completionSummaryDismissed: false,
  },
  compostTakenToday: false,
  livestockFedToday: false,
  plots: [
    {
      id: 0,
      ...PLOT_COORDS[0],
      tilled: true,
      watered: true,
      crop: 'tomato',
      stage: 2,
      daysGrown: 3,
      disease: 'healthy',
      nitrogenLevel: 78,
      humidity: 58,
      qualityGrade: 'A',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 1,
      ...PLOT_COORDS[1],
      tilled: true,
      watered: true,
      crop: 'tomato',
      stage: 2,
      daysGrown: 2,
      disease: 'early_blight',
      nitrogenLevel: 65,
      humidity: 82,
      qualityGrade: 'B',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 2,
      ...PLOT_COORDS[2],
      tilled: false,
      watered: false,
      crop: null,
      stage: 0,
      daysGrown: 0,
      disease: 'healthy',
      nitrogenLevel: 72,
      humidity: 45,
      qualityGrade: 'A',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 3,
      ...PLOT_COORDS[3],
      tilled: true,
      watered: true,
      crop: 'chili',
      stage: 2,
      daysGrown: 3,
      disease: 'healthy',
      nitrogenLevel: 75,
      humidity: 55,
      qualityGrade: 'A',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 4,
      ...PLOT_COORDS[4],
      tilled: true,
      watered: true,
      crop: 'chili',
      stage: 1,
      daysGrown: 2,
      disease: 'thrips',
      nitrogenLevel: 68,
      humidity: 52,
      qualityGrade: 'B',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 5,
      ...PLOT_COORDS[5],
      tilled: true,
      watered: true,
      crop: 'chili',
      stage: 1,
      daysGrown: 2,
      disease: 'nitrogen_def',
      nitrogenLevel: 24,
      humidity: 55,
      qualityGrade: 'B',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 6,
      ...PLOT_COORDS[6],
      tilled: true,
      watered: true,
      crop: 'strawberry',
      stage: 2,
      daysGrown: 3,
      disease: 'healthy',
      nitrogenLevel: 74,
      humidity: 60,
      qualityGrade: 'A',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 7,
      ...PLOT_COORDS[7],
      tilled: true,
      watered: false,
      crop: 'chili',
      stage: 0,
      daysGrown: 0,
      disease: 'healthy',
      nitrogenLevel: 75,
      humidity: 48,
      qualityGrade: 'A',
      loupeChecked: false,
      soilChecked: false,
    },
    {
      id: 8,
      ...PLOT_COORDS[8],
      tilled: true,
      watered: true,
      crop: 'strawberry',
      stage: 2,
      daysGrown: 2,
      disease: 'powdery_mildew',
      nitrogenLevel: 70,
      humidity: 86,
      qualityGrade: 'B',
      loupeChecked: false,
      soilChecked: false,
    },
  ],
};

function resetDailyMissionProgress(): void {
  state.missions.daily = {
    plantedCount: 0,
    inspectedCount: 0,
    soldCount: 0,
    rewardClaimed: {},
  };
}

const SAVE_KEY = 'kebun-pakar-3d-save-v1';

function saveState(): void {
  try {
    const saveData = {
      day: state.day,
      weather: state.weather,
      money: state.money,
      water: state.water,
      maxWater: state.maxWater,
      seeds: state.seeds,
      supplies: state.supplies,
      harvestBag: state.harvestBag,
      missions: state.missions,
      compostTakenToday: state.compostTakenToday,
      livestockFedToday: state.livestockFedToday,
      plots: state.plots,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  } catch (error) {
    console.warn('Progress game tidak dapat disimpan:', error);
  }
}

function loadState(): void {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<GameState>;

    if (typeof saved.day === 'number') state.day = saved.day;
    if (saved.weather) state.weather = saved.weather;
    if (typeof saved.money === 'number') state.money = saved.money;
    if (typeof saved.water === 'number') state.water = saved.water;
    if (typeof saved.maxWater === 'number') state.maxWater = saved.maxWater;
    if (saved.seeds) state.seeds = { ...state.seeds, ...saved.seeds };
    if (saved.supplies) state.supplies = { ...state.supplies, ...saved.supplies };
    if (saved.harvestBag) state.harvestBag = saved.harvestBag;
    if (saved.missions) state.missions = {
      ...state.missions,
      ...saved.missions,
      rewardClaimed: {
        ...state.missions.rewardClaimed,
        ...saved.missions.rewardClaimed,
      },
      daily: {
        ...state.missions.daily,
        ...saved.missions.daily,
        rewardClaimed: {
          ...state.missions.daily.rewardClaimed,
          ...saved.missions.daily?.rewardClaimed,
        },
      },
    };
    if (typeof saved.compostTakenToday === 'boolean') {
      state.compostTakenToday = saved.compostTakenToday;
    }
    if (typeof saved.livestockFedToday === 'boolean') {
      state.livestockFedToday = saved.livestockFedToday;
    }
    if (Array.isArray(saved.plots) && saved.plots.length === state.plots.length) {
      state.plots = saved.plots.map((plot, index) => ({
        ...state.plots[index],
        ...plot,
        id: index,
        x: PLOT_COORDS[index].x,
        z: PLOT_COORDS[index].z,
      }));
    }
  } catch (error) {
    console.warn('Progress game tidak dapat dimuat. Memakai kondisi awal:', error);
  }
}

loadState();

// Landmarks in Three.js coordinates
const LANDMARKS = {
  house: new THREE.Vector3(-2.48, 0, -2.05),
  well: new THREE.Vector3(-0.18, 0, -2.55),
  shipping: new THREE.Vector3(-1.18, 0, -2.25),
  compost: new THREE.Vector3(-2.15, 0, -0.35),
  livestock: new THREE.Vector3(2.85, 0, -0.25),
};

// --- Three.js Setup ---
const isMobilePerformanceMode = window.matchMedia(
  '(pointer: coarse) and (max-width: 1100px)'
).matches;
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(
  Math.min(window.devicePixelRatio, isMobilePerformanceMode ? 1.5 : 2)
);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc6e2f5, 18, 52);

const backdrop = buildWorldBackdrop(scene);

const camera = new THREE.PerspectiveCamera(
  44,
  window.innerWidth / window.innerHeight,
  0.1,
  120
);
camera.position.set(-2.35, 3.85, 5.15);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = isMobilePerformanceMode ? 0.06 : 0.08;
controls.rotateSpeed = isMobilePerformanceMode ? 0.8 : 1;
controls.touches.ONE = THREE.TOUCH.ROTATE;
controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
controls.maxPolarAngle = Math.PI * 0.43;
controls.minPolarAngle = Math.PI * 0.16;
controls.minDistance = 3.0;
controls.maxDistance = 12.5;
controls.target.set(-0.65, 0.75, 0.45);
const cameraResetOffset = camera.position.clone().sub(controls.target);
const cameraResetTarget = new THREE.Vector3();
const cameraResetPosition = new THREE.Vector3();
let isCameraResetting = false;

function resetCameraView(): void {
  isCameraResetting = true;
  controls.enableDamping = false;
}

function cancelCameraReset(): void {
  if (!isCameraResetting) return;
  isCameraResetting = false;
  controls.enableDamping = true;
}

canvas.addEventListener('pointerdown', cancelCameraReset);
controls.mouseButtons = {
  LEFT: null as unknown as THREE.MOUSE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.ROTATE,
};

// Lighting
const hemiLight = new THREE.HemisphereLight(0xe6f3ff, 0x4b703d, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d2, 1.85);
sunLight.position.set(6.5, 9.5, 5.5);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(
  isMobilePerformanceMode ? 1024 : 2048,
  isMobilePerformanceMode ? 1024 : 2048
);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 30;
sunLight.shadow.camera.left = -8;
sunLight.shadow.camera.right = 8;
sunLight.shadow.camera.top = 8;
sunLight.shadow.camera.bottom = -8;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Rain particles
const rainCount = 450;
const rainGeo = new THREE.BufferGeometry();
const rainPositions = new Float32Array(rainCount * 3);
for (let i = 0; i < rainCount; i++) {
  rainPositions[i * 3] = (Math.random() - 0.5) * 16;
  rainPositions[i * 3 + 1] = Math.random() * 6 + 0.5;
  rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
const rainPoints = new THREE.Points(
  rainGeo,
  new THREE.PointsMaterial({ color: 0xbde0fe, size: 0.075, transparent: true, opacity: 0.75 })
);
rainPoints.visible = false;
scene.add(rainPoints);

// --- Asset Loading & Rig References ---
const loader = new GLTFLoader();
const modelTemplates = new Map<string, THREE.Object3D>();
let farmerObj: THREE.Object3D | null = null;
let farmerBaseY = 0.02;
let cowObj: THREE.Object3D | null = null;
let cowHead: THREE.Object3D | null = null;
let cowTail: THREE.Object3D | null = null;
let chicken1Obj: THREE.Object3D | null = null;
let chicken2Obj: THREE.Object3D | null = null;
let activeCharacterAnimation: CharacterAnimation | null = null;
let emoteHidHeldItem = false;
let workAnimationHeldItemOverride = false;
let targetActionYaw: number | null = null;

const movementColliders: BoxCollider[] = [];
const farmerCollisionRadius = 0.21;
const FARMER_WORLD_BOUNDS = {
  minX: -3.65,
  maxX: 4.32,
  minZ: -3.4,
  maxZ: 2.42,
};

interface FarmerRig {
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  armL: THREE.Object3D | null;
  armR: THREE.Object3D | null;
  legL: THREE.Object3D | null;
  legR: THREE.Object3D | null;
  torsoBaseY: number;
  headBaseRotationZ: number;
}

const rig: FarmerRig = {
  torso: null,
  head: null,
  armL: null,
  armR: null,
  legL: null,
  legR: null,
  torsoBaseY: 0.54,
  headBaseRotationZ: 0,
};

let heldItem: THREE.Group | null = null;

function makeHeldItem(tool: ToolSlot): THREE.Group | null {
  if (tool === 'inspect') return null;

  const group = new THREE.Group();
  const assetByTool: Partial<Record<ToolSlot, string>> = {
    hoe: 'held_hoe',
    seed: 'held_bag',
    water: 'held_watering_can',
    shears: 'held_shears',
    fertilizer: 'held_bag',
    fungicide: 'held_sprayer',
    insecticide: 'held_sprayer',
  };
  const assetKey = assetByTool[tool];
  const template = assetKey ? modelTemplates.get(assetKey) : undefined;
  if (template) {
    const model = template.clone(true);
    if (tool === 'insecticide') {
      model.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const tint = (material: THREE.Material): THREE.Material => {
          const copy = material.clone();
          if ('color' in copy && copy.color instanceof THREE.Color) {
            copy.color.lerp(new THREE.Color(0xe05a47), 0.48);
          }
          return copy;
        };
        child.material = Array.isArray(child.material)
          ? child.material.map(tint)
          : tint(child.material);
      });
    }
    if (tool === 'hoe') {
      model.rotation.x = Math.PI * 0.44;
      model.position.set(0, 0, -0.09);
      group.rotation.set(0.55, 0, -0.08);
    } else if (tool === 'water') {
      model.rotation.y = -Math.PI / 2;
      model.scale.setScalar(0.84);
      model.position.set(0, -0.17, 0.02);
      group.rotation.set(0.65, 0, -0.05);
    } else if (tool === 'shears') {
      model.rotation.y = Math.PI;
      model.scale.setScalar(0.72);
      model.position.set(0, 0, 0.08);
      group.rotation.set(0.62, 0, 0.05);
    } else if (tool === 'fungicide' || tool === 'insecticide') {
      model.rotation.y = -Math.PI / 2;
      model.scale.setScalar(0.86);
      model.position.set(0, -0.17, 0.05);
      group.rotation.set(0.62, 0, -0.05);
    } else {
      model.scale.setScalar(0.76);
      model.position.set(-0.02, -0.19, 0.02);
      group.rotation.set(0.58, 0, -0.08);
    }
    group.add(model);
    group.position.set(-0.105, -0.415, 0.07);
    return group;
  }

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7b4a26, roughness: 0.82 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xb8c2cc, roughness: 0.38, metalness: 0.25 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x318fd2, roughness: 0.5 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x4a9b52, roughness: 0.72 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe05a47, roughness: 0.58 });
  const tanMat = new THREE.MeshStandardMaterial({ color: 0xcaa66d, roughness: 0.85 });

  if (tool === 'hoe') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.48, 8), woodMat);
    handle.rotation.z = -0.12;
    handle.position.y = -0.2;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.035, 0.055), metalMat);
    head.position.set(-0.06, -0.43, 0);
    group.add(handle, head);
  } else if (tool === 'seed') {
    const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), tanMat);
    pouch.scale.set(0.85, 1.15, 0.62);
    pouch.position.y = -0.08;
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 10), greenMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = 0.045;
    group.add(pouch, tie);
  } else if (tool === 'water') {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.19, 12), blueMat);
    can.position.y = -0.12;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 14, Math.PI), metalMat);
    handle.position.y = -0.03;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.16, 8), blueMat);
    spout.position.set(0.11, -0.07, 0);
    spout.rotation.z = -Math.PI / 2.8;
    group.add(can, handle, spout);
  } else if (tool === 'shears') {
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.012), metalMat);
    bladeA.position.set(-0.035, -0.11, 0);
    bladeA.rotation.z = 0.35;
    const bladeB = bladeA.clone();
    bladeB.position.x = 0.035;
    bladeB.rotation.z = -0.35;
    group.add(bladeA, bladeB);
  } else {
    const bottleMat = tool === 'fertilizer'
      ? tanMat
      : tool === 'fungicide'
        ? greenMat
        : redMat;
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.065, 0.19, 10),
      bottleMat
    );
    bottle.position.y = -0.12;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 8), bottleMat);
    neck.position.y = 0.02;
    group.add(bottle, neck);
  }

  group.scale.setScalar(0.75);
  group.position.set(0.02, -0.28, 0);
  group.rotation.z = tool === 'hoe' ? -0.2 : 0.08;
  return group;
}

function syncHeldItem(tool: ToolSlot): void {
  if (heldItem && heldItem.parent) heldItem.removeFromParent();
  heldItem = makeHeldItem(tool);
  if (heldItem && rig.armR) rig.armR.add(heldItem);
}

interface PlotVisual {
  group: THREE.Group;
  soilMeshGroup: THREE.Object3D | null;
  untilledSoilMesh: THREE.Mesh;
  cropGroup: THREE.Group;
  markerMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
}

const plotVisuals: PlotVisual[] = [];

// Highlight ring on active/nearest plot
const ringMesh = new THREE.Mesh(
  new THREE.RingGeometry(0.35, 0.41, 32),
  new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  })
);
ringMesh.rotation.x = -Math.PI / 2;
ringMesh.position.y = 0.03;
ringMesh.visible = false;
scene.add(ringMesh);

// Burst particles
const burstParticles: Array<{
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}> = [];
const burstGeo = new THREE.SphereGeometry(0.035, 8, 6);

function spawnBurst(x: number, y: number, z: number, color: number): void {
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    scene.add(m);
    burstParticles.push({
      mesh: m,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 1.8,
        Math.random() * 2.2 + 0.8,
        (Math.random() - 0.5) * 1.8
      ),
      life: 0.75,
    });
  }
}

function enableShadows(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function loadGlb(path: string): Promise<THREE.Object3D> {
  return new Promise((resolve, reject) => {
    loader.load(
      path,
      (gltf) => {
        enableShadows(gltf.scene);
        resolve(gltf.scene);
      },
      undefined,
      reject
    );
  });
}

function buildMovementColliders(environment: THREE.Object3D): void {
  movementColliders.length = 0;
  const colliderNames = [
    'Env_House_Walls',
    'Env_House_Foundation',
    'Env_House_Porch',
    'Env_House_Step',
    'Env_House_FlowerBox',
    'Env_Barn_Walls',
    'Env_Barn_DoorTrim',
    'Env_Well',
    'Env_CompostBox',
    'Env_ShippingBin',
    'Env_Trough_Box',
    'Env_ToolCrate',
    'Env_Tree_01_Trunk',
    'Env_Tree_02_Trunk',
    'Env_Tree_03_Trunk',
    'Env_Bush_1',
    'Env_Bush_2',
    'Env_Bush_3',
    'Env_HayBale_1',
    'Env_HayBale_2',
    'Env_SignPostStick',
    'Env_SignBoard',
    'Tool_FertilizerBag',
    'Tool_Hoe',
    'Tool_WateringCan',
    'Env_GardenPost_1',
    'Env_GardenPost_2',
    'Env_GardenPost_3',
    'Env_GardenRail_Hi_1',
    'Env_GardenRail_Hi_2',
    'Env_GardenRail_Lo_1',
    'Env_GardenRail_Lo_2',
    ...Array.from({ length: 9 }, (_, index) => `Env_Pen_Post_${index + 1}`),
    ...Array.from({ length: 7 }, (_, index) => `Env_Pen_Rail_Hi_${index + 1}`),
    ...Array.from({ length: 7 }, (_, index) => `Env_Pen_Rail_Lo_${index + 1}`),
  ];

  environment.updateWorldMatrix(true, true);
  for (const name of colliderNames) {
    const object = environment.getObjectByName(name);
    if (!object) continue;
    const bounds = new THREE.Box3().setFromObject(object);
    if (!bounds.isEmpty()) {
      movementColliders.push({
        minX: bounds.min.x,
        maxX: bounds.max.x,
        minZ: bounds.min.z,
        maxZ: bounds.max.z,
      });
    }
  }
}

function getFarmerDynamicCircles(): CircleCollider[] {
  const circles: CircleCollider[] = [];
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    circles.push({
      x: plot.x,
      z: plot.z,
      radius: plot.stage === 2 ? 0.16 : 0.11,
    });
  }

  if (cowObj) {
    circles.push(
      { x: cowObj.position.x, z: cowObj.position.z - 0.12, radius: 0.26 },
      { x: cowObj.position.x, z: cowObj.position.z + 0.22, radius: 0.23 }
    );
  }
  if (chicken1Obj) {
    circles.push({ x: chicken1Obj.position.x, z: chicken1Obj.position.z, radius: 0.14 });
  }
  if (chicken2Obj) {
    circles.push({ x: chicken2Obj.position.x, z: chicken2Obj.position.z, radius: 0.14 });
  }

  return circles;
}

function applyFarmerCollisionResolution(): void {
  if (!farmerObj) return;
  const resolved = resolveFarmerPosition(
    farmerObj.position.x,
    farmerObj.position.z,
    farmerCollisionRadius,
    movementColliders,
    getFarmerDynamicCircles(),
    FARMER_WORLD_BOUNDS
  );
  farmerObj.position.x = resolved.x;
  farmerObj.position.z = resolved.z;
}

function getPlantModelKey(plot: PlotState): string | null {
  if (!plot.crop) return null;
  if (plot.stage === 0) return 'seedling';
  if (plot.crop === 'tomato') {
    return plot.disease === 'early_blight' ? 'tomato_blight' : 'tomato_healthy';
  }
  if (plot.crop === 'chili') {
    if (plot.disease === 'thrips') return 'chili_curly';
    if (plot.disease === 'nitrogen_def') return 'chili_yellow';
    return 'chili_healthy';
  }
  if (plot.crop === 'strawberry') {
    return plot.disease === 'powdery_mildew'
      ? 'strawberry_mildew'
      : 'strawberry_healthy';
  }
  return null;
}

function syncPlotVisual(plot: PlotState): void {
  const vis = plotVisuals[plot.id];
  if (!vis) return;

  vis.untilledSoilMesh.visible = !plot.tilled;
  (vis.untilledSoilMesh.material as THREE.MeshStandardMaterial).color.setHex(
    plot.watered ? 0x554331 : 0x94734f
  );

  if (vis.soilMeshGroup) {
    vis.soilMeshGroup.visible = plot.tilled;
    vis.soilMeshGroup.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material.color.setHex(plot.watered ? 0x2d1b0e : 0x70482b);
        child.material.roughness = plot.watered ? 0.62 : 0.94;
      }
    });
  }

  while (vis.cropGroup.children.length > 0) {
    vis.cropGroup.remove(vis.cropGroup.children[0]);
  }
  const key = getPlantModelKey(plot);
  if (key && modelTemplates.has(key)) {
    const clone = modelTemplates.get(key)!.clone(true);
    const scale = plot.stage === 0 ? 1.25 : plot.stage === 1 ? 0.85 : 1.05;
    clone.scale.setScalar(scale);
    clone.position.y = 0.05;
    vis.cropGroup.add(clone);
  }

  if (plot.crop && plot.disease !== 'healthy') {
    vis.markerMesh.visible = true;
    (vis.markerMesh.material as THREE.MeshBasicMaterial).color.setHex(0xf97316);
  } else if (plot.crop && plot.stage === 2 && plot.disease === 'healthy') {
    vis.markerMesh.visible = true;
    (vis.markerMesh.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
  } else {
    vis.markerMesh.visible = false;
  }
}

async function initAssets(): Promise<void> {
  const assetFiles: Array<[string, string]> = [
    ['env', '/models/farm_environment.glb'],
    ['farmer', '/models/farmer.glb'],
    ['soil', '/models/soil_plot.glb'],
    ['seedling', '/models/seedling.glb'],
    ['tomato_healthy', '/models/tomato_healthy.glb'],
    ['tomato_blight', '/models/tomato_blight.glb'],
    ['chili_healthy', '/models/chili_healthy.glb'],
    ['chili_curly', '/models/chili_curly.glb'],
    ['chili_yellow', '/models/chili_yellow.glb'],
    ['strawberry_healthy', '/models/strawberry_healthy.glb'],
    ['strawberry_mildew', '/models/strawberry_mildew.glb'],
    ['held_hoe', '/models/held_hoe.glb'],
    ['held_watering_can', '/models/held_watering_can.glb'],
    ['held_bag', '/models/held_bag.glb'],
    ['held_sprayer', '/models/held_sprayer.glb'],
    ['held_shears', '/models/held_shears.glb'],
  ];

  const loaded = await Promise.all(
    assetFiles.map(async ([k, url]): Promise<[string, THREE.Object3D] | null> => {
      try {
        return [k, await loadGlb(url)] as const;
      } catch (error) {
        console.error(`Gagal memuat aset ${url}:`, error);
        return null;
      }
    })
  );
  let failedAssetCount = 0;
  for (const result of loaded) {
    if (!result) {
      failedAssetCount++;
      continue;
    }
    const [k, obj] = result;
    modelTemplates.set(k, obj);
  }
  if (failedAssetCount > 0) {
    showToast(
      `${failedAssetCount} aset 3D gagal dimuat. Sebagian tampilan mungkin tidak tersedia.`,
      'warn'
    );
  }

  const envScene = modelTemplates.get('env');
  const farmerTemplate = modelTemplates.get('farmer');
  const soilTemplate = modelTemplates.get('soil');
  if (!envScene || !farmerTemplate || !soilTemplate) {
    throw new Error(
      'Aset inti (lingkungan, petani, atau tanah) gagal dimuat.'
    );
  }
  // Hide the floating earth slab edge so the lawn blends seamlessly into the rolling valley!
  const earthBase = envScene.getObjectByName('Env_EarthBase');
  if (earthBase) earthBase.visible = false;

  scene.add(envScene);
  buildMovementColliders(envScene);
  cowObj = envScene.getObjectByName('Animal_Cow_01') ?? null;
  cowHead = envScene.getObjectByName('Cow_Head') ?? null;
  cowTail = envScene.getObjectByName('Cow_Tail') ?? null;
  chicken1Obj = envScene.getObjectByName('Animal_Chicken_01') ?? null;
  chicken2Obj = envScene.getObjectByName('Animal_Chicken_02') ?? null;

  // Add Farmer & bind articulated pivots
  farmerObj = farmerTemplate;
  farmerObj.position.set(-1.15, farmerBaseY, 1.12);
  farmerObj.rotation.y = 0.35;
  scene.add(farmerObj);

  rig.torso = farmerObj.getObjectByName('Pivot_Torso') ?? null;
  rig.head = farmerObj.getObjectByName('Pivot_Head') ?? null;
  rig.armL = farmerObj.getObjectByName('Pivot_Arm_L') ?? null;
  rig.armR = farmerObj.getObjectByName('Pivot_Arm_R') ?? null;
  rig.legL = farmerObj.getObjectByName('Pivot_Leg_L') ?? null;
  rig.legR = farmerObj.getObjectByName('Pivot_Leg_R') ?? null;
  if (rig.torso) rig.torsoBaseY = rig.torso.position.y;
  if (rig.head) rig.headBaseRotationZ = rig.head.rotation.z;
  syncHeldItem(state.selectedTool);

  // Create 9 Plot Visuals
  const markerGeo = new THREE.OctahedronGeometry(0.065, 0);
  const hitGeo = new THREE.BoxGeometry(0.68, 0.5, 0.68);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (const plot of state.plots) {
    const group = new THREE.Group();
    group.position.set(plot.x, 0, plot.z);

    const untilledShape = new THREE.Shape();
    untilledShape.moveTo(-0.3, -0.22);
    untilledShape.lineTo(-0.27, -0.28);
    untilledShape.quadraticCurveTo(0, -0.3, 0.29, -0.25);
    untilledShape.lineTo(0.31, -0.18);
    untilledShape.lineTo(0.29, 0.22);
    untilledShape.quadraticCurveTo(0.02, 0.29, -0.28, 0.24);
    untilledShape.quadraticCurveTo(-0.32, 0.02, -0.3, -0.22);
    const untilledSoilMesh = new THREE.Mesh(
      new THREE.ShapeGeometry(untilledShape),
      new THREE.MeshStandardMaterial({
        color: 0x94734f,
        roughness: 0.98,
        side: THREE.DoubleSide,
      })
    );
    untilledSoilMesh.rotation.x = -Math.PI / 2;
    untilledSoilMesh.position.y = 0.025;
    group.add(untilledSoilMesh);

    const soilClone = soilTemplate.clone(true);
    soilClone.traverse((ch) => {
      if (ch instanceof THREE.Mesh && ch.material) {
        ch.material = (ch.material as THREE.Material).clone();
      }
    });
    soilClone.scale.set(1, 1.5, 1);
    group.add(soilClone);

    const cropGroup = new THREE.Group();
    group.add(cropGroup);

    const markerMesh = new THREE.Mesh(
      markerGeo,
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    markerMesh.position.y = 0.85;
    markerMesh.visible = false;
    group.add(markerMesh);

    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = 0.25;
    hitMesh.userData.plotId = plot.id;
    group.add(hitMesh);

    scene.add(group);
    plotVisuals.push({
      group,
      soilMeshGroup: soilClone,
      untilledSoilMesh,
      cropGroup,
      markerMesh,
      hitMesh,
    });
    syncPlotVisual(plot);
  }

  showToast('Selamat datang di Kebun Pakar 3D! Dekati tanaman bertanda oranye lalu tekan E untuk diagnosa.', 'info');
}

// --- UI Helpers ---
const $ = <T extends HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

function showToast(msg: string, tone: 'info' | 'warn' | 'error' = 'info'): void {
  const container = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${tone === 'warn' ? 'warn' : tone === 'error' ? 'error' : ''}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function getCropBagTotal(crop: CropType): number {
  const g = state.harvestBag[crop];
  return g.A + g.B + g.C;
}

function getAllHarvestTotal(): number {
  return (
    getCropBagTotal('chili') +
    getCropBagTotal('tomato') +
    getCropBagTotal('strawberry')
  );
}

function getAllHarvestValue(): number {
  let total = 0;
  for (const crop of ['chili', 'tomato', 'strawberry'] as CropType[]) {
    for (const grade of ['A', 'B', 'C'] as QualityGrade[]) {
      total += state.harvestBag[crop][grade] * getCropSellPrice(crop, grade);
    }
  }
  return total;
}

function checkMissionRewards(): void {
  const defs = [
    {
      id: 'm1',
      label: 'Uji tanaman sakit pakai Lup / Soil Tester',
      done: state.missions.inspectedWithTool,
      progress: state.missions.inspectedWithTool ? '1/1' : '0/1',
      reward: 35,
    },
    {
      id: 'm2',
      label: 'Diagnosa Sistem Pakar hingga CF ≥ 70%',
      done: state.missions.diagnosedCount >= 1,
      progress: `${Math.min(1, state.missions.diagnosedCount)}/1`,
      reward: 45,
    },
    {
      id: 'm3',
      label: 'Obati 3 tanaman sakit sesuai rekomendasi',
      done: state.missions.curedCount >= 3,
      progress: `${Math.min(3, state.missions.curedCount)}/3`,
      reward: 80,
    },
    {
      id: 'm4',
      label: 'Panen & jual minimal 2 hasil tanaman',
      done: state.missions.soldCount >= 2,
      progress: `${Math.min(2, state.missions.soldCount)}/2`,
      reward: 65,
    },
    {
      id: 'm5',
      label: 'Lewati pergantian hari (Tidur ke Hari 2+)',
      done: state.missions.daysCompleted >= 1,
      progress: `${Math.min(1, state.missions.daysCompleted)}/1`,
      reward: 50,
    },
  ];

  const mainClaims = getUnclaimedMissionRewards(state.missions.rewardClaimed, defs);
  for (const mission of mainClaims.missions) {
    state.missions.rewardClaimed[mission.id] = true;
    showToast(`🎉 Misi Selesai: "${mission.label}" (+${mission.reward} G)!`, 'info');
  }
  state.money += mainClaims.total;

  const completed = defs.filter((d) => d.done).length;
  $('mission-progress-pill').textContent = `${completed}/${defs.length}`;
  $('mission-list').innerHTML = defs
    .map(
      (m) => `
      <li class="mission-item ${m.done ? 'done' : ''}">
        <span>${m.done ? '✅' : '⬜'} ${m.label} (${m.progress})</span>
        <span class="mission-reward">+${m.reward}G</span>
      </li>
    `
    )
    .join('');

  const allMainMissionsComplete = completed === defs.length;
  if (allMainMissionsComplete && !state.missions.rewardClaimed.completion) {
    state.missions.rewardClaimed.completion = true;
    state.money += 150;
    resetDailyMissionProgress();
    showToast('🏆 Semua misi utama selesai! Bonus tamat +150 G.', 'info');
  }

  const dailySection = $('daily-mission-section');
  if (allMainMissionsComplete) {
    dailySection.classList.remove('hidden');
    const dailyDefs = [
      {
        id: 'plant',
        label: 'Tanam 1 bibit',
        done: state.missions.daily.plantedCount >= 1,
        progress: `${Math.min(1, state.missions.daily.plantedCount)}/1`,
        reward: 20,
      },
      {
        id: 'inspect',
        label: 'Periksa tanaman dengan Lup atau Soil Tester',
        done: state.missions.daily.inspectedCount >= 1,
        progress: `${Math.min(1, state.missions.daily.inspectedCount)}/1`,
        reward: 15,
      },
      {
        id: 'sell',
        label: 'Jual 1 hasil panen',
        done: state.missions.daily.soldCount >= 1,
        progress: `${Math.min(1, state.missions.daily.soldCount)}/1`,
        reward: 20,
      },
    ];
    const dailyClaims = getUnclaimedMissionRewards(
      state.missions.daily.rewardClaimed,
      dailyDefs
    );
    for (const mission of dailyClaims.missions) {
      state.missions.daily.rewardClaimed[mission.id] = true;
      showToast(`🌤️ Misi harian selesai: "${mission.label}" (+${mission.reward} G)!`, 'info');
    }
    state.money += dailyClaims.total;

    const dailyCompleted = dailyDefs.filter((mission) => mission.done).length;
    $('daily-mission-progress').textContent = `${dailyCompleted}/${dailyDefs.length}`;
    $('daily-mission-list').innerHTML = dailyDefs
      .map(
        (mission) => `
        <li class="mission-item ${mission.done ? 'done' : ''}">
          <span>${mission.done ? '✅' : '⬜'} ${mission.label} (${mission.progress})</span>
          <span class="mission-reward">+${mission.reward}G</span>
        </li>
      `
      )
      .join('');

    if (!state.missions.completionSummaryDismissed) {
      const regularReward = defs.reduce((sum, mission) => sum + mission.reward, 0);
      $('completion-reward-summary').textContent =
        `Hadiah misi ${regularReward} G + bonus tamat 150 G = ${regularReward + 150} G.`;
      $('modal-mission-complete').classList.remove('hidden');
    }
  } else {
    dailySection.classList.add('hidden');
  }

  if (mainClaims.total > 0 || state.missions.rewardClaimed.completion || allMainMissionsComplete) {
    $('hud-money').textContent = `💰 ${state.money} G`;
    $('shop-money').textContent = `${state.money} G`;
  }
}

function dismissCompletionSummary(): void {
  const modal = $('modal-mission-complete');
  if (modal.classList.contains('hidden')) return;
  modal.classList.add('hidden');
  state.missions.completionSummaryDismissed = true;
  saveState();
}

function updateHud(): void {
  const weatherLabel: Record<WeatherType, string> = {
    cerah: '☀️ Cerah',
    mendung: '⛅ Mendung',
    hujan: '🌧️ Hujan',
  };
  $('hud-day').textContent = `Hari ${state.day}`;
  $('hud-weather').textContent = weatherLabel[state.weather];
  $('hud-money').textContent = `💰 ${state.money} G`;
  $('hud-water').textContent = `${state.water}/${state.maxWater}`;
  $('hud-water-bar').style.width = `${(state.water / state.maxWater) * 100}%`;

  $('hud-fertilizer').textContent = String(state.supplies.fertilizer);
  $('hud-fungicide').textContent = String(state.supplies.fungicide);
  $('hud-insecticide').textContent = String(state.supplies.insecticide);

  const chiliTotal = getCropBagTotal('chili');
  const tomatoTotal = getCropBagTotal('tomato');
  const strawberryTotal = getCropBagTotal('strawberry');
  const totalHarvest = chiliTotal + tomatoTotal + strawberryTotal;
  const totalSeeds =
    state.seeds.chili + state.seeds.tomato + state.seeds.strawberry;
  $('hud-harvest-total').textContent = String(totalHarvest);

  $('badge-seed').textContent = String(totalSeeds);
  $('badge-water').textContent = String(state.water);
  $('badge-fungi').textContent = String(state.supplies.fungicide);
  $('badge-insek').textContent = String(state.supplies.insecticide);
  $('badge-fert').textContent = String(state.supplies.fertilizer);

  $('hud-bag-summary').textContent =
    `Bibit: 🌶️${state.seeds.chili} · 🍅${state.seeds.tomato} · 🍓${state.seeds.strawberry} | Panen: 🌶️${chiliTotal} · 🍅${tomatoTotal} · 🍓${strawberryTotal}`;

  const sickCount = state.plots.filter((p) => p.crop && p.disease !== 'healthy').length;
  const readyCount = state.plots.filter(
    (p) => p.crop && p.stage === 2 && p.disease === 'healthy'
  ).length;
  $('hud-farm-alert-text').textContent =
    `⚠️ ${sickCount} Perlu Diagnosa · ★ ${readyCount} Siap Panen`;

  $('seed-cnt-chili').textContent = String(state.seeds.chili);
  $('seed-cnt-tomato').textContent = String(state.seeds.tomato);
  $('seed-cnt-strawberry').textContent = String(state.seeds.strawberry);
  $('shop-money').textContent = `${state.money} G`;

  checkMissionRewards();
  saveState();
}

function selectTool(tool: ToolSlot): void {
  if (activeCharacterAnimation?.kind === 'emote') {
    activeCharacterAnimation = null;
    emoteHidHeldItem = false;
  }
  workAnimationHeldItemOverride = false;
  state.selectedTool = tool;
  syncHeldItem(tool);
  document.querySelectorAll<HTMLButtonElement>('#hotbar .slot').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  $('seed-selector').classList.toggle('hidden', tool !== 'seed');
}

// --- Action Animation Trigger ---
function faceTargetPosition(x: number, z: number): void {
  if (!farmerObj) return;
  const dx = x - farmerObj.position.x;
  const dz = z - farmerObj.position.z;
  if (dx * dx + dz * dz < 0.0025) return;
  targetActionYaw = Math.atan2(dx, dz);
}

function closeEmoteMenu(): void {
  $('emote-options').classList.add('hidden');
  $('btn-toggle-emotes').setAttribute('aria-expanded', 'false');
}

function triggerWorkAnimation(action: WorkAction, tool?: ToolSlot): void {
  if (emoteHidHeldItem) {
    emoteHidHeldItem = false;
    syncHeldItem(state.selectedTool);
  }
  if (workAnimationHeldItemOverride) {
    workAnimationHeldItemOverride = false;
    syncHeldItem(state.selectedTool);
  }
  const animatedTool = action === 'harvest' ? 'shears' : action === 'water' ? 'water' : null;
  if (animatedTool && state.selectedTool !== animatedTool) {
    syncHeldItem(animatedTool);
    workAnimationHeldItemOverride = true;
  }
  activeCharacterAnimation = {
    kind: 'work',
    action,
    tool,
    elapsed: 0,
    duration: WORK_ANIMATION_DURATIONS[action],
  };
}

function triggerEmoteAnimation(action: EmoteAction): void {
  if (isAnyModalOpen()) return;
  if (emoteHidHeldItem) syncHeldItem(state.selectedTool);
  workAnimationHeldItemOverride = false;
  targetActionYaw = null;
  activeCharacterAnimation = {
    kind: 'emote',
    action,
    elapsed: 0,
    duration: EMOTE_ANIMATION_DURATIONS[action],
  };
  syncHeldItem('inspect');
  emoteHidHeldItem = true;
  closeEmoteMenu();

  if (farmerObj && (action === 'cheer' || action === 'clap' || action === 'dance')) {
    spawnBurst(
      farmerObj.position.x,
      farmerObj.position.y + 1.15,
      farmerObj.position.z,
      action === 'cheer' ? 0xfacc15 : action === 'clap' ? 0xfde047 : 0xf472b6
    );
  }

  const emoteMessages: Record<EmoteAction, string> = {
    wave: 'Petani menyapa! 👋',
    cheer: 'Petani bersorak! 🎉',
    thumbs: 'Semangat kebun! 👍',
    think: 'Petani sedang berpikir 🤔',
    clap: 'Petani bertepuk tangan! 👏',
    dance: 'Petani berjoget gembira! 💃',
    bow: 'Petani memberi hormat! 🙇',
    stretch: 'Petani meregangkan badan! 🙆',
  };
  showToast(emoteMessages[action], 'info');
}

// --- Expert System Modal ---
let activeInspectPlotId: number | null = null;
const checkedSymptoms = new Set<string>();
const rejectedSymptoms = new Set<string>();
const toolDetectedSymptoms = new Map<string, string>();

function syncCheckboxesFromState(): void {
  document
    .querySelectorAll<HTMLInputElement>('#symptom-checklist input[data-sym-id]')
    .forEach((cb) => {
      const id = cb.dataset.symId!;
      cb.checked = checkedSymptoms.has(id);
      const source = cb.parentElement?.querySelector<HTMLElement>('.fact-source');
      if (source) {
        const toolName = toolDetectedSymptoms.get(id);
        source.textContent = toolName ? `Dari ${toolName}` : '';
        source.hidden = !toolName;
      }
    });
}

function renderGuidedQuestion(): void {
  if (activeInspectPlotId === null) return;
  const plot = state.plots[activeInspectPlotId];
  const nextQ = getNextGuidedQuestion(plot.crop, checkedSymptoms, rejectedSymptoms);
  const qEl = $('qa-question-text');
  const actionsEl = $('qa-actions');

  if (checkedSymptoms.size === 0 && rejectedSymptoms.size === 0) {
    delete qEl.dataset.symId;
    qEl.textContent =
      'Amati tanaman, tandai fakta yang terlihat, atau gunakan alat ukur. Pertanyaan lanjutan muncul setelah ada fakta awal.';
    actionsEl.classList.add('hidden');
    return;
  }

  if (!nextQ) {
    delete qEl.dataset.symId;
    qEl.textContent =
      'Konsultasi pertanyaan selesai. Lihat hasil diagnosa dan terapkan pengobatan yang disorot!';
    actionsEl.classList.add('hidden');
    return;
  }

  actionsEl.classList.remove('hidden');
  qEl.textContent = `[${nextQ.id}] ${nextQ.question}`;
  qEl.dataset.symId = nextQ.id;
}

function renderExpertResults(): void {
  if (activeInspectPlotId === null) return;
  const plot = state.plots[activeInspectPlotId];
  const container = $('expert-results');

  // Clear previous highlight on treatment buttons
  document.querySelectorAll<HTMLButtonElement>('.btn-treat').forEach((btn) => {
    btn.classList.remove('recommended');
  });

  if (checkedSymptoms.size === 0) {
    container.innerHTML =
      '<p class="muted">Belum ada fakta untuk dianalisis. Tandai gejala yang terlihat, cek dengan alat, atau jawab pertanyaan pakar.</p>';
    return;
  }

  const results = runExpertDiagnosis(plot.crop, checkedSymptoms);
  if (results.length === 0) {
    container.innerHTML =
      '<p class="muted">Belum ada aturan yang cocok dengan kombinasi gejala saat ini.</p>';
    return;
  }

  const top = results[0];
  const symptomLabels = new Map(SYMPTOMS.map((symptom) => [symptom.id, symptom.label]));
  if (top.certaintyPercent >= 70) {
    const recBtn = document.querySelector<HTMLButtonElement>(
      `.btn-treat[data-treat="${top.recommendedTreatment}"]`
    );
    if (recBtn) recBtn.classList.add('recommended');
    if (state.missions.diagnosedCount < 1) {
      state.missions.diagnosedCount++;
      updateHud();
    }
  }

  container.innerHTML = results
    .map((r, idx) => {
      const missingNote =
        r.missingKeySymptoms.length > 0
          ? `<br/><em>Fakta kunci yang belum dikonfirmasi: ${r.missingKeySymptoms
              .map((id) => `[${id}] ${symptomLabels.get(id) ?? id}`)
              .join('; ')}</em>`
          : '';
      const matchedLabels = r.matchedSymptoms
        .map((id) => `[${id}] ${symptomLabels.get(id) ?? id}`)
        .join('; ');
      return `
        <div class="diag-card ${idx === 0 ? 'top' : ''}">
          <div class="diag-top-row">
            <span>${idx === 0 ? '✅ ' : ''}${r.diseaseName}</span>
            <span class="cf-badge">CF ${r.certaintyPercent}%</span>
          </div>
          <div class="diag-meta">
            <strong>Aturan ${r.ruleId}:</strong> Fakta yang cocok: ${matchedLabels}<br/>
            <strong>Penjelasan:</strong> ${r.explanation}<br/>
            <strong>Rekomendasi:</strong> ${r.treatmentLabel}
            ${missingNote}
          </div>
        </div>
      `;
    })
    .join('');
}

function refreshToolReadings(plot: PlotState): void {
  const readings: string[] = [];
  const trueReadings = getTrueReadingsForPlot(plot);
  toolDetectedSymptoms.clear();
  if (plot.loupeChecked) {
    readings.push(trueReadings.loupeText);
    trueReadings.loupeAutoSymptoms.forEach((id) => {
      toolDetectedSymptoms.set(id, 'Kaca Pembesar');
      checkedSymptoms.add(id);
      rejectedSymptoms.delete(id);
    });
  }
  if (plot.soilChecked) {
    readings.push(trueReadings.soilText);
    trueReadings.soilAutoSymptoms.forEach((id) => {
      toolDetectedSymptoms.set(id, 'Soil Tester');
      checkedSymptoms.add(id);
      rejectedSymptoms.delete(id);
    });
  }
  const detectedIds = [...toolDetectedSymptoms.keys()];
  if (detectedIds.length > 0) {
    readings.push(`✅ Fakta ${detectedIds.join(', ')} dicentang otomatis dari hasil alat.`);
  }
  $('field-tool-readings').innerHTML =
    readings.length > 0
      ? readings.join('<br/>')
      : 'Klik <b>Kaca Pembesar</b> atau <b>Soil Tester</b>. Gejala yang terdeteksi akan dicentang otomatis sebagai fakta diagnosis.';
  syncCheckboxesFromState();
}

function openInspectModal(plotId: number): void {
  const plot = state.plots[plotId];
  if (!plot.crop) {
    showToast('Petak ini masih kosong. Tanam bibit dulu (Slot 2)!', 'warn');
    return;
  }
  audio.playSfx('inspect');

  activeInspectPlotId = plotId;
  checkedSymptoms.clear();
  rejectedSymptoms.clear();
  toolDetectedSymptoms.clear();

  const meta = CROP_META[plot.crop];
  $('inspect-title').textContent = `🔍 Pemeriksaan ${meta.emoji} ${meta.name} (Petak ${plot.id + 1})`;
  $('inspect-crop-badge').textContent = `${meta.emoji} ${meta.name}`;
  $('inspect-stage-badge').textContent =
    plot.stage === 0 ? 'Fase Bibit' : plot.stage === 1 ? 'Fase Tumbuh' : 'Siap Panen';
  $('inspect-soil-badge').textContent = plot.watered ? 'Tanah Lembap' : 'Tanah Kering';
  $('inspect-visual-desc').textContent = getVisualDescription(plot);

  refreshToolReadings(plot);

  const listEl = $('symptom-checklist');
  listEl.innerHTML = '';
  for (const sym of SYMPTOMS) {
    const label = document.createElement('label');
    label.className = 'symptom-item';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.dataset.symId = sym.id;
    cb.checked = checkedSymptoms.has(sym.id);
    cb.addEventListener('change', () => {
      if (cb.checked) {
        checkedSymptoms.add(sym.id);
        rejectedSymptoms.delete(sym.id);
      } else {
        checkedSymptoms.delete(sym.id);
      }
      renderGuidedQuestion();
      renderExpertResults();
    });
    const text = document.createElement('span');
    text.innerHTML = `<strong>[${sym.id}]</strong> ${sym.label}`;
    const source = document.createElement('span');
    source.className = 'fact-source';
    const toolName = toolDetectedSymptoms.get(sym.id);
    source.textContent = toolName ? `Dari ${toolName}` : '';
    source.hidden = !toolName;
    label.append(cb, text, source);
    listEl.appendChild(label);
  }

  renderGuidedQuestion();
  renderExpertResults();
  $('modal-inspect').classList.remove('hidden');
}

function closeInspectModal(): void {
  $('modal-inspect').classList.add('hidden');
  activeInspectPlotId = null;
}

function applyTreatment(plot: PlotState, tool: TreatmentTool): void {
  if (!plot.crop) {
    showToast('Tidak ada tanaman di petak ini.', 'warn');
    return;
  }
  if (plot.disease === 'healthy') {
    if (tool === 'fertilizer' && plot.nitrogenLevel < 90) {
      if (state.supplies.fertilizer <= 0) {
        showToast('Stok pupuk habis! Beli di Toko atau ambil di Kotak Kompos.', 'error');
        return;
      }
      triggerWorkAnimation('treat', tool);
      state.supplies.fertilizer--;
      plot.nitrogenLevel = Math.min(100, plot.nitrogenLevel + 35);
      audio.playSfx('cure');
      spawnBurst(plot.x, 0.3, plot.z, 0x4ade80);
      showToast('Pupuk ditambahkan! Kesuburan tanah meningkat.', 'info');
      updateHud();
      return;
    }
    showToast('Tanaman ini sudah sehat!', 'info');
    return;
  }

  if (tool !== 'shears' && state.supplies[tool] <= 0) {
    showToast(`Stok ${tool} habis! Beli dulu di Toko Tani.`, 'error');
    return;
  }

  triggerWorkAnimation('treat', tool);

  let cured = false;
  if (plot.disease === 'thrips' && tool === 'insecticide') cured = true;
  else if (plot.disease === 'nitrogen_def' && tool === 'fertilizer') {
    cured = true;
    plot.nitrogenLevel = 88;
  } else if (
    plot.disease === 'early_blight' &&
    (tool === 'fungicide' || tool === 'shears')
  ) {
    cured = true;
  } else if (plot.disease === 'powdery_mildew' && tool === 'fungicide') {
    cured = true;
  }

  if (tool !== 'shears') state.supplies[tool]--;

  if (cured) {
    plot.disease = 'healthy';
    state.missions.curedCount++;
    if (tool === 'shears') audio.playSfx('shears');
    audio.playSfx('cure');
    syncPlotVisual(plot);
    spawnBurst(plot.x, 0.35, plot.z, 0x4ade80);
    showToast('Berhasil! Pengobatan tepat sasaran — tanaman kembali sehat! ✨', 'info');
    if (activeInspectPlotId === plot.id) {
      closeInspectModal();
    }
  } else {
    audio.playSfx('error');
    spawnBurst(plot.x, 0.35, plot.z, 0xf87171);
    showToast(
      'Kurang tepat! Obat tersebut tidak cocok untuk penyakit tanaman ini. Cek diagnosa Sistem Pakar.',
      'warn'
    );
  }
  updateHud();
}

// --- Farm Actions ---
function interactWithPlot(plot: PlotState): void {
  if (
    plot.crop &&
    plot.stage === 2 &&
    plot.disease === 'healthy' &&
    state.selectedTool !== 'inspect'
  ) {
    triggerWorkAnimation('harvest');
    audio.playSfx('harvest');
    const meta = CROP_META[plot.crop];
    state.harvestBag[plot.crop][plot.qualityGrade]++;
    const sellPrice = getCropSellPrice(plot.crop, plot.qualityGrade);
    spawnBurst(plot.x, 0.4, plot.z, 0xfacc15);
    showToast(
      `Panen ${meta.emoji} ${meta.name} (Grade ${plot.qualityGrade} • ${sellPrice} G)! Jual di Kotak Biru atau Pasar Tani.`,
      'info'
    );
    resetPlotAfterHarvest(plot);
    syncPlotVisual(plot);
    updateHud();
    showToast('Petak kembali menjadi tanah rata. Cangkul lagi sebelum menanam berikutnya.', 'info');
    return;
  }

  const tool = state.selectedTool;
  if (tool === 'hoe') {
    triggerWorkAnimation('hoe');
    audio.playSfx('hoe');
    if (!plot.tilled) {
      plot.tilled = true;
      syncPlotVisual(plot);
      spawnBurst(plot.x, 0.15, plot.z, 0x8b5a2b);
      showToast('Tanah berhasil dicangkul!', 'info');
    } else if (plot.crop) {
      showToast('Sudah ada tanaman di petak ini.', 'warn');
    } else {
      showToast('Petak ini sudah digemburkan. Pilih Bibit (Slot 2) untuk menanam.', 'info');
    }
    return;
  }

  if (tool === 'seed') {
    if (!plot.tilled) {
      showToast('Cangkul tanah dulu dengan Slot 1!', 'warn');
      return;
    }
    if (plot.crop) {
      showToast('Petak ini sudah terisi tanaman!', 'warn');
      return;
    }
    const crop = state.selectedSeed;
    if (state.seeds[crop] <= 0) {
      showToast(`Bibit ${CROP_META[crop].name} habis! Beli di Toko Tani.`, 'error');
      return;
    }
    triggerWorkAnimation('plant');
    audio.playSfx('plant');
    state.seeds[crop]--;
    state.missions.plantedCount++;
    state.missions.daily.plantedCount++;
    plot.crop = crop;
    plot.stage = 0;
    plot.daysGrown = 0;
    plot.disease = 'healthy';
    plot.qualityGrade = 'A';
    plot.loupeChecked = false;
    plot.soilChecked = false;
    syncPlotVisual(plot);
    applyFarmerCollisionResolution();
    spawnBurst(plot.x, 0.2, plot.z, 0x86efac);
    showToast(`Menanam bibit ${CROP_META[crop].emoji} ${CROP_META[crop].name}! Jangan lupa siram.`, 'info');
    updateHud();
    return;
  }

  if (tool === 'water') {
    if (!plot.tilled) {
      showToast('Cangkul tanah terlebih dahulu.', 'warn');
      return;
    }
    if (state.water <= 0) {
      showToast('Air gembor kosong! Isi ulang di Sumur.', 'error');
      return;
    }
    triggerWorkAnimation('water');
    audio.playSfx('water');
    state.water--;
    plot.watered = true;
    plot.humidity = Math.min(95, plot.humidity + 18);
    syncPlotVisual(plot);
    spawnBurst(plot.x, 0.25, plot.z, 0x38bdf8);
    updateHud();
    return;
  }

  if (tool === 'inspect') {
    faceTargetPosition(plot.x, plot.z);
    triggerWorkAnimation('inspect');
    openInspectModal(plot.id);
    return;
  }

  applyTreatment(plot, tool);
}

function advanceDay(): void {
  audio.playSfx('morning');
  const prevDay = state.day;
  state.day++;
  state.missions.daysCompleted++;
  resetDailyMissionProgress();
  state.compostTakenToday = false;
  state.livestockFedToday = false;

  const r = Math.random();
  state.weather = r < 0.5 ? 'cerah' : r < 0.78 ? 'mendung' : 'hujan';
  applyWeatherVisuals();

  let newSickCount = 0;
  let grownCount = 0;
  let newlyMatureCount = 0;

  for (const plot of state.plots) {
    if (state.weather === 'hujan') {
      plot.watered = true;
      plot.humidity = Math.min(95, plot.humidity + 25);
    }

    if (plot.crop) {
      if (plot.watered && plot.disease === 'healthy' && plot.stage < 2) {
        plot.daysGrown++;
        const nextStage = plot.daysGrown >= 2 ? 2 : 1;
        if (nextStage > plot.stage) {
          grownCount++;
          if (nextStage === 2) newlyMatureCount++;
        }
        plot.stage = nextStage;
      }

      if (plot.disease !== 'healthy') {
        plot.qualityGrade = 'C';
      } else if (plot.stage >= 1) {
        plot.nitrogenLevel = Math.max(15, plot.nitrogenLevel - 10);
        const diseaseRoll = Math.random();
        if (plot.nitrogenLevel < 38 && diseaseRoll < 0.45) {
          plot.disease = 'nitrogen_def';
          newSickCount++;
        } else if (
          (state.weather === 'hujan' || plot.humidity > 76) &&
          diseaseRoll < 0.35
        ) {
          plot.disease =
            plot.crop === 'strawberry' ? 'powdery_mildew' : 'early_blight';
          newSickCount++;
        } else if (state.weather === 'cerah' && diseaseRoll < 0.25) {
          plot.disease = plot.crop === 'chili' ? 'thrips' : 'early_blight';
          newSickCount++;
        }
      }
    }

    if (state.weather !== 'hujan') {
      plot.watered = false;
      plot.humidity = Math.max(42, plot.humidity - 14);
    }

    plot.loupeChecked = false;
    plot.soilChecked = false;
    syncPlotVisual(plot);
  }

  applyFarmerCollisionResolution();
  updateHud();

  // Show Cozy Day Transition Screen (Hari X -> Hari X+1)
  const weatherLabels: Record<WeatherType, string> = {
    cerah: '☀️ Cerah (Risiko hama Thrips pada cabai meningkat)',
    mendung: '⛅ Mendung (Pertumbuhan stabil & kelembapan sedang)',
    hujan: '🌧️ Hujan (Semua petak tersiram otomatis, waspada jamur!)',
  };
  const weatherIcons: Record<WeatherType, string> = {
    cerah: '🌅',
    mendung: '⛅',
    hujan: '🌧️',
  };
  const sickTotal = state.plots.filter((p) => p.crop && p.disease !== 'healthy').length;
  const readyTotal = state.plots.filter(
    (p) => p.crop && p.stage === 2 && p.disease === 'healthy'
  ).length;

  $('day-trans-icon').textContent = weatherIcons[state.weather];
  $('day-trans-title').textContent = `Hari ${prevDay} ➔ Hari ${state.day}`;
  $('day-trans-weather').textContent = `Prakiraan Cuaca: ${weatherLabels[state.weather]}`;
  $('day-trans-report').innerHTML = `
    <div>🌱 <strong>Pertumbuhan Semalam:</strong> ${grownCount} tanaman naik tahap (${newlyMatureCount} baru siap panen)</div>
    <div>★ <strong>Total Siap Panen:</strong> ${readyTotal} petak siap dipanen</div>
    <div>🩺 <strong>Status Kesehatan Kebun:</strong> ${
      newSickCount > 0
        ? `<span style="color:#b91c1c;font-weight:700">${newSickCount} tanaman baru bergejala sakit!</span> (Total sakit: ${sickTotal})`
        : sickTotal > 0
          ? `Masih ada ${sickTotal} tanaman perlu diobati dengan Sistem Pakar.`
          : '<span style="color:#15803d;font-weight:700">Seluruh tanaman sehat!</span>'
    }</div>
    <div>💧 <strong>Tip Pagi:</strong> ${
      state.weather === 'hujan'
        ? 'Hujan menyiram kebun otomatis. Pantau kelembapan & jamur!'
        : 'Jangan lupa siram bibit dan isi air di Sumur bila habis.'
    }</div>
  `;
  $('btn-start-new-day').textContent = `☀️ Mulai Hari ke-${state.day}`;
  $('modal-day-transition').classList.remove('hidden');
}

function applyWeatherVisuals(): void {
  rainPoints.visible = state.weather === 'hujan';
  backdrop.setWeatherSky(state.weather);
  if (state.weather === 'cerah') {
    (scene.fog as THREE.Fog).color.setHex(0xc6e2f5);
    sunLight.intensity = 1.85;
  } else if (state.weather === 'mendung') {
    (scene.fog as THREE.Fog).color.setHex(0xb4c2d1);
    sunLight.intensity = 1.2;
  } else {
    (scene.fog as THREE.Fog).color.setHex(0x7c8e9e);
    sunLight.intensity = 0.85;
  }
}

// --- Shop & Crop Market UI ---
function sellAllHarvest(): number {
  const totalCount = getAllHarvestTotal();
  const totalValue = getAllHarvestValue();
  if (totalCount === 0 || totalValue === 0) return 0;

  state.money += totalValue;
  state.missions.soldCount += totalCount;
  state.missions.daily.soldCount += totalCount;
  state.harvestBag = {
    chili: { A: 0, B: 0, C: 0 },
    tomato: { A: 0, B: 0, C: 0 },
    strawberry: { A: 0, B: 0, C: 0 },
  };
  updateHud();
  renderSellItems();
  return totalValue;
}

function renderSellItems(): void {
  const container = $('sell-items');
  const totalVal = getAllHarvestValue();
  const totalCnt = getAllHarvestTotal();
  $('sell-total-summary').textContent =
    `Di tas: ${totalCnt} hasil panen · Total nilai: ${totalVal} G`;

  container.innerHTML = '';
  let hasAny = false;
  for (const crop of ['chili', 'tomato', 'strawberry'] as CropType[]) {
    const meta = CROP_META[crop];
    for (const grade of ['A', 'B', 'C'] as QualityGrade[]) {
      const qty = state.harvestBag[crop][grade];
      if (qty <= 0) continue;
      hasAny = true;
      const unitPrice = getCropSellPrice(crop, grade);
      const card = document.createElement('div');
      card.className = 'shop-item';
      card.innerHTML = `
        <div>
          <h4>${meta.emoji} ${meta.name} (Grade ${grade}) × ${qty}</h4>
          <p class="muted small">Harga satuan: ${unitPrice} G · Subtotal: ${unitPrice * qty} G</p>
        </div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn-buy';
      btn.textContent = `Jual 1 (+${unitPrice} G)`;
      btn.addEventListener('click', () => {
        state.harvestBag[crop][grade]--;
        state.money += unitPrice;
        state.missions.soldCount++;
        state.missions.daily.soldCount++;
        audio.playSfx('coin');
        updateHud();
        renderSellItems();
        showToast(`Menjual 1 ${meta.emoji} ${meta.name} Grade ${grade} (+${unitPrice} G)!`, 'info');
      });
      card.appendChild(btn);
      container.appendChild(card);
    }
  }

  if (!hasAny) {
    container.innerHTML =
      '<div class="shop-item" style="grid-column:1/-1"><div><h4>Tas panen masih kosong</h4><p class="muted small">Panen tanaman dewasa yang sehat (bertanda bintang kuning ★) di kebun terlebih dahulu!</p></div></div>';
  }
}

function openMarketModal(tab: 'sell' | 'buy'): void {
  renderSellItems();
  renderShop();
  updateHud();
  const isSell = tab === 'sell';
  $('tab-sell').classList.toggle('active', isSell);
  $('tab-buy').classList.toggle('active', !isSell);
  $('sell-section').classList.toggle('hidden', !isSell);
  $('buy-section').classList.toggle('hidden', isSell);
  $('modal-shop').classList.remove('hidden');
}

function renderShop(): void {
  const items = [
    {
      name: '🌶️ Bibit Cabai',
      desc: 'Harga jual panen hingga 85 G',
      price: CROP_META.chili.seedCost,
      buy: () => state.seeds.chili++,
    },
    {
      name: '🍅 Bibit Tomat',
      desc: 'Harga jual panen hingga 110 G',
      price: CROP_META.tomato.seedCost,
      buy: () => state.seeds.tomato++,
    },
    {
      name: '🍓 Bibit Stroberi',
      desc: 'Harga jual panen hingga 145 G',
      price: CROP_META.strawberry.seedCost,
      buy: () => state.seeds.strawberry++,
    },
    {
      name: '🧪 Fungisida Nabati',
      desc: 'Obat Bercak Daun & Embun Tepung',
      price: 30,
      buy: () => state.supplies.fungicide++,
    },
    {
      name: '🛡️ Insektisida Nabati',
      desc: 'Basmi hama Thrips / Tungau',
      price: 30,
      buy: () => state.supplies.insecticide++,
    },
    {
      name: '🧺 Pupuk Urea / Organik',
      desc: 'Mengatasi Defisiensi Nitrogen',
      price: 25,
      buy: () => state.supplies.fertilizer++,
    },
  ];

  const container = $('shop-items');
  container.innerHTML = '';
  for (const item of items) {
    const card = document.createElement('div');
    card.className = 'shop-item';
    card.innerHTML = `
      <div>
        <h4>${item.name}</h4>
        <p class="muted small">${item.desc}</p>
      </div>
    `;
    const btn = document.createElement('button');
    btn.className = 'btn-buy';
    btn.textContent = `Beli ${item.price} G`;
    btn.addEventListener('click', () => {
      if (state.money < item.price) {
        showToast('Uang belum cukup! Panen & jual hasil kebun dulu.', 'error');
        return;
      }
      state.money -= item.price;
      item.buy();
      audio.playSfx('buy');
      updateHud();
      showToast(`Membeli ${item.name}!`, 'info');
    });
    card.appendChild(btn);
    container.appendChild(card);
  }
}

let activeEncyFilter: CropType | 'all' = 'all';

function renderEncyclopedia(filter: CropType | 'all' = activeEncyFilter): void {
  activeEncyFilter = filter;
  document
    .querySelectorAll<HTMLButtonElement>('.ency-filter-btn')
    .forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.crop === filter);
    });

  const symMap = new Map(SYMPTOMS.map((s) => [s.id, s]));
  const srcLabel = {
    visual: '👁️ Mata',
    loupe: '🔎 Lup',
    soil_tester: '📟 Soil Tester',
  };
  const diseaseIcons: Record<string, string> = {
    thrips: '🐛',
    nitrogen_def: '🟡',
    early_blight: '🍂',
    powdery_mildew: '🍄',
  };

  const filtered = EXPERT_RULES.filter(
    (r) => filter === 'all' || r.crops.includes(filter)
  );

  $('encyclopedia-content').innerHTML = filtered
    .map((rule) => {
      const renderSym = (id: string, isReq: boolean) => {
        const s = symMap.get(id);
        if (!s) return '';
        return `
          <li class="ency-sym-item">
            <span class="${isReq ? 'tag-req' : 'tag-opt'}">${isReq ? 'Kunci' : 'Pendukung'}</span>
            <span>${s.label}</span>
            <span class="tag-src">${srcLabel[s.source]}</span>
          </li>
        `;
      };

      const symsHtml = [
        ...rule.requiredSymptoms.map((id) => renderSym(id, true)),
        ...rule.optionalSymptoms.map((id) => renderSym(id, false)),
      ].join('');

      const cropsHtml = rule.crops
        .map((c) => `${CROP_META[c].emoji} ${CROP_META[c].name}`)
        .join(' · ');

      return `
        <div class="ency-card">
          <div class="ency-card-head">
            <h4>${diseaseIcons[rule.diseaseId] ?? '🩺'} ${rule.diseaseName}</h4>
            <span class="ency-cf-pill">Bobot Pakar ${Math.round(rule.cfExpert * 100)}%</span>
          </div>
          <div><strong>Menyerang:</strong> ${cropsHtml}</div>
          <div>
            <div class="ency-section-label">Jika Ditemukan Gejala (Aturan ${rule.id}):</div>
            <ul class="ency-sym-list">${symsHtml}</ul>
          </div>
          <div class="muted small">${rule.explanation}</div>
          <div class="ency-solution-box">💊 Cara Mengobati: ${rule.treatmentLabel}</div>
        </div>
      `;
    })
    .join('');
}

// --- Input & Nearest Context Detection ---
const keysPressed = new Set<string>();
const joystickInput = { x: 0, y: 0 };
const cameraForward = new THREE.Vector3();
const joystickMovement = new THREE.Vector2();
const tutorialSeenKey = 'kebun-pakar-3d-tutorial-seen';

function openTutorial(): void {
  $('modal-tutorial').classList.remove('hidden');
  $('btn-tutorial-start').focus();
}

function closeTutorial(): void {
  $('modal-tutorial').classList.add('hidden');
  try {
    localStorage.setItem(tutorialSeenKey, 'true');
  } catch {
    // The tutorial can still be reopened from the menu if storage is unavailable.
  }
}

function openSettings(): void {
  const bgmSlider = $('bgm-volume') as HTMLInputElement;
  const sfxSlider = $('sfx-volume') as HTMLInputElement;
  bgmSlider.value = String(Math.round(audio.getBgmVolume() * 100));
  sfxSlider.value = String(Math.round(audio.getSfxVolume() * 100));
  $('bgm-volume-value').textContent = `${bgmSlider.value}%`;
  $('sfx-volume-value').textContent = `${sfxSlider.value}%`;
  syncSoundToggle();
  $('modal-settings').classList.remove('hidden');
}

function syncSoundToggle(): void {
  const muted = audio.isMuted();
  const button = $('btn-toggle-sound');
  button.textContent = muted ? '🔇 Suara: OFF' : '🔊 Suara: ON';
  button.setAttribute('aria-pressed', String(!muted));
}

function isAnyModalOpen(): boolean {
  return (
    !$('modal-inspect').classList.contains('hidden') ||
    !$('modal-shop').classList.contains('hidden') ||
    !$('modal-encyclopedia').classList.contains('hidden') ||
    !$('modal-mission-complete').classList.contains('hidden') ||
    !$('modal-tutorial').classList.contains('hidden') ||
    !$('modal-settings').classList.contains('hidden') ||
    !$('modal-day-transition').classList.contains('hidden')
  );
}

window.addEventListener('keydown', (e) => {
  if (!$('modal-day-transition').classList.contains('hidden')) {
    if (e.key === 'Escape' || e.key === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      $('modal-day-transition').classList.add('hidden');
    }
    return;
  }

  if (isAnyModalOpen()) {
    if (e.key === 'Escape') {
      closeInspectModal();
      $('modal-shop').classList.add('hidden');
      $('modal-encyclopedia').classList.add('hidden');
      dismissCompletionSummary();
      closeTutorial();
      $('modal-settings').classList.add('hidden');
    }
    return;
  }

  if (e.key === 'Escape' && !$('emote-options').classList.contains('hidden')) {
    closeEmoteMenu();
    return;
  }

  const key = e.key.toLowerCase();
  if (key === 'r' && !e.repeat) {
    resetCameraView();
    return;
  }
  if (key === 'g' && !e.repeat) {
    triggerEmoteAnimation('wave');
    return;
  }
  if (e.code === 'Space') {
    const target = e.target;
    if (
      e.repeat ||
      (target instanceof HTMLElement &&
        target.closest('button, a, input, textarea, select, [contenteditable="true"]'))
    ) {
      return;
    }
    e.preventDefault();
    startCharacterJump();
    return;
  }
  keysPressed.add(key);

  const slotKeys: Record<string, ToolSlot> = {
    '1': 'hoe',
    '2': 'seed',
    '3': 'water',
    '4': 'inspect',
    '5': 'shears',
    '6': 'fungicide',
    '7': 'insecticide',
    '8': 'fertilizer',
  };
  if (slotKeys[key]) {
    selectTool(slotKeys[key]);
  }
  if (key === 'e') {
    e.preventDefault();
    triggerContextAction();
  }
});

window.addEventListener('keyup', (e) => {
  keysPressed.delete(e.key.toLowerCase());
});

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

canvas.addEventListener('click', (e) => {
  if (isAnyModalOpen()) {
    return;
  }
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(plotVisuals.map((v) => v.hitMesh));
  if (hits.length > 0) {
    const plotId = hits[0].object.userData.plotId as number;
    const plot = state.plots[plotId];
    faceTargetPosition(plot.x, plot.z);
    interactWithPlot(plot);
  }
});

type ContextTarget =
  | { kind: 'plot'; plot: PlotState }
  | { kind: 'well' }
  | { kind: 'house' }
  | { kind: 'shipping' }
  | { kind: 'compost' }
  | { kind: 'livestock' }
  | null;

function findNearestContext(): ContextTarget {
  if (!farmerObj) return null;
  const pos = farmerObj.position;

  let bestPlot: PlotState | null = null;
  let bestDist = 0.95;
  for (const p of state.plots) {
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < bestDist) {
      bestDist = d;
      bestPlot = p;
    }
  }
  if (bestPlot) return { kind: 'plot', plot: bestPlot };

  if (pos.distanceTo(LANDMARKS.well) < 1.25) return { kind: 'well' };
  if (pos.distanceTo(LANDMARKS.shipping) < 1.15) return { kind: 'shipping' };
  if (pos.distanceTo(LANDMARKS.house) < 1.45) return { kind: 'house' };
  if (pos.distanceTo(LANDMARKS.compost) < 1.15) return { kind: 'compost' };
  if (pos.distanceTo(LANDMARKS.livestock) < 1.55) return { kind: 'livestock' };

  return null;
}

function triggerContextAction(): void {
  const ctx = findNearestContext();
  if (!ctx) return;

  if (ctx.kind === 'plot') {
    faceTargetPosition(ctx.plot.x, ctx.plot.z);
    interactWithPlot(ctx.plot);
  } else if (ctx.kind === 'well') {
    faceTargetPosition(LANDMARKS.well.x, LANDMARKS.well.z);
    triggerWorkAnimation('water');
    audio.playSfx('water');
    state.water = state.maxWater;
    spawnBurst(LANDMARKS.well.x, 0.6, LANDMARKS.well.z, 0x38bdf8);
    showToast('Air gembor terisi penuh (10/10)! 💧', 'info');
    updateHud();
  } else if (ctx.kind === 'house') {
    faceTargetPosition(LANDMARKS.house.x, LANDMARKS.house.z);
    advanceDay();
  } else if (ctx.kind === 'shipping') {
    faceTargetPosition(LANDMARKS.shipping.x, LANDMARKS.shipping.z);
    const soldVal = sellAllHarvest();
    if (soldVal === 0) {
      audio.playSfx('click');
      openMarketModal('sell');
      showToast('Tas panen kosong. Panen tanaman dewasa yang sehat dulu!', 'warn');
      return;
    }

    triggerWorkAnimation('collect');
    audio.playSfx('coin');
    spawnBurst(LANDMARKS.shipping.x, 0.6, LANDMARKS.shipping.z, 0xfacc15);
    showToast(`Hasil panen terjual di Kotak Biru! +${soldVal} G 💰`, 'info');
  } else if (ctx.kind === 'compost') {
    faceTargetPosition(LANDMARKS.compost.x, LANDMARKS.compost.z);
    if (state.compostTakenToday) {
      audio.playSfx('error');
      showToast('Kompos hari ini sudah diambil. Kembali besok!', 'warn');
      return;
    }
    triggerWorkAnimation('collect');
    audio.playSfx('plant');
    state.compostTakenToday = true;
    state.supplies.fertilizer++;
    spawnBurst(LANDMARKS.compost.x, 0.5, LANDMARKS.compost.z, 0x4ade80);
    showToast('Mengambil +1 Pupuk Organik dari Kotak Kompos! 🌱', 'info');
    updateHud();
  } else if (ctx.kind === 'livestock') {
    faceTargetPosition(LANDMARKS.livestock.x, LANDMARKS.livestock.z);
    if (state.livestockFedToday) {
      audio.playSfx('animal');
      showToast('Sapi & ayam sudah dirawat hari ini!', 'info');
      return;
    }
    triggerWorkAnimation('feed');
    audio.playSfx('animal');
    state.livestockFedToday = true;
    state.money += 30;
    state.supplies.fertilizer++;
    spawnBurst(LANDMARKS.livestock.x, 0.6, LANDMARKS.livestock.z, 0xfde047);
    showToast('Ternak senang! +30 G (susu & telur) & +1 Pupuk Kandang! 🐄🐔', 'info');
    updateHud();
  }
}

function updateMobileActionLabel(): void {
  const actionIcon = $('mobile-action-icon');
  const actionLabel = $('mobile-action-label');
  const context = findNearestContext();

  if (!context) {
    actionIcon.textContent = '✋';
    actionLabel.textContent = 'Aksi';
    return;
  }

  if (context.kind === 'plot') {
    const plot = context.plot;
    if (plot.crop && plot.stage === 2 && plot.disease === 'healthy' && state.selectedTool !== 'inspect') {
      actionIcon.textContent = '🧺';
      actionLabel.textContent = 'Panen';
    } else if (state.selectedTool === 'inspect') {
      actionIcon.textContent = '🔍';
      actionLabel.textContent = 'Periksa';
    } else {
      const toolIcons: Record<ToolSlot, string> = {
        hoe: '⛏️',
        seed: '🌱',
        water: '🚿',
        inspect: '🔍',
        shears: '✂️',
        fungicide: '🧪',
        insecticide: '🛡️',
        fertilizer: '🧺',
      };
      actionIcon.textContent = toolIcons[state.selectedTool];
      actionLabel.textContent = 'Gunakan';
    }
    return;
  }

  const labels = {
    well: ['💧', 'Isi Air'],
    house: ['🌙', 'Tidur'],
    shipping: ['💰', 'Jual'],
    compost: ['🌱', 'Kompos'],
    livestock: ['🐄', 'Rawat'],
  } as const;
  [actionIcon.textContent, actionLabel.textContent] = labels[context.kind];
}

// --- Bind DOM Buttons & Audio Unlock ---
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });
$('btn-toggle-sound').addEventListener('click', () => {
  const muted = audio.toggleMute();
  syncSoundToggle();
  if (!muted) audio.playSfx('click');
});

$('btn-open-tutorial').addEventListener('click', openTutorial);
$('btn-close-tutorial').addEventListener('click', closeTutorial);
$('btn-tutorial-start').addEventListener('click', closeTutorial);
$('modal-tutorial').addEventListener('click', (event) => {
  if (event.target === event.currentTarget) closeTutorial();
});

$('btn-settings').addEventListener('click', openSettings);
$('btn-close-settings').addEventListener('click', () =>
  $('modal-settings').classList.add('hidden')
);
$('modal-settings').addEventListener('click', (event) => {
  if (event.target === event.currentTarget) {
    $('modal-settings').classList.add('hidden');
  }
});
$('btn-settings-tutorial').addEventListener('click', () => {
  $('modal-settings').classList.add('hidden');
  openTutorial();
});
$('bgm-volume').addEventListener('input', (event) => {
  const slider = event.currentTarget as HTMLInputElement;
  audio.setBgmVolume(Number(slider.value) / 100);
  $('bgm-volume-value').textContent = `${slider.value}%`;
});
$('sfx-volume').addEventListener('input', (event) => {
  const slider = event.currentTarget as HTMLInputElement;
  audio.setSfxVolume(Number(slider.value) / 100);
  $('sfx-volume-value').textContent = `${slider.value}%`;
});

function bindPanelVisibility(
  panelId: string,
  hideButtonId: string,
  showButtonId: string
): void {
  const panel = $(panelId);
  const showButton = $(showButtonId);
  $(hideButtonId).addEventListener('click', () => {
    panel.classList.add('hidden');
    showButton.classList.remove('hidden');
  });
  showButton.addEventListener('click', () => {
    panel.classList.remove('hidden');
    showButton.classList.add('hidden');
  });
}

bindPanelVisibility('hud-top-left', 'btn-hide-status', 'btn-show-status');
bindPanelVisibility('mission-board', 'btn-hide-missions', 'btn-show-missions');
bindPanelVisibility(
  'hud-farm-alert',
  'btn-hide-farm-alert',
  'btn-show-farm-alert'
);

const topButtons = $('top-buttons');
const actionsToggle = $('btn-toggle-actions');
actionsToggle.addEventListener('click', () => {
  const isExpanded = actionsToggle.getAttribute('aria-expanded') === 'true';
  topButtons.classList.toggle('hidden', isExpanded);
  actionsToggle.setAttribute('aria-expanded', String(!isExpanded));
  actionsToggle.textContent = isExpanded ? '☰ Menu' : '× Tutup menu';
});

const emoteToggle = $('btn-toggle-emotes');
emoteToggle.addEventListener('click', (event) => {
  event.stopPropagation();
  const isExpanded = emoteToggle.getAttribute('aria-expanded') === 'true';
  $('emote-options').classList.toggle('hidden', isExpanded);
  emoteToggle.setAttribute('aria-expanded', String(!isExpanded));
});

document.addEventListener('pointerdown', (event) => {
  const target = event.target as HTMLElement | null;
  if (!target?.closest('.emote-dock') && !$('emote-options').classList.contains('hidden')) {
    closeEmoteMenu();
  }
});

document.querySelectorAll<HTMLButtonElement>('.emote-option').forEach((button) => {
  button.addEventListener('click', () => {
    audio.playSfx('click');
    triggerEmoteAnimation(button.dataset.emote as EmoteAction);
  });
});

const bottomDock = document.querySelector<HTMLElement>('.hud-bottom');
const hotbarToggle = $('btn-toggle-hotbar');
hotbarToggle.addEventListener('click', () => {
  const isExpanded = hotbarToggle.getAttribute('aria-expanded') === 'true';
  bottomDock?.classList.toggle('collapsed', isExpanded);
  hotbarToggle.setAttribute('aria-expanded', String(!isExpanded));
  hotbarToggle.textContent = isExpanded ? 'Buka alat ▴' : 'Tutup alat ×';
});

document.querySelectorAll<HTMLButtonElement>('#hotbar .slot').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playSfx('click');
    selectTool(btn.dataset.tool as ToolSlot);
  });
});

document.querySelectorAll<HTMLButtonElement>('.seed-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seed-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.selectedSeed = btn.dataset.crop as CropType;
  });
});

$('btn-use-loupe').addEventListener('click', () => {
  if (activeInspectPlotId === null) return;
  const plot = state.plots[activeInspectPlotId];
  if (!plot.loupeChecked && !plot.soilChecked) {
    state.missions.daily.inspectedCount++;
  }
  plot.loupeChecked = true;
  state.missions.inspectedWithTool = true;
  refreshToolReadings(plot);
  syncCheckboxesFromState();
  renderGuidedQuestion();
  renderExpertResults();
  updateHud();
});

$('btn-use-soil-tester').addEventListener('click', () => {
  if (activeInspectPlotId === null) return;
  const plot = state.plots[activeInspectPlotId];
  if (!plot.loupeChecked && !plot.soilChecked) {
    state.missions.daily.inspectedCount++;
  }
  plot.soilChecked = true;
  state.missions.inspectedWithTool = true;
  refreshToolReadings(plot);
  syncCheckboxesFromState();
  renderGuidedQuestion();
  renderExpertResults();
  updateHud();
});

$('btn-qa-yes').addEventListener('click', () => {
  const symId = $('qa-question-text').dataset.symId;
  if (!symId) return;
  checkedSymptoms.add(symId);
  rejectedSymptoms.delete(symId);
  syncCheckboxesFromState();
  renderGuidedQuestion();
  renderExpertResults();
});

$('btn-qa-no').addEventListener('click', () => {
  const symId = $('qa-question-text').dataset.symId;
  if (!symId) return;
  rejectedSymptoms.add(symId);
  checkedSymptoms.delete(symId);
  syncCheckboxesFromState();
  renderGuidedQuestion();
  renderExpertResults();
});

$('btn-reset-qa').addEventListener('click', () => {
  checkedSymptoms.clear();
  rejectedSymptoms.clear();
  if (activeInspectPlotId !== null) {
    refreshToolReadings(state.plots[activeInspectPlotId]);
  }
  syncCheckboxesFromState();
  renderGuidedQuestion();
  renderExpertResults();
});

document.querySelectorAll<HTMLButtonElement>('.btn-treat').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (activeInspectPlotId === null) return;
    applyTreatment(
      state.plots[activeInspectPlotId],
      btn.dataset.treat as TreatmentTool
    );
  });
});

$('btn-close-inspect').addEventListener('click', closeInspectModal);
$('btn-shop').addEventListener('click', () => openMarketModal('buy'));
$('tab-sell').addEventListener('click', () => openMarketModal('sell'));
$('tab-buy').addEventListener('click', () => openMarketModal('buy'));
$('btn-sell-all').addEventListener('click', () => {
  const val = sellAllHarvest();
  if (val > 0) {
    audio.playSfx('coin');
    showToast(`Semua panen terjual! +${val} G 💰`, 'info');
  } else {
    audio.playSfx('error');
    showToast('Belum ada hasil panen di tas.', 'warn');
  }
});
$('btn-close-shop').addEventListener('click', () =>
  $('modal-shop').classList.add('hidden')
);
$('btn-encyclopedia').addEventListener('click', () => {
  renderEncyclopedia();
  $('modal-encyclopedia').classList.remove('hidden');
});
document
  .querySelectorAll<HTMLButtonElement>('.ency-filter-btn')
  .forEach((btn) => {
    btn.addEventListener('click', () => {
      renderEncyclopedia((btn.dataset.crop as CropType | 'all') ?? 'all');
    });
  });
$('btn-close-encyclopedia').addEventListener('click', () =>
  $('modal-encyclopedia').classList.add('hidden')
);
$('btn-next-day').addEventListener('click', advanceDay);
$('btn-toggle-daily-missions').addEventListener('click', () => {
  const button = $('btn-toggle-daily-missions');
  const isExpanded = button.getAttribute('aria-expanded') === 'true';
  $('daily-mission-list').classList.toggle('hidden', isExpanded);
  button.setAttribute('aria-expanded', String(!isExpanded));
});
$('btn-close-mission-complete').addEventListener('click', dismissCompletionSummary);
$('modal-mission-complete').addEventListener('click', (event) => {
  if (event.target === event.currentTarget) dismissCompletionSummary();
});
$('btn-start-new-day').addEventListener('click', () => {
  $('modal-day-transition').classList.add('hidden');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const joystick = $('move-joystick');
const joystickThumb = $('joystick-thumb');
let joystickPointerId: number | null = null;

function updateJoystick(event: PointerEvent): void {
  const rect = joystick.getBoundingClientRect();
  const radius = Math.max(1, rect.width * 0.34);
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const dx = event.clientX - centerX;
  const dy = event.clientY - centerY;
  const distance = Math.hypot(dx, dy);
  const scale = distance > radius ? radius / distance : 1;
  const x = (dx * scale) / radius;
  const y = (dy * scale) / radius;
  const deadZone = 0.12;

  joystickInput.x = Math.abs(x) < deadZone ? 0 : x;
  joystickInput.y = Math.abs(y) < deadZone ? 0 : y;
  joystickThumb.style.transform = `translate(${x * radius}px, ${y * radius}px)`;
}

function resetJoystick(): void {
  joystickPointerId = null;
  joystickInput.x = 0;
  joystickInput.y = 0;
  joystickThumb.style.transform = 'translate(0, 0)';
}

joystick.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  event.stopPropagation();
  joystickPointerId = event.pointerId;
  joystick.setPointerCapture(event.pointerId);
  audio.unlock();
  updateJoystick(event);
});
joystick.addEventListener('pointermove', (event) => {
  if (event.pointerId === joystickPointerId) {
    event.preventDefault();
    updateJoystick(event);
  }
});
joystick.addEventListener('pointerup', (event) => {
  if (event.pointerId === joystickPointerId) resetJoystick();
});
joystick.addEventListener('pointercancel', resetJoystick);
joystick.addEventListener('lostpointercapture', resetJoystick);

$('btn-mobile-action').addEventListener('pointerdown', (event) => {
  event.preventDefault();
  event.stopPropagation();
  audio.unlock();
});
$('btn-mobile-action').addEventListener('click', (event) => {
  event.stopPropagation();
  triggerContextAction();
});
$('btn-reset-camera').addEventListener('pointerdown', (event) => {
  event.stopPropagation();
});
$('btn-reset-camera').addEventListener('click', (event) => {
  event.stopPropagation();
  resetCameraView();
});

// --- Smooth Movement & Animation State ---
function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const velocity = new THREE.Vector2(0, 0);
let walkPhase = 0;
let footStepIndex = 0;
let currentFacingYaw = 0.35;
let jumpElapsed = -1;
const jumpDuration = 0.68;
const jumpHeight = 0.48;
const camFollowTarget = new THREE.Vector3(-0.65, 0.75, 0.45);

function cancelActiveEmote(): void {
  if (activeCharacterAnimation?.kind !== 'emote') return;
  activeCharacterAnimation = null;
  if (emoteHidHeldItem) {
    emoteHidHeldItem = false;
    syncHeldItem(state.selectedTool);
  }
}

function startCharacterJump(): void {
  if (!farmerObj || isAnyModalOpen() || jumpElapsed >= 0) return;
  if (activeCharacterAnimation?.kind === 'work') return;
  cancelActiveEmote();
  jumpElapsed = 0;
}

const clock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // 1. Smooth Farmer Movement with Inertia + Articulated Walk/Idle/Work Animation
  if (farmerObj) {
    const poseSmooth = 1 - Math.exp(-16 * dt);
    let jumpWeight = 0;
    if (jumpElapsed >= 0) {
      jumpElapsed += dt;
      const jumpProgress = Math.min(1, jumpElapsed / jumpDuration);
      jumpWeight = Math.sin(Math.PI * jumpProgress);
      if (jumpProgress >= 1) jumpElapsed = -1;
    }
    let actionPose = null as ReturnType<typeof getCharacterActionPose> | null;
    if (activeCharacterAnimation) {
      const animation = activeCharacterAnimation;
      animation.elapsed = Math.min(animation.duration, animation.elapsed + dt);
      actionPose = getCharacterActionPose(
        animation,
        animation.elapsed / animation.duration,
        animation.elapsed
      );
      if (animation.elapsed >= animation.duration) {
        const wasEmote = animation.kind === 'emote';
        const restoreWorkItem = animation.kind === 'work' && workAnimationHeldItemOverride;
        activeCharacterAnimation = null;
        targetActionYaw = null;
        if (restoreWorkItem) {
          workAnimationHeldItemOverride = false;
          syncHeldItem(state.selectedTool);
        }
        if (wasEmote && emoteHidHeldItem) {
          emoteHidHeldItem = false;
          syncHeldItem(state.selectedTool);
        }
      }
    }
    farmerObj.position.y =
      farmerBaseY + jumpWeight * jumpHeight + (actionPose?.bodyY ?? 0) * (actionPose?.weight ?? 0);

    let inputX = 0;
    let inputZ = 0;
    const modalsClosed = !isAnyModalOpen();
    const canMove = modalsClosed && activeCharacterAnimation?.kind !== 'work';

    if (canMove) {
      if (keysPressed.has('w') || keysPressed.has('arrowup')) inputZ -= 1;
      if (keysPressed.has('s') || keysPressed.has('arrowdown')) inputZ += 1;
      if (keysPressed.has('a') || keysPressed.has('arrowleft')) inputX -= 1;
      if (keysPressed.has('d') || keysPressed.has('arrowright')) inputX += 1;
      inputX += joystickInput.x;
      inputZ += joystickInput.y;
      if (inputX !== 0 || inputZ !== 0) {
        cancelActiveEmote();
        targetActionYaw = null;
        camera.getWorldDirection(cameraForward);
        cameraForward.y = 0;
        addCameraRelativeMovementInput(
          joystickMovement.set(0, 0),
          inputX,
          inputZ,
          cameraForward
        );
        inputX = joystickMovement.x;
        inputZ = joystickMovement.y;
      }
    }

    const inputLen = Math.hypot(inputX, inputZ);
    const maxSpeed = 2.75;
    const targetVx = inputLen > 0 ? (inputX / inputLen) * maxSpeed : 0;
    const targetVz = inputLen > 0 ? (inputZ / inputLen) * maxSpeed : 0;

    const accelFactor = 1 - Math.exp(
      -(isMobilePerformanceMode ? 10 : 12) * dt
    );
    velocity.x = THREE.MathUtils.lerp(velocity.x, targetVx, accelFactor);
    velocity.y = THREE.MathUtils.lerp(velocity.y, targetVz, accelFactor);

    const speed = velocity.length();
    const speedNorm = Math.min(1, speed / maxSpeed);

    if (speed > 0.02) {
      farmerObj.position.x += velocity.x * dt;
      farmerObj.position.z += velocity.y * dt;
      applyFarmerCollisionResolution();

      if (inputLen > 0) {
        const targetYaw = Math.atan2(velocity.x, velocity.y);
        currentFacingYaw = lerpAngle(
          currentFacingYaw,
          targetYaw,
          1 - Math.exp(-(isMobilePerformanceMode ? 11 : 14) * dt)
        );
      }
      walkPhase += speed * 4.4 * dt;
      const nextFootStepIndex = Math.floor(walkPhase / Math.PI);
      if (nextFootStepIndex !== footStepIndex) {
        footStepIndex = nextFootStepIndex;
        if (speedNorm > 0.35) audio.playSfx('step');
      }
    } else if (targetActionYaw !== null) {
      currentFacingYaw = lerpAngle(
        currentFacingYaw,
        targetActionYaw,
        1 - Math.exp(-18 * dt)
      );
    }
    farmerObj.rotation.y = currentFacingYaw;

    // Articulated limbs
    const legSwing = Math.sin(walkPhase) * 0.62 * speedNorm;
    const armSwing = Math.sin(walkPhase) * 0.52 * speedNorm;
    const bounce = Math.abs(Math.sin(walkPhase)) * 0.038 * speedNorm;

    const jumpLegBend = jumpWeight * 0.32;
    const actionWeight = actionPose?.weight ?? 0;
    const actionLegLx = (actionPose?.legLX ?? 0) * actionWeight;
    const actionLegRx = (actionPose?.legRX ?? 0) * actionWeight;
    if (rig.legL) {
      rig.legL.rotation.x = THREE.MathUtils.lerp(
        rig.legL.rotation.x,
        legSwing + jumpLegBend + actionLegLx,
        poseSmooth
      );
    }
    if (rig.legR) {
      rig.legR.rotation.x = THREE.MathUtils.lerp(
        rig.legR.rotation.x,
        -legSwing + jumpLegBend + actionLegRx,
        poseSmooth
      );
    }

    const idleArmSway = Math.sin(t * 2.4) * 0.018 * (1 - speedNorm);
    let targetArmLx = -armSwing - jumpWeight * 0.2 + idleArmSway;
    let targetArmLz = 0.06 + Math.sin(walkPhase) * 0.08 * speedNorm + jumpWeight * 2.05;
    const heldPose = heldItem ? -0.68 : armSwing - idleArmSway;
    const heldPoseZ = heldItem ? -0.18 : -0.06 - Math.sin(t * 2.2) * 0.025;
    let targetArmRx = heldPose;
    let targetArmRz = heldPoseZ - jumpWeight * (heldItem ? 0.14 : 2.05);
    const targetHeadTilt = rig.headBaseRotationZ;

    if (actionPose) {
      targetArmLx = THREE.MathUtils.lerp(targetArmLx, actionPose.armLX, actionWeight);
      targetArmLz = THREE.MathUtils.lerp(targetArmLz, actionPose.armLZ, actionWeight);
      targetArmRx = THREE.MathUtils.lerp(targetArmRx, actionPose.armRX, actionWeight);
      targetArmRz = THREE.MathUtils.lerp(targetArmRz, actionPose.armRZ, actionWeight);
    }

    if (rig.armL) {
      rig.armL.rotation.x = THREE.MathUtils.lerp(rig.armL.rotation.x, targetArmLx, poseSmooth);
      rig.armL.rotation.z = THREE.MathUtils.lerp(rig.armL.rotation.z, targetArmLz, poseSmooth);
    }
    if (rig.armR) {
      rig.armR.rotation.x = THREE.MathUtils.lerp(rig.armR.rotation.x, targetArmRx, poseSmooth);
      rig.armR.rotation.z = THREE.MathUtils.lerp(rig.armR.rotation.z, targetArmRz, poseSmooth);
    }
    if (rig.torso) {
      const idleBreath = Math.sin(t * 2.4) * 0.008 * (1 - speedNorm);
      const actionTorsoX = actionPose ? actionPose.torsoRX * actionWeight : 0;
      const actionTorsoY = actionPose ? actionPose.torsoRY * actionWeight : 0;
      const actionTorsoZ = actionPose ? actionPose.torsoRZ * actionWeight : 0;
      rig.torso.position.y = rig.torsoBaseY + bounce + idleBreath;
      rig.torso.rotation.x = THREE.MathUtils.lerp(
        rig.torso.rotation.x,
        0.08 * speedNorm + actionTorsoX - jumpWeight * 0.12,
        poseSmooth
      );
      rig.torso.rotation.y = THREE.MathUtils.lerp(
        rig.torso.rotation.y,
        Math.cos(walkPhase) * 0.06 * speedNorm + actionTorsoY,
        poseSmooth
      );
      rig.torso.rotation.z = THREE.MathUtils.lerp(
        rig.torso.rotation.z,
        actionTorsoZ,
        poseSmooth
      );
    }
    if (rig.head) {
      rig.head.rotation.y = THREE.MathUtils.lerp(
        rig.head.rotation.y,
        Math.sin(t * 0.85) * 0.09 * (1 - speedNorm) + (actionPose?.headRY ?? 0) * actionWeight,
        poseSmooth
      );
      rig.head.rotation.x = THREE.MathUtils.lerp(
        rig.head.rotation.x,
        Math.sin(t * 2.4) * 0.025 + (actionPose?.headRX ?? 0) * actionWeight - jumpWeight * 0.08,
        poseSmooth
      );
      rig.head.rotation.z = THREE.MathUtils.lerp(
        rig.head.rotation.z,
        targetHeadTilt + (actionPose?.headRZ ?? 0) * actionWeight,
        poseSmooth
      );
    }

    // 2. Smooth Follow Camera (tracks farmer smoothly while keeping user's OrbitControls angle)
    const desiredTargetX = THREE.MathUtils.clamp(farmerObj.position.x * 0.65, -1.8, 2.2);
    const desiredTargetZ = THREE.MathUtils.clamp(farmerObj.position.z * 0.65, -1.6, 1.4);
    const prevX = camFollowTarget.x;
    const prevZ = camFollowTarget.z;
    const camSmooth = 1 - Math.exp(
      -(isMobilePerformanceMode ? 4.5 : 5.5) * dt
    );
    camFollowTarget.x = THREE.MathUtils.lerp(camFollowTarget.x, desiredTargetX, camSmooth);
    camFollowTarget.z = THREE.MathUtils.lerp(camFollowTarget.z, desiredTargetZ, camSmooth);
    const dxCam = camFollowTarget.x - prevX;
    const dzCam = camFollowTarget.z - prevZ;
    controls.target.x += dxCam;
    controls.target.z += dzCam;
    camera.position.x += dxCam;
    camera.position.z += dzCam;
  }

  if (isCameraResetting) {
    const resetBlend = 1 - Math.exp(-6 * dt);
    cameraResetTarget.copy(camFollowTarget);
    cameraResetPosition.copy(cameraResetTarget).add(cameraResetOffset);
    controls.target.lerp(cameraResetTarget, resetBlend);
    camera.position.lerp(cameraResetPosition, resetBlend);
    if (
      controls.target.distanceToSquared(cameraResetTarget) < 0.0025 &&
      camera.position.distanceToSquared(cameraResetPosition) < 0.0025
    ) {
      controls.target.copy(cameraResetTarget);
      camera.position.copy(cameraResetPosition);
      isCameraResetting = false;
      controls.enableDamping = true;
    }
  }

  // 3. Living World Animations (Clouds, Animals, Crops Breeze, Status Markers)
  for (let i = 0; i < backdrop.clouds.length; i++) {
    const cg = backdrop.clouds[i];
    cg.position.x += (0.28 + (i % 3) * 0.08) * dt;
    if (cg.position.x > 28) cg.position.x = -28;
  }

  if (cowObj) cowObj.position.y = 0.02 + Math.sin(t * 1.8) * 0.01;
  if (cowHead) cowHead.rotation.x = 0.15 + Math.sin(t * 1.4) * 0.08;
  if (cowTail) cowTail.rotation.z = Math.sin(t * 3.5) * 0.18;
  if (chicken1Obj) {
    chicken1Obj.rotation.y = -0.55 + Math.sin(t * 2.4) * 0.22;
    chicken1Obj.position.y = 0.02 + Math.abs(Math.sin(t * 4.2)) * 0.025;
  }
  if (chicken2Obj) {
    chicken2Obj.rotation.y = 0.75 + Math.cos(t * 2.1) * 0.25;
    chicken2Obj.position.y = 0.02 + Math.abs(Math.cos(t * 3.8)) * 0.02;
  }

  for (let i = 0; i < plotVisuals.length; i++) {
    const vis = plotVisuals[i];
    vis.cropGroup.rotation.z = Math.sin(t * 1.8 + i * 0.7) * 0.022;
    if (vis.markerMesh.visible) {
      vis.markerMesh.rotation.y = t * 2.4;
      vis.markerMesh.position.y = 0.85 + Math.sin(t * 3.5) * 0.06;
    }
  }

  // Burst particles
  for (let i = burstParticles.length - 1; i >= 0; i--) {
    const bp = burstParticles[i];
    bp.life -= dt;
    bp.vel.y -= 5.0 * dt;
    bp.mesh.position.addScaledVector(bp.vel, dt);
    if (bp.life <= 0) {
      scene.remove(bp.mesh);
      (bp.mesh.material as THREE.Material).dispose();
      burstParticles.splice(i, 1);
    }
  }

  // Rain fall
  if (rainPoints.visible) {
    const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rainCount; i++) {
      let y = posAttr.getY(i) - 9.0 * dt;
      if (y < 0) y = 6.2;
      posAttr.setY(i, y);
    }
    posAttr.needsUpdate = true;
  }

  // Context prompt & plot ring
  const ctx = findNearestContext();
  const promptEl = $('context-prompt');
  if (ctx) {
    promptEl.classList.remove('hidden');
    if (ctx.kind === 'plot') {
      ringMesh.visible = true;
      ringMesh.position.set(ctx.plot.x, 0.03, ctx.plot.z);
      const p = ctx.plot;
      const selectedSeed = CROP_META[state.selectedSeed];
      const actionLabel = state.selectedTool === 'seed'
        ? `Tanam ${selectedSeed.name}`
        : TOOL_ACTION_LABELS[state.selectedTool];
      if (p.crop && p.stage === 2 && p.disease === 'healthy' && state.selectedTool !== 'inspect') {
        promptEl.textContent = `[E] Panen ${CROP_META[p.crop].emoji} ${CROP_META[p.crop].name}\nSiap panen · Petak ${p.id + 1}`;
      } else if (p.crop && p.disease !== 'healthy' && state.selectedTool === 'inspect') {
        promptEl.textContent = `[E] Periksa & Diagnosa ${CROP_META[p.crop].name}\nTanaman menunjukkan gejala · Petak ${p.id + 1}`;
      } else {
        const cropStatus = p.crop
          ? p.disease !== 'healthy'
            ? 'Perlu pemeriksaan'
            : p.stage === 2
              ? 'Siap panen'
              : !p.watered && state.weather !== 'hujan'
                ? 'Perlu disiram'
                : 'Sehat'
          : 'Petak kosong';
        const cropDetails = p.crop
          ? `${CROP_META[p.crop].emoji} ${CROP_META[p.crop].name} · ${p.stage === 0 ? 'Bibit' : p.stage === 1 ? 'Tumbuh' : 'Dewasa'}`
          : 'Tanam bibit setelah tanah dicangkul';
        promptEl.textContent = `[E / Klik] ${actionLabel} · Petak ${p.id + 1}\n${cropDetails} · ${cropStatus}`;
      }
    } else {
      ringMesh.visible = false;
      const labels: Record<Exclude<NonNullable<ContextTarget>['kind'], 'plot'>, string> = {
        well: '[E] Isi Ulang Air Gembor di Sumur',
        house: '[E] Tidur & Ganti Hari di Rumah',
        shipping: '[E] Jual Hasil Panen di Kotak Biru',
        compost: '[E] Ambil Pupuk Organik dari Kotak Kompos',
        livestock: '[E] Rawat Sapi & Ayam (+Uang & Pupuk)',
      };
      promptEl.textContent = labels[ctx.kind];
    }
    updateMobileActionLabel();
  } else {
    ringMesh.visible = false;
    promptEl.classList.add('hidden');
    updateMobileActionLabel();
  }

  controls.update();
  renderer.render(scene, camera);
}

// Start
selectTool('inspect');
updateHud();
initAssets()
  .then(() => {
    animate();
    try {
      if (localStorage.getItem(tutorialSeenKey) !== 'true') openTutorial();
    } catch {
      openTutorial();
    }
  })
  .catch((err) => {
    console.error(err);
    showToast('Gagal memuat aset 3D (.glb). Pastikan file model ada di public/models/.', 'error');
  });
