import * as THREE from 'three';
import type { Category } from '../../types';
import {
  createAisleSignTexture,
  createChalkCardTexture,
  createConveyorTexture,
  createLaneSignTexture,
  createPosScreenTexture,
} from './textures';
import {
  populateDairyCoolerShelf,
  populateGondolaShelfRow,
  populateProduceCrate,
} from './products';

export interface SupermarketResourceTracker {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
}

export interface SharedPalette {
  emeraldMetal: THREE.MeshStandardMaterial;
  emeraldDark: THREE.MeshStandardMaterial;
  oakWood: THREE.MeshStandardMaterial;
  creamPlinth: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshStandardMaterial;
  chromeSteel: THREE.MeshStandardMaterial;
  orangeAccent: THREE.MeshStandardMaterial;
  darkRubber: THREE.MeshStandardMaterial;
  pegboardMat: THREE.MeshStandardMaterial;
  priceStripMat: THREE.MeshStandardMaterial;
  glassPanel: THREE.MeshPhysicalMaterial;
  coolLed: THREE.MeshStandardMaterial;
}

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

function makeRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Triangular steel cantilever bracket under each wooden shelf
 */
function createBracketGeometry(depth: number, dropHeight: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(depth, 0);
  shape.lineTo(depth, -dropHeight * 0.28);
  shape.lineTo(depth * 0.14, -dropHeight);
  shape.lineTo(0, -dropHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-thickness / 2, 0, 0);
  return geo;
}

/**
 * Build overhead mounted category signboard anchored on two brass stanchions
 */
function attachCategorySign(
  parent: THREE.Group,
  category: Category,
  width: number,
  mountY: number,
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const signGroup = new THREE.Group();
  const stanchionH = 0.52;
  const poleGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.024, stanchionH, 12));
  const collarGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.054, 0.055, 12));

  [-width * 0.34, width * 0.34].forEach((px) => {
    const collar = new THREE.Mesh(collarGeo, palette.brushedBrass);
    collar.position.set(px, mountY + 0.028, 0);
    signGroup.add(collar);

    const pole = new THREE.Mesh(poleGeo, palette.chromeSteel);
    pole.position.set(px, mountY + stanchionH / 2, 0);
    pole.castShadow = true;
    signGroup.add(pole);
  });

  const signW = width * 0.9;
  const signH = 0.62;
  const signTex = trackTex(
    tracker,
    createAisleSignTexture(category.aisleNumber, category.name, category.shelfColor, maxAnisotropy),
  );
  const faceMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.38,
      metalness: 0.12,
      emissive: new THREE.Color('#062E2B'),
      emissiveIntensity: 0.35,
    }),
  );

  // Outer brass bezel + inner double-sided sign board
  const frameGeo = trackGeo(tracker, new THREE.BoxGeometry(signW + 0.07, signH + 0.07, 0.088));
  const frame = new THREE.Mesh(frameGeo, palette.emeraldMetal);
  frame.position.y = mountY + stanchionH + signH / 2 - 0.04;
  frame.castShadow = true;
  signGroup.add(frame);

  const plateGeo = trackGeo(tracker, new THREE.PlaneGeometry(signW, signH));
  const frontPlate = new THREE.Mesh(plateGeo, faceMat);
  frontPlate.position.set(0, frame.position.y, 0.048);
  signGroup.add(frontPlate);

  const backPlate = new THREE.Mesh(plateGeo, faceMat);
  backPlate.position.set(0, frame.position.y, -0.048);
  backPlate.rotation.y = Math.PI;
  signGroup.add(backPlate);

  parent.add(signGroup);
  return signGroup;
}

/**
 * 1. Professionally Modeled Double-Sided Supermarket Gondola Display Rack
 */
