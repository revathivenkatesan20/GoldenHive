import * as THREE from 'three';
import type { Category } from '../../types';
import type { SharedPalette, SupermarketResourceTracker } from './models';
import {
  createFoilPouchTexture,
  createFruitSkinTexture,
  createGrainFillTexture,
  createPackageLabelTexture,
  createWovenSackTexture,
  type LabelMotif,
} from './textures';

function trackGeo<T extends THREE.BufferGeometry>(t: SupermarketResourceTracker, g: T): T {
  t.geometries.push(g);
  return g;
}

function trackMat<T extends THREE.Material>(t: SupermarketResourceTracker, m: T): T {
  t.materials.push(m);
  return m;
}

function trackTex<T extends THREE.Texture>(t: SupermarketResourceTracker, tex: T): T {
  t.textures.push(tex);
  return tex;
}

/**
 * Shared Lathe profiles & composite product geometries created once per rack for efficiency.
 */
function createBottleProfile(
  height: number,
  radius: number,
  neckRadius: number,
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.9, 0),
    new THREE.Vector2(radius, height * 0.06),
    new THREE.Vector2(radius, height * 0.56),
    new THREE.Vector2(radius * 0.86, height * 0.7),
    new THREE.Vector2(neckRadius, height * 0.82),
    new THREE.Vector2(neckRadius, height * 0.95),
    new THREE.Vector2(neckRadius * 1.14, height),
    new THREE.Vector2(0, height),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

/**
 * Pinched pillow chip/masala pouch profile extruded along Y for crisp grocery bag silhouette.
 */
function createPillowBagGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 4, 6, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = y / (h / 2); // -1..1
    const nx = x / (w / 2); // -1..1
    const pinchY = Math.max(0.14, Math.cos(ny * Math.PI * 0.48));
    const puffX = 0.85 + 0.15 * Math.cos(nx * Math.PI * 0.48);
    pos.setZ(i, z * pinchY * puffX);
    pos.setX(i, x * (0.94 + 0.08 * (1 - ny * ny)));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Slightly rounded pillowed woven rice sack geometry.
 */
function createRiceSackGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d, 4, 4, 3);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = y / (h / 2);
    const nx = x / (w / 2);
    const belly = 1 + 0.16 * (1 - ny * ny) * (1 - nx * nx * 0.5);
    const topPinch = ny > 0.6 ? 0.8 : 1;
    pos.setZ(i, z * belly * topPinch);
    pos.setX(i, x * (1 + 0.06 * (1 - ny * ny)));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved banana mesh using TubeGeometry along a natural arc.
 */
function createBananaGeometry(): THREE.TubeGeometry {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.085, 0.02, 0),
    new THREE.Vector3(0, -0.025, 0.022),
    new THREE.Vector3(0.085, 0.032, 0),
  );
  return new THREE.TubeGeometry(curve, 10, 0.019, 8, false);
}

interface PackSpec {
  bg: string;
  stripe: string;
  brand: string;
  sub: string;
  light: boolean;
  motif: LabelMotif;
  weight: string;
}

const CATEGORY_PACK_SPECS: Record<string, PackSpec[]> = {
  'masala-spices': [
    { bg: '#E3A41E', stripe: '#013230', brand: 'TURMERIC', sub: 'LAKADONG', light: false, motif: 'spice', weight: '200g' },
    { bg: '#B93416', stripe: '#013230', brand: 'RED CHILLI', sub: 'KASHMIRI', light: true, motif: 'spice', weight: '200g' },
    { bg: '#2F6C42', stripe: '#FF6A1F', brand: 'CORIANDER', sub: 'STONE MILL', light: true, motif: 'spice', weight: '250g' },
    { bg: '#013230', stripe: '#D4A857', brand: 'GARAM', sub: 'MASALA', light: true, motif: 'spice', weight: '100g' },
  ],
  groceries: [
    { bg: '#D9A726', stripe: '#013230', brand: 'SUNFLOWER', sub: 'COOKING OIL', light: false, motif: 'oil', weight: '1L' },
    { bg: '#164542', stripe: '#FF6A1F', brand: 'OLIVE OIL', sub: 'COLD PRESS', light: true, motif: 'oil', weight: '500ml' },
    { bg: '#EDE2CE', stripe: '#013230', brand: 'ATTA', sub: 'CHAKKI FRESH', light: false, motif: 'grain', weight: '5kg' },
    { bg: '#C97B2B', stripe: '#013230', brand: 'WILD HONEY', sub: 'RAW FOREST', light: true, motif: 'honey', weight: '500g' },
    { bg: '#F3EBDD', stripe: '#B93416', brand: 'SUGAR', sub: 'SULPHURLESS', light: false, motif: 'grain', weight: '1kg' },
  ],
  'rice-grains': [
    { bg: '#F0E5D2', stripe: '#013230', brand: 'BASMATI', sub: 'AGED 2YR', light: false, motif: 'grain', weight: '5kg' },
    { bg: '#013230', stripe: '#D4A857', brand: 'OATS', sub: 'ROLLED', light: true, motif: 'grain', weight: '1kg' },
    { bg: '#C86D1F', stripe: '#013230', brand: 'TOOR DAL', sub: 'UNPOLISHED', light: true, motif: 'grain', weight: '1kg' },
    { bg: '#E7DAC2', stripe: '#FF6A1F', brand: 'MILLET', sub: 'ORGANIC', light: false, motif: 'grain', weight: '500g' },
  ],
  'snacks-beverages': [
    { bg: '#FF6A1F', stripe: '#013230', brand: 'CHIPS', sub: 'MASALA', light: true, motif: 'chip', weight: '90g' },
    { bg: '#013230', stripe: '#FF6A1F', brand: 'BISCUITS', sub: 'BUTTER', light: true, motif: 'biscuit', weight: '250g' },
    { bg: '#E3A41E', stripe: '#013230', brand: 'MANGO', sub: 'JUICE', light: false, motif: 'juice', weight: '1L' },
    { bg: '#D6481F', stripe: '#F3EBDD', brand: 'COLA', sub: 'SPARKLING', light: true, motif: 'can', weight: '330ml' },
    { bg: '#EFE6D5', stripe: '#0D4A47', brand: 'COOKIES', sub: 'CHOCO CHIP', light: false, motif: 'biscuit', weight: '200g' },
  ],
  'home-essentials': [
    { bg: '#F3EBDD', stripe: '#013230', brand: 'TISSUES', sub: '2-PLY SOFT', light: false, motif: 'tissue', weight: '100 pulls' },
    { bg: '#0D4A47', stripe: '#FF6A1F', brand: 'STORAGE', sub: 'AIRTIGHT', light: true, motif: 'tissue', weight: '3 pc' },
    { bg: '#C9B596', stripe: '#013230', brand: 'TOWELS', sub: 'KITCHEN ROLL', light: false, motif: 'tissue', weight: '2 roll' },
    { bg: '#013230', stripe: '#D4A857', brand: 'FOIL WRAP', sub: 'FRESH LOCK', light: true, motif: 'can', weight: '18m' },
  ],
  'personal-care': [
    { bg: '#013230', stripe: '#D4A857', brand: 'SHAMPOO', sub: 'HERBAL', light: true, motif: 'shampoo', weight: '340ml' },
    { bg: '#EFE6D5', stripe: '#0E5A56', brand: 'LOTION', sub: 'SHEA ALOE', light: false, motif: 'shampoo', weight: '200ml' },
    { bg: '#C96635', stripe: '#F3EBDD', brand: 'BATH SOAP', sub: 'SANDAL', light: true, motif: 'soap', weight: '3x100g' },
    { bg: '#15504D', stripe: '#FF6A1F', brand: 'BODY WASH', sub: 'CITRUS', light: true, motif: 'shampoo', weight: '250ml' },
  ],
  'cleaning-products': [
    { bg: '#0E5A56', stripe: '#FF6A1F', brand: 'DETERGENT', sub: 'LIQUID', light: true, motif: 'detergent', weight: '1L' },
    { bg: '#F0E5D2', stripe: '#FF6A1F', brand: 'SPRAY', sub: 'LEMON CLEAN', light: false, motif: 'spray', weight: '500ml' },
    { bg: '#D98E1F', stripe: '#013230', brand: 'DISH GEL', sub: 'LIME POWER', light: false, motif: 'detergent', weight: '500ml' },
    { bg: '#013230', stripe: '#FF6A1F', brand: 'FLOOR', sub: 'PINE FRESH', light: true, motif: 'spray', weight: '1L' },
  ],
};

