import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  CreditCard,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import type { Category } from '../types';
import {
  buildSupermarketCharactersAndShowcases,
  type FeatureId,
} from './supermarket/characters';
import {
  buildCheckoutCounter,
  buildDairyCooler,
  buildGondolaRack,
  buildPendantLamp,
  buildProduceStand,
  buildShoppingCart,
  type SharedPalette,
  type SupermarketResourceTracker,
} from './supermarket/models';
import {
  createBrandFacadeTexture,
  createOakWoodTexture,
  createPegboardTexture,
  createPriceStripTexture,
  createTerrazzoFloorTextures,
} from './supermarket/textures';

export interface Supermarket3DProps {
  categories: Category[];
  selectedCategoryId: string | null;
  selectedFeatureId: FeatureId | null;
  onSelectCategory: (categoryId: string) => void;
  onSelectFeature: (featureId: FeatureId) => void;
  onClearSelection?: () => void;
  fullViewport?: boolean;
  externalFocus?: { type: 'category' | 'feature' | 'reset'; id?: string; nonce: number } | null;
  onWebGLFallbackSelect?: (categoryId: string) => void;
}

interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  featureId?: FeatureId;
}

const OVERVIEW_POS: [number, number, number] = [14.8, 10.2, 18.2];
const OVERVIEW_TARGET: [number, number, number] = [0.2, 1.0, 0.2];

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'overview',
    label: 'Overview',
    position: OVERVIEW_POS,
    target: OVERVIEW_TARGET,
  },
  {
    id: 'smart-shopping',
    label: 'Smart Shopping',
    position: [2.9, 3.0, 4.9],
    target: [0.68, 1.15, 0.15],
    featureId: 'smart-shopping',
  },
  {
    id: 'secure-payment',
    label: 'Payments',
    position: [2.9, 3.0, 10.6],
    target: [-0.35, 1.15, 6.1],
    featureId: 'secure-payment',
  },
  {
    id: 'whatsapp-automation',
    label: 'WhatsApp',
    position: [1.6, 2.9, 8.2],
    target: [4.65, 1.35, 3.95],
    featureId: 'whatsapp-automation',
  },
  {
    id: 'order-tracking',
    label: 'Tracking',
    position: [3.2, 3.1, 11.6],
    target: [5.35, 0.95, 6.95],
    featureId: 'order-tracking',
  },
];

const HOTSPOT_META: { id: FeatureId; label: string; icon: typeof ShoppingCart }[] = [
  { id: 'smart-shopping', label: 'Smart Shopping', icon: ShoppingCart },
  { id: 'secure-payment', label: 'Payments', icon: CreditCard },
  { id: 'whatsapp-automation', label: 'WhatsApp', icon: MessageCircle },
  { id: 'order-tracking', label: 'Live Tracking', icon: Truck },
];

// Reusable math objects (zero GC in render loop)
const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _segHit = new THREE.Vector3();
const _segRay = new THREE.Ray();
const _boxCenter = new THREE.Vector3();
const _testBox = new THREE.Box3();
const _rightVec = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

interface FadeableOccluder {
  object: THREE.Object3D;
  box: THREE.Box3;
  entries: { mat: THREE.Material; baseOpacity: number; baseDepthWrite: boolean; baseTransparent: boolean }[];
  currentOpacity: number;
  baseY: number;
  kind: 'banner' | 'lamp' | 'beam' | 'actor';
  ownerCategoryId?: string;
  isFrontIsland?: boolean;
  dynamicRadius?: number;
  dynamicHeight?: number;
}

function registerOccluder(
  list: FadeableOccluder[],
  object: THREE.Object3D,
  kind: FadeableOccluder['kind'],
  tracker: SupermarketResourceTracker,
  padXZ = 0.25,
  padY = 0.2,
  ownerCategoryId?: string,
  excludeObject?: THREE.Object3D,
  options?: { isFrontIsland?: boolean; dynamicRadius?: number; dynamicHeight?: number },
) {
  object.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  const entries: FadeableOccluder['entries'] = [];
  const matCache = new Map<THREE.Material, THREE.Material>();

  const isExcluded = (node: THREE.Object3D): boolean => {
    if (!excludeObject) return false;
    let cur: THREE.Object3D | null = node;
    while (cur) {
      if (cur === excludeObject) return true;
      cur = cur.parent;
    }
    return false;
  };

  object.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || isExcluded(node) || node.layers.isEnabled(1)) return;
    box.expandByObject(node);
    const orig = node.material;
    const cloneOne = (m: THREE.Material): THREE.Material => {
      let cloned = matCache.get(m);
      if (!cloned) {
        cloned = m.clone();
        matCache.set(m, cloned);
        tracker.materials.push(cloned);
        entries.push({
          mat: cloned,
          baseOpacity: cloned.opacity,
          baseDepthWrite: cloned.depthWrite,
          baseTransparent: cloned.transparent,
        });
      }
      return cloned;
    };
    if (Array.isArray(orig)) {
      node.material = orig.map(cloneOne);
    } else if (orig) {
      node.material = cloneOne(orig);
    }
  });

  if (entries.length === 0 || (box.isEmpty() && !options?.dynamicRadius)) return;
  if (!box.isEmpty()) {
    box.min.x -= padXZ;
    box.max.x += padXZ;
    box.min.z -= padXZ;
    box.max.z += padXZ;
    box.min.y -= padY;
    box.max.y += padY;
  }

  list.push({
    object,
    box,
    entries,
    currentOpacity: 1,
    baseY: object.position.y,
    kind,
    ownerCategoryId,
    isFrontIsland: options?.isFrontIsland,
    dynamicRadius: options?.dynamicRadius,
    dynamicHeight: options?.dynamicHeight,
  });
}