export function buildGondolaRack(
  category: Category,
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const group = new THREE.Group();
  const rand = makeRand(category.aisleNumber * 7919);

  const bayW = 3.25;
  const rackH = 2.38;
  const baseD = 1.12;
  const shelfD = 0.44;
  const shelfT = 0.036;

  // Rubber leveling feet flush on y = 0
  const footGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.045, 0.052, 0.03, 10));
  [
    [-bayW / 2 + 0.14, -baseD / 2 + 0.12],
    [bayW / 2 - 0.14, -baseD / 2 + 0.12],
    [-bayW / 2 + 0.14, baseD / 2 - 0.12],
    [bayW / 2 - 0.14, baseD / 2 - 0.12],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, palette.darkRubber);
    foot.position.set(fx, 0.015, fz);
    group.add(foot);
  });

  // Recessed kickplate plinth base
  const kickGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW - 0.12, 0.16, baseD - 0.08));
  const kick = new THREE.Mesh(kickGeo, palette.emeraldDark);
  kick.position.y = 0.11;
  kick.castShadow = true;
  kick.receiveShadow = true;
  group.add(kick);

  // Cream bottom base deck
  const baseDeckGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW, 0.045, baseD));
  const baseDeck = new THREE.Mesh(baseDeckGeo, palette.oakWood);
  baseDeck.position.y = 0.21;
  baseDeck.castShadow = true;
  baseDeck.receiveShadow = true;
  group.add(baseDeck);

  // Central slotted pegboard core panel
  const backGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW - 0.12, rackH - 0.22, 0.055));
  const back = new THREE.Mesh(backGeo, palette.pegboardMat);
  back.position.y = 0.22 + (rackH - 0.22) / 2;
  back.castShadow = true;
  back.receiveShadow = true;
  group.add(back);

  // Heavy structural slotted steel vertical uprights (left, center, right)
  const postGeo = trackGeo(tracker, new THREE.BoxGeometry(0.068, rackH, 0.095));
  [-bayW / 2 + 0.035, 0, bayW / 2 - 0.035].forEach((px) => {
    const post = new THREE.Mesh(postGeo, palette.emeraldMetal);
    post.position.set(px, rackH / 2, 0);
    post.castShadow = true;
    group.add(post);
  });

  // Top emerald canopy cap rail
  const capGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW + 0.08, 0.075, 0.18));
  const cap = new THREE.Mesh(capGeo, palette.emeraldMetal);
  cap.position.y = rackH + 0.03;
  cap.castShadow = true;
  group.add(cap);

  // Side framed decorative wood-inset end panels
  const sideFrameGeo = trackGeo(tracker, new THREE.BoxGeometry(0.045, rackH - 0.18, baseD));
  const sideInsetGeo = trackGeo(tracker, new THREE.BoxGeometry(0.055, rackH - 0.42, baseD - 0.22));
  [-bayW / 2 + 0.02, bayW / 2 - 0.02].forEach((sx) => {
    const sf = new THREE.Mesh(sideFrameGeo, palette.emeraldMetal);
    sf.position.set(sx, 0.16 + (rackH - 0.18) / 2, 0);
    sf.castShadow = true;
    group.add(sf);

    const si = new THREE.Mesh(sideInsetGeo, palette.oakWood);
    si.position.set(sx, 0.2 + (rackH - 0.42) / 2, 0);
    group.add(si);
  });

  // 4 Double-sided wooden shelves with steel cantilever brackets & electronic price rails
  const shelfYLevels = [0.24, 0.82, 1.38, 1.92];
  const shelfGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW - 0.12, shelfT, shelfD));
  const railGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW - 0.12, 0.05, 0.014));
  const bracketGeo = trackGeo(tracker, createBracketGeometry(shelfD - 0.04, 0.14, 0.02));
  const lipGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW - 0.14, 0.022, 0.012));

  shelfYLevels.forEach((topY, idx) => {
    ([1, -1] as (1 | -1)[]).forEach((sideSign) => {
      if (idx > 0) {
        const shelf = new THREE.Mesh(shelfGeo, palette.oakWood);
        shelf.position.set(0, topY - shelfT / 2, sideSign * (shelfD / 2 + 0.028));
        shelf.castShadow = true;
        shelf.receiveShadow = true;
        group.add(shelf);

        // Angled metal brackets anchoring shelf to uprights
        [-bayW / 2 + 0.12, 0, bayW / 2 - 0.12].forEach((bx) => {
          const bracket = new THREE.Mesh(bracketGeo, palette.emeraldDark);
          bracket.position.set(bx, topY - shelfT, sideSign * 0.03);
          if (sideSign === -1) bracket.rotation.y = Math.PI;
          group.add(bracket);
        });
      }

      // Front ticket molding price strip
      const priceRail = new THREE.Mesh(railGeo, palette.priceStripMat);
      priceRail.position.set(0, topY - 0.016, sideSign * (idx === 0 ? baseD / 2 + 0.008 : shelfD + 0.036));
      if (sideSign === -1) priceRail.rotation.y = Math.PI;
      group.add(priceRail);

      // Brushed brass retainer wire lip
      const lip = new THREE.Mesh(lipGeo, palette.brushedBrass);
      lip.position.set(0, topY + 0.015, sideSign * (idx === 0 ? baseD / 2 - 0.02 : shelfD + 0.02));
      group.add(lip);

      populateGondolaShelfRow(
        group,
        category,
        topY,
        bayW,
        sideSign,
        idx,
        maxAnisotropy,
        palette,
        tracker,
        rand,
      );
    });
  });

  // Overhead Mounted Category Signboard (tracked for smart occluder auto-fade)
  const signGroup = attachCategorySign(group, category, bayW, rackH + 0.06, maxAnisotropy, palette, tracker);
  group.userData.signGroup = signGroup;

  // Hit proxy on layer 1
  const hitGeo = trackGeo(tracker, new THREE.BoxGeometry(bayW + 0.25, rackH + 1.35, baseD + 0.35));
  const hitMat = trackMat(tracker, new THREE.MeshBasicMaterial({ visible: false }));
  const hit = new THREE.Mesh(hitGeo, hitMat);
  hit.position.y = (rackH + 1.35) / 2;
  hit.layers.set(1);
  hit.userData = { categoryId: category.id, aisleNumber: category.aisleNumber };
  group.add(hit);

  return group;
}

