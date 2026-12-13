import * as THREE from 'three';
import { EmoteId } from './CharacterModel';
import { SpriteCharacter } from './characterSprites';

export const EMOTE_SHEET_COLS = 4;
export const EMOTE_SHEET_ROWS = 4;
const FRAME_W = 32;
const FRAME_H = 48;

const emoteSheetCache = new Map<string, THREE.CanvasTexture>();

function eraseLeftArm(dst: Uint8ClampedArray) {
  for (let y = 22; y <= 26; y += 1) {
    for (let x = 5; x <= 9; x += 1) dst[(y * FRAME_W + x) * 4 + 3] = 0;
  }
  for (let y = 27; y <= 31; y += 1) {
    for (let x = 5; x <= 10; x += 1) dst[(y * FRAME_W + x) * 4 + 3] = 0;
  }
}

function eraseRightArm(dst: Uint8ClampedArray) {
  for (let y = 22; y <= 26; y += 1) {
    for (let x = 22; x <= 26; x += 1) dst[(y * FRAME_W + x) * 4 + 3] = 0;
  }
  for (let y = 27; y <= 31; y += 1) {
    for (let x = 21; x <= 26; x += 1) dst[(y * FRAME_W + x) * 4 + 3] = 0;
  }
}

function drawRotatedArm(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  side: 'left' | 'right',
  theta: number,
  yOffset = 0,
) {
  const cos = Math.cos(-theta);
  const sin = Math.sin(-theta);
  const sx = side === 'left' ? 9.5 : 21.5;
  const sy = 21.5;

  const minSrcX = side === 'left' ? 5 : 21;
  const maxSrcX = side === 'left' ? 10 : 26;

  for (let dy = 6; dy <= 34; dy += 1) {
    for (let dx = 0; dx < FRAME_W; dx += 1) {
      const rx = dx - sx;
      const ry = dy - yOffset - sy;
      const ox = Math.round(sx + rx * cos - ry * sin);
      const oy = Math.round(sy + rx * sin + ry * cos);
      if (ox < minSrcX || ox > maxSrcX || oy < 20 || oy > 30) continue;

      const si = (oy * FRAME_W + ox) * 4;
      if (src[si + 3] < 25) continue;

      const di = (dy * FRAME_W + dx) * 4;
      const isOuterRegion = side === 'left' ? dx <= 9 : dx >= 22;
      if (dst[di + 3] < 25 || isOuterRegion) {
        dst[di] = src[si];
        dst[di + 1] = src[si + 1];
        dst[di + 2] = src[si + 2];
        dst[di + 3] = src[si + 3];
      }
    }
  }
}

function shiftFrameY(buf: Uint8ClampedArray, dy: number): Uint8ClampedArray {
  if (dy === 0) return new Uint8ClampedArray(buf);
  const out = new Uint8ClampedArray(FRAME_W * FRAME_H * 4);
  for (let y = 0; y < FRAME_H; y += 1) {
    const ny = y + dy;
    if (ny < 0 || ny >= FRAME_H) continue;
    for (let x = 0; x < FRAME_W; x += 1) {
      const si = (y * FRAME_W + x) * 4;
      const di = (ny * FRAME_W + x) * 4;
      out[di] = buf[si];
      out[di + 1] = buf[si + 1];
      out[di + 2] = buf[si + 2];
      out[di + 3] = buf[si + 3];
    }
  }
  return out;
}

function buildSitFrame(src: Uint8ClampedArray, bob: number): Uint8ClampedArray {
  // First pose the arms slightly outward at natural height, then shift upper body down onto cushion
  const posed = new Uint8ClampedArray(src);
  eraseLeftArm(posed);
  eraseRightArm(posed);
  drawRotatedArm(src, posed, 'left', 0.45, 0);
  drawRotatedArm(src, posed, 'right', -0.45, 0);

  const out = new Uint8ClampedArray(FRAME_W * FRAME_H * 4);
  const shift = 4 + bob;
  for (let y = 4; y <= 32; y += 1) {
    const ny = y + shift;
    if (ny < 0 || ny >= FRAME_H) continue;
    for (let x = 0; x < FRAME_W; x += 1) {
      const si = (y * FRAME_W + x) * 4;
      const di = (ny * FRAME_W + x) * 4;
      out[di] = posed[si];
      out[di + 1] = posed[si + 1];
      out[di + 2] = posed[si + 2];
      out[di + 3] = posed[si + 3];
    }
  }
  // Draw tucked seated boots forward & slightly outward at y = 36..40
  for (let y = 36; y <= 40; y += 1) {
    const sy = y - 1;
    for (let x = 8; x <= 23; x += 1) {
      const sx = x < 16 ? Math.min(14, x + 2) : Math.max(17, x - 2);
      const si = (sy * FRAME_W + sx) * 4;
      if (src[si + 3] < 25) continue;
      const di = ((y + bob) * FRAME_W + x) * 4;
      if (di >= 0 && di + 3 < out.length) {
        out[di] = src[si];
        out[di + 1] = src[si + 1];
        out[di + 2] = src[si + 2];
        out[di + 3] = src[si + 3];
      }
    }
  }
  return out;
}

