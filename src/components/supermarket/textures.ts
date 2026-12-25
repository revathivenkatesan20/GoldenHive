import * as THREE from 'three';

function makeSeededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface FloorTextureSet {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createTerrazzoFloorTextures(maxAnisotropy: number): FloorTextureSet {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base warm cream terrazzo
  cCtx.fillStyle = '#EFE6D5';
  cCtx.fillRect(0, 0, size, size);

  // Base semi-polished stone roughness (~0.28 for subtle floor reflections)
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);

  const rand = makeSeededRand(104729);
  const tiles = 4;
  const tileSize = size / tiles;

  // Subtle tile-to-tile tonal variation for physical realism
  for (let ty = 0; ty < tiles; ty += 1) {
    for (let tx = 0; tx < tiles; tx += 1) {
      const shade = Math.round((rand() - 0.5) * 10);
      cCtx.fillStyle = `rgb(${239 + shade}, ${230 + shade}, ${213 + shade})`;
      cCtx.fillRect(tx * tileSize, ty * tileSize, tileSize, tileSize);

      const rShade = 68 + Math.round((rand() - 0.5) * 16);
      rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      rCtx.fillRect(tx * tileSize, ty * tileSize, tileSize, tileSize);
    }
  }

  // Fine terrazzo aggregate chips
  const chips = ['#DFD2B9', '#CFC0A6', '#01323026', '#FF6A1F22', '#FFFFFFA0', '#BFA98B80'];
  for (let i = 0; i < 2400; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 1.2 + rand() * 4.5;
    const ry = rx * (0.45 + rand() * 0.5);
    cCtx.fillStyle = chips[Math.floor(rand() * chips.length)];
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Recessed matte grout seams
  cCtx.strokeStyle = 'rgba(1, 50, 48, 0.16)';
  cCtx.lineWidth = 4;
  rCtx.strokeStyle = '#D8D8D8'; // Matte grout
  rCtx.lineWidth = 5;
  for (let i = 0; i <= tiles; i += 1) {
    const p = i * tileSize;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(6, 5);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 5);
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, roughnessMap };
}