/**
 * 2. Realistic Slanted Wooden Fresh Produce Display Table (Vegetables & Fruits)
 */
export function buildProduceStand(
  category: Category,
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const group = new THREE.Group();
  const isFruits = category.slug === 'fruits';
  const rand = makeRand(category.aisleNumber * 3571);

  const standW = 3.2;
  const standD = 1.55;
  const deckH = 0.88;

  // Emerald powder-coated steel frame legs + cross braces
  const legGeo = trackGeo(tracker, new THREE.BoxGeometry(0.08, deckH, 0.08));
  const footGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.05, 0.055, 0.03, 10));
  [
    [-standW / 2 + 0.14, -standD / 2 + 0.14],
    [standW / 2 - 0.14, -standD / 2 + 0.14],
    [-standW / 2 + 0.14, standD / 2 - 0.14],
    [standW / 2 - 0.14, standD / 2 - 0.14],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, palette.emeraldMetal);
    leg.position.set(lx, deckH / 2, lz);
    leg.castShadow = true;
    group.add(leg);

    const foot = new THREE.Mesh(footGeo, palette.darkRubber);
    foot.position.set(lx, 0.015, lz);
    group.add(foot);
  });

  // Lower slatted storage skirt
  const lowerShelfGeo = trackGeo(tracker, new THREE.BoxGeometry(standW - 0.22, 0.045, standD - 0.24));
  const lowerShelf = new THREE.Mesh(lowerShelfGeo, palette.oakWood);
  lowerShelf.position.y = 0.28;
  lowerShelf.receiveShadow = true;
  group.add(lowerShelf);

  // Main oak apron frame + center divider
  const tableGeo = trackGeo(tracker, new THREE.BoxGeometry(standW, 0.12, standD));
  const table = new THREE.Mesh(tableGeo, palette.emeraldMetal);
  table.position.y = deckH;
  table.castShadow = true;
  table.receiveShadow = true;
  group.add(table);

  // Slatted wooden produce crates arranged in two angled rows
  const crateW = 0.72;
  const crateD = 0.62;
  const crateH = 0.18;
  const crateMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#B78A5B', roughness: 0.78, metalness: 0.0 }),
  );
  const crateBaseGeo = trackGeo(tracker, new THREE.BoxGeometry(crateW, 0.025, crateD));
  const sideRailGeo = trackGeo(tracker, new THREE.BoxGeometry(crateW, crateH, 0.025));
  const endRailGeo = trackGeo(tracker, new THREE.BoxGeometry(0.025, crateH, crateD));

  const labels: [string, string, string][] = isFruits
    ? [
        ['Oranges', '₹118/kg', '#FF6A1F'],
        ['Apples', '₹195/kg', '#B92222'],
        ['Bananas', '₹64/dz', '#D4A017'],
        ['Limes', '₹45/pk', '#4F8A28'],
      ]
    : [
        ['Tomatoes', '₹48/kg', '#C62828'],
        ['Carrots', '₹55/kg', '#E66718'],
        ['Spinach', '₹30/bn', '#2E7D32'],
        ['Greens', '₹38/bn', '#3E8E41'],
      ];

  for (let row = 0; row < 2; row += 1) {
    const tilt = row === 0 ? 0.14 : -0.14;
    const zOffset = row === 0 ? 0.38 : -0.38;

    for (let col = 0; col < 4; col += 1) {
      const crate = new THREE.Group();
      crate.position.set(-1.14 + col * 0.76, deckH + 0.1, zOffset);
      crate.rotation.x = tilt;

      const base = new THREE.Mesh(crateBaseGeo, crateMat);
      base.position.y = 0.012;
      base.receiveShadow = true;
      crate.add(base);

      [-crateD / 2 + 0.012, crateD / 2 - 0.012].forEach((cz) => {
        const sr = new THREE.Mesh(sideRailGeo, crateMat);
        sr.position.set(0, crateH / 2, cz);
        sr.castShadow = true;
        crate.add(sr);
      });
      [-crateW / 2 + 0.012, crateW / 2 - 0.012].forEach((cx) => {
        const er = new THREE.Mesh(endRailGeo, crateMat);
        er.position.set(cx, crateH / 2, 0);
        er.castShadow = true;
        crate.add(er);
      });

      populateProduceCrate(crate, isFruits, col, maxAnisotropy, tracker, rand);

      // Color-coded chalk price clip card on front row crates
      if (row === 0) {
        const [lbl, pr, accent] = labels[col];
        const cardTex = trackTex(tracker, createChalkCardTexture(lbl, pr, maxAnisotropy, accent));
        const cardMat = trackMat(tracker, new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.7 }));
        const card = new THREE.Mesh(trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.19, 0.015)), cardMat);
        card.position.set(0, 0.34, crateD / 2 - 0.01);
        card.rotation.x = -0.35;
        crate.add(card);
      }

      group.add(crate);
    }
  }

  // Tall steel canopy posts supporting overhead aisle signage
  const signSupportGroup = new THREE.Group();
  const canopyPostGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.032, 1.48, 12));
  [-standW / 2 + 0.25, standW / 2 - 0.25].forEach((px) => {
    const cp = new THREE.Mesh(canopyPostGeo, palette.emeraldMetal);
    cp.position.set(px, deckH + 0.74, 0);
    cp.castShadow = true;
    signSupportGroup.add(cp);
  });

  attachCategorySign(signSupportGroup, category, standW, 2.34, maxAnisotropy, palette, tracker);
  group.add(signSupportGroup);
  group.userData.signGroup = signSupportGroup;

  const hitGeo = trackGeo(tracker, new THREE.BoxGeometry(standW + 0.3, 3.6, standD + 0.3));
  const hitMat = trackMat(tracker, new THREE.MeshBasicMaterial({ visible: false }));
  const hit = new THREE.Mesh(hitGeo, hitMat);
  hit.position.y = 1.8;
  hit.layers.set(1);
  hit.userData = { categoryId: category.id, aisleNumber: category.aisleNumber };
  group.add(hit);

  return group;
}