function createFloorHighlightFrame(
  width: number,
  depth: number,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const frame = new THREE.Group();
  const barT = 0.095;
  const mat = new THREE.MeshBasicMaterial({
    color: '#FF6A1F',
    transparent: true,
    opacity: 0,
  });
  tracker.materials.push(mat);

  const horizGeo = new THREE.PlaneGeometry(width + barT, barT);
  const vertGeo = new THREE.PlaneGeometry(barT, depth + barT);
  tracker.geometries.push(horizGeo, vertGeo);

  const top = new THREE.Mesh(horizGeo, mat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, 0.024, -depth / 2);
  frame.add(top);

  const bot = new THREE.Mesh(horizGeo, mat);
  bot.rotation.x = -Math.PI / 2;
  bot.position.set(0, 0.024, depth / 2);
  frame.add(bot);

  const left = new THREE.Mesh(vertGeo, mat);
  left.rotation.x = -Math.PI / 2;
  left.position.set(-width / 2, 0.024, 0);
  frame.add(left);

  const right = new THREE.Mesh(vertGeo, mat);
  right.rotation.x = -Math.PI / 2;
  right.position.set(width / 2, 0.024, 0);
  frame.add(right);

  frame.userData = { mat };
  return frame;
}

export function Supermarket3D({
  categories,
  selectedCategoryId,
  selectedFeatureId,
  onSelectCategory,
  onSelectFeature,
  onClearSelection,
  fullViewport = false,
  externalFocus = null,
}: Supermarket3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const hotspotElsRef = useRef<Record<string, HTMLButtonElement | null>>({});

  const onSelectCatRef = useRef(onSelectCategory);
  onSelectCatRef.current = onSelectCategory;
  const onSelectFeatRef = useRef(onSelectFeature);
  onSelectFeatRef.current = onSelectFeature;

  const [dockExpanded, setDockExpanded] = useState(!fullViewport);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [paused, setPaused] = useState(false);
  const [exploring, setExploring] = useState(false);

  const reducedMotionRef = useRef(false);
  const pausedRef = useRef(false);
  const exploringRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const apply = (val: boolean) => {
      setReducedMotion(val);
      reducedMotionRef.current = val;
      if (val) {
        setPaused(true);
        pausedRef.current = true;
      }
    };
    if (mq) {
      apply(mq.matches);
      const handler = (e: MediaQueryListEvent) => apply(e.matches);
      mq.addEventListener?.('change', handler);
      return () => mq.removeEventListener?.('change', handler);
    }
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    exploringRef.current = exploring;
  }, [exploring]);

  const controlApiRef = useRef<{
    moveToPreset: (preset: CameraPreset) => void;
    focusCategory: (categoryId: string) => void;
    focusFeature: (featureId: FeatureId) => void;
    resetView: () => void;
    clearHighlights: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect WebGL2 availability and software WebGL once
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        setWebglUnavailable(true);
        setLoading(false);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setWebglUnavailable(true);
      setLoading(false);
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#012B29');
    scene.fog = new THREE.Fog('#012B29', 30, 58);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const camera = new THREE.PerspectiveCamera(39, width / height, 0.15, 95);
    camera.position.set(...OVERVIEW_POS);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      setLoading(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const handleContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Studio Environment Reflections for realistic glass, brass, chrome, and floor sheen
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minPolarAngle = 0.2;
    controls.minDistance = 2.6;
    controls.maxDistance = 28;
    controls.target.set(...OVERVIEW_TARGET);
    controls.update();

    const tracker: SupermarketResourceTracker = {
      geometries: [],
      materials: [],
      textures: [],
    };

    // Balanced Realistic Supermarket Lighting Rig (warm key + cool fill + rim + hemi)
    const hemi = new THREE.HemisphereLight('#FFF8EC', '#0F3330', 1.32);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3E0', 2.05);
    keyLight.position.set(14, 20, 13);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 15;
    keyLight.shadow.camera.bottom = -15;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#D9ECE8', 0.78);
    fillLight.position.set(-15, 11, 10);
    scene.add(fillLight);

    const warmRim = new THREE.DirectionalLight('#FFB480', 0.56);
    warmRim.position.set(-8, 12, -16);
    scene.add(warmRim);

    // Shared PBR Material Library
    const oakTex = createOakWoodTexture(maxAnisotropy);
    const pegTex = createPegboardTexture(maxAnisotropy);
    const priceTex = createPriceStripTexture(maxAnisotropy);
    tracker.textures.push(oakTex, pegTex, priceTex);

    const palette: SharedPalette = {
      emeraldMetal: new THREE.MeshStandardMaterial({
        color: '#013230',
        roughness: 0.34,
        metalness: 0.42,
      }),
      emeraldDark: new THREE.MeshStandardMaterial({
        color: '#012422',
        roughness: 0.45,
        metalness: 0.35,
      }),
      oakWood: new THREE.MeshStandardMaterial({
        map: oakTex,
        roughness: 0.62,
        metalness: 0.02,
      }),
      creamPlinth: new THREE.MeshStandardMaterial({
        color: '#F3EBDD',
        roughness: 0.48,
        metalness: 0.04,
      }),
      brushedBrass: new THREE.MeshStandardMaterial({
        color: '#D4A857',
        roughness: 0.24,
        metalness: 0.9,
      }),
      chromeSteel: new THREE.MeshStandardMaterial({
        color: '#C7CECE',
        roughness: 0.22,
        metalness: 0.86,
      }),
      orangeAccent: new THREE.MeshStandardMaterial({
        color: '#FF6A1F',
        roughness: 0.36,
        metalness: 0.06,
      }),
      darkRubber: new THREE.MeshStandardMaterial({
        color: '#1C2222',
        roughness: 0.86,
        metalness: 0.04,
      }),
      pegboardMat: new THREE.MeshStandardMaterial({
        map: pegTex,
        roughness: 0.52,
        metalness: 0.32,
      }),
      priceStripMat: new THREE.MeshStandardMaterial({
        map: priceTex,
        roughness: 0.45,
        metalness: 0.1,
      }),
      glassPanel: new THREE.MeshPhysicalMaterial({
        color: '#E6F2F0',
        roughness: 0.08,
        metalness: 0.0,
        transmission: isSoftwareGl ? 0 : 0.78,
        transparent: true,
        opacity: isSoftwareGl ? 0.3 : 0.95,
        ior: 1.5,
        thickness: 0.05,
        depthWrite: false,
      }),
      coolLed: new THREE.MeshStandardMaterial({
        color: '#FFF9ED',
        emissive: new THREE.Color('#FFF2D6'),
        emissiveIntensity: 1.35,
        roughness: 0.2,
      }),
    };
    Object.values(palette).forEach((m) => tracker.materials.push(m));

    // ---- Floor Slab with Subtle Polished Terrazzo Reflections ----
    const floorTexSet = createTerrazzoFloorTextures(maxAnisotropy);
    tracker.textures.push(floorTexSet.colorMap, floorTexSet.roughnessMap);

    const floorGeo = new THREE.BoxGeometry(24, 0.38, 20);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTexSet.colorMap,
      roughnessMap: floorTexSet.roughnessMap,
      roughness: 0.88,
      metalness: 0.06,
      envMapIntensity: 0.85,
    });
    tracker.geometries.push(floorGeo);
    tracker.materials.push(floorMat);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.19, 0.3);
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle inlaid brass promenade aisle runner border lines
    const inlayGeoH = new THREE.PlaneGeometry(21, 0.085);
    tracker.geometries.push(inlayGeoH);
    [-3.45, 3.65].forEach((z) => {
      const strip = new THREE.Mesh(inlayGeoH, palette.brushedBrass);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.008, z);
      scene.add(strip);
    });

    // Architectural perimeter curb trim framing the retail space
    const curbMat = new THREE.MeshStandardMaterial({
      color: '#012422',
      roughness: 0.52,
      metalness: 0.28,
    });
    tracker.materials.push(curbMat);
    const sideCurbGeo = new THREE.BoxGeometry(0.28, 0.32, 20.3);
    const frontCurbGeo = new THREE.BoxGeometry(24.5, 0.22, 0.26);
    tracker.geometries.push(sideCurbGeo, frontCurbGeo);
    [-12.05, 12.05].forEach((cx) => {
      const sc = new THREE.Mesh(sideCurbGeo, curbMat);
      sc.position.set(cx, 0.14, 0.3);
      scene.add(sc);
    });
    const frontCurb = new THREE.Mesh(frontCurbGeo, curbMat);
    frontCurb.position.set(0, 0.08, 10.3);
    scene.add(frontCurb);

    // ---- Realistic Store Architecture Shell (Back wall + Partial Side Wings + Ceiling Trusses) ----
    const backWallLowerGeo = new THREE.BoxGeometry(24.3, 1.55, 0.32);
    const backWallUpperGeo = new THREE.BoxGeometry(24.3, 4.45, 0.28);
    const chairRailGeo = new THREE.BoxGeometry(24.4, 0.1, 0.42);
    tracker.geometries.push(backWallLowerGeo, backWallUpperGeo, chairRailGeo);

    const wallLower = new THREE.Mesh(backWallLowerGeo, palette.emeraldMetal);
    wallLower.position.set(0, 0.775, -9.34);
    wallLower.receiveShadow = true;
    scene.add(wallLower);

    const chairRail = new THREE.Mesh(chairRailGeo, palette.brushedBrass);
    chairRail.position.set(0, 1.58, -9.32);
    scene.add(chairRail);

    const wallUpper = new THREE.Mesh(backWallUpperGeo, palette.creamPlinth);
    wallUpper.position.set(0, 1.62 + 2.225, -9.36);
    wallUpper.receiveShadow = true;
    scene.add(wallUpper);

    // Low framed architectural side wainscot walls (keeps camera orbit unobstructed!)
    const sideWallGeo = new THREE.BoxGeometry(0.28, 1.48, 13.5);
    const sideRailGeo = new THREE.BoxGeometry(0.36, 0.09, 13.6);
    tracker.geometries.push(sideWallGeo, sideRailGeo);
    [-11.98, 11.98].forEach((sx) => {
      const sw = new THREE.Mesh(sideWallGeo, palette.emeraldMetal);
      sw.position.set(sx, 0.74, -2.6);
      sw.receiveShadow = true;
      scene.add(sw);
      const sr = new THREE.Mesh(sideRailGeo, palette.brushedBrass);
      sr.position.set(sx, 1.52, -2.6);
      scene.add(sr);
    });

    // Decorative vertical oak slats flanking the main store sign
    const slatGeo = new THREE.BoxGeometry(0.1, 3.6, 0.08);
    tracker.geometries.push(slatGeo);
    for (let x = -11.2; x <= 11.2; x += 0.42) {
      if (x > -5.5 && x < 5.5) continue;
      const slat = new THREE.Mesh(slatGeo, palette.oakWood);
      slat.position.set(x, 3.45, -9.18);
      scene.add(slat);
    }

    // Main GoldenHive Facade Signboard on Back Wall
    const facadeTex = createBrandFacadeTexture(maxAnisotropy);
    tracker.textures.push(facadeTex);
    const facadeMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.36,
      metalness: 0.1,
    });
    tracker.materials.push(facadeMat);
    const facadeGeo = new THREE.BoxGeometry(10.2, 2.05, 0.14);
    tracker.geometries.push(facadeGeo);
    const facade = new THREE.Mesh(facadeGeo, [
      palette.emeraldDark,
      palette.emeraldDark,
      palette.emeraldDark,
      palette.emeraldDark,
      facadeMat,
      palette.emeraldDark,
    ]);
    facade.position.set(0, 3.85, -9.14);
    facade.castShadow = true;
    scene.add(facade);

    // Ceiling Oak Trusses, Recessed Lighting Strips & Hanging Pendant Lamps (registered for auto-fade)
    const occluders: FadeableOccluder[] = [];
    const beamGeo = new THREE.BoxGeometry(24.0, 0.18, 0.24);
    const ledStripGeo = new THREE.BoxGeometry(21.0, 0.04, 0.08);
    tracker.geometries.push(beamGeo, ledStripGeo);
    [-6.6, -2.4, 1.8, 6.0].forEach((z) => {
      const beamGroup = new THREE.Group();
      const beam = new THREE.Mesh(beamGeo, palette.oakWood);
      beam.position.set(0, 5.98, z);
      beam.castShadow = !isSoftwareGl;
      beamGroup.add(beam);

      const ledBar = new THREE.Mesh(ledStripGeo, palette.coolLed);
      ledBar.position.set(0, 5.88, z);
      beamGroup.add(ledBar);
      scene.add(beamGroup);
      registerOccluder(occluders, beamGroup, 'beam', tracker, 0.2, 0.35);
    });

    const lampCoords: [number, number][] = [
      [-6.5, -2.4],
      [0, -2.4],
      [6.5, -2.4],
      [-6.5, 1.8],
      [0, 1.8],
      [6.5, 1.8],
    ];
    lampCoords.forEach(([lx, lz]) => {
      const lamp = buildPendantLamp(palette, tracker);
      lamp.position.set(lx, 4.65, lz);
      scene.add(lamp);
      registerOccluder(occluders, lamp, 'lamp', tracker, 0.45, 0.45);
    });

    // ---- Realistic Checkout Counter & Entrance Shopping Carts ----
    const checkout = buildCheckoutCounter(maxAnisotropy, palette, tracker);
    checkout.position.set(-1.1, 0, 6.35);
    scene.add(checkout);

    // Parked carts near left entrance corner (leaving right plaza open for WhatsApp & Tracking!)
    const cartA = buildShoppingCart(palette, tracker);
    cartA.position.set(-6.1, 0, 6.8);
    cartA.rotation.y = 0.28;
    scene.add(cartA);

    const cartB = buildShoppingCart(palette, tracker);
    cartB.position.set(-6.8, 0, 6.55);
    cartB.rotation.y = 0.22;
    scene.add(cartB);

    // Register parked shopping carts so they dim gracefully if between camera and target
    registerOccluder(occluders, cartA, 'actor', tracker, 0.2, 0.2, undefined, undefined, {
      dynamicRadius: 0.65,
      dynamicHeight: 1.15,
    });
    registerOccluder(occluders, cartB, 'actor', tracker, 0.2, 0.2, undefined, undefined, {
      dynamicRadius: 0.65,
      dynamicHeight: 1.15,
    });

    // ---- Parallel Realistic Supermarket Floor Plan for All 10 Categories ----
    const layoutPlan: Record<
      string,
      {
        pos: [number, number, number];
        rotY: number;
        kind: 'gondola' | 'produce' | 'cooler';
        fw: number;
        fd: number;
        isFrontIsland?: boolean;
        focusCamPos: [number, number, number];
        focusTarget: [number, number, number];
      }
    > = {
      // Back row racks (z = -6.4, facing +Z): camera glides cleanly into the rear aisle lane (z = -2.75)
      // in front of the rack, keeping front Vegetables & Fruits tables (z = -1.3) permanently visible behind the camera
      'masala-spices': {
        pos: [-7.6, 0, -6.4],
        rotY: 0,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [-7.05, 1.85, -2.75],
        focusTarget: [-7.05, 1.28, -6.1],
      },
      groceries: {
        pos: [-3.8, 0, -6.4],
        rotY: 0,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [-3.25, 1.85, -2.75],
        focusTarget: [-3.25, 1.28, -6.1],
      },
      'rice-grains': {
        pos: [0, 0, -6.4],
        rotY: 0,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [0.55, 1.85, -2.75],
        focusTarget: [0.55, 1.28, -6.1],
      },
      dairy: {
        pos: [3.8, 0, -6.4],
        rotY: 0,
        kind: 'cooler',
        fw: 3.6,
        fd: 1.45,
        focusCamPos: [4.35, 1.9, -2.75],
        focusTarget: [4.35, 1.32, -6.1],
      },
      'cleaning-products': {
        pos: [7.6, 0, -6.4],
        rotY: 0,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [8.05, 1.85, -2.75],
        focusTarget: [8.05, 1.28, -6.1],
      },

      // Front produce islands: elevated ~37° pitch, pulled back and shifted left of right-side drawer so ALL crates stay visible
      vegetables: {
        pos: [-3.8, 0, -1.3],
        rotY: 0,
        kind: 'produce',
        fw: 3.6,
        fd: 1.95,
        isFrontIsland: true,
        focusCamPos: [-2.9, 4.45, 3.3],
        focusTarget: [-2.85, 0.98, -1.3],
      },
      fruits: {
        pos: [1.0, 0, -1.3],
        rotY: 0,
        kind: 'produce',
        fw: 3.6,
        fd: 1.95,
        isFrontIsland: true,
        focusCamPos: [1.9, 4.45, 3.3],
        focusTarget: [1.95, 0.98, -1.3],
      },

      // Side aisle racks: explicit front-facing camera inside center aisle lane, target offset right of screen away from drawer
      'home-essentials': {
        pos: [-7.8, 0, 0.8],
        rotY: Math.PI / 2,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [-3.95, 1.88, 0.2],
        focusTarget: [-7.5, 1.28, 0.2],
      },
      'snacks-beverages': {
        pos: [7.6, 0, -0.6],
        rotY: -Math.PI / 2,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [3.75, 1.88, 0.0],
        focusTarget: [7.3, 1.28, 0.0],
      },
      'personal-care': {
        pos: [7.6, 0, 3.6],
        rotY: -Math.PI / 2,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [3.75, 1.88, 4.2],
        focusTarget: [7.3, 1.28, 4.2],
      },
    };

    const fallbackSlots: {
      pos: [number, number, number];
      rotY: number;
      kind: 'gondola';
      fw: number;
      fd: number;
      focusCamPos: [number, number, number];
      focusTarget: [number, number, number];
    }[] = [
      {
        pos: [-7.8, 0, 5.2],
        rotY: Math.PI / 2,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [-3.95, 1.88, 4.6],
        focusTarget: [-7.5, 1.28, 4.6],
      },
      {
        pos: [-3.8, 0, 2.8],
        rotY: 0,
        kind: 'gondola',
        fw: 3.6,
        fd: 1.55,
        focusCamPos: [-3.25, 1.88, 6.4],
        focusTarget: [-3.25, 1.28, 2.8],
      },
    ];

    const hitTargets: THREE.Object3D[] = [];
    const categoryFocusMap = new Map<
      string,
      { target: THREE.Vector3; camPos: THREE.Vector3; isBackRow: boolean; isFrontIsland: boolean }
    >();
    const categoryNameMap = new Map<string, string>();
    const highlightFrames = new Map<string, THREE.Group>();

    categories.forEach((cat, idx) => {
      const slot = layoutPlan[cat.slug] || fallbackSlots[idx % fallbackSlots.length];
      let fixture: THREE.Group;
      if (slot.kind === 'produce') {
        fixture = buildProduceStand(cat, maxAnisotropy, palette, tracker);
      } else if (slot.kind === 'cooler') {
        fixture = buildDairyCooler(cat, maxAnisotropy, palette, tracker);
      } else {
        fixture = buildGondolaRack(cat, maxAnisotropy, palette, tracker);
      }

      const isFrontIsland = Boolean('isFrontIsland' in slot && slot.isFrontIsland);
      fixture.userData.isFrontIsland = isFrontIsland;
      fixture.position.set(slot.pos[0], slot.pos[1], slot.pos[2]);
      fixture.rotation.y = slot.rotY;
      scene.add(fixture);

      // Register overhead aisle banner only for smart auto-fade; produce stands themselves NEVER hide or move
      const signGroup = fixture.userData.signGroup as THREE.Group | undefined;
      if (signGroup) {
        registerOccluder(occluders, signGroup, 'banner', tracker, 0.35, 0.25, cat.id, undefined, {
          isFrontIsland,
        });
      }

      // Subtle orange floor highlight frame for selected category (whole store remains visible)
      const frame = createFloorHighlightFrame(slot.fw, slot.fd, tracker);
      frame.position.set(slot.pos[0], 0, slot.pos[2]);
      frame.rotation.y = slot.rotY;
      const fMat = frame.userData.mat as THREE.MeshBasicMaterial;
      fMat.opacity = cat.id === selectedCategoryId ? 0.92 : 0;
      scene.add(frame);
      highlightFrames.set(cat.id, frame);

      categoryNameMap.set(cat.id, `Aisle ${cat.aisleNumber} · ${cat.name}`);
      const isBackRow = slot.pos[2] < -4.5;

      const camVec = new THREE.Vector3(...slot.focusCamPos);
      camVec.x = THREE.MathUtils.clamp(camVec.x, -10.6, 10.6);
      camVec.z = THREE.MathUtils.clamp(camVec.z, -8.1, 16.5);
      const targetVec = new THREE.Vector3(...slot.focusTarget);

      categoryFocusMap.set(cat.id, {
        target: targetVec,
        camPos: camVec,
        isBackRow,
        isFrontIsland,
      });

      fixture.traverse((child) => {
        if (child.layers.isEnabled(1)) {
          hitTargets.push(child);
        }
      });
    });

    // ---- Animated Human Characters & Interactive Feature Showcases ----
    const actorSystem = buildSupermarketCharactersAndShowcases(
      scene,
      maxAnisotropy,
      palette,
      tracker,
    );
    actorSystem.interactiveMeshes.forEach((m) => hitTargets.push(m));
    actorSystem.occludableActors.forEach((actor) => {
      registerOccluder(occluders, actor, 'actor', tracker, 0.2, 0.2, undefined, undefined, {
        dynamicRadius: 0.72,
        dynamicHeight: 1.9,
      });
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    setLoading(false);

    // ---- Animation & Smooth Camera Control Loop ----
    let frameId = 0;
    let isTransitioning = false;
    let disposed = false;
    let elapsed = 0.4;
    let lastTime = performance.now();
    let exploreAngle = Math.atan2(OVERVIEW_POS[0], OVERVIEW_POS[2]);

    const updateHotspotsDOM = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;

      HOTSPOT_META.forEach(({ id }) => {
        const el = hotspotElsRef.current[id];
        if (!el) return;
        const anchor = actorSystem.hotspotAnchors[id];
        _proj.copy(anchor).project(camera);
        const visible = _proj.z > -1 && _proj.z < 1 && Math.abs(_proj.x) < 1.05 && Math.abs(_proj.y) < 1.05;
        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const sx = ((_proj.x + 1) / 2) * w;
        const sy = ((-_proj.y + 1) / 2) * h;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      });
    };

    let activeFocusCategoryId: string | null = selectedCategoryId;
    let activeFocusIsBackRow = false;

    const clearHighlights = () => {
      activeFocusCategoryId = null;
      activeFocusIsBackRow = false;
      setHoveredLabel(null);
      highlightFrames.forEach((grp) => {
        (grp.userData.mat as THREE.MeshBasicMaterial).opacity = 0;
      });
    };

    const moveToPreset = (preset: CameraPreset) => {
      setExploring(false);
      exploringRef.current = false;
      activeFocusCategoryId = null;
      activeFocusIsBackRow = false;
      setHoveredLabel(null);
      _desiredPos.set(...preset.position);
      _desiredTarget.set(...preset.target);
      isTransitioning = true;
    };

    const focusCategory = (categoryId: string) => {
      setExploring(false);
      exploringRef.current = false;
      setHoveredLabel(null);
      highlightFrames.forEach((grp, id) => {
        (grp.userData.mat as THREE.MeshBasicMaterial).opacity = id === categoryId ? 0.92 : 0;
      });
      const info = categoryFocusMap.get(categoryId);
      if (info) {
        activeFocusCategoryId = categoryId;
        activeFocusIsBackRow = info.isBackRow;
        _desiredPos.copy(info.camPos);
        _desiredTarget.copy(info.target);
        isTransitioning = true;
      }
    };

    const focusFeature = (featureId: FeatureId) => {
      setExploring(false);
      exploringRef.current = false;
      clearHighlights();
      const info = actorSystem.featureCameraTargets[featureId];
      if (info) {
        _desiredPos.copy(info.camPos);
        _desiredTarget.copy(info.target);
        isTransitioning = true;
      }
    };

    const resetView = () => {
      setExploring(false);
      exploringRef.current = false;
      clearHighlights();
      _desiredPos.set(...OVERVIEW_POS);
      _desiredTarget.set(...OVERVIEW_TARGET);
      isTransitioning = true;
    };

    controlApiRef.current = {
      moveToPreset,
      focusCategory,
      focusFeature,
      resetView,
      clearHighlights,
    };

    controls.addEventListener('start', () => {
      isTransitioning = false;
      setExploring(false);
      exploringRef.current = false;
    });

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!pausedRef.current && !reducedMotionRef.current) {
        elapsed += dt;
        actorSystem.update(elapsed, dt, false);
      }

      if (exploringRef.current && !reducedMotionRef.current) {
        exploreAngle += dt * 0.14;
        const r = 19.5;
        camera.position.set(
          Math.sin(exploreAngle) * r,
          9.4 + Math.sin(exploreAngle * 2) * 0.8,
          Math.cos(exploreAngle) * r,
        );
        controls.target.set(0.2, 1.1, 0.0);
      } else if (isTransitioning) {
        const lambda = reducedMotionRef.current ? 100 : isSoftwareGl ? 7 : 4.6;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, lambda, dt);

        if (
          camera.position.distanceTo(_desiredPos) < 0.05 &&
          controls.target.distanceTo(_desiredTarget) < 0.05
        ) {
          camera.position.copy(_desiredPos);
          controls.target.copy(_desiredTarget);
          isTransitioning = false;
        }
      }

      controls.update();

      // Enforce room-boundary camera clamp so user never clips behind the back wall or under the floor
      camera.position.z = Math.max(-8.3, Math.min(25, camera.position.z));
      if (camera.position.z < 10.1) {
        camera.position.x = Math.max(-11.1, Math.min(11.1, camera.position.x));
      }
      camera.position.y = Math.max(0.65, camera.position.y);

      // Smoothly auto-fade overhead banners, pendant lamps, beams & intersecting actors (never hide product racks or produce islands)
      _segDir.subVectors(controls.target, camera.position);
      const segLen = _segDir.length();
      if (segLen > 0.01) {
        _segDir.multiplyScalar(1 / segLen);
        _segRay.set(camera.position, _segDir);
        const targetDist = segLen;
        const viewingBackRack = activeFocusIsBackRow || controls.target.z < -4.2;

        for (let i = 0; i < occluders.length; i += 1) {
          const occ = occluders[i];
          let shouldFade = false;
          let fadeLevel = 0.04;
          const isFocusedOwner =
            occ.ownerCategoryId !== undefined && occ.ownerCategoryId === activeFocusCategoryId;

          if (occ.kind === 'actor' && occ.dynamicRadius) {
            const p = occ.object.position;
            const r = occ.dynamicRadius;
            const h = occ.dynamicHeight ?? 1.8;
            _testBox.min.set(p.x - r, p.y, p.z - r);
            _testBox.max.set(p.x + r, p.y + h, p.z + r);
            _testBox.getCenter(_boxCenter);
            const hit = _segRay.intersectBox(_testBox, _segHit);
            if (hit && camera.position.distanceTo(hit) < targetDist + 0.35) {
              shouldFade = true;
              fadeLevel = 0.12;
            } else if (
              activeFocusCategoryId &&
              p.distanceTo(controls.target) < 2.2
            ) {
              // Softly dim shoppers standing directly inside the focused rack bay
              shouldFade = true;
              fadeLevel = 0.18;
            }
          } else {
            occ.box.getCenter(_boxCenter);
            const camDistToCenter = camera.position.distanceTo(_boxCenter);

            if (occ.kind === 'banner') {
              // Fade the focused front produce island's overhead banner when looking down from ~37° so all crates remain clear
              if (occ.isFrontIsland && isFocusedOwner && camera.position.y > 2.65) {
                shouldFade = true;
              } else if (camDistToCenter < (isFocusedOwner ? 1.85 : 2.3)) {
                shouldFade = true;
              } else if (!isFocusedOwner && activeFocusCategoryId !== null) {
                _testBox.copy(occ.box);
                const hit = _segRay.intersectBox(_testBox, _segHit);
                if (hit && camera.position.distanceTo(hit) < targetDist - 0.15) {
                  shouldFade = true;
                }
              }
            } else if (occ.kind === 'lamp') {
              if (camDistToCenter < 2.9 || (viewingBackRack && _boxCenter.z < -1.0 && camera.position.y > 2.4)) {
                shouldFade = true;
              } else {
                _testBox.copy(occ.box);
                const hit = _segRay.intersectBox(_testBox, _segHit);
                if (hit && camera.position.distanceTo(hit) < targetDist - 0.1) {
                  shouldFade = true;
                }
              }
            } else if (occ.kind === 'beam') {
              if (camera.position.y > 4.9 && viewingBackRack) {
                shouldFade = true;
              }
            }
          }

          const desiredOpacity = shouldFade ? fadeLevel : 1;
          occ.currentOpacity = THREE.MathUtils.damp(occ.currentOpacity, desiredOpacity, 9.0, dt);
          if (Math.abs(occ.currentOpacity - desiredOpacity) < 0.008) {
            occ.currentOpacity = desiredOpacity;
          }

          occ.object.visible = occ.currentOpacity > 0.06;
          if (occ.object.visible) {
            for (let m = 0; m < occ.entries.length; m += 1) {
              const e = occ.entries[m];
              e.mat.opacity = e.baseOpacity * occ.currentOpacity;
              const isTrans = occ.currentOpacity < 0.99 || e.baseTransparent;
              if (e.mat.transparent !== isTrans) {
                e.mat.transparent = isTrans;
                e.mat.needsUpdate = true;
              }
              e.mat.depthWrite = occ.currentOpacity >= 0.95 ? e.baseDepthWrite : false;
            }
          }
        }
      }

      renderer.render(scene, camera);
      updateHotspotsDOM();

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    // Raycasting on layer 1 simplified hit proxies (works for mouse & touch pointer events)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastMoveTime = 0;

    const updatePointer = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerDown = (event: PointerEvent) => {
      pointerDownPos = { x: event.clientX, y: event.clientY };
    };

    const handlePointerUp = (event: PointerEvent) => {
      const moved = Math.hypot(
        event.clientX - pointerDownPos.x,
        event.clientY - pointerDownPos.y,
      );
      if (moved > 8) return;
      updatePointer(event);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData || {};
        if (data.featureId) {
          const fid = data.featureId as FeatureId;
          focusFeature(fid);
          onSelectFeatRef.current(fid);
          return;
        }
        if (data.categoryId) {
          const catId = String(data.categoryId);
          focusCategory(catId);
          onSelectCatRef.current(catId);
        }
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveTime < 65) return;
      lastMoveTime = now;
      updatePointer(event);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData || {};
        if (data.featureId) {
          const fid = data.featureId as FeatureId;
          setHoveredLabel(actorSystem.featureCameraTargets[fid]?.label || 'Explore feature');
        } else if (data.categoryId) {
          setHoveredLabel(categoryNameMap.get(String(data.categoryId)) || null);
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredLabel(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 320);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Start loop
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      controls.dispose();
      tracker.geometries.forEach((g) => g.dispose());
      tracker.materials.forEach((m) => m.dispose());
      tracker.textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [categories]);

  // React to external focus commands (e.g. nav Categories drawer or How It Works jumps)
  useEffect(() => {
    if (!externalFocus || !controlApiRef.current) return;
    if (externalFocus.type === 'reset') {
      controlApiRef.current.resetView();
    } else if (externalFocus.type === 'category' && externalFocus.id) {
      controlApiRef.current.focusCategory(externalFocus.id);
    } else if (externalFocus.type === 'feature' && externalFocus.id) {
      controlApiRef.current.focusFeature(externalFocus.id as FeatureId);
    }
  }, [externalFocus]);

  useEffect(() => {
    if (!selectedCategoryId && !selectedFeatureId && controlApiRef.current) {
      controlApiRef.current.clearHighlights();
      setHoveredLabel(null);
    }
  }, [selectedCategoryId, selectedFeatureId]);

  const handleDockPreset = (preset: CameraPreset) => {
    setHoveredLabel(null);
    if (preset.id === 'overview') {
      controlApiRef.current?.resetView();
      onClearSelection?.();
      return;
    }
    if (preset.featureId) {
      controlApiRef.current?.focusFeature(preset.featureId);
      onSelectFeature(preset.featureId);
    } else {
      controlApiRef.current?.moveToPreset(preset);
    }
  };

  const handleToggleExplore = () => {
    if (reducedMotion) return;
    setExploring((prev) => !prev);
  };

  if (webglUnavailable) {
    return (
      <div
        className={`relative flex w-full flex-col items-center justify-center overflow-hidden bg-[#012B29] px-6 py-16 text-center text-[#F3EBDD] ${
          fullViewport ? 'min-h-[70svh]' : 'h-[540px] rounded-2xl border border-[#F3EBDD]/15'
        }`}
      >
        <p className="text-xs font-semibold tracking-widest uppercase text-[#FF6A1F]">
          Interactive Store Directory
        </p>
        <h2 className="mt-3 max-w-xl font-display text-3xl font-bold">
          Explore GoldenHive Supermarket Aisles
        </h2>
        <p className="mt-3 max-w-md text-sm text-[#F3EBDD]/75">
          3D acceleration is unavailable on this device. Select any aisle below to preview live
          stock or explore our interactive features.
        </p>
        <div className="mt-8 grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="rounded-lg border border-[#F3EBDD]/18 bg-[#05423F] px-3 py-3 text-left transition-colors hover:border-[#FF6A1F]"
            >
              <span className="block font-mono text-[11px] text-[#FF6A1F]">
                Aisle {String(cat.aisleNumber).padStart(2, '0')}
              </span>
              <span className="mt-1 block text-xs font-semibold text-[#F3EBDD]">{cat.name}</span>
            </button>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {HOTSPOT_META.map((h) => {
            const Icon = h.icon;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => onSelectFeature(h.id)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#F3EBDD]/20 bg-[#013230] px-3.5 text-xs font-medium text-[#F3EBDD] hover:border-[#FF6A1F]"
              >
                <Icon className="h-3.5 w-3.5 text-[#FF6A1F]" />
                {h.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#012B29] ${
        fullViewport
          ? 'h-[100svh] min-h-[600px] sm:min-h-screen'
          : 'h-[540px] rounded-2xl border border-[#F3EBDD]/15 sm:h-[640px]'
      }`}
    >
      {/* Isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        className="h-full w-full touch-none"
        aria-label="Interactive 3D virtual supermarket with animated shoppers and clickable category aisles"
      />

      {/* Loading screen overlay */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#012B29] text-[#F3EBDD]">
          <p className="font-display text-2xl font-bold">GoldenHive Market</p>
          <p className="mt-2 text-xs text-[#F3EBDD]/70">Opening the virtual aisles...</p>
        </div>
      )}

      {/* Projected 2D interactive hotspot buttons over animated characters */}
      {!loading && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {HOTSPOT_META.map(({ id, label, icon: Icon }) => {
            const isActive = selectedFeatureId === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  hotspotElsRef.current[id] = el;
                }}
                type="button"
                onClick={() => {
                  controlApiRef.current?.focusFeature(id);
                  onSelectFeature(id);
                }}
                style={{ opacity: 0, left: 0, top: 0 }}
                className={`absolute inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-[11px] font-semibold shadow-lg transition-colors duration-150 ${
                  isActive
                    ? 'border-[#FF6A1F] bg-[#FF6A1F] text-white'
                    : 'border-[#F3EBDD]/30 bg-[#013230]/92 text-[#F3EBDD] hover:border-[#FF6A1F] hover:bg-[#05423F]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal hover/hint indicator (solid/alpha surface, zero backdrop-blur) */}
      <div
        className={`pointer-events-none absolute left-4 z-10 hidden rounded-lg border border-[#F3EBDD]/15 bg-[#013230]/92 px-3 py-1.5 text-[#F3EBDD] transition-all sm:block ${
          dockExpanded ? 'bottom-20' : 'bottom-4'
        }`}
      >
        <p className="flex items-center gap-2 text-xs font-medium">
          <Compass className="h-3.5 w-3.5 text-[#FF6A1F]" />
          <span>{hoveredLabel || 'Drag to look · Click any aisle sign or character'}</span>
        </p>
      </div>

      {/* Collapsible Unified Bottom Control Dock with Always-Visible Reset View */}
      <div className="absolute bottom-3 left-1/2 z-20 flex w-[min(880px,95%)] -translate-x-1/2 flex-col items-center">
        <div className="flex items-end gap-1.5">
          <button
            type="button"
            onClick={() => setDockExpanded((prev) => !prev)}
            className="inline-flex h-7 items-center gap-1.5 rounded-t-lg border border-b-0 border-[#F3EBDD]/20 bg-[#013230]/95 px-3 text-[11px] font-medium text-[#F3EBDD] transition-colors hover:text-[#FF6A1F]"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide Controls
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show Controls
              </>
            )}
          </button>

          {!dockExpanded && (
            <button
              type="button"
              onClick={() => {
                controlApiRef.current?.resetView();
                onClearSelection?.();
              }}
              aria-label="Reset camera view"
              className="inline-flex h-7 items-center gap-1 rounded-t-lg border border-b-0 border-[#FF6A1F]/40 bg-[#013230]/95 px-2.5 text-[11px] font-semibold text-[#F3EBDD] transition-colors hover:bg-[#FF6A1F] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Reset View
            </button>
          )}
        </div>

        {dockExpanded && (
          <div className="flex w-full items-center gap-1.5 overflow-x-auto rounded-xl border border-[#F3EBDD]/20 bg-[#013230]/96 p-2 shadow-xl sm:justify-center">
            {CAMERA_PRESETS.map((preset) => {
              const isActive =
                preset.id === 'overview'
                  ? !selectedCategoryId && !selectedFeatureId && !exploring
                  : preset.featureId === selectedFeatureId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleDockPreset(preset)}
                  className={`h-9 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#FF6A1F] text-white'
                      : 'bg-[#05423F] text-[#F3EBDD] hover:bg-[#085955]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}

            {!reducedMotion && (
              <button
                type="button"
                onClick={handleToggleExplore}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                  exploring
                    ? 'border-[#FF6A1F] bg-[#FF6A1F]/20 text-[#FF8A4C]'
                    : 'border-[#F3EBDD]/20 text-[#F3EBDD] hover:bg-[#05423F]'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                {exploring ? 'Stop Tour' : 'Explore'}
              </button>
            )}

            {!reducedMotion && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume animations' : 'Pause animations'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#F3EBDD]/20 text-[#F3EBDD] transition-colors hover:bg-[#05423F]"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                controlApiRef.current?.resetView();
                onClearSelection?.();
              }}
              aria-label="Reset camera view"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#F3EBDD]/20 px-3 text-xs font-medium text-[#F3EBDD] transition-colors hover:bg-[#05423F]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset View
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