/**
 * Helper to create a realistic handled jug (cooking oil jerrycan OR laundry detergent jug).
 */
function buildHandledJug(
  bodyGeo: THREE.BufferGeometry,
  handleGeo: THREE.BufferGeometry,
  collarGeo: THREE.BufferGeometry,
  capGeo: THREE.BufferGeometry,
  bodyMat: THREE.Material,
  capMat: THREE.Material,
  labelMat: THREE.Material,
  labelGeo: THREE.BufferGeometry,
  scaleH: number,
  bodyH: number,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.scale.set(1, scaleH, 1);
  body.position.y = (bodyH * scaleH) / 2;
  body.castShadow = true;
  g.add(body);

  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.set(0, bodyH * scaleH * 0.44, 0.088);
  g.add(label);

  // Integrated arched side handle
  const handle = new THREE.Mesh(handleGeo, bodyMat);
  handle.position.set(0.088, bodyH * scaleH * 0.68, 0);
  g.add(handle);

  const collar = new THREE.Mesh(collarGeo, capMat);
  collar.position.set(-0.045, bodyH * scaleH + 0.016, 0);
  g.add(collar);

  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.set(-0.045, bodyH * scaleH + 0.048, 0);
  g.add(cap);
  return g;
}

/**
 * Realistic retail merchandising for gondola aisles (all non-produce, non-cooler categories).
 */