/**
 * 3. Realistic Refrigerated Open-Front Dairy Multideck Cooler
 */
export function buildDairyCooler(
  category: Category,
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const group = new THREE.Group();
  const w = 3.2;
  const h = 2.42;
  const d = 1.02;

  // Ventilated base cabinet with cream grille
  const baseGeo = trackGeo(tracker, new THREE.BoxGeometry(w, 0.48, d));
  const base = new THREE.Mesh(baseGeo, palette.emeraldMetal);
  base.position.y = 0.24;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const grilleGeo = trackGeo(tracker, new THREE.BoxGeometry(w - 0.28, 0.14, 0.03));
  const grille = new THREE.Mesh(grilleGeo, palette.chromeSteel);
  grille.position.set(0, 0.16, d / 2 + 0.01);
  group.add(grille);

  // Rear insulated white/cream interior wall
  const backWall = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(w, h, 0.14)),
    palette.emeraldMetal,
  );
  backWall.position.set(0, h / 2, -d / 2 + 0.07);
  backWall.castShadow = true;
  group.add(backWall);

  const liner = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(w - 0.14, h - 0.56, 0.04)),
    palette.creamPlinth,
  );
  liner.position.set(0, 0.52 + (h - 0.56) / 2, -d / 2 + 0.16);
  group.add(liner);

  // Top canopy hood with integrated LED bar
  const hood = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(w + 0.04, 0.26, d)),
    palette.emeraldMetal,
  );
  hood.position.y = h - 0.13;
  hood.castShadow = true;
  group.add(hood);

  // Side tempered glass end panels
  const glassSideGeo = trackGeo(tracker, new THREE.BoxGeometry(0.035, h - 0.65, d - 0.14));
  [-w / 2 + 0.02, w / 2 - 0.02].forEach((sx) => {
    const gp = new THREE.Mesh(glassSideGeo, palette.glassPanel);
    gp.position.set(sx, 0.48 + (h - 0.65) / 2, 0.03);
    group.add(gp);
  });

  // 3 Refrigerated Shelves + Milk Bottles + Cartons + Tetra Packs + Curd Tubs + Butter + Cheese
  const shelfLevels = [0.52, 1.08, 1.62];
  const shelfGeo = trackGeo(tracker, new THREE.BoxGeometry(w - 0.16, 0.035, d - 0.24));
  const ledGeo = trackGeo(tracker, new THREE.BoxGeometry(w - 0.24, 0.022, 0.04));

  shelfLevels.forEach((sy, sIdx) => {
    const sh = new THREE.Mesh(shelfGeo, palette.chromeSteel);
    sh.position.set(0, sy, 0.02);
    sh.receiveShadow = true;
    group.add(sh);

    const led = new THREE.Mesh(ledGeo, palette.coolLed);
    led.position.set(0, sy + 0.48, d / 2 - 0.16);
    group.add(led);

    const rail = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(w - 0.18, 0.05, 0.015)),
      palette.priceStripMat,
    );
    rail.position.set(0, sy - 0.01, d / 2 - 0.1);
    group.add(rail);

    populateDairyCoolerShelf(group, sy + 0.018, sIdx, maxAnisotropy, palette, tracker);
  });

  const signGroup = attachCategorySign(group, category, w, h + 0.02, maxAnisotropy, palette, tracker);
  group.userData.signGroup = signGroup;

  const hitGeo = trackGeo(tracker, new THREE.BoxGeometry(w + 0.25, h + 1.35, d + 0.35));
  const hitMat = trackMat(tracker, new THREE.MeshBasicMaterial({ visible: false }));
  const hit = new THREE.Mesh(hitGeo, hitMat);
  hit.position.y = (h + 1.35) / 2;
  hit.layers.set(1);
  hit.userData = { categoryId: category.id, aisleNumber: category.aisleNumber };
  group.add(hit);

  return group;
}