export function getOrBuildEmoteSheetTexture(
  sprite: SpriteCharacter,
  baseTexture: THREE.Texture,
): THREE.CanvasTexture | null {
  const cached = emoteSheetCache.get(sprite.id);
  if (cached) return cached;

  const img = baseTexture.image as HTMLImageElement | HTMLCanvasElement | undefined;
  if (!img || !('width' in img) || img.width === 0) return null;

  // Read the character's Front idle frame (col = 0, row = slot * 3 + 1)
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = FRAME_W;
  sampleCanvas.height = FRAME_H;
  const sCtx = sampleCanvas.getContext('2d');
  if (!sCtx) return null;

  const srcY = (sprite.slot * 3 + 1) * FRAME_H;
  sCtx.drawImage(img, 0, srcY, FRAME_W, FRAME_H, 0, 0, FRAME_W, FRAME_H);
  const srcData = sCtx.getImageData(0, 0, FRAME_W, FRAME_H).data;

  // Build 4 cols x 4 rows (128x192)
  const outCanvas = document.createElement('canvas');
  outCanvas.width = FRAME_W * EMOTE_SHEET_COLS;
  outCanvas.height = FRAME_H * EMOTE_SHEET_ROWS;
  const oCtx = outCanvas.getContext('2d');
  if (!oCtx) return null;

  const putFrame = (col: number, row: number, pixels: Uint8ClampedArray) => {
    const imgData = new ImageData(new Uint8ClampedArray(pixels), FRAME_W, FRAME_H);
    oCtx.putImageData(imgData, col * FRAME_W, row * FRAME_H);
  };

  // Row 0: wave (right arm raised & waving across 4 angles)
  const waveAngles = [-1.95, -2.38, -2.72, -2.38];
  waveAngles.forEach((ang, col) => {
    const bob = col % 2 === 1 ? -1 : 0;
    const base = shiftFrameY(srcData, bob);
    const frame = new Uint8ClampedArray(base);
    eraseRightArm(frame);
    drawRotatedArm(srcData, frame, 'right', ang, bob);
    putFrame(col, 0, frame);
  });

  // Row 1: cheer (both arms raised in V-shape, pumping up and down)
  const cheerAngles = [2.05, 2.55, 2.25, 2.55];
  cheerAngles.forEach((ang, col) => {
    const bob = col % 2 === 1 ? -1 : 0;
    const base = shiftFrameY(srcData, bob);
    const frame = new Uint8ClampedArray(base);
    eraseLeftArm(frame);
    eraseRightArm(frame);
    drawRotatedArm(srcData, frame, 'left', ang, bob);
    drawRotatedArm(srcData, frame, 'right', -ang, bob);
    putFrame(col, 1, frame);
  });

  // Row 2: dance (alternating arms left/right + rhythmic bob)
  const dancePoses: Array<{ l: number; r: number; bob: number }> = [
    { l: 2.25, r: -0.7, bob: -1 },
    { l: 1.05, r: -1.05, bob: 0 },
    { l: 0.7, r: -2.25, bob: -1 },
    { l: 1.15, r: -1.15, bob: 0 },
  ];
  dancePoses.forEach((pose, col) => {
    const base = shiftFrameY(srcData, pose.bob);
    const frame = new Uint8ClampedArray(base);
    eraseLeftArm(frame);
    eraseRightArm(frame);
    drawRotatedArm(srcData, frame, 'left', pose.l, pose.bob);
    drawRotatedArm(srcData, frame, 'right', pose.r, pose.bob);
    putFrame(col, 2, frame);
  });

  // Row 3: sit (relaxed breathing on cushion)
  [0, 0, 1, 0].forEach((bob, col) => {
    putFrame(col, 3, buildSitFrame(srcData, bob));
  });

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;

  emoteSheetCache.set(sprite.id, tex);
  return tex;
}

export function emoteRowIndex(emote: EmoteId): number | null {
  if (emote === 'wave') return 0;
  if (emote === 'cheer') return 1;
  if (emote === 'dance') return 2;
  if (emote === 'sit') return 3;
  return null;
}