export function populateGondolaShelfRow(
  group: THREE.Group,
  category: Category,
  shelfTopY: number,
  bayW: number,
  sideSign: 1 | -1,
  shelfIndex: number,
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
  rand: () => number,
) {
  const usableW = bayW - 0.36;
  const slug = category.slug;
  const specs = CATEGORY_PACK_SPECS[slug] || CATEGORY_PACK_SPECS.groceries;

  const packMats = specs.map((sp) => {
    const tex = trackTex(
      tracker,
      createPackageLabelTexture(sp.bg, sp.stripe, sp.brand, sp.sub, sp.light, maxAnisotropy, {
        motif: sp.motif,
        weight: sp.weight,
      }),
    );
    return trackMat(
      tracker,
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: slug === 'snacks-beverages' ? 0.32 : 0.56,
        metalness: slug === 'snacks-beverages' ? 0.12 : 0.04,
      }),
    );
  });

  // Reusable specialty materials
  const clearGlassMat = trackMat(
    tracker,
    new THREE.MeshPhysicalMaterial({
      color: '#EAF3F1',
      roughness: 0.12,
      metalness: 0.04,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );
  const amberGlassMat = trackMat(
    tracker,
    new THREE.MeshPhysicalMaterial({
      color: '#A96114',
      roughness: 0.14,
      metalness: 0.06,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
  );
  const oliveTintMat = trackMat(
    tracker,
    new THREE.MeshPhysicalMaterial({
      color: '#325229',
      roughness: 0.18,
      metalness: 0.05,
      clearcoat: 0.85,
    }),
  );
  const creamPlasticMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#F3EBDD', roughness: 0.34, metalness: 0.04 }),
  );
  const tealPlasticMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#0A4D49', roughness: 0.32, metalness: 0.06 }),
  );
  const goldenOilMat = trackMat(
    tracker,
    new THREE.MeshPhysicalMaterial({ color: '#E0A11B', roughness: 0.22, metalness: 0.05, clearcoat: 0.65 }),
  );
  const crimsonMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#B93416', roughness: 0.34, metalness: 0.06 }),
  );
  const foilTrimMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#D9DFDF', roughness: 0.2, metalness: 0.88 }),
  );
  const tissuePaperMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#FAF8F4', roughness: 0.85 }),
  );

  // Reusable shared geometries
  const pillowBagGeo = trackGeo(tracker, createPillowBagGeometry(0.24, 0.3, 0.1));
  const smallPillowGeo = trackGeo(tracker, createPillowBagGeometry(0.19, 0.25, 0.08));
  const crimpGeo = trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.022, 0.016));
  const smallCrimpGeo = trackGeo(tracker, new THREE.BoxGeometry(0.19, 0.018, 0.014));
  const spiceTinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.072, 0.072, 0.17, 16));
  const tinLidGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.076, 0.076, 0.024, 16));
  const jarOuterGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.068, 0.068, 0.22, 16));
  const jarFillGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.058, 0.058, 0.18, 12));
  const jarCapGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.06, 0.06, 0.036, 16));
  const bottleGeo = trackGeo(tracker, createBottleProfile(0.34, 0.066, 0.024));
  const tallPumpBottleGeo = trackGeo(tracker, createBottleProfile(0.32, 0.07, 0.024));
  const jugBodyGeo = trackGeo(tracker, new THREE.BoxGeometry(0.2, 0.31, 0.17));
  const jugHandleGeo = trackGeo(tracker, new THREE.TorusGeometry(0.048, 0.016, 8, 14, Math.PI * 1.1));
  const jugCollarGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.036, 0.034, 12));
  const jugCapGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.036, 0.034, 0.04, 12));
  const jugLabelGeo = trackGeo(tracker, new THREE.PlaneGeometry(0.17, 0.19));
  const wrapLabelGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.068, 0.068, 0.12, 14, 1, true));
  const boxGeo = trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.28, 0.13));
  const flourBagGeo = trackGeo(tracker, createRiceSackGeometry(0.28, 0.33, 0.16));
  const tissueBoxGeo = trackGeo(tracker, new THREE.BoxGeometry(0.28, 0.13, 0.16));
  const tissuePlumeGeo = trackGeo(tracker, new THREE.ConeGeometry(0.055, 0.09, 6));
  const biscuitBoxGeo = trackGeo(tracker, new THREE.BoxGeometry(0.31, 0.14, 0.11));
  const canBodyGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.054, 0.054, 0.19, 16));
  const canRimGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.05, 0.054, 0.018, 16));
  const juiceBrickGeo = trackGeo(tracker, new THREE.BoxGeometry(0.13, 0.29, 0.11));
  const sprayNeckGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.038, 0.08, 10));
  const sprayHeadGeo = trackGeo(tracker, new THREE.BoxGeometry(0.09, 0.042, 0.034));
  const sprayTriggerGeo = trackGeo(tracker, new THREE.BoxGeometry(0.016, 0.055, 0.022));
  const pumpStemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.016, 0.016, 0.055, 8));
  const pumpSpoutGeo = trackGeo(tracker, new THREE.BoxGeometry(0.072, 0.018, 0.02));
  const soapBoxGeo = trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.068, 0.11));
  const tubeGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.044, 0.028, 0.22, 12));
  const tubeFlipCapGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.034, 12));
  const paperRollGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.078, 0.078, 0.31, 14));
  const paperCoreGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.028, 0.028, 0.316, 10));

  // Rice & Grains specialty woven sacks + transparent grain canisters
  const sackSpecs = [
    { brand: 'BASMATI', wt: '5 KG', accent: '#013230' },
    { brand: 'SONA MASOORI', wt: '10 KG', accent: '#FF6A1F' },
    { brand: 'BROWN RICE', wt: '5 KG', accent: '#8A4E1D' },
  ];
  const sackMats =
    slug === 'rice-grains'
      ? sackSpecs.map((s) =>
          trackMat(
            tracker,
            new THREE.MeshStandardMaterial({
              map: trackTex(tracker, createWovenSackTexture(s.brand, s.wt, s.accent, maxAnisotropy)),
              roughness: 0.9,
              metalness: 0.0,
            }),
          ),
        )
      : [];
  const riceSackGeo = trackGeo(tracker, createRiceSackGeometry(0.36, 0.23, 0.24));

  const grainFillMats =
    slug === 'rice-grains' || slug === 'masala-spices'
      ? [
          trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createGrainFillTexture('#F4EEDB', '#FFFFFF', '#E2D6B8', true, maxAnisotropy, 101)), roughness: 0.78 })),
          trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createGrainFillTexture('#E4B429', '#F4CD55', '#C79215', false, maxAnisotropy, 202)), roughness: 0.76 })),
          trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createGrainFillTexture('#C86D1F', '#DF8332', '#9C4D10', false, maxAnisotropy, 303)), roughness: 0.76 })),
          trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createGrainFillTexture('#D2C09E', '#E3D3B3', '#B59E74', true, maxAnisotropy, 404)), roughness: 0.85 })),
        ]
      : [];

  const canisterOuterGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.088, 0.088, 0.34, 16));
  const canisterFillGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.076, 0.076, 0.28, 14));
  const canisterLidGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.092, 0.092, 0.036, 16));
  const canisterLabelGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.09, 0.09, 0.11, 14, 1, true, -0.9, 1.8));

  // Foil snack pouches
  const foilMats =
    slug === 'snacks-beverages' || slug === 'masala-spices'
      ? slug === 'snacks-beverages'
        ? [
            trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createFoilPouchTexture('#FF6A1F', '#013230', 'CRISP', 'MASALA', 'chip', maxAnisotropy)), roughness: 0.26, metalness: 0.32 })),
            trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createFoilPouchTexture('#013230', '#FF6A1F', 'CRISP', 'PUDINA', 'chip', maxAnisotropy)), roughness: 0.26, metalness: 0.32 })),
            trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createFoilPouchTexture('#E8A825', '#B93416', 'CRISP', 'SALTED', 'chip', maxAnisotropy)), roughness: 0.26, metalness: 0.32 })),
          ]
        : [
            trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createFoilPouchTexture('#E3A41E', '#013230', 'PURE', 'TURMERIC', 'spice', maxAnisotropy)), roughness: 0.38, metalness: 0.18 })),
            trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createFoilPouchTexture('#B93416', '#013230', 'PURE', 'CHILLI', 'spice', maxAnisotropy)), roughness: 0.38, metalness: 0.18 })),
            trackMat(tracker, new THREE.MeshStandardMaterial({ map: trackTex(tracker, createFoilPouchTexture('#2F6C42', '#FF6A1F', 'PURE', 'CORIANDER', 'spice', maxAnisotropy)), roughness: 0.38, metalness: 0.18 })),
          ]
      : [];

  const spiceInnerColors = ['#6D3E1C', '#4E6B2F', '#29221C', '#B93416'];
  const spiceInnerMats =
    slug === 'masala-spices'
      ? spiceInnerColors.map((hex) =>
          trackMat(tracker, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8 })),
        )
      : [];

  const slots = slug === 'rice-grains' && shelfIndex === 0 ? 6 : 8;
  const stepX = usableW / slots;

  for (let i = 0; i < slots; i += 1) {
    if (shelfIndex > 0 && rand() < 0.06) continue;

    const x = -usableW / 2 + stepX * (i + 0.5) + (rand() - 0.5) * 0.018;
    const zFront = sideSign * (0.31 + (rand() - 0.5) * 0.02);
    const zBack = sideSign * 0.125;
    const baseRotY = (sideSign === 1 ? 0 : Math.PI) + (rand() - 0.5) * 0.1;
    const mat = packMats[(i + shelfIndex) % packMats.length];

    const depths = slug === 'rice-grains' && shelfIndex === 0 ? [zFront] : [zFront, zBack];
    depths.forEach((z, dIdx) => {
      if (dIdx === 1 && rand() < 0.25) return;

      const item = new THREE.Group();
      item.position.set(x, shelfTopY, z);
      item.rotation.y = baseRotY;
      const scaleH = 0.92 + rand() * 0.14;

      if (slug === 'masala-spices') {
        if (shelfIndex === 0) {
          // Standing turmeric / chilli / coriander foil pouches
          const fMat = foilMats[(i + dIdx) % foilMats.length];
          const bag = new THREE.Mesh(smallPillowGeo, fMat);
          bag.scale.set(1, scaleH, 1);
          bag.position.y = (0.25 * scaleH) / 2;
          bag.castShadow = true;
          item.add(bag);
          const seal = new THREE.Mesh(smallCrimpGeo, fMat);
          seal.position.y = 0.25 * scaleH;
          item.add(seal);
        } else if (shelfIndex === 1) {
          // Flanged round metal spice tins
          const tin = new THREE.Mesh(spiceTinGeo, mat);
          tin.scale.set(1, scaleH, 1);
          tin.position.y = (0.17 * scaleH) / 2;
          tin.castShadow = true;
          item.add(tin);
          const lid = new THREE.Mesh(tinLidGeo, i % 2 === 0 ? palette.brushedBrass : palette.emeraldDark);
          lid.position.y = 0.17 * scaleH + 0.01;
          item.add(lid);
        } else {
          // Clear glass whole-spice jars (cinnamon, cardamom, peppercorn, chilli)
          const fill = new THREE.Mesh(jarFillGeo, spiceInnerMats[(i + shelfIndex) % spiceInnerMats.length]);
          fill.scale.set(1, scaleH * 0.88, 1);
          fill.position.y = (0.18 * scaleH * 0.88) / 2 + 0.012;
          item.add(fill);
          const jar = new THREE.Mesh(jarOuterGeo, clearGlassMat);
          jar.scale.set(1, scaleH, 1);
          jar.position.y = (0.22 * scaleH) / 2;
          item.add(jar);
          const wrap = new THREE.Mesh(canisterLabelGeo, mat);
          wrap.scale.set(0.77, 0.72, 0.77);
          wrap.position.y = 0.1 * scaleH;
          item.add(wrap);
          const cap = new THREE.Mesh(jarCapGeo, palette.brushedBrass);
          cap.position.y = 0.22 * scaleH + 0.015;
          item.add(cap);
        }
      } else if (slug === 'rice-grains') {
        if (shelfIndex === 0) {
          // Stacked woven burlap rice sacks (2-high pile)
          const sMat = sackMats[i % sackMats.length];
          const bottomSack = new THREE.Mesh(riceSackGeo, sMat);
          bottomSack.position.set(0, 0.115, -0.02);
          bottomSack.rotation.y = (rand() - 0.5) * 0.08;
          bottomSack.castShadow = true;
          item.add(bottomSack);
          if (i % 3 !== 2) {
            const topSack = new THREE.Mesh(riceSackGeo, sMat);
            topSack.scale.set(0.92, 0.9, 0.92);
            topSack.position.set((rand() - 0.5) * 0.03, 0.31, -0.04);
            topSack.rotation.y = (rand() - 0.5) * 0.16;
            topSack.castShadow = true;
            item.add(topSack);
          }
        } else {
          // Tall transparent grain canisters (basmati, toor dal, masoor, oats)
          const gMat = grainFillMats[(i + shelfIndex) % grainFillMats.length];
          const fill = new THREE.Mesh(canisterFillGeo, gMat);
          const fillScale = 0.72 + rand() * 0.24;
          fill.scale.set(1, fillScale * scaleH, 1);
          fill.position.y = (0.28 * fillScale * scaleH) / 2 + 0.012;
          item.add(fill);
          const shell = new THREE.Mesh(canisterOuterGeo, clearGlassMat);
          shell.scale.set(1, scaleH, 1);
          shell.position.y = (0.34 * scaleH) / 2;
          item.add(shell);
          const label = new THREE.Mesh(canisterLabelGeo, mat);
          label.position.y = 0.14 * scaleH;
          item.add(label);
          const lid = new THREE.Mesh(canisterLidGeo, i % 2 === 0 ? palette.emeraldMetal : palette.brushedBrass);
          lid.position.y = 0.34 * scaleH + 0.014;
          item.add(lid);
        }
      } else if (slug === 'groceries') {
        if (shelfIndex === 0 && i % 2 === 0) {
          // Handled cooking oil jerrycan
          const jug = buildHandledJug(
            jugBodyGeo,
            jugHandleGeo,
            jugCollarGeo,
            jugCapGeo,
            i % 4 === 0 ? goldenOilMat : creamPlasticMat,
            palette.orangeAccent,
            mat,
            jugLabelGeo,
            scaleH,
            0.31,
          );
          item.add(jug);
        } else if (shelfIndex === 0) {
          // Gusseted flour / atta / sugar bag
          const bag = new THREE.Mesh(flourBagGeo, mat);
          bag.scale.set(0.95, scaleH, 0.95);
          bag.position.y = (0.33 * scaleH) / 2;
          bag.castShadow = true;
          item.add(bag);
        } else if (i % 3 === 0) {
          // Contoured olive / cooking oil glass bottle with foil neck
          const bottle = new THREE.Mesh(bottleGeo, i % 2 === 0 ? oliveTintMat : amberGlassMat);
          bottle.scale.set(1, scaleH, 1);
          bottle.castShadow = true;
          item.add(bottle);
          const label = new THREE.Mesh(wrapLabelGeo, mat);
          label.position.y = 0.14 * scaleH;
          item.add(label);
          const cap = new THREE.Mesh(jarCapGeo, palette.brushedBrass);
          cap.scale.set(0.45, 0.9, 0.45);
          cap.position.y = 0.34 * scaleH + 0.012;
          item.add(cap);
        } else if (i % 3 === 1) {
          // Honey & sauce barrel jar with striped label
          const jar = new THREE.Mesh(jarOuterGeo, i % 2 === 0 ? amberGlassMat : crimsonMat);
          jar.scale.set(1.12, scaleH * 1.05, 1.12);
          jar.position.y = (0.22 * scaleH * 1.05) / 2;
          jar.castShadow = true;
          item.add(jar);
          const label = new THREE.Mesh(canisterLabelGeo, mat);
          label.scale.set(0.88, 0.85, 0.88);
          label.position.y = 0.11 * scaleH;
          item.add(label);
          const lid = new THREE.Mesh(jarCapGeo, palette.creamPlinth);
          lid.scale.set(1.08, 0.85, 1.08);
          lid.position.y = 0.22 * scaleH * 1.05 + 0.012;
          item.add(lid);
        } else {
          // Boxed pantry carton
          const box = new THREE.Mesh(boxGeo, mat);
          box.scale.set(0.88, scaleH, 0.9);
          box.position.y = (0.28 * scaleH) / 2;
          box.castShadow = true;
          item.add(box);
        }
      } else if (slug === 'snacks-beverages') {
        if (shelfIndex <= 1 && i % 2 === 0) {
          // Sculpted pillow foil chip bag
          const fMat = foilMats[(i + shelfIndex) % foilMats.length];
          const bag = new THREE.Mesh(pillowBagGeo, fMat);
          bag.scale.set(0.95, scaleH, 0.95);
          bag.position.y = (0.3 * scaleH) / 2;
          bag.castShadow = true;
          item.add(bag);
          const topSeal = new THREE.Mesh(crimpGeo, fMat);
          topSeal.position.y = 0.3 * scaleH;
          item.add(topSeal);
        } else if (shelfIndex === 1) {
          // Horizontal biscuit carton box
          const bBox = new THREE.Mesh(biscuitBoxGeo, mat);
          bBox.position.y = 0.07;
          bBox.castShadow = true;
          item.add(bBox);
          if (i % 4 !== 3) {
            const bBox2 = new THREE.Mesh(biscuitBoxGeo, mat);
            bBox2.position.set(0.01, 0.21, 0);
            bBox2.castShadow = true;
            item.add(bBox2);
          }
        } else if (i % 2 === 0) {
          // Aluminum drink can with metallic silver rim
          const can = new THREE.Mesh(canBodyGeo, mat);
          can.scale.set(1, scaleH, 1);
          can.position.y = (0.19 * scaleH) / 2;
          can.castShadow = true;
          item.add(can);
          const rim = new THREE.Mesh(canRimGeo, foilTrimMat);
          rim.position.y = 0.19 * scaleH + 0.008;
          item.add(rim);
        } else {
          // Tall juice Tetra Pak carton with screw cap
          const brick = new THREE.Mesh(juiceBrickGeo, mat);
          brick.scale.set(1, scaleH, 1);
          brick.position.y = (0.29 * scaleH) / 2;
          brick.castShadow = true;
          item.add(brick);
          const cap = new THREE.Mesh(
            trackGeo(tracker, new THREE.CylinderGeometry(0.02, 0.02, 0.024, 10)),
            palette.creamPlinth,
          );
          cap.position.set(0.03, 0.29 * scaleH + 0.012, 0.02);
          item.add(cap);
        }
      } else if (slug === 'cleaning-products') {
        if (shelfIndex <= 1 && i % 2 === 0) {
          // Laundry detergent handled jug
          const jug = buildHandledJug(
            jugBodyGeo,
            jugHandleGeo,
            jugCollarGeo,
            jugCapGeo,
            i % 4 === 0 ? tealPlasticMat : palette.orangeAccent,
            palette.creamPlinth,
            mat,
            jugLabelGeo,
            scaleH,
            0.31,
          );
          item.add(jug);
        } else if (i % 2 === 1) {
          // Trigger spray bottle
          const body = new THREE.Mesh(tallPumpBottleGeo, i % 3 === 0 ? creamPlasticMat : mat);
          body.scale.set(0.95, scaleH * 0.85, 0.95);
          body.castShadow = true;
          item.add(body);
          const hTop = 0.32 * scaleH * 0.85;
          const neck = new THREE.Mesh(sprayNeckGeo, palette.emeraldMetal);
          neck.position.y = hTop + 0.02;
          item.add(neck);
          const head = new THREE.Mesh(sprayHeadGeo, palette.orangeAccent);
          head.position.set(0.022, hTop + 0.068, 0);
          item.add(head);
          const trig = new THREE.Mesh(sprayTriggerGeo, palette.creamPlinth);
          trig.position.set(0.042, hTop + 0.03, 0);
          trig.rotation.z = -0.35;
          item.add(trig);
        } else {
          // Dish gel / floor bottle
          const body = new THREE.Mesh(bottleGeo, mat);
          body.scale.set(1.05, scaleH * 0.94, 1.05);
          body.castShadow = true;
          item.add(body);
          const cap = new THREE.Mesh(jugCapGeo, palette.orangeAccent);
          cap.scale.set(0.75, 0.75, 0.75);
          cap.position.y = 0.34 * scaleH * 0.94 + 0.015;
          item.add(cap);
        }
      } else if (slug === 'personal-care') {
        if (i % 3 === 0) {
          // Shampoo / body wash pump bottle
          const bottle = new THREE.Mesh(tallPumpBottleGeo, i % 2 === 0 ? tealPlasticMat : amberGlassMat);
          bottle.scale.set(1, scaleH, 1);
          bottle.castShadow = true;
          item.add(bottle);
          const wrap = new THREE.Mesh(wrapLabelGeo, mat);
          wrap.position.y = 0.13 * scaleH;
          item.add(wrap);
          const stem = new THREE.Mesh(pumpStemGeo, palette.creamPlinth);
          stem.position.y = 0.32 * scaleH + 0.022;
          item.add(stem);
          const spout = new THREE.Mesh(pumpSpoutGeo, palette.creamPlinth);
          spout.position.set(0.032, 0.32 * scaleH + 0.046, 0);
          item.add(spout);
        } else if (i % 3 === 1) {
          // Stacked flat bar soap cartons
          for (let st = 0; st < 2; st += 1) {
            const soap = new THREE.Mesh(soapBoxGeo, mat);
            soap.position.y = 0.034 + st * 0.07;
            soap.rotation.y = (rand() - 0.5) * 0.08;
            soap.castShadow = true;
            item.add(soap);
          }
        } else {
          // Inverted lotion flip-cap tube
          const cap = new THREE.Mesh(tubeFlipCapGeo, palette.emeraldMetal);
          cap.position.y = 0.017;
          item.add(cap);
          const tube = new THREE.Mesh(tubeGeo, mat);
          tube.scale.set(1, scaleH, 1);
          tube.position.y = 0.034 + (0.22 * scaleH) / 2;
          tube.castShadow = true;
          item.add(tube);
        }
      } else if (slug === 'home-essentials') {
        if (i % 3 === 0) {
          // Boxed facial tissue carton with sticking-out white tissue plume
          const tBox = new THREE.Mesh(tissueBoxGeo, mat);
          tBox.position.y = 0.065;
          tBox.castShadow = true;
          item.add(tBox);
          const plume = new THREE.Mesh(tissuePlumeGeo, tissuePaperMat);
          plume.scale.set(1.2, 1, 0.45);
          plume.position.y = 0.16;
          plume.rotation.z = (rand() - 0.5) * 0.2;
          item.add(plume);
        } else if (i % 3 === 1) {
          // Paper / kitchen towel roll pack
          const roll = new THREE.Mesh(paperRollGeo, tissuePaperMat);
          roll.scale.set(1, scaleH, 1);
          roll.position.y = (0.31 * scaleH) / 2;
          roll.castShadow = true;
          item.add(roll);
          const core = new THREE.Mesh(paperCoreGeo, palette.oakWood);
          core.scale.set(1, scaleH, 1);
          core.position.y = (0.31 * scaleH) / 2;
          item.add(core);
          const band = new THREE.Mesh(wrapLabelGeo, mat);
          band.scale.set(1.18, 1.15, 1.18);
          band.position.y = (0.31 * scaleH) / 2;
          item.add(band);
        } else {
          // Clear airtight storage canister with teal lid
          const tub = new THREE.Mesh(boxGeo, clearGlassMat);
          tub.scale.set(0.84, 0.72 * scaleH, 1.1);
          tub.position.y = (0.28 * 0.72 * scaleH) / 2;
          item.add(tub);
          const lid = new THREE.Mesh(
            trackGeo(tracker, new THREE.BoxGeometry(0.215, 0.032, 0.155)),
            palette.emeraldMetal,
          );
          lid.position.y = 0.28 * 0.72 * scaleH + 0.014;
          item.add(lid);
        }
      } else {
        const box = new THREE.Mesh(boxGeo, mat);
        box.scale.set(0.9, scaleH, 0.9);
        box.position.y = (0.28 * scaleH) / 2;
        box.castShadow = true;
        item.add(box);
      }

      group.add(item);
    });
  }
}

