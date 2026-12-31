import * as THREE from 'three';

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addGrime(ctx, size, rand, count = 80, alpha = 0.08) {
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * (size * 0.18);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() > 0.35 ? '18,16,12' : '58,52,38';
    g.addColorStop(0, `rgba(${dark},${alpha * (0.6 + rand() * 0.8)})`);
    g.addColorStop(1, `rgba(${dark},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createTextures(quality = 'medium') {
  const size = quality === 'low' ? 256 : quality === 'high' ? 512 : 512;
  const rand = mulberry32(1337);

  // 1. Cracked dirty mall floor tiles
  const floorC = makeCanvas(size);
  const fctx = floorC.getContext('2d');
  fctx.fillStyle = '#4f4c45';
  fctx.fillRect(0, 0, size, size);
  const tiles = 4;
  const tw = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const shade = 68 + Math.floor((rand() - 0.5) * 18);
      fctx.fillStyle = `rgb(${shade + 4},${shade + 2},${shade - 4})`;
      fctx.fillRect(x * tw + 2, y * tw + 2, tw - 4, tw - 4);
      // Slight stain per tile
      if (rand() > 0.45) {
        fctx.fillStyle = `rgba(32,28,20,${0.08 + rand() * 0.12})`;
        fctx.fillRect(x * tw + 2, y * tw + 2, tw - 4, tw - 4);
      }
      // Occasional crack
      if (rand() > 0.65) {
        fctx.strokeStyle = 'rgba(15,13,10,0.65)';
        fctx.lineWidth = 1.5;
        fctx.beginPath();
        let cx = x * tw + rand() * tw;
        let cy = y * tw + rand() * tw;
        fctx.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) {
          cx += (rand() - 0.5) * tw * 0.45;
          cy += (rand() - 0.5) * tw * 0.45;
          fctx.lineTo(cx, cy);
        }
        fctx.stroke();
      }
    }
  }
  fctx.strokeStyle = '#25231e';
  fctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    fctx.beginPath();
    fctx.moveTo(i * tw, 0);
    fctx.lineTo(i * tw, size);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, i * tw);
    fctx.lineTo(size, i * tw);
    fctx.stroke();
  }
  addGrime(fctx, size, rand, 65, 0.11);
  const floorTex = new THREE.CanvasTexture(floorC);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Stained plaster/concrete wall
  const wallC = makeCanvas(size);
  const wctx = wallC.getContext('2d');
  wctx.fillStyle = '#5c584e';
  wctx.fillRect(0, 0, size, size);
  // Subtle horizontal damp bands & baseboard
  const grad = wctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, 'rgba(20,18,14,0.45)');
  grad.addColorStop(0.18, 'rgba(20,18,14,0.08)');
  grad.addColorStop(0.75, 'rgba(20,18,14,0.06)');
  grad.addColorStop(0.88, 'rgba(18,15,10,0.35)');
  grad.addColorStop(1, 'rgba(12,10,8,0.7)');
  wctx.fillStyle = grad;
  wctx.fillRect(0, 0, size, size);
  // Water streaks from top
  for (let i = 0; i < 24; i++) {
    const sx = rand() * size;
    const sh = 60 + rand() * (size * 0.5);
    const sw = 2 + rand() * 9;
    wctx.fillStyle = `rgba(34,29,18,${0.08 + rand() * 0.14})`;
    wctx.fillRect(sx, 0, sw, sh);
  }
  // Baseboard stripe
  wctx.fillStyle = '#2d2b25';
  wctx.fillRect(0, size * 0.9, size, size * 0.1);
  // Subtle mid rail
  wctx.fillStyle = 'rgba(40,38,32,0.4)';
  wctx.fillRect(0, size * 0.58, size, 6);
  addGrime(wctx, size, rand, 75, 0.09);
  const wallTex = new THREE.CanvasTexture(wallC);
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  wallTex.colorSpace = THREE.SRGBColorSpace;

  // 3. Stained ceiling acoustic tiles
  const ceilC = makeCanvas(size);
  const cctx = ceilC.getContext('2d');
  cctx.fillStyle = '#3b3a36';
  cctx.fillRect(0, 0, size, size);
  const ct = 4;
  const cw = size / ct;
  for (let y = 0; y < ct; y++) {
    for (let x = 0; x < ct; x++) {
      const s = 54 + Math.floor((rand() - 0.5) * 14);
      cctx.fillStyle = `rgb(${s},${s - 1},${s - 4})`;
      cctx.fillRect(x * cw + 2, y * cw + 2, cw - 4, cw - 4);
      if (rand() > 0.7) {
        cctx.fillStyle = 'rgba(55,44,24,0.22)';
        cctx.beginPath();
        cctx.arc(x * cw + cw * 0.5, y * cw + cw * 0.5, cw * (0.2 + rand() * 0.25), 0, Math.PI * 2);
        cctx.fill();
      }
    }
  }
  cctx.strokeStyle = '#1f1f1c';
  cctx.lineWidth = 3;
  for (let i = 0; i <= ct; i++) {
    cctx.beginPath();
    cctx.moveTo(i * cw, 0);
    cctx.lineTo(i * cw, size);
    cctx.stroke();
    cctx.beginPath();
    cctx.moveTo(0, i * cw);
    cctx.lineTo(size, i * cw);
    cctx.stroke();
  }
  addGrime(cctx, size, rand, 45, 0.12);
  const ceilTex = new THREE.CanvasTexture(ceilC);
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping;
  ceilTex.colorSpace = THREE.SRGBColorSpace;

  // 4. Rusted rolling shutter / metal gate slats
  const shutC = makeCanvas(256);
  const sctx = shutC.getContext('2d');
  sctx.fillStyle = '#3a3c3e';
  sctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    sctx.fillStyle = y % 32 === 0 ? '#46494c' : '#303336';
    sctx.fillRect(0, y, 256, 13);
    sctx.fillStyle = '#1c1d1f';
    sctx.fillRect(0, y + 13, 256, 3);
  }
  // Rust blotches
  for (let i = 0; i < 40; i++) {
    const rx = rand() * 256;
    const ry = rand() * 256;
    const rr = 6 + rand() * 28;
    const rg = sctx.createRadialGradient(rx, ry, 0, rx, ry, rr);
    rg.addColorStop(0, `rgba(92,48,22,${0.18 + rand() * 0.25})`);
    rg.addColorStop(1, 'rgba(92,48,22,0)');
    sctx.fillStyle = rg;
    sctx.beginPath();
    sctx.arc(rx, ry, rr, 0, Math.PI * 2);
    sctx.fill();
  }
  const shutterTex = new THREE.CanvasTexture(shutC);
  shutterTex.wrapS = shutterTex.wrapT = THREE.RepeatWrapping;
  shutterTex.colorSpace = THREE.SRGBColorSpace;

  // 5. Cobweb alpha decal
  const webC = makeCanvas(128);
  const wb = webC.getContext('2d');
  wb.clearRect(0, 0, 128, 128);
  wb.strokeStyle = 'rgba(210,208,200,0.45)';
  wb.lineWidth = 1;
  for (let a = 0; a <= 6; a++) {
    const ang = (a / 6) * (Math.PI / 2);
    wb.beginPath();
    wb.moveTo(0, 0);
    wb.lineTo(Math.cos(ang) * 128, Math.sin(ang) * 128);
    wb.stroke();
  }
  for (let r = 18; r < 120; r += 18) {
    wb.beginPath();
    for (let a = 0; a <= 6; a++) {
      const ang = (a / 6) * (Math.PI / 2);
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (a === 0) wb.moveTo(px, py);
      else wb.lineTo(px, py);
    }
    wb.stroke();
  }
  const cobwebTex = new THREE.CanvasTexture(webC);

  // 6. Toilet dirty white/grey tiles
  const bathC = makeCanvas(256);
  const bctx = bathC.getContext('2d');
  bctx.fillStyle = '#5a6362';
  bctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const v = 86 + Math.floor((rand() - 0.5) * 16);
      bctx.fillStyle = `rgb(${v - 4},${v + 4},${v + 2})`;
      bctx.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
    }
  }
  addGrime(bctx, 256, rand, 30, 0.14);
  const bathTex = new THREE.CanvasTexture(bathC);
  bathTex.wrapS = bathTex.wrapT = THREE.RepeatWrapping;
  bathTex.colorSpace = THREE.SRGBColorSpace;

  return {
    floorTex,
    wallTex,
    ceilTex,
    shutterTex,
    cobwebTex,
    bathTex,
  };
}