export function createOakWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(99173);

  ctx.fillStyle = '#CFA97E';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle plank seams
  const planks = 4;
  const ph = 256 / planks;
  for (let p = 0; p < planks; p += 1) {
    const y0 = p * ph;
    const tone = Math.round((rand() - 0.5) * 14);
    ctx.fillStyle = `rgb(${207 + tone}, ${169 + tone}, ${126 + tone})`;
    ctx.fillRect(0, y0, 512, ph);

    // Organic horizontal wood grain streaks
    for (let g = 0; g < 36; g += 1) {
      const gy = y0 + rand() * ph;
      const alpha = 0.04 + rand() * 0.1;
      ctx.strokeStyle = rand() > 0.3 ? `rgba(110, 74, 38, ${alpha})` : `rgba(245, 228, 198, ${alpha})`;
      ctx.lineWidth = 0.8 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + (rand() - 0.5) * 4, 340, gy + (rand() - 0.5) * 4, 512, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(92, 62, 32, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(512, y0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPegboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#043835';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical slotted rack holes
  ctx.fillStyle = '#011E1C';
  for (let x = 12; x < 256; x += 24) {
    for (let y = 10; y < 256; y += 18) {
      ctx.fillRect(x, y, 4, 7);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPriceStripTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 40;
  const ctx = canvas.getContext('2d')!;

  // Metallic rail base
  ctx.fillStyle = '#013230';
  ctx.fillRect(0, 0, 512, 40);

  // Individual shelf price tags across the molding
  const prices = ['₹48', '₹82', '₹145', '₹165', '₹215', '₹95', '₹290', '₹195'];
  const slotW = 64;
  prices.forEach((price, i) => {
    const x = i * slotW + 6;
    ctx.fillStyle = '#F3EBDD';
    ctx.fillRect(x, 6, slotW - 12, 28);
    ctx.fillStyle = '#FF6A1F';
    ctx.fillRect(x, 6, slotW - 12, 7);
    ctx.fillStyle = '#013230';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(price, x + (slotW - 12) / 2, 29);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createAisleSignTexture(
  aisleNumber: number,
  categoryName: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;

  // Rich emerald backdrop with subtle gradient depth
  const grad = ctx.createLinearGradient(0, 0, 0, 176);
  grad.addColorStop(0, '#02413E');
  grad.addColorStop(1, '#012B29');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 176);

  // Fine perimeter brass hairline border
  ctx.strokeStyle = 'rgba(212, 168, 87, 0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 748, 156);

  // Left accent pill block with aisle numeral
  ctx.fillStyle = accentHex || '#FF6A1F';
  ctx.fillRect(24, 24, 128, 128);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AISLE', 88, 66);
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText(String(aisleNumber).padStart(2, '0'), 88, 126);

  // Category title in crisp editorial serif
  ctx.fillStyle = '#F3EBDD';
  ctx.textAlign = 'left';
  const display = categoryName.length > 18 ? `${categoryName.slice(0, 17)}…` : categoryName;
  ctx.font = '700 50px Georgia, serif';
  ctx.fillText(display, 180, 96);

  // Bottom warm hairline descriptor
  ctx.fillStyle = '#E8DFCE';
  ctx.font = '500 20px sans-serif';
  ctx.fillText('FRESH STOCK  ·  GOLDENHIVE MARKET', 182, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export type LabelMotif =
  | 'spice'
  | 'oil'
  | 'grain'
  | 'honey'
  | 'dairy'
  | 'butter'
  | 'cheese'
  | 'chip'
  | 'biscuit'
  | 'juice'
  | 'can'
  | 'detergent'
  | 'spray'
  | 'shampoo'
  | 'soap'
  | 'tissue'
  | 'coffee';

function drawLabelMotif(
  ctx: CanvasRenderingContext2D,
  motif: LabelMotif | undefined,
  cx: number,
  cy: number,
  accent: string,
  secondary: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  switch (motif) {
    case 'spice': {
      // Spice mound + tiny leaves
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-26, 14);
      ctx.quadraticCurveTo(0, -24, 26, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3E7A38';
      ctx.beginPath();
      ctx.ellipse(-18, -8, 10, 4, -0.5, 0, Math.PI * 2);
      ctx.ellipse(18, -8, 10, 4, 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'oil': {
      // Golden oil drop inside ring
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 2, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.bezierCurveTo(16, 0, 14, 18, 0, 18);
      ctx.bezierCurveTo(-14, 18, -16, 0, 0, -16);
      ctx.fill();
      break;
    }
    case 'honey': {
      // Three amber honeycomb hexagons
      ctx.fillStyle = '#D98A16';
      [
        [0, -9],
        [-12, 8],
        [12, 8],
      ].forEach(([hx, hy]) => {
        ctx.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const a = (Math.PI / 3) * k - Math.PI / 6;
          const px = hx + Math.cos(a) * 10;
          const py = hy + Math.sin(a) * 10;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      });
      break;
    }
    case 'grain': {
      // Wheat stalks / bowl
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, 16);
      ctx.quadraticCurveTo(-8, 0, 0, -16);
      ctx.moveTo(18, 16);
      ctx.quadraticCurveTo(8, 0, 0, -16);
      ctx.stroke();
      ctx.fillStyle = '#D4A857';
      [-8, 0, 8].forEach((ox) => {
        ctx.beginPath();
        ctx.ellipse(ox, -2, 5, 10, ox * 0.04, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'dairy': {
      // Fresh splash droplet + wave
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-22, 12);
      ctx.quadraticCurveTo(-8, 2, 0, 12);
      ctx.quadraticCurveTo(10, 20, 22, 8);
      ctx.lineTo(22, 18);
      ctx.lineTo(-22, 18);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'butter':
    case 'cheese': {
      ctx.fillStyle = '#F5C542';
      ctx.beginPath();
      ctx.moveTo(-22, 12);
      ctx.lineTo(22, 12);
      ctx.lineTo(14, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#D98A16';
      ctx.beginPath();
      ctx.arc(-4, 4, 3.5, 0, Math.PI * 2);
      ctx.arc(8, 6, 2.8, 0, Math.PI * 2);
      ctx.arc(4, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'chip': {
      // Stylized crisp wave chip disc
      ctx.fillStyle = '#F6C65B';
      ctx.beginPath();
      ctx.ellipse(0, 2, 22, 14, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#C98A18';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.quadraticCurveTo(0, -8, 16, 4);
      ctx.stroke();
      break;
    }
    case 'biscuit': {
      ctx.fillStyle = '#C9965B';
      ctx.beginPath();
      ctx.arc(0, 2, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6E451F';
      [
        [-6, -4],
        [5, -3],
        [-2, 7],
        [8, 6],
        [-9, 5],
      ].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'juice': {
      ctx.fillStyle = '#FF6A1F';
      ctx.beginPath();
      ctx.arc(0, 2, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3E7A38';
      ctx.beginPath();
      ctx.ellipse(8, -14, 9, 4, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'can': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-24, -4);
      ctx.lineTo(24, -4);
      ctx.moveTo(-24, 6);
      ctx.lineTo(24, 6);
      ctx.stroke();
      break;
    }
    case 'detergent':
    case 'spray': {
      // Sparkle star + bubbles
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-8, 6, 9, 0, Math.PI * 2);
      ctx.arc(10, -4, 6, 0, Math.PI * 2);
      ctx.arc(12, 11, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-10, 4, 4, Math.PI, Math.PI * 1.5);
      ctx.stroke();
      break;
    }
    case 'shampoo':
    case 'soap': {
      // Botanical leaf pair
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(-9, 2, 12, 6, -0.55, 0, Math.PI * 2);
      ctx.ellipse(9, 2, 12, 6, 0.55, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tissue': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-18, 6);
      ctx.quadraticCurveTo(0, -14, 18, 6);
      ctx.stroke();
      break;
    }
    case 'coffee': {
      ctx.fillStyle = '#4B2A16';
      ctx.beginPath();
      ctx.ellipse(-6, 2, 8, 12, -0.25, 0, Math.PI * 2);
      ctx.ellipse(7, 4, 8, 11, 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = accent;
      ctx.fillRect(-16, -4, 32, 8);
    }
  }
  ctx.restore();
}

export function createPackageLabelTexture(
  bgHex: string,
  stripeHex: string,
  brandText: string,
  subText: string,
  lightText: boolean,
  maxAnisotropy: number,
  options?: { motif?: LabelMotif; weight?: string },
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base wrap color with subtle vertical sheen gradient
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(0.5, bgHex);
  grad.addColorStop(1, bgHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle side shading for cylinder/box curvature illusion
  const shade = ctx.createLinearGradient(0, 0, 256, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.16)');
  shade.addColorStop(0.2, 'rgba(255,255,255,0.06)');
  shade.addColorStop(0.5, 'rgba(255,255,255,0.1)');
  shade.addColorStop(0.82, 'rgba(0,0,0,0.04)');
  shade.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 256);

  // Top & bottom brand trim bands
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 186, 256, 38);

  // Cream/framed main label plate
  ctx.fillStyle = lightText ? 'rgba(243,235,221,0.14)' : '#FAF6EE';
  ctx.fillRect(20, 28, 216, 146);
  ctx.strokeStyle = lightText ? '#D4A857' : '#013230';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(20, 28, 216, 146);

  // Illustrated product motif inside upper window
  drawLabelMotif(ctx, options?.motif, 128, 66, lightText ? '#FF8A4C' : '#FF6A1F', lightText ? '#F3EBDD' : '#013230');

  // Product title
  ctx.fillStyle = lightText ? '#F3EBDD' : '#013230';
  ctx.font = brandText.length > 9 ? '700 24px Georgia, serif' : '700 29px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(brandText, 128, 122);

  // Descriptor inside colored stripe
  ctx.fillStyle = '#F3EBDD';
  ctx.font = '700 17px sans-serif';
  ctx.fillText(subText, 128, 211);

  // Veg green dot emblem (Indian supermarket authenticity)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(28, 36, 18, 18);
  ctx.strokeStyle = '#1E7F4B';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 36, 18, 18);
  ctx.fillStyle = '#1E7F4B';
  ctx.beginPath();
  ctx.arc(37, 45, 5, 0, Math.PI * 2);
  ctx.fill();

  // Net weight tag badge
  const weight = options?.weight ?? '500g';
  ctx.fillStyle = lightText ? '#FF6A1F' : '#013230';
  ctx.fillRect(172, 144, 56, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(weight, 200, 160);

  // Micro barcode footer strip
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(82, 230, 92, 18);
  ctx.fillStyle = '#1A1E1E';
  for (let bx = 88; bx < 168; bx += 5) {
    const w = (bx * 7) % 3 === 0 ? 3 : 1.5;
    ctx.fillRect(bx, 233, w, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Woven burlap jute rice sack texture with stitched seam and printed brand band
 */
export function createWovenSackTexture(
  brandText: string,
  weightText: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(brandText.length * 913 + 77);

  // Warm cream-jute woven base
  ctx.fillStyle = '#E5D3B3';
  ctx.fillRect(0, 0, 256, 256);

  // Cross-hatch woven fibers
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(130,98,58,0.16)' : 'rgba(255,248,232,0.22)';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(130,98,58,0.13)' : 'rgba(255,248,232,0.16)';
    ctx.fillRect(x, 0, 2, 256);
  }
  for (let i = 0; i < 450; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(110,80,45,0.12)' : 'rgba(255,245,220,0.14)';
    ctx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }

  // Printed stitched top seam
  ctx.strokeStyle = '#7A2A14';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(256, 22);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center printed graphic band
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 74, 256, 108);
  ctx.fillStyle = '#F3EBDD';
  ctx.fillRect(18, 86, 220, 84);
  ctx.strokeStyle = '#013230';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 92, 208, 72);

  drawLabelMotif(ctx, 'grain', 56, 128, '#FF6A1F', '#013230');

  ctx.fillStyle = '#013230';
  ctx.font = '700 26px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(brandText, 84, 124);

  ctx.fillStyle = '#FF6A1F';
  ctx.font = '700 18px monospace';
  ctx.fillText(`PURE · ${weightText}`, 84, 152);

  // Subtle bottom weight stamp
  ctx.fillStyle = '#013230';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('GOLDENHIVE MILLS', 128, 222);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Procedural grain / lentil / oat fill texture for transparent storage canisters
 */
export function createGrainFillTexture(
  baseHex: string,
  dotA: string,
  dotB: string,
  elongated: boolean,
  maxAnisotropy: number,
  seed: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  const count = elongated ? 650 : 900;
  for (let i = 0; i < count; i += 1) {
    const x = rand() * 128;
    const y = rand() * 128;
    ctx.fillStyle = rand() > 0.45 ? dotA : dotB;
    ctx.beginPath();
    if (elongated) {
      ctx.ellipse(x, y, 4.2, 1.5, rand() * Math.PI, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y, 1.6 + rand() * 1.4, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Metallic foil pouch texture with specular sheen bands and crisp flavor graphics
 */
export function createFoilPouchTexture(
  bgHex: string,
  accentHex: string,
  title: string,
  flavor: string,
  motif: LabelMotif,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(0.35, bgHex);
  grad.addColorStop(0.52, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.7, bgHex);
  grad.addColorStop(1, bgHex);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal dynamic band
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 148);
  ctx.lineTo(256, 118);
  ctx.lineTo(256, 206);
  ctx.lineTo(0, 236);
  ctx.closePath();
  ctx.fill();

  // Top & bottom crimp ridges
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 0; x < 256; x += 8) {
    ctx.fillRect(x, 0, 3, 18);
    ctx.fillRect(x, 238, 3, 18);
  }

  // Highlight badge circle
  ctx.fillStyle = '#F3EBDD';
  ctx.beginPath();
  ctx.arc(128, 92, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#013230';
  ctx.lineWidth = 4;
  ctx.stroke();

  drawLabelMotif(ctx, motif, 128, 76, '#FF6A1F', '#013230');

  ctx.fillStyle = '#013230';
  ctx.font = '700 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 124);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(flavor, 128, 188);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Subtle dimpled organic skin texture for fresh produce (oranges, apples, tomatoes)
 */
export function createFruitSkinTexture(
  baseHex: string,
  speckHex: string,
  maxAnisotropy: number,
  seed: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = speckHex;
    ctx.globalAlpha = 0.08 + rand() * 0.14;
    ctx.beginPath();
    ctx.arc(rand() * 128, rand() * 128, 1 + rand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createConveyorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1E2424';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#2B3333';
  for (let x = 0; x < 128; x += 12) {
    ctx.fillRect(x, 0, 4, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBrandFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#013230';
  ctx.fillRect(0, 0, 1024, 224);

  // Brass border trim
  ctx.strokeStyle = '#D4A857';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, 996, 196);

  // Orange bottom accent strip
  ctx.fillStyle = '#FF6A1F';
  ctx.fillRect(14, 196, 996, 14);

  ctx.fillStyle = '#F3EBDD';
  ctx.font = '700 82px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('GoldenHive Market', 512, 114);

  ctx.fillStyle = '#FF8A4C';
  ctx.font = '600 22px sans-serif';
  ctx.fillText('FRESH PRODUCE   ·   SPICES   ·   PANTRY   ·   DAILY ESSENTIALS', 512, 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLaneSignTexture(label: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FF6A1F';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#F3EBDD';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXPRESS CHECKOUT', 128, 46);
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText(label, 128, 96);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPosScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#012422';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#013230';
  ctx.fillRect(10, 10, 236, 30);
  ctx.fillStyle = '#F3EBDD';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('GOLDENHIVE POS', 22, 31);
  ctx.fillStyle = '#FF6A1F';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('₹1,183.00', 22, 86);
  ctx.fillStyle = '#C9D6D4';
  ctx.font = '13px monospace';
  ctx.fillText('UPI · GPAY · CARD', 22, 116);
  ctx.fillStyle = '#3DA35D';
  ctx.fillRect(22, 130, 84, 14);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createChalkCardTexture(
  title: string,
  price: string,
  maxAnisotropy: number,
  accentHex = '#FF6A1F',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0D2624';
  ctx.fillRect(0, 0, 192, 112);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 192, 16);
  ctx.strokeStyle = '#F3EBDD';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, 182, 102);
  ctx.fillStyle = '#F3EBDD';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 96, 48);
  ctx.fillStyle = '#FF9A66';
  ctx.font = 'bold 29px monospace';
  ctx.fillText(price, 96, 88);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWhatsAppBubbleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Rounded cream card backdrop with crisp green WhatsApp header bar
  ctx.fillStyle = '#F3EBDD';
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 176, 28);
  ctx.fill();
  ctx.strokeStyle = '#1E7F4B';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#1E7F4B';
  ctx.beginPath();
  ctx.roundRect(22, 22, 468, 52, 16);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WHATSAPP · GOLDENHIVE', 42, 57);

  ctx.fillStyle = '#013230';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('Your order is out for delivery!', 40, 118);

  ctx.fillStyle = '#526563';
  ctx.font = '500 22px monospace';
  ctx.fillText('Order #GH-2048  ·  Arriving in 18m', 40, 156);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPhonePayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 420;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#013230';
  ctx.fillRect(0, 0, 256, 420);
  ctx.fillStyle = '#FF6A1F';
  ctx.beginPath();
  ctx.arc(128, 130, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(104, 132);
  ctx.lineTo(122, 152);
  ctx.lineTo(156, 112);
  ctx.stroke();

  ctx.fillStyle = '#F3EBDD';
  ctx.font = '700 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('UPI PAID', 128, 232);
  ctx.font = '700 34px monospace';
  ctx.fillStyle = '#FF8A4C';
  ctx.fillText('₹1,183', 128, 286);
  ctx.fillStyle = '#A9BFBC';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('SECURED BY RAZORPAY', 128, 344);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRouteBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#012B29';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#D4A857';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 492, 172);

  // Route track line
  ctx.strokeStyle = '#2B5B57';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 118);
  ctx.lineTo(448, 118);
  ctx.stroke();

  ctx.strokeStyle = '#FF6A1F';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(64, 118);
  ctx.lineTo(316, 118);
  ctx.stroke();

  const stops = ['PLACED', 'PACKED', 'EN ROUTE', 'DELIVERED'];
  stops.forEach((lbl, idx) => {
    const x = 64 + idx * 128;
    ctx.fillStyle = idx <= 2 ? '#FF6A1F' : '#F3EBDD';
    ctx.beginPath();
    ctx.arc(x, 118, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F3EBDD';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, x, 160);
  });

  ctx.fillStyle = '#F3EBDD';
  ctx.font = '700 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVE ORDER TRACKING', 256, 62);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