/**
 * Populate a single refrigerated dairy cooler shelf with realistic chilled products.
 */
export function populateDairyCoolerShelf(
  group: THREE.Group,
  shelfTopY: number,
  shelfIndex: number,
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
) {
  const milkGlassMat = trackMat(
    tracker,
    new THREE.MeshPhysicalMaterial({ color: '#FAF6EE', roughness: 0.14, clearcoat: 0.9 }),
  );
  const milkCartonTex = trackTex(
    tracker,
    createPackageLabelTexture('#F3EBDD', '#013230', 'FARM MILK', 'FULL CREAM', false, maxAnisotropy, {
      motif: 'dairy',
      weight: '1L',
    }),
  );
  const tonedCartonTex = trackTex(
    tracker,
    createPackageLabelTexture('#E6F0ED', '#0E5A56', 'A2 MILK', 'FRESH TONED', false, maxAnisotropy, {
      motif: 'dairy',
      weight: '500ml',
    }),
  );
  const butterTex = trackTex(
    tracker,
    createPackageLabelTexture('#F5D76E', '#FF6A1F', 'BUTTER', 'SALTED', false, maxAnisotropy, {
      motif: 'butter',
      weight: '200g',
    }),
  );
  const cheeseTex = trackTex(
    tracker,
    createPackageLabelTexture('#FFCF6E', '#013230', 'CHEESE', 'SLICES', false, maxAnisotropy, {
      motif: 'cheese',
      weight: '10 sl',
    }),
  );
  const curdTex = trackTex(
    tracker,
    createPackageLabelTexture('#FAF6EE', '#013230', 'CURD', 'DAHI SET', false, maxAnisotropy, {
      motif: 'dairy',
      weight: '400g',
    }),
  );

  const milkCartonMat = trackMat(tracker, new THREE.MeshStandardMaterial({ map: milkCartonTex, roughness: 0.4 }));
  const tonedCartonMat = trackMat(tracker, new THREE.MeshStandardMaterial({ map: tonedCartonTex, roughness: 0.4 }));
  const butterMat = trackMat(tracker, new THREE.MeshStandardMaterial({ map: butterTex, roughness: 0.36, metalness: 0.15 }));
  const cheeseMat = trackMat(tracker, new THREE.MeshStandardMaterial({ map: cheeseTex, roughness: 0.34 }));
  const curdMat = trackMat(tracker, new THREE.MeshStandardMaterial({ map: curdTex, roughness: 0.28 }));

  const milkBottleGeo = trackGeo(tracker, createBottleProfile(0.32, 0.072, 0.03));
  const capGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 0.028, 12));
  const cartonBodyGeo = trackGeo(tracker, new THREE.BoxGeometry(0.15, 0.25, 0.15));
  const cartonRoofGeo = trackGeo(tracker, new THREE.ConeGeometry(0.106, 0.08, 4));
  const brickGeo = trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.28, 0.11));
  const butterGeo = trackGeo(tracker, new THREE.BoxGeometry(0.22, 0.085, 0.13));
  const cheeseGeo = trackGeo(tracker, new THREE.BoxGeometry(0.21, 0.045, 0.18));
  const tubGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.086, 0.068, 0.14, 14));
  const lidGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.092, 0.092, 0.022, 14));

  for (let i = 0; i < 8; i += 1) {
    const px = -1.24 + i * 0.35;
    if (shelfIndex === 0) {
      if (i < 4) {
        // Glass milk bottles with orange/emerald foil caps
        const bottle = new THREE.Mesh(milkBottleGeo, milkGlassMat);
        bottle.position.set(px, shelfTopY, 0.16);
        bottle.castShadow = true;
        group.add(bottle);
        const cap = new THREE.Mesh(capGeo, i % 2 === 0 ? palette.orangeAccent : palette.emeraldMetal);
        cap.position.set(px, shelfTopY + 0.32, 0.16);
        group.add(cap);
      } else {
        // Gable-top chilled milk cartons
        const cBody = new THREE.Mesh(cartonBodyGeo, i % 2 === 0 ? milkCartonMat : tonedCartonMat);
        cBody.position.set(px, shelfTopY + 0.125, 0.16);
        cBody.castShadow = true;
        group.add(cBody);
        const roof = new THREE.Mesh(cartonRoofGeo, i % 2 === 0 ? palette.emeraldMetal : palette.orangeAccent);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(px, shelfTopY + 0.29, 0.16);
        group.add(roof);
      }
    } else if (shelfIndex === 1) {
      // Tetra Pak milk & buttermilk bricks (front + back row)
      [0.18, 0.0].forEach((pz, r) => {
        const brick = new THREE.Mesh(brickGeo, (i + r) % 2 === 0 ? milkCartonMat : tonedCartonMat);
        brick.position.set(px, shelfTopY + 0.14, pz);
        brick.castShadow = true;
        group.add(brick);
        const spout = new THREE.Mesh(capGeo, palette.creamPlinth);
        spout.scale.set(0.55, 0.65, 0.55);
        spout.position.set(px + 0.03, shelfTopY + 0.29, pz + 0.02);
        group.add(spout);
      });
    } else {
      // Curd tubs, foil butter blocks, and flat sliced cheese packs
      if (i % 3 === 0) {
        const tub = new THREE.Mesh(tubGeo, curdMat);
        tub.position.set(px, shelfTopY + 0.07, 0.15);
        group.add(tub);
        const lid = new THREE.Mesh(lidGeo, palette.emeraldMetal);
        lid.position.set(px, shelfTopY + 0.15, 0.15);
        group.add(lid);
      } else if (i % 3 === 1) {
        for (let b = 0; b < 2; b += 1) {
          const brick = new THREE.Mesh(butterGeo, butterMat);
          brick.position.set(px, shelfTopY + 0.042 + b * 0.088, 0.15);
          group.add(brick);
        }
      } else {
        for (let c = 0; c < 3; c += 1) {
          const pack = new THREE.Mesh(cheeseGeo, cheeseMat);
          pack.position.set(px, shelfTopY + 0.023 + c * 0.048, 0.15);
          pack.rotation.y = (c - 1) * 0.06;
          group.add(pack);
        }
      }
    }
  }
}