/**
 * 4. Realistic Supermarket Checkout / Billing Counter with Conveyor, Scanner, Dual POS & Lane Sign
 */
export function buildCheckoutCounter(
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const group = new THREE.Group();

  // Main emerald green cabinet body with cream trim
  const mainBody = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(4.4, 0.88, 1.18)),
    palette.emeraldMetal,
  );
  mainBody.position.y = 0.44;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // Orange front fascia accent band
  const fascia = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(4.42, 0.16, 0.04)),
    palette.orangeAccent,
  );
  fascia.position.set(0, 0.72, 0.59);
  group.add(fascia);

  // Cream countertop surface
  const topSlab = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(4.56, 0.07, 1.32)),
    palette.creamPlinth,
  );
  topSlab.position.y = 0.915;
  topSlab.castShadow = true;
  topSlab.receiveShadow = true;
  group.add(topSlab);

  // Ribbed dark rubber conveyor belt
  const beltTex = trackTex(tracker, createConveyorTexture(maxAnisotropy));
  const beltMat = trackMat(tracker, new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.78 }));
  const belt = new THREE.Mesh(trackGeo(tracker, new THREE.BoxGeometry(2.15, 0.03, 0.66)), beltMat);
  belt.position.set(-1.05, 0.96, 0);
  belt.receiveShadow = true;
  group.add(belt);

  // Brushed aluminum belt trim rails
  [-0.35, 0.35].forEach((rz) => {
    const rail = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(2.2, 0.045, 0.03)),
      palette.chromeSteel,
    );
    rail.position.set(-1.05, 0.97, rz);
    group.add(rail);
  });

  // Recessed flatbed barcode scanner window
  const scannerFrame = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.42, 0.035, 0.44)),
    palette.chromeSteel,
  );
  scannerFrame.position.set(0.32, 0.96, 0);
  group.add(scannerFrame);

  const scannerGlass = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.34, 0.04, 0.36)),
    palette.darkRubber,
  );
  scannerGlass.position.set(0.32, 0.962, 0);
  group.add(scannerGlass);

  // Dual POS Terminal on metallic swivel post
  const posArm = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.032, 0.042, 0.46, 12)),
    palette.chromeSteel,
  );
  posArm.position.set(0.75, 1.18, -0.28);
  group.add(posArm);

  const screenTex = trackTex(tracker, createPosScreenTexture(maxAnisotropy));
  const screenFaceMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      map: screenTex,
      emissive: new THREE.Color('#0E4F4B'),
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
  );

  const posChassis = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.56, 0.38, 0.05)),
    palette.darkRubber,
  );
  posChassis.position.set(0.75, 1.44, -0.28);
  posChassis.rotation.x = -0.18;
  group.add(posChassis);

  const posScreen = new THREE.Mesh(trackGeo(tracker, new THREE.PlaneGeometry(0.5, 0.32)), screenFaceMat);
  posScreen.position.set(0.75, 1.44, -0.252);
  posScreen.rotation.x = -0.18;
  group.add(posScreen);

  // UPI / Card tap payment terminal
  const cardStand = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.22, 0.14)),
    palette.emeraldDark,
  );
  cardStand.position.set(0.95, 1.04, 0.32);
  cardStand.rotation.x = -0.35;
  group.add(cardStand);

  // Kraft paper grocery bags resting on bagging deck
  const bagMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#C99B6B', roughness: 0.9 }),
  );
  [1.45, 1.78].forEach((bx, idx) => {
    const bag = new THREE.Mesh(trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.34, 0.18)), bagMat);
    bag.position.set(bx, 1.12, idx === 0 ? 0.05 : -0.12);
    bag.rotation.y = idx === 0 ? 0.12 : -0.18;
    bag.castShadow = true;
    group.add(bag);
  });

  // Tall Lane Number Signpost
  const lanePole = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.03, 0.03, 1.95, 12)),
    palette.chromeSteel,
  );
  lanePole.position.set(1.98, 1.92, -0.45);
  lanePole.castShadow = true;
  group.add(lanePole);

  const laneTex = trackTex(tracker, createLaneSignTexture('LANE 01', maxAnisotropy));
  const laneMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      map: laneTex,
      roughness: 0.35,
      emissive: new THREE.Color('#7A2C06'),
      emissiveIntensity: 0.25,
    }),
  );
  const laneBox = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.66, 0.34, 0.06)),
    [palette.emeraldDark, palette.emeraldDark, palette.emeraldDark, palette.emeraldDark, laneMat, laneMat],
  );
  laneBox.position.set(1.98, 2.86, -0.45);
  laneBox.castShadow = true;
  group.add(laneBox);

  // Small impulse snack bar display along front
  for (let i = 0; i < 6; i += 1) {
    const snack = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.2, 0.24, 0.08)),
      i % 2 === 0 ? palette.orangeAccent : palette.creamPlinth,
    );
    snack.position.set(-1.3 + i * 0.26, 0.42, 0.64);
    group.add(snack);
  }

  return group;
}

