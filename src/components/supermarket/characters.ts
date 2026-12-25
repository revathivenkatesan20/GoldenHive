import * as THREE from 'three';
import {
  buildShoppingCart,
  type SharedPalette,
  type SupermarketResourceTracker,
} from './models';
import {
  createPhonePayTexture,
  createRouteBoardTexture,
  createWhatsAppBubbleTexture,
} from './textures';

export type FeatureId =
  | 'smart-shopping'
  | 'secure-payment'
  | 'whatsapp-automation'
  | 'order-tracking';

export interface ArticulatedHuman {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  rightHandSocket: THREE.Group;
  leftHandSocket: THREE.Group;
}

export interface CharacterLook {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  shoes: string;
  accent?: string;
  cap?: string;
  apron?: string;
  heightScale?: number;
  longHair?: boolean;
  glasses?: boolean;
  backpack?: string;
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

/**
 * Builds an articulated, naturally proportioned procedural 3D human character.
 * Feet rest flush on y = 0 in the neutral standing pose.
 * Joint hierarchy:
 * root -> bodyPivot (hip center at y=0.88) -> torso/chest -> neck -> headPivot
 *      -> left/right Shoulder -> Elbow -> HandSocket
 * root -> left/right Hip -> Knee -> Shin -> Shoe
 */
export function buildHuman(
  look: CharacterLook,
  tracker: SupermarketResourceTracker,
): ArticulatedHuman {
  const root = new THREE.Group();
  const s = look.heightScale ?? 1.0;

  const skinMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.62, metalness: 0.02 }),
  );
  const hairMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.78, metalness: 0.05 }),
  );
  const topMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: look.top, roughness: 0.72, metalness: 0.03 }),
  );
  const bottomMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: look.bottom, roughness: 0.78, metalness: 0.02 }),
  );
  const shoeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: look.shoes, roughness: 0.56, metalness: 0.08 }),
  );
  const eyeMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({ color: '#181E1E', roughness: 0.25 }),
  );

  const legX = 0.095;
  const hipY = 0.88;

  // Build legs with hip -> knee -> foot pivot so walking & shifting weight feel organic
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * legX, hipY, 0);

    const thighGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.072, 0.058, 0.42, 12));
    const thigh = new THREE.Mesh(thighGeo, bottomMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const kneeJoint = new THREE.Mesh(
      trackGeo(tracker, new THREE.SphereGeometry(0.057, 10, 8)),
      bottomMat,
    );
    kneeJoint.position.y = -0.42;
    hip.add(kneeJoint);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const shinGeo = trackGeo(tracker, new THREE.CylinderGeometry(0.056, 0.044, 0.39, 12));
    const shin = new THREE.Mesh(shinGeo, bottomMat);
    shin.position.y = -0.195;
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted shoe seated flush on floor (knee at y=0.46, shin ends at 0.07, shoe bottom at 0.0)
    const shoeBase = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.095, 0.07, 0.21)),
      shoeMat,
    );
    shoeBase.position.set(0, -0.425, 0.045);
    shoeBase.castShadow = true;
    knee.add(shoeBase);

    const sole = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.1, 0.018, 0.218)),
      trackMat(tracker, new THREE.MeshStandardMaterial({ color: '#EAE3D6', roughness: 0.7 })),
    );
    sole.position.set(0, -0.451, 0.045);
    knee.add(sole);

    root.add(hip);
    return { hip, knee };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Upper body pivot from hips
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = hipY;
  root.add(bodyPivot);

  // Pelvis / belt band
  const pelvis = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.165, 0.172, 0.14, 14)),
    bottomMat,
  );
  pelvis.scale.set(1.06, 1, 0.76);
  pelvis.position.y = 0.03;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Torso sculpted slightly tapered for realistic retail silhouette
  const waist = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.175, 0.15, 0.26, 14)),
    topMat,
  );
  waist.scale.set(1.08, 1, 0.74);
  waist.position.y = 0.22;
  waist.castShadow = true;
  bodyPivot.add(waist);

  const chest = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.188, 0.172, 0.26, 14)),
    topMat,
  );
  chest.scale.set(1.16, 1, 0.74);
  chest.position.y = 0.44;
  chest.castShadow = true;
  bodyPivot.add(chest);

  // Rounded shoulders collar
  const shoulders = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.41, 0.11, 0.21)),
    topMat,
  );
  shoulders.position.y = 0.54;
  shoulders.castShadow = true;
  bodyPivot.add(shoulders);

  if (look.accent) {
    const accentMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({ color: look.accent, roughness: 0.65 }),
    );
    const collar = new THREE.Mesh(
      trackGeo(tracker, new THREE.CylinderGeometry(0.088, 0.1, 0.045, 14)),
      accentMat,
    );
    collar.position.y = 0.595;
    bodyPivot.add(collar);
  }

  // Optional store apron (cashier)
  if (look.apron) {
    const apronMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({ color: look.apron, roughness: 0.8 }),
    );
    const apronFront = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.29, 0.64, 0.035)),
      apronMat,
    );
    apronFront.position.set(0, 0.16, 0.145);
    apronFront.castShadow = true;
    bodyPivot.add(apronFront);

    const strapL = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.03, 0.26, 0.025)),
      apronMat,
    );
    strapL.position.set(-0.09, 0.52, 0.142);
    bodyPivot.add(strapL);
    const strapR = strapL.clone();
    strapR.position.x = 0.09;
    bodyPivot.add(strapR);

    // Small orange name badge
    const badge = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.075, 0.035, 0.012)),
      trackMat(tracker, new THREE.MeshStandardMaterial({ color: '#FF6A1F', roughness: 0.4 })),
    );
    badge.position.set(0.085, 0.45, 0.166);
    bodyPivot.add(badge);
  }

  // Optional insulated delivery backpack
  if (look.backpack) {
    const packMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({ color: look.backpack, roughness: 0.55 }),
    );
    const pack = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.38, 0.46, 0.28)),
      packMat,
    );
    pack.position.set(0, 0.36, -0.25);
    pack.castShadow = true;
    bodyPivot.add(pack);

    const packStripe = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.39, 0.07, 0.29)),
      trackMat(tracker, new THREE.MeshStandardMaterial({ color: '#FF6A1F', roughness: 0.38 })),
    );
    packStripe.position.set(0, 0.45, -0.25);
    bodyPivot.add(packStripe);
  }

  // Neck + Head
  const neck = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.052, 0.06, 0.09, 10)),
    skinMat,
  );
  neck.position.y = 0.625;
  bodyPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.66;
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(
    trackGeo(tracker, new THREE.SphereGeometry(0.125, 16, 14)),
    skinMat,
  );
  head.scale.set(0.92, 1.06, 0.96);
  head.position.y = 0.125;
  head.castShadow = true;
  headPivot.add(head);

  // Subtle nose & eyes facing +z
  const nose = new THREE.Mesh(
    trackGeo(tracker, new THREE.ConeGeometry(0.018, 0.045, 8)),
    skinMat,
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.12, 0.122);
  headPivot.add(nose);

  [-0.038, 0.038].forEach((ex) => {
    const eye = new THREE.Mesh(
      trackGeo(tracker, new THREE.SphereGeometry(0.011, 8, 8)),
      eyeMat,
    );
    eye.position.set(ex, 0.145, 0.112);
    headPivot.add(eye);
  });

  if (look.glasses) {
    const frameMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({ color: '#1F2928', metalness: 0.6, roughness: 0.3 }),
    );
    [-0.038, 0.038].forEach((ex) => {
      const rim = new THREE.Mesh(
        trackGeo(tracker, new THREE.TorusGeometry(0.025, 0.004, 6, 14)),
        frameMat,
      );
      rim.position.set(ex, 0.145, 0.116);
      headPivot.add(rim);
    });
  }

  // Hair cap
  const hairCrown = new THREE.Mesh(
    trackGeo(tracker, new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    hairMat,
  );
  hairCrown.scale.set(0.94, 1.04, 0.98);
  hairCrown.position.y = 0.135;
  hairCrown.castShadow = true;
  headPivot.add(hairCrown);

  if (look.longHair) {
    const backHair = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.22, 0.09)),
      hairMat,
    );
    backHair.position.set(0, 0.06, -0.095);
    backHair.castShadow = true;
    headPivot.add(backHair);
  }

  if (look.cap) {
    const capMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({ color: look.cap, roughness: 0.6 }),
    );
    const dome = new THREE.Mesh(
      trackGeo(tracker, new THREE.SphereGeometry(0.136, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48)),
      capMat,
    );
    dome.position.y = 0.148;
    dome.castShadow = true;
    headPivot.add(dome);

    const visor = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.18, 0.018, 0.13)),
      capMat,
    );
    visor.position.set(0, 0.175, 0.135);
    visor.rotation.x = 0.12;
    headPivot.add(visor);
  }

  // Arms: shoulder -> upperArm -> elbow -> forearm -> handSocket
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.525, 0);

    const deltoid = new THREE.Mesh(
      trackGeo(tracker, new THREE.SphereGeometry(0.056, 10, 8)),
      topMat,
    );
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(
      trackGeo(tracker, new THREE.CylinderGeometry(0.048, 0.042, 0.26, 10)),
      topMat,
    );
    upperArm.position.y = -0.13;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      trackGeo(tracker, new THREE.CylinderGeometry(0.039, 0.032, 0.25, 10)),
      skinMat,
    );
    forearm.position.y = -0.125;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      trackGeo(tracker, new THREE.SphereGeometry(0.036, 10, 8)),
      skinMat,
    );
    hand.position.y = -0.255;
    elbow.add(hand);

    const handSocket = new THREE.Group();
    handSocket.position.y = -0.265;
    elbow.add(handSocket);

    bodyPivot.add(shoulder);
    return { shoulder, elbow, handSocket };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  root.scale.setScalar(s);

  return {
    root,
    bodyPivot,
    headPivot,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftElbow: leftArm.elbow,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    rightHip: rightLeg.hip,
    leftKnee: leftLeg.knee,
    rightKnee: rightLeg.knee,
    rightHandSocket: rightArm.handSocket,
    leftHandSocket: leftArm.handSocket,
  };
}