/**
 * Populate a slatted wooden produce crate with realistic vegetables or fruits.
 */
export function populateProduceCrate(
  crate: THREE.Group,
  isFruits: boolean,
  col: number,
  maxAnisotropy: number,
  tracker: SupermarketResourceTracker,
  rand: () => number,
) {
  const tomatoMat = trackMat(
    tracker,
    new THREE.MeshPhysicalMaterial({
      map: trackTex(tracker, createFruitSkinTexture('#CC2929', '#A31717', maxAnisotropy, 11)),
      roughness: 0.24,
      clearcoat: 0.55,
    }),
  );
  const orangeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      map: trackTex(tracker, createFruitSkinTexture('#FF7A1F', '#D95400', maxAnisotropy, 22)),
      roughness: 0.52,
    }),
  );
  const appleMat = trackMat(
    tracker,
    new THREE.MeshPhysicalMaterial({
      map: trackTex(tracker, createFruitSkinTexture('#B92222', '#F2B84B', maxAnisotropy, 33)),
      roughness: 0.26,
      clearcoat: 0.5,
    }),
  );
  const bananaMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#F0C929', roughness: 0.46 }),
  );
  const bananaTipMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#4A3720', roughness: 0.8 }),
  );
  const carrotMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#EE6C18', roughness: 0.6 }),
  );
  const greensMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#2F7A31', roughness: 0.68 }),
  );
  const limeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#6DA832', roughness: 0.42 }),
  );
  const stemMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#3E5E24', roughness: 0.72 }),
  );

  const sphereGeo = trackGeo(tracker, new THREE.SphereGeometry(0.068, 12, 10));
  const carrotGeo = trackGeo(tracker, new THREE.ConeGeometry(0.032, 0.22, 10));
  const leafTuftGeo = trackGeo(tracker, new THREE.IcosahedronGeometry(0.072, 1));
  const stemGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.007, 0.009, 0.032, 6));
  const leafGeo = trackGeo(tracker, new THREE.BoxGeometry(0.038, 0.008, 0.018));
  const bananaGeo = trackGeo(tracker, createBananaGeometry());

  if (isFruits && col === 2) {
    // Unmistakable curved yellow banana bunches
    for (let b = 0; b < 4; b += 1) {
      const bunch = new THREE.Group();
      bunch.position.set(-0.2 + (b % 2) * 0.36, 0.1 + Math.floor(b / 2) * 0.07, -0.1 + Math.floor(b / 2) * 0.22);
      bunch.rotation.set(0.2 + rand() * 0.3, (rand() - 0.5) * 1.4, (rand() - 0.5) * 0.25);
      for (let f = 0; f < 4; f += 1) {
        const banana = new THREE.Mesh(bananaGeo, bananaMat);
        banana.position.set(0, f * 0.008, (f - 1.5) * 0.026);
        banana.rotation.z = (f - 1.5) * 0.05;
        banana.castShadow = true;
        bunch.add(banana);
      }
      const crown = new THREE.Mesh(trackGeo(tracker, new THREE.BoxGeometry(0.032, 0.028, 0.09)), bananaTipMat);
      crown.position.set(-0.088, 0.032, 0);
      bunch.add(crown);
      crate.add(bunch);
    }
    return;
  }

  for (let py = 0; py < 2; py += 1) {
    const countX = py === 0 ? 4 : 3;
    const countZ = py === 0 ? 3 : 2;
    for (let ix = 0; ix < countX; ix += 1) {
      for (let iz = 0; iz < countZ; iz += 1) {
        const px = (ix - (countX - 1) / 2) * 0.145 + (rand() - 0.5) * 0.022;
        const pz = (iz - (countZ - 1) / 2) * 0.145 + (rand() - 0.5) * 0.022;
        const yy = 0.08 + py * 0.088;

        if (!isFruits && col === 1) {
          // Carrots with green leafy tops
          const cGroup = new THREE.Group();
          cGroup.position.set(px, yy, pz);
          cGroup.rotation.set(Math.PI / 2 + (rand() - 0.5) * 0.3, rand() * Math.PI, 0);
          const carrot = new THREE.Mesh(carrotGeo, carrotMat);
          carrot.castShadow = true;
          cGroup.add(carrot);
          const top = new THREE.Mesh(leafGeo, greensMat);
          top.scale.set(1.2, 2.2, 1.4);
          top.position.set(0, -0.11, 0);
          cGroup.add(top);
          crate.add(cGroup);
        } else if (!isFruits && col >= 2) {
          // Leafy greens / spinach ruffled clusters
          const cluster = new THREE.Group();
          cluster.position.set(px, yy, pz);
          cluster.rotation.set(rand(), rand(), rand());
          const tuft = new THREE.Mesh(leafTuftGeo, greensMat);
          tuft.scale.set(1.18, 0.7, 1.0);
          tuft.castShadow = true;
          cluster.add(tuft);
          crate.add(cluster);
        } else {
          // Tomatoes, Oranges, Apples, or Limes with distinct proportions & stems/leaves
          const mat = isFruits
            ? col === 0
              ? orangeMat
              : col === 1
                ? appleMat
                : limeMat
            : tomatoMat;
          const sc = isFruits && col === 3 ? 0.68 + rand() * 0.12 : 0.9 + rand() * 0.2;
          const fruit = new THREE.Mesh(sphereGeo, mat);
          fruit.scale.set(sc, !isFruits ? sc * 0.84 : sc * 0.95, sc);
          fruit.position.set(px, yy, pz);
          fruit.castShadow = true;
          crate.add(fruit);

          const stem = new THREE.Mesh(stemGeo, isFruits && col === 1 ? bananaTipMat : stemMat);
          stem.position.set(px, yy + 0.064 * sc, pz);
          crate.add(stem);

          if ((isFruits && col === 1) || !isFruits) {
            const lf = new THREE.Mesh(leafGeo, stemMat);
            lf.position.set(px + 0.018, yy + 0.062 * sc, pz);
            lf.rotation.set(0.2, rand() * Math.PI, 0.35);
            crate.add(lf);
          }
        }
      }
    }
  }
}