/**
 * 5. Realistic Metallic Shopping Cart (grounds real-world retail scale)
 */
export function buildShoppingCart(
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const group = new THREE.Group();

  // 4 caster wheels flush on y = 0
  const wheelGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.06, 0.06, 0.032, 12));
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-0.24, -0.34],
    [0.24, -0.34],
    [-0.24, 0.34],
    [0.24, 0.34],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, palette.darkRubber);
    wheel.position.set(wx, 0.06, wz);
    group.add(wheel);
  });

  // Lower steel chassis rails
  const chassis = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.5, 0.035, 0.72)),
    palette.chromeSteel,
  );
  chassis.position.set(0, 0.14, 0);
  group.add(chassis);

  // Basket frame bars (open wireframe-feel look)
  const basketBot = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.52, 0.025, 0.72)),
    palette.chromeSteel,
  );
  basketBot.position.set(0, 0.48, -0.02);
  group.add(basketBot);

  const railSideGeo = trackGeo(tracker, new THREE.BoxGeometry(0.02, 0.02, 0.76));
  const railEndGeo = trackGeo(tracker, new THREE.BoxGeometry(0.56, 0.02, 0.02));
  [0.64, 0.82].forEach((ry) => {
    [-0.27, 0.27].forEach((rx) => {
      const side = new THREE.Mesh(railSideGeo, palette.chromeSteel);
      side.position.set(rx, ry, -0.02);
      group.add(side);
    });
    [-0.4, 0.36].forEach((rz) => {
      const end = new THREE.Mesh(railEndGeo, palette.chromeSteel);
      end.position.set(0, ry, rz);
      group.add(end);
    });
  });

  // Rear upright push frame + signature Orange handle bar
  const legGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.016, 0.016, 0.88, 8));
  [-0.26, 0.26].forEach((lx) => {
    const leg = new THREE.Mesh(legGeo, palette.chromeSteel);
    leg.position.set(lx, 0.56, 0.36);
    leg.rotation.x = 0.14;
    group.add(leg);
  });

  const handle = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.024, 0.024, 0.58, 12)),
    palette.orangeAccent,
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, 0.99, 0.42);
  group.add(handle);

  return group;
}

/**
 * 6. Industrial Emerald & Brass Hanging Pendant Lamp
 */
export function buildPendantLamp(
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): THREE.Group {
  const group = new THREE.Group();
  const cord = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.012, 0.012, 1.35, 8)),
    palette.darkRubber,
  );
  cord.position.y = 0.675;
  group.add(cord);

  const shade = new THREE.Mesh(
    trackGeo(tracker, new THREE.ConeGeometry(0.28, 0.22, 18, 1, true)),
    palette.emeraldMetal,
  );
  shade.position.y = -0.05;
  group.add(shade);

  const brassCollar = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.06, 0.08, 0.1, 12)),
    palette.brushedBrass,
  );
  brassCollar.position.y = 0.05;
  group.add(brassCollar);

  const bulb = new THREE.Mesh(
    trackGeo(tracker, new THREE.SphereGeometry(0.09, 12, 10)),
    palette.coolLed,
  );
  bulb.position.y = -0.1;
  group.add(bulb);

  return group;
}