export interface AnimatedActorSystem {
  update: (elapsed: number, delta: number, reducedMotion: boolean) => void;
  interactiveMeshes: THREE.Object3D[];
  occludableActors: THREE.Object3D[];
  hotspotAnchors: Record<FeatureId, THREE.Vector3>;
  featureCameraTargets: Record<
    FeatureId,
    { camPos: THREE.Vector3; target: THREE.Vector3; label: string }
  >;
}

/**
 * Populates the supermarket with natural animated human characters & interactive feature showcases.
 * All paths remain cleanly within open walkways and never intersect racks or counters.
 */
export function buildSupermarketCharactersAndShowcases(
  scene: THREE.Scene,
  maxAnisotropy: number,
  palette: SharedPalette,
  tracker: SupermarketResourceTracker,
): AnimatedActorSystem {
  const interactiveMeshes: THREE.Object3D[] = [];

  const registerHit = (
    parent: THREE.Object3D,
    featureId: FeatureId,
    size: [number, number, number],
    offset: [number, number, number],
  ) => {
    const geo = trackGeo(tracker, new THREE.BoxGeometry(size[0], size[1], size[2]));
    const mat = trackMat(tracker, new THREE.MeshBasicMaterial({ visible: false }));
    const hit = new THREE.Mesh(geo, mat);
    hit.position.set(offset[0], offset[1], offset[2]);
    hit.layers.set(1);
    hit.userData = { featureId };
    parent.add(hit);
    interactiveMeshes.push(hit);
  };

  // Subtle floor ring accent marking interactive feature zones (no pulsating dots!)
  const makeZoneRing = (x: number, z: number, radius: number, colorHex: string) => {
    const ringGeo = trackGeo(tracker, new THREE.RingGeometry(radius - 0.055, radius, 40));
    const ringMat = trackMat(
      tracker,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
      }),
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.015, z);
    scene.add(ring);
    return ring;
  };

  const makeKraftBag = (withGreens = true) => {
    const g = new THREE.Group();
    const bagMat = trackMat(
      tracker,
      new THREE.MeshStandardMaterial({ color: '#C99B6B', roughness: 0.88 }),
    );
    const body = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.3, 0.16)),
      bagMat,
    );
    body.castShadow = true;
    g.add(body);
    const stripe = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.246, 0.05, 0.166)),
      palette.emeraldMetal,
    );
    stripe.position.y = -0.02;
    g.add(stripe);
    const handle = new THREE.Mesh(
      trackGeo(tracker, new THREE.TorusGeometry(0.055, 0.008, 6, 12, Math.PI)),
      palette.orangeAccent,
    );
    handle.position.y = 0.15;
    g.add(handle);
    if (withGreens) {
      const leaf = new THREE.Mesh(
        trackGeo(tracker, new THREE.IcosahedronGeometry(0.055, 0)),
        trackMat(tracker, new THREE.MeshStandardMaterial({ color: '#3E7A38', roughness: 0.7 })),
      );
      leaf.position.set(-0.04, 0.18, 0);
      g.add(leaf);
      const orange = new THREE.Mesh(
        trackGeo(tracker, new THREE.SphereGeometry(0.045, 10, 8)),
        palette.orangeAccent,
      );
      orange.position.set(0.05, 0.17, 0.01);
      g.add(orange);
    }
    return g;
  };

  const makeSmartphone = (screenTex?: THREE.CanvasTexture) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      trackGeo(tracker, new THREE.BoxGeometry(0.085, 0.16, 0.014)),
      palette.darkRubber,
    );
    g.add(body);
    const screenMat = screenTex
      ? trackMat(
          tracker,
          new THREE.MeshStandardMaterial({
            map: screenTex,
            emissive: new THREE.Color('#20604A'),
            emissiveIntensity: 0.5,
            roughness: 0.2,
          }),
        )
      : trackMat(
          tracker,
          new THREE.MeshStandardMaterial({
            color: '#9BE7C4',
            emissive: new THREE.Color('#25A06B'),
            emissiveIntensity: 0.45,
            roughness: 0.2,
          }),
        );
    const screen = new THREE.Mesh(
      trackGeo(tracker, new THREE.PlaneGeometry(0.072, 0.138)),
      screenMat,
    );
    screen.position.z = 0.009;
    g.add(screen);
    return g;
  };

  const addCartGroceries = (cart: THREE.Group) => {
    const items = [
      { pos: [-0.11, 0.62, -0.14], size: [0.16, 0.24, 0.12], color: '#C84B18' },
      { pos: [0.1, 0.6, -0.1], size: [0.15, 0.2, 0.15], color: '#EFE6D5' },
      { pos: [-0.08, 0.6, 0.08], size: [0.17, 0.18, 0.12], color: '#013230' },
      { pos: [0.12, 0.58, 0.1], size: [0.12, 0.16, 0.12], color: '#FF6A1F' },
    ];
    items.forEach((it) => {
      const mesh = new THREE.Mesh(
        trackGeo(tracker, new THREE.BoxGeometry(it.size[0], it.size[1], it.size[2])),
        trackMat(tracker, new THREE.MeshStandardMaterial({ color: it.color, roughness: 0.55 })),
      );
      mesh.position.set(it.pos[0], it.pos[1], it.pos[2]);
      mesh.rotation.y = 0.18;
      mesh.castShadow = true;
      cart.add(mesh);
    });
  };

  // =========================================================================
  // 1. Ambient Walking Customer along the wide front promenade (z = 2.45)
  // =========================================================================
  const walker = buildHuman(
    {
      skin: '#C8926E',
      hair: '#1D1815',
      top: '#D96B2B',
      bottom: '#2C3B3E',
      shoes: '#F3EBDD',
      longHair: true,
      heightScale: 0.96,
    },
    tracker,
  );
  walker.root.position.set(-1.5, 0, 2.35);
  scene.add(walker.root);
  const walkerBag = makeKraftBag(false);
  walkerBag.scale.setScalar(0.8);
  walkerBag.position.set(0, -0.14, 0.06);
  walker.rightHandSocket.add(walkerBag);

  // =========================================================================
  // 2. Customer Pushing a Shopping Trolley along the rear promenade (z = -4.2)
  // =========================================================================
  const pusherRig = new THREE.Group();
  pusherRig.position.set(-1.8, 0, -4.15);
  scene.add(pusherRig);

  const pusher = buildHuman(
    {
      skin: '#E0B494',
      hair: '#3A281E',
      top: '#0D5A55',
      bottom: '#3C3630',
      shoes: '#242929',
      accent: '#F3EBDD',
      glasses: true,
      heightScale: 1.03,
    },
    tracker,
  );
  pusher.root.rotation.y = Math.PI / 2;
  pusherRig.add(pusher.root);

  const pusherCart = buildShoppingCart(palette, tracker);
  addCartGroceries(pusherCart);
  pusherCart.rotation.y = -Math.PI / 2;
  pusherCart.position.set(0.84, 0, 0);
  pusherRig.add(pusherCart);

  // =========================================================================
  // 3. FEATURE A — Smart Shopping Experience (picking items near Fruits stand)
  // =========================================================================
  const smartGroup = new THREE.Group();
  smartGroup.position.set(1.05, 0, 0.58);
  scene.add(smartGroup);

  const picker = buildHuman(
    {
      skin: '#B97D56',
      hair: '#1B1614',
      top: '#F3EBDD',
      bottom: '#0E423F',
      shoes: '#2A2522',
      accent: '#FF6A1F',
      longHair: true,
      heightScale: 0.98,
    },
    tracker,
  );
  // Facing the fruits produce display (-Z)
  picker.root.rotation.y = Math.PI;
  smartGroup.add(picker.root);

  const heldFruit = new THREE.Mesh(
    trackGeo(tracker, new THREE.SphereGeometry(0.068, 12, 10)),
    palette.orangeAccent,
  );
  heldFruit.position.set(0, -0.02, 0.04);
  picker.rightHandSocket.add(heldFruit);

  const smartCart = buildShoppingCart(palette, tracker);
  addCartGroceries(smartCart);
  smartCart.position.set(-0.82, 0, 0.14);
  smartCart.rotation.y = 0.35;
  smartGroup.add(smartCart);

  makeZoneRing(0.68, 0.62, 1.15, '#FF6A1F');
  registerHit(smartGroup, 'smart-shopping', [2.2, 2.1, 1.7], [-0.36, 1.05, 0]);

  // =========================================================================
  // 4. Customer Comparing Products near Rice & Grains aisle
  // =========================================================================
  const comparer = buildHuman(
    {
      skin: '#D6A17E',
      hair: '#221C18',
      top: '#7B4631',
      bottom: '#1F2D2C',
      shoes: '#473D35',
      heightScale: 1.01,
    },
    tracker,
  );
  comparer.root.position.set(-0.35, 0, -4.95);
  comparer.root.rotation.y = Math.PI; // looking at Rice & Grains shelf
  scene.add(comparer.root);

  const boxLeft = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.2, 0.08)),
    trackMat(tracker, new THREE.MeshStandardMaterial({ color: '#EFE6D5', roughness: 0.6 })),
  );
  boxLeft.position.set(0, -0.03, 0.05);
  comparer.leftHandSocket.add(boxLeft);

  const boxRight = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.14, 0.2, 0.08)),
    trackMat(tracker, new THREE.MeshStandardMaterial({ color: '#FF6A1F', roughness: 0.5 })),
  );
  boxRight.position.set(0, -0.03, 0.05);
  comparer.rightHandSocket.add(boxRight);

  // =========================================================================
  // 5. FEATURE B — Secure Payment Integration (Cashier + Payer + Queue)
  // =========================================================================
  const checkoutRig = new THREE.Group();
  checkoutRig.position.set(-1.1, 0, 6.35);
  scene.add(checkoutRig);

  // Cashier standing behind counter facing -Z toward customer & scanner
  const cashier = buildHuman(
    {
      skin: '#CE9672',
      hair: '#1A1614',
      top: '#F3EBDD',
      bottom: '#1E2B2A',
      shoes: '#1D2222',
      apron: '#013230',
      cap: '#013230',
      heightScale: 1.0,
    },
    tracker,
  );
  cashier.root.position.set(0.65, 0, 1.06);
  cashier.root.rotation.y = Math.PI;
  checkoutRig.add(cashier.root);

  const scannedPack = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.2, 0.1)),
    palette.orangeAccent,
  );
  scannedPack.position.set(0, -0.02, 0.05);
  cashier.leftHandSocket.add(scannedPack);

  // Customer paying at Lane 01 card/UPI stand with glowing smartphone
  const payer = buildHuman(
    {
      skin: '#C48A65',
      hair: '#241B17',
      top: '#174A46',
      bottom: '#D7CDBB',
      shoes: '#3B2F27',
      accent: '#FF6A1F',
      heightScale: 1.02,
    },
    tracker,
  );
  payer.root.position.set(0.95, 0, -1.12);
  payer.root.rotation.y = 0; // facing +Z toward checkout counter
  checkoutRig.add(payer.root);

  const payPhoneTex = trackTex(tracker, createPhonePayTexture(maxAnisotropy));
  const payPhone = makeSmartphone(payPhoneTex);
  payPhone.position.set(0, -0.03, 0.05);
  payPhone.rotation.x = -0.35;
  payer.rightHandSocket.add(payPhone);

  // Subtle green/orange tap glow ring on top of UPI terminal
  const payRing = new THREE.Mesh(
    trackGeo(tracker, new THREE.RingGeometry(0.08, 0.13, 24)),
    trackMat(
      tracker,
      new THREE.MeshBasicMaterial({
        color: '#FF6A1F',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      }),
    ),
  );
  payRing.rotation.x = -Math.PI / 2;
  payRing.position.set(0.95, 1.18, 0.34);
  checkoutRig.add(payRing);

  // Queue Customer 1 waiting in line
  const q1 = buildHuman(
    {
      skin: '#E1B598',
      hair: '#3A2319',
      top: '#9F4625',
      bottom: '#253130',
      shoes: '#F3EBDD',
      longHair: true,
      heightScale: 0.95,
    },
    tracker,
  );
  q1.root.position.set(-0.55, 0, -1.8);
  q1.root.rotation.y = 0.52;
  checkoutRig.add(q1.root);
  const q1Basket = makeKraftBag(true);
  q1Basket.scale.setScalar(0.86);
  q1Basket.position.set(0, -0.14, 0.04);
  q1.leftHandSocket.add(q1Basket);

  // Queue Customer 2 waiting in line behind Q1
  const q2 = buildHuman(
    {
      skin: '#A56D4A',
      hair: '#171311',
      top: '#E5DAC5',
      bottom: '#344140',
      shoes: '#242220',
      glasses: true,
      heightScale: 1.04,
    },
    tracker,
  );
  q2.root.position.set(-1.75, 0, -2.55);
  q2.root.rotation.y = 0.62;
  checkoutRig.add(q2.root);
  const q2Phone = makeSmartphone();
  q2Phone.position.set(0, -0.02, 0.05);
  q2Phone.rotation.x = -0.6;
  q2.rightHandSocket.add(q2Phone);

  makeZoneRing(-0.1, 6.25, 2.55, '#D4A857');
  registerHit(checkoutRig, 'secure-payment', [4.8, 2.4, 3.0], [0.0, 1.2, -0.25]);

  // =========================================================================
  // 6. FEATURE C — WhatsApp Order Automation (Delivery handoff + notification)
  // =========================================================================
  const waGroup = new THREE.Group();
  waGroup.position.set(4.55, 0, 3.95);
  scene.add(waGroup);

  const waAgent = buildHuman(
    {
      skin: '#C48862',
      hair: '#191412',
      top: '#013230',
      bottom: '#222A2A',
      shoes: '#1D2222',
      cap: '#FF6A1F',
      accent: '#FF6A1F',
      heightScale: 1.01,
    },
    tracker,
  );
  waAgent.root.position.set(-0.48, 0, -0.15);
  waAgent.root.rotation.y = 1.28; // facing customer
  waGroup.add(waAgent.root);

  const handoffBag = makeKraftBag(true);
  handoffBag.position.set(0, -0.12, 0.06);
  waAgent.rightHandSocket.add(handoffBag);

  const waCustomer = buildHuman(
    {
      skin: '#DDA989',
      hair: '#2B1F19',
      top: '#FF6A1F',
      bottom: '#0E3937',
      shoes: '#F3EBDD',
      longHair: true,
      heightScale: 0.96,
    },
    tracker,
  );
  waCustomer.root.position.set(0.52, 0, 0.15);
  waCustomer.root.rotation.y = -1.85; // facing agent
  waGroup.add(waCustomer.root);

  const waPhone = makeSmartphone();
  waPhone.position.set(0, -0.02, 0.04);
  waPhone.rotation.x = -0.5;
  waCustomer.rightHandSocket.add(waPhone);

  // Clean hovering miniature WhatsApp notification card above the customer's phone
  const waBubbleTex = trackTex(tracker, createWhatsAppBubbleTexture(maxAnisotropy));
  const waBubbleMat = trackMat(
    tracker,
    new THREE.MeshBasicMaterial({ map: waBubbleTex, transparent: true }),
  );
  const waBubble = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(1.18, 0.44)),
    waBubbleMat,
  );
  waBubble.position.set(0.42, 2.15, 0.1);
  waGroup.add(waBubble);

  makeZoneRing(4.55, 3.95, 1.18, '#1E7F4B');
  registerHit(waGroup, 'whatsapp-automation', [2.1, 2.55, 1.7], [0.02, 1.25, 0]);

  // =========================================================================
  // 7. FEATURE D — Live Order Tracking (Delivery partner + curved animated route)
  // =========================================================================
  const trackGroup = new THREE.Group();
  trackGroup.position.set(5.15, 0, 6.85);
  scene.add(trackGroup);

  const trackerAgent = buildHuman(
    {
      skin: '#B57B56',
      hair: '#1A1614',
      top: '#013230',
      bottom: '#202626',
      shoes: '#1D2222',
      cap: '#FF6A1F',
      backpack: '#0A4440',
      heightScale: 1.02,
    },
    tracker,
  );
  trackerAgent.root.position.set(-0.65, 0, -0.35);
  trackerAgent.root.rotation.y = 0.25;
  trackGroup.add(trackerAgent.root);

  const trackBag = makeKraftBag(true);
  trackBag.position.set(0, -0.14, 0.05);
  trackerAgent.rightHandSocket.add(trackBag);

  // Miniature Store-to-Home delivery route display board
  const pedBase = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(2.35, 0.18, 0.72)),
    palette.emeraldDark,
  );
  pedBase.position.set(0.55, 0.09, 0.35);
  pedBase.castShadow = true;
  pedBase.receiveShadow = true;
  trackGroup.add(pedBase);

  // Store & Home miniature pins on the route ribbon
  const storeBlock = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.28, 0.22, 0.26)),
    palette.emeraldMetal,
  );
  storeBlock.position.set(-0.42, 0.29, 0.35);
  trackGroup.add(storeBlock);
  const storeRoof = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.32, 0.06, 0.3)),
    palette.orangeAccent,
  );
  storeRoof.position.set(-0.42, 0.42, 0.35);
  trackGroup.add(storeRoof);

  const homeBlock = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.24, 0.18, 0.24)),
    palette.creamPlinth,
  );
  homeBlock.position.set(1.5, 0.27, 0.35);
  trackGroup.add(homeBlock);
  const homeRoof = new THREE.Mesh(
    trackGeo(tracker, new THREE.ConeGeometry(0.22, 0.16, 4)),
    palette.emeraldMetal,
  );
  homeRoof.rotation.y = Math.PI / 4;
  homeRoof.position.set(1.5, 0.44, 0.35);
  trackGroup.add(homeRoof);

  // Curved TubeGeometry route track
  const routeCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(-0.32, 0.22, 0.35),
    new THREE.Vector3(0.18, 0.56, 0.16),
    new THREE.Vector3(0.95, 0.56, 0.54),
    new THREE.Vector3(1.42, 0.22, 0.35),
  );
  const routeTube = new THREE.Mesh(
    trackGeo(tracker, new THREE.TubeGeometry(routeCurve, 32, 0.025, 8, false)),
    palette.orangeAccent,
  );
  trackGroup.add(routeTube);

  // Animated parcel van/marker moving smoothly along routeCurve
  const moverMarker = new THREE.Group();
  const moverBody = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(0.16, 0.11, 0.11)),
    palette.creamPlinth,
  );
  moverBody.position.y = 0.06;
  moverMarker.add(moverBody);
  const moverTop = new THREE.Mesh(
    trackGeo(tracker, new THREE.SphereGeometry(0.045, 10, 8)),
    palette.orangeAccent,
  );
  moverTop.position.y = 0.15;
  moverMarker.add(moverTop);
  trackGroup.add(moverMarker);

  // Crisp angled Route Status Sign above dispatch pedestal
  const routeBoardTex = trackTex(tracker, createRouteBoardTexture(maxAnisotropy));
  const routeBoardMat = trackMat(
    tracker,
    new THREE.MeshStandardMaterial({
      map: routeBoardTex,
      roughness: 0.35,
      emissive: new THREE.Color('#093A37'),
      emissiveIntensity: 0.3,
    }),
  );
  const boardBack = new THREE.Mesh(
    trackGeo(tracker, new THREE.BoxGeometry(1.75, 0.65, 0.05)),
    palette.emeraldDark,
  );
  boardBack.position.set(0.55, 1.05, 0.35);
  boardBack.castShadow = true;
  trackGroup.add(boardBack);
  const boardFront = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(1.66, 0.58)),
    routeBoardMat,
  );
  boardFront.position.set(0.55, 1.05, 0.38);
  trackGroup.add(boardFront);
  const boardBackFace = new THREE.Mesh(
    trackGeo(tracker, new THREE.PlaneGeometry(1.66, 0.58)),
    routeBoardMat,
  );
  boardBackFace.position.set(0.55, 1.05, 0.32);
  boardBackFace.rotation.y = Math.PI;
  trackGroup.add(boardBackFace);

  const standPole = new THREE.Mesh(
    trackGeo(tracker, new THREE.CylinderGeometry(0.025, 0.03, 0.72, 10)),
    palette.chromeSteel,
  );
  standPole.position.set(0.55, 0.45, 0.35);
  trackGroup.add(standPole);

  makeZoneRing(5.45, 6.9, 1.55, '#FF6A1F');
  registerHit(trackGroup, 'order-tracking', [3.0, 2.2, 1.8], [0.25, 1.05, 0.2]);

  // Pre-allocated temp vector for zero-GC curve evaluation
  const _pt = new THREE.Vector3();

  // Helper for natural walking joint kinematics
  const applyWalkCycle = (h: ArticulatedHuman, phase: number, armSwing = 0.42, legSwing = 0.45) => {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    h.leftHip.rotation.x = s * legSwing;
    h.rightHip.rotation.x = -s * legSwing;
    h.leftKnee.rotation.x = Math.max(0, -c) * 0.45;
    h.rightKnee.rotation.x = Math.max(0, c) * 0.45;
    h.leftShoulder.rotation.x = -s * armSwing;
    h.rightShoulder.rotation.x = s * armSwing;
    h.leftElbow.rotation.x = -0.25 - Math.max(0, s) * 0.25;
    h.rightElbow.rotation.x = -0.25 - Math.max(0, -s) * 0.25;
    h.bodyPivot.position.y = 0.88 + Math.abs(s) * 0.025;
    h.bodyPivot.rotation.y = s * 0.05;
  };

  // Set initial resting pose so reduced-motion still looks natural & expressive
  const poseAll = (t: number) => {
    // 1. Aisle walker patrolling smoothly along clear front walkway x ∈ [-4.4, 3.0], z = 2.35
    const wCycle = t * 0.48;
    const wRange = 3.2;
    const wX = -0.7 + Math.sin(wCycle) * wRange;
    const wDir = Math.cos(wCycle) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    walker.root.position.set(wX, 0, 2.35);
    walker.root.rotation.y = wDir;
    applyWalkCycle(walker, t * 4.2, 0.34, 0.42);
    walker.rightShoulder.rotation.x = -0.25; // steady hand carrying bag
    walker.rightElbow.rotation.x = -0.45;

    // 2. Cart pusher gliding smoothly along clear rear promenade x ∈ [-4.8, 3.6], z = -4.15
    const pCycle = t * 0.34 + 1.1;
    const pX = -1.2 + Math.sin(pCycle) * 3.1;
    const pFacingRight = Math.cos(pCycle) >= 0;
    pusherRig.position.set(pX, 0, -4.15);
    pusherRig.rotation.y = pFacingRight ? 0 : Math.PI;
    applyWalkCycle(pusher, t * 3.5, 0.0, 0.36);
    // Hands locked onto cart push handle
    pusher.leftShoulder.rotation.x = -0.72;
    pusher.rightShoulder.rotation.x = -0.72;
    pusher.leftElbow.rotation.x = -0.42;
    pusher.rightElbow.rotation.x = -0.42;

    // 3. Smart shopping picker: smoothly reaches toward produce stand, then puts fruit toward trolley
    const pickWave = Math.sin(t * 1.45);
    const pickBlend = (pickWave + 1) * 0.5;
    picker.bodyPivot.rotation.y = THREE.MathUtils.lerp(-0.18, -0.58, pickBlend);
    picker.rightShoulder.rotation.x = THREE.MathUtils.lerp(-1.12, -0.68, pickBlend);
    picker.rightShoulder.rotation.z = THREE.MathUtils.lerp(-0.1, -0.55, pickBlend);
    picker.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.22, -0.62, pickBlend);
    picker.leftShoulder.rotation.x = -0.28;
    picker.leftElbow.rotation.x = -0.48;
    picker.headPivot.rotation.y = THREE.MathUtils.lerp(-0.12, -0.45, pickBlend);
    picker.headPivot.rotation.x = 0.14;
    picker.bodyPivot.position.y = 0.88 + Math.sin(t * 1.6) * 0.01;

    // 4. Comparing products shopper
    const cmpWave = Math.sin(t * 1.25);
    comparer.leftShoulder.rotation.x = -0.82 + cmpWave * 0.16;
    comparer.leftElbow.rotation.x = -0.75;
    comparer.rightShoulder.rotation.x = -0.82 - cmpWave * 0.16;
    comparer.rightElbow.rotation.x = -0.75;
    comparer.headPivot.rotation.y = cmpWave * 0.34;
    comparer.headPivot.rotation.x = 0.18;

    // 5. Cashier scanning + Payer tapping phone + Checkout queue gentle sway
    const scanWave = Math.sin(t * 2.1);
    cashier.leftShoulder.rotation.x = -0.88 + scanWave * 0.18;
    cashier.leftShoulder.rotation.z = 0.25 + scanWave * 0.25;
    cashier.leftElbow.rotation.x = -0.65;
    cashier.rightShoulder.rotation.x = -0.72;
    cashier.rightElbow.rotation.x = -0.78;
    cashier.headPivot.rotation.x = 0.18;

    const tapWave = (Math.sin(t * 2.3) + 1) * 0.5;
    payer.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.78, -1.08, tapWave);
    payer.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.85, -0.42, tapWave);
    payer.headPivot.rotation.x = 0.16;
    payer.bodyPivot.position.y = 0.88 + Math.sin(t * 1.4) * 0.008;
    payRing.scale.setScalar(0.9 + tapWave * 0.45);
    (payRing.material as THREE.MeshBasicMaterial).opacity = 0.82 - tapWave * 0.48;

    q1.bodyPivot.rotation.z = Math.sin(t * 1.1) * 0.025;
    q1.headPivot.rotation.y = Math.sin(t * 0.7) * 0.18;
    q1.leftShoulder.rotation.x = -0.22;
    q1.leftElbow.rotation.x = -0.5;

    q2.headPivot.rotation.x = 0.32;
    q2.rightShoulder.rotation.x = -0.78;
    q2.rightElbow.rotation.x = -0.92;
    q2.bodyPivot.rotation.z = Math.sin(t * 0.9 + 1.4) * 0.02;

    // 6. WhatsApp handoff + bobbing message preview card
    const offerWave = (Math.sin(t * 1.6) + 1) * 0.5;
    waAgent.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.62, -0.95, offerWave);
    waAgent.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.45, -0.25, offerWave);
    waCustomer.leftShoulder.rotation.x = THREE.MathUtils.lerp(-0.35, -0.68, offerWave);
    waCustomer.leftElbow.rotation.x = -0.5;
    waCustomer.rightShoulder.rotation.x = -0.82;
    waCustomer.rightElbow.rotation.x = -0.95;
    waBubble.position.y = 2.15 + Math.sin(t * 2.1) * 0.06;

    // 7. Delivery partner + animated marker traveling smoothly along the delivery route
    trackerAgent.headPivot.rotation.y = Math.sin(t * 0.85) * 0.25;
    trackerAgent.rightShoulder.rotation.x = -0.25;
    trackerAgent.rightElbow.rotation.x = -0.4;
    const u = (t * 0.22) % 1;
    routeCurve.getPointAt(u, _pt);
    moverMarker.position.copy(_pt);
  };

  poseAll(0.4);

  const hotspotAnchors: Record<FeatureId, THREE.Vector3> = {
    'smart-shopping': new THREE.Vector3(1.38, 2.15, 0.62),
    'secure-payment': new THREE.Vector3(-0.35, 2.35, 6.25),
    'whatsapp-automation': new THREE.Vector3(4.62, 2.58, 3.95),
    'order-tracking': new THREE.Vector3(5.65, 1.95, 7.15),
  };

  const featureCameraTargets: Record<
    FeatureId,
    { camPos: THREE.Vector3; target: THREE.Vector3; label: string }
  > = {
    'smart-shopping': {
      camPos: new THREE.Vector3(3.6, 3.0, 4.9),
      target: new THREE.Vector3(1.25, 1.15, 0.15),
      label: 'Smart Shopping Experience',
    },
    'secure-payment': {
      camPos: new THREE.Vector3(2.9, 3.0, 10.6),
      target: new THREE.Vector3(-0.35, 1.15, 6.1),
      label: 'Secure & Flexible Payments',
    },
    'whatsapp-automation': {
      camPos: new THREE.Vector3(1.6, 2.9, 8.2),
      target: new THREE.Vector3(4.65, 1.35, 3.95),
      label: 'WhatsApp Order Updates',
    },
    'order-tracking': {
      camPos: new THREE.Vector3(3.2, 3.1, 11.6),
      target: new THREE.Vector3(5.35, 0.95, 6.95),
      label: 'Live Order Tracking',
    },
  };

  return {
    interactiveMeshes,
    occludableActors: [walker.root, pusherRig, comparer.root, smartGroup],
    hotspotAnchors,
    featureCameraTargets,
    update: (elapsed: number, _delta: number, reducedMotion: boolean) => {
      if (reducedMotion) return;
      poseAll(elapsed);
    },
  };
}
