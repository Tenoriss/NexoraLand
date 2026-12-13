import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier';
import * as THREE from 'three';
import { getRegionContent } from './regions';
import { IslandDetails } from './IslandDetails';

let cachedTerrainGrain: THREE.CanvasTexture | null = null;
function getTerrainGrainTexture() {
  if (cachedTerrainGrain) return cachedTerrainGrain;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F2F4F0';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle mottled earth/moss patches + crisp pixel grass & pebble flecks
    for (let i = 0; i < 64; i += 1) {
      const px = (i * 37) % 128;
      const py = (i * 61) % 128;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(px, py, 10 + (i % 6), 8 + (i % 5));
    }
    for (let i = 0; i < 240; i += 1) {
      const x = (i * 29 + 7) % 126;
      const y = (i * 47 + 13) % 126;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 2, 3);
      if (i % 4 === 0) ctx.fillRect(x + 2, y + 1, 2, 2);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(11, 11);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  cachedTerrainGrain = texture;
  return texture;
}

export type InteractableId = 'data-center' | 'input' | 'process' | 'output' | 'cyber';

export interface InteractableItem {
  position: [number, number, number];
  label: string;
  mission: string;
  range: number;
}

interface BiomeStyle {
  pathColor: string;
  rockColor: string;
  buildingWall: string;
  buildingRoof: string;
  pedestalColor: string;
  cyberColor: string;
  foliage: 'pine' | 'candy' | 'mushroom' | 'palm' | 'ruins' | 'solar' | 'acacia' | 'crystal';
}

export interface RegionLayout {
  infoCenter: { pos: [number, number]; rotY: number; label: string };
  dataCrystal: [number, number];
  ipo: {
    input: [number, number];
    process: [number, number];
    output: [number, number];
  };
  cyber: [number, number];
  landmark: { pos: [number, number]; rotY: number; label: string };
  paths: Array<{ from: [number, number]; to: [number, number]; width?: number }>;
  props: Array<{ pos: [number, number]; scale: number; pine?: boolean }>;
  rocks: Array<{ pos: [number, number]; scale: number }>;
}

const BIOME_STYLES: Record<string, BiomeStyle> = {
  caldera: {
    pathColor: '#A6947D',
    rockColor: '#5A5255',
    buildingWall: '#E6D4BC',
    buildingRoof: '#4C3D47',
    pedestalColor: '#D6C4AD',
    cyberColor: '#FF6B35',
    foliage: 'pine',
  },
  candy: {
    pathColor: '#FCE7EF',
    rockColor: '#F7B2BD',
    buildingWall: '#FFF0F5',
    buildingRoof: '#D95D82',
    pedestalColor: '#FDE2EB',
    cyberColor: '#FF6B9D',
    foliage: 'candy',
  },
  violet: {
    pathColor: '#C2B0DB',
    rockColor: '#746585',
    buildingWall: '#EAE1F5',
    buildingRoof: '#6B4E8C',
    pedestalColor: '#DFD2F0',
    cyberColor: '#C47BE4',
    foliage: 'mushroom',
  },
  palm: {
    pathColor: '#F5E2B3',
    rockColor: '#C8B088',
    buildingWall: '#F7EAD2',
    buildingRoof: '#3E7A48',
    pedestalColor: '#EFE0BE',
    cyberColor: '#00A7C4',
    foliage: 'palm',
  },
  mossy: {
    pathColor: '#B7BD9C',
    rockColor: '#7D8572',
    buildingWall: '#E3E4D3',
    buildingRoof: '#5B6E46',
    pedestalColor: '#D5D8C2',
    cyberColor: '#84CC16',
    foliage: 'ruins',
  },
  sunstone: {
    pathColor: '#F2D28B',
    rockColor: '#C48349',
    buildingWall: '#F7E5C0',
    buildingRoof: '#B67B2C',
    pedestalColor: '#EDD6A4',
    cyberColor: '#F59E0B',
    foliage: 'solar',
  },
  savannah: {
    pathColor: '#DFC487',
    rockColor: '#9C8B63',
    buildingWall: '#F4E8C8',
    buildingRoof: '#5B873A',
    pedestalColor: '#E6D8B5',
    cyberColor: '#4F8A3D',
    foliage: 'acacia',
  },
  ruby: {
    pathColor: '#9F889A',
    rockColor: '#5E5063',
    buildingWall: '#E5D8E2',
    buildingRoof: '#7E2D57',
    pedestalColor: '#D6C4D2',
    cyberColor: '#D95B87',
    foliage: 'crystal',
  },
};

function crystalOffset(pos: [number, number], rotY: number): [number, number] {
  return [
    Number((pos[0] + Math.sin(rotY) * 3.2).toFixed(2)),
    Number((pos[1] + Math.cos(rotY) * 3.2).toFixed(2)),
  ];
}

export const REGION_LAYOUTS: Record<string, RegionLayout> = {
  caldera: {
    infoCenter: { pos: [5.5, -7.5], rotY: -0.45, label: 'Pos Riset Vulkanik' },
    dataCrystal: crystalOffset([5.5, -7.5], -0.45),
    ipo: { input: [10.5, -0.5], process: [8.5, 6.5], output: [1.5, 10.5] },
    cyber: [-5.5, 7.5],
    landmark: { pos: [-12.5, 0], rotY: 0.9, label: 'Caldera Citadel' },
    paths: [
      { from: [-11, -7], to: [0, 0], width: 1.7 },
      { from: [0, 0], to: [5.5, -7.5], width: 1.7 },
      { from: [0, 0], to: [10.5, -0.5], width: 1.3 },
      { from: [10.5, -0.5], to: [8.5, 6.5], width: 1.2 },
      { from: [8.5, 6.5], to: [1.5, 10.5], width: 1.2 },
      { from: [0, 0], to: [-5.5, 7.5], width: 1.4 },
      { from: [-5.5, 7.5], to: [-12.5, 0], width: 1.2 },
    ],
    props: [
      { pos: [-4, -14], scale: 1.1, pine: true },
      { pos: [14, -8], scale: 1.0, pine: true },
      { pos: [15, 4], scale: 0.95 },
      { pos: [8, 13], scale: 1.05, pine: true },
      { pos: [-2, 15], scale: 0.9 },
      { pos: [-14, 10], scale: 1.15, pine: true },
      { pos: [-16, -4], scale: 0.95 },
      { pos: [1, -14], scale: 0.85, pine: true },
    ],
    rocks: [
      { pos: [-1.5, 3.5], scale: 0.85 },
      { pos: [12.5, 10], scale: 0.75 },
      { pos: [-11, 5.5], scale: 0.9 },
      { pos: [12, -12], scale: 0.7 },
    ],
  },
  candy: {
    infoCenter: { pos: [-6.5, -7], rotY: 0.45, label: 'Paviliun Gula' },
    dataCrystal: crystalOffset([-6.5, -7], 0.45),
    ipo: { input: [-11, 1.5], process: [-7, 9.5], output: [2, 11] },
    cyber: [3.5, -1],
    landmark: { pos: [12, 3.5], rotY: -0.7, label: 'Candy Cane Isle' },
    paths: [
      { from: [11, -6], to: [3.5, -1], width: 1.7 },
      { from: [3.5, -1], to: [-6.5, -7], width: 1.6 },
      { from: [3.5, -1], to: [-11, 1.5], width: 1.3 },
      { from: [-11, 1.5], to: [-7, 9.5], width: 1.3 },
      { from: [-7, 9.5], to: [2, 11], width: 1.3 },
      { from: [3.5, -1], to: [12, 3.5], width: 1.4 },
    ],
    props: [
      { pos: [0, -14], scale: 1.05 },
      { pos: [-13, -8], scale: 0.95 },
      { pos: [-15, 6], scale: 1.1 },
      { pos: [-11, 13], scale: 0.9 },
      { pos: [8, 13], scale: 1.05 },
      { pos: [15, 8], scale: 0.9 },
      { pos: [15, -1], scale: 1.0 },
      { pos: [4, -13], scale: 0.85 },
    ],
    rocks: [
      { pos: [-2, 5], scale: 0.8 },
      { pos: [7, -13], scale: 0.7 },
      { pos: [-12, -2], scale: 0.75 },
      { pos: [10, 10], scale: 0.85 },
    ],
  },
  violet: {
    infoCenter: { pos: [7, -6.5], rotY: -0.6, label: 'Observatorium Spora' },
    dataCrystal: crystalOffset([7, -6.5], -0.6),
    ipo: { input: [11, 1.5], process: [8, 9.5], output: [-1, 11] },
    cyber: [-4, 4],
    landmark: { pos: [-5.5, -11], rotY: 0.3, label: 'Violet Spore Grove' },
    paths: [
      { from: [-11, 1], to: [-4, 4], width: 1.7 },
      { from: [-4, 4], to: [7, -6.5], width: 1.6 },
      { from: [-4, 4], to: [-5.5, -11], width: 1.3 },
      { from: [-4, 4], to: [11, 1.5], width: 1.3 },
      { from: [11, 1.5], to: [8, 9.5], width: 1.2 },
      { from: [8, 9.5], to: [-1, 11], width: 1.2 },
    ],
    props: [
      { pos: [-14, -7], scale: 1.1 },
      { pos: [0, -14], scale: 0.95 },
      { pos: [13, -9], scale: 1.05 },
      { pos: [15, -2], scale: 0.9 },
      { pos: [14, 7], scale: 1.1 },
      { pos: [4, 14], scale: 0.9 },
      { pos: [-8, 13], scale: 1.05 },
      { pos: [-15, 8], scale: 0.95 },
      { pos: [2, 2], scale: 0.8 },
    ],
    rocks: [
      { pos: [-9, -6], scale: 0.85 },
      { pos: [11, -12], scale: 0.7 },
      { pos: [3, -10.5], scale: 0.65 },
      { pos: [-10, 9], scale: 0.8 },
    ],
  },
  palm: {
    infoCenter: { pos: [-5.5, -7.5], rotY: 0.4, label: 'Rumah Pesisir' },
    dataCrystal: crystalOffset([-5.5, -7.5], 0.4),
    ipo: { input: [-11, -1], process: [-9, 7], output: [-1, 11] },
    cyber: [3, -2],
    landmark: { pos: [11.5, -5], rotY: -0.7, label: 'Palm Cove Hut' },
    paths: [
      { from: [9, 11], to: [3, -2], width: 1.7 },
      { from: [3, -2], to: [-5.5, -7.5], width: 1.6 },
      { from: [3, -2], to: [11.5, -5], width: 1.4 },
      { from: [3, -2], to: [-11, -1], width: 1.3 },
      { from: [-11, -1], to: [-9, 7], width: 1.3 },
      { from: [-9, 7], to: [-1, 11], width: 1.3 },
    ],
    props: [
      { pos: [-13, -9], scale: 1.05 },
      { pos: [2, -14], scale: 1.0 },
      { pos: [14, -10], scale: 1.1 },
      { pos: [15, 2], scale: 0.95 },
      { pos: [14, 13], scale: 1.05 },
      { pos: [3, 15], scale: 0.9 },
      { pos: [-13, 12], scale: 1.0 },
      { pos: [-15, 3], scale: 0.95 },
    ],
    rocks: [
      { pos: [-1, -12], scale: 0.75 },
      { pos: [6, 4.5], scale: 0.7 },
      { pos: [-6, 13], scale: 0.85 },
      { pos: [14.5, -1], scale: 0.7 },
    ],
  },
  mossy: {
    infoCenter: { pos: [6, -8], rotY: -0.45, label: 'Kuil Arsip Lumut' },
    dataCrystal: crystalOffset([6, -8], -0.45),
    ipo: { input: [1, 2], process: [9, -1], output: [10, 8] },
    cyber: [-3, 10],
    landmark: { pos: [-6.5, -9], rotY: 0.35, label: 'Mossy Ruins' },
    paths: [
      { from: [-12.5, 8.2], to: [-3, 10], width: 1.6 },
      { from: [-3, 10], to: [1, 2], width: 1.5 },
      { from: [1, 2], to: [6, -8], width: 1.6 },
      { from: [1, 2], to: [-6.5, -9], width: 1.3 },
      { from: [1, 2], to: [9, -1], width: 1.3 },
      { from: [9, -1], to: [10, 8], width: 1.2 },
    ],
    props: [
      { pos: [0, -14], scale: 1.05 },
      { pos: [13, -10], scale: 0.95 },
      { pos: [15, 3], scale: 1.1 },
      { pos: [12, 13], scale: 0.9 },
      { pos: [2, 15], scale: 1.0 },
      { pos: [-9, 14], scale: 1.05 },
      { pos: [-15, -1], scale: 0.95 },
      { pos: [-13, -10], scale: 1.05 },
    ],
    rocks: [
      { pos: [-2, -4], scale: 0.85 },
      { pos: [14, -4], scale: 0.75 },
      { pos: [4, 11], scale: 0.8 },
      { pos: [-8, 3], scale: 0.7 },
    ],
  },
  sunstone: {
    infoCenter: { pos: [-7, 6], rotY: 2.5, label: 'Ziggurat Surya' },
    dataCrystal: crystalOffset([-7, 6], 2.5),
    ipo: { input: [10, -2], process: [1, 1], output: [1, 11] },
    cyber: [-9, -3],
    landmark: { pos: [8.5, 8], rotY: -2.4, label: 'Sunstone Highlands' },
    paths: [
      { from: [0, -12], to: [1, 1], width: 1.8 },
      { from: [1, 1], to: [-9, -3], width: 1.4 },
      { from: [1, 1], to: [10, -2], width: 1.3 },
      { from: [1, 1], to: [1, 11], width: 1.4 },
      { from: [1, 1], to: [-7, 6], width: 1.6 },
      { from: [1, 1], to: [8.5, 8], width: 1.4 },
    ],
    props: [
      { pos: [-10, -10], scale: 1.05 },
      { pos: [10, -10], scale: 0.95 },
      { pos: [15, 2], scale: 1.05 },
      { pos: [13, 11], scale: 0.9 },
      { pos: [-4, 14], scale: 1.1 },
      { pos: [-13, 10], scale: 0.95 },
      { pos: [-15, -1], scale: 1.0 },
      { pos: [12, -5], scale: 0.85 },
    ],
    rocks: [
      { pos: [-4, -6], scale: 0.8 },
      { pos: [6, -6], scale: 0.75 },
      { pos: [12, 4], scale: 0.85 },
      { pos: [-11, 2], scale: 0.7 },
    ],
  },
  savannah: {
    infoCenter: { pos: [7, -6], rotY: -0.5, label: 'Pos Ekosistem' },
    dataCrystal: crystalOffset([7, -6], -0.5),
    ipo: { input: [-1, 2], process: [8, 3], output: [6, 11] },
    cyber: [0, -10],
    landmark: { pos: [-9.5, -6], rotY: 0.5, label: 'Emerald Savannah' },
    paths: [
      { from: [-9, 11], to: [-1, 2], width: 1.7 },
      { from: [-1, 2], to: [0, -10], width: 1.4 },
      { from: [-1, 2], to: [7, -6], width: 1.6 },
      { from: [-1, 2], to: [-9.5, -6], width: 1.4 },
      { from: [-1, 2], to: [8, 3], width: 1.3 },
      { from: [8, 3], to: [6, 11], width: 1.3 },
    ],
    props: [
      { pos: [-14, 1], scale: 1.05 },
      { pos: [-13, -10], scale: 0.95 },
      { pos: [-4, -14], scale: 1.1 },
      { pos: [9, -13], scale: 0.9 },
      { pos: [15, -3], scale: 1.05 },
      { pos: [14, 7], scale: 0.95 },
      { pos: [1, 15], scale: 1.05 },
      { pos: [-4, 14], scale: 0.9 },
    ],
    rocks: [
      { pos: [-5, -1], scale: 0.8 },
      { pos: [4, -11], scale: 0.7 },
      { pos: [12, 11], scale: 0.85 },
      { pos: [-13, 5], scale: 0.75 },
    ],
  },
  ruby: {
    infoCenter: { pos: [-7, -6], rotY: 0.6, label: 'Menara Prisma' },
    dataCrystal: crystalOffset([-7, -6], 0.6),
    ipo: { input: [-11, 2], process: [-3, 8], output: [10, 2] },
    cyber: [1, -2],
    landmark: { pos: [9, -8], rotY: -0.6, label: 'Ruby Crystal Caves' },
    paths: [
      { from: [7, 12], to: [-3, 8], width: 1.6 },
      { from: [-3, 8], to: [1, -2], width: 1.6 },
      { from: [1, -2], to: [-7, -6], width: 1.6 },
      { from: [1, -2], to: [9, -8], width: 1.4 },
      { from: [1, -2], to: [-11, 2], width: 1.3 },
      { from: [1, -2], to: [10, 2], width: 1.3 },
    ],
    props: [
      { pos: [-14, -7], scale: 1.1 },
      { pos: [-1, -14], scale: 0.95 },
      { pos: [14, -11], scale: 1.05 },
      { pos: [15, -1], scale: 0.9 },
      { pos: [14, 8], scale: 1.05 },
      { pos: [-2, 15], scale: 0.95 },
      { pos: [-12, 11], scale: 1.1 },
      { pos: [-15, -1], scale: 0.9 },
    ],
    rocks: [
      { pos: [5, -13], scale: 0.75 },
      { pos: [-7, 13], scale: 0.85 },
      { pos: [12, 9], scale: 0.8 },
      { pos: [-4, -11], scale: 0.7 },
    ],
  },
};

export function getRegionLayout(regionId = 'caldera'): RegionLayout {
  return REGION_LAYOUTS[regionId] || REGION_LAYOUTS.caldera;
}

export function getRegionInteractables(regionId = 'caldera'): Record<InteractableId, InteractableItem> {
  const layout = getRegionLayout(regionId);
  return {
    'data-center': { position: [layout.dataCrystal[0], 0, layout.dataCrystal[1]], label: 'Pusat Informasi', mission: 'data-explorer', range: 2.9 },
    input: { position: [layout.ipo.input[0], 0, layout.ipo.input[1]], label: 'Stasiun Masukan', mission: 'input-process-output', range: 2.9 },
    process: { position: [layout.ipo.process[0], 0, layout.ipo.process[1]], label: 'Stasiun Proses', mission: 'input-process-output', range: 2.9 },
    output: { position: [layout.ipo.output[0], 0, layout.ipo.output[1]], label: 'Stasiun Keluaran', mission: 'input-process-output', range: 2.9 },
    cyber: { position: [layout.cyber[0], 0, layout.cyber[1]], label: 'Zona Siber', mission: 'cyber-guardian', range: 3.6 },
  };
}

export function getRegionCameraObstacles(regionId = 'caldera'): ReadonlyArray<{ x: number; z: number; r: number }> {
  const layout = getRegionLayout(regionId);
  return [
    { x: layout.infoCenter.pos[0], z: layout.infoCenter.pos[1], r: 2.8 },
    { x: layout.ipo.input[0], z: layout.ipo.input[1], r: 1.7 },
    { x: layout.ipo.process[0], z: layout.ipo.process[1], r: 1.7 },
    { x: layout.ipo.output[0], z: layout.ipo.output[1], r: 1.7 },
    { x: layout.cyber[0], z: layout.cyber[1], r: 2.4 },
    { x: layout.landmark.pos[0], z: layout.landmark.pos[1], r: 2.5 },
  ];
}

export const INTERACTABLES = getRegionInteractables('caldera');

const CANDY_COLORS = ['#FF6B9D', '#74EBD5', '#FFD166', '#B983FF'];
const MUSHROOM_COLORS = ['#9A79B8', '#77558F', '#C47BE4'];
const RUBY_COLORS = ['#B65D7C', '#8E4A79', '#D95B87'];

const labelTextureCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();

function getLabelSpriteData(text: string, color: string) {
  const key = `${text}|${color}`;
  const cached = labelTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '700 36px "Capriola", "Trebuchet MS", system-ui, sans-serif';
  ctx.font = font;
  const textWidth = Math.ceil(ctx.measureText(text).width);
  const pillWidth = Math.max(140, textWidth + 68);
  const pillHeight = 76;
  const pad = 16;

  canvas.width = pillWidth + pad * 2;
  canvas.height = pillHeight + pad * 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const x = pad;
  const y = pad;
  const r = pillHeight / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 34, 42, 0.28)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.roundRect(x, y, pillWidth, pillHeight, r);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(x, y, pillWidth, pillHeight, r);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const data = { texture, aspect: canvas.width / canvas.height };
  labelTextureCache.set(key, data);
  return data;
}

function Label({ position, children, color = '#003641' }: { position: [number, number, number]; children: string; color?: string }) {
  const { texture, aspect } = useMemo(() => getLabelSpriteData(children, color), [children, color]);
  const height = 0.68;
  return (
    <sprite position={position} scale={[height * aspect, height, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}

function Tree({ position, scale = 1, pine = false, leafDark = '#26705A', leafLight = '#3C8A61', trunk = '#79543A' }: {
  position: [number, number, number];
  scale?: number;
  pine?: boolean;
  leafDark?: string;
  leafLight?: string;
  trunk?: string;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.15, 0.22, 1.6, 6]} />
        <meshStandardMaterial color={trunk} flatShading />
      </mesh>
      {pine ? (
        <>
          <mesh castShadow position={[0, 1.8, 0]}>
            <coneGeometry args={[1.05, 2.1, 7]} />
            <meshStandardMaterial color={leafDark} flatShading />
          </mesh>
          <mesh castShadow position={[0, 2.75, 0]}>
            <coneGeometry args={[0.72, 1.55, 7]} />
            <meshStandardMaterial color={leafLight} flatShading />
          </mesh>
        </>
      ) : (
        <>
          <mesh castShadow position={[0, 2, 0]}>
            <icosahedronGeometry args={[1.05, 0]} />
            <meshStandardMaterial color={leafDark} flatShading />
          </mesh>
          <mesh castShadow position={[0.55, 1.7, 0.15]}>
            <icosahedronGeometry args={[0.68, 0]} />
            <meshStandardMaterial color={leafLight} flatShading />
          </mesh>
        </>
      )}
    </group>
  );
}

function Palm({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale} rotation={[0.06, 0, -0.08]}>
      <mesh castShadow position={[0, 1.4, 0]}>
        <cylinderGeometry args={[0.13, 0.23, 2.8, 7]} />
        <meshStandardMaterial color="#9B7045" flatShading />
      </mesh>
      {[0, 1, 2, 3, 4].map((index) => (
        <mesh key={index} position={[Math.sin(index * 1.256) * 0.55, 2.9, Math.cos(index * 1.256) * 0.55]} rotation={[Math.cos(index * 1.256) * 0.65, index * 1.256, Math.sin(index * 1.256) * 0.65]}>
          <coneGeometry args={[0.35, 1.7, 4]} />
          <meshStandardMaterial color="#4C9551" flatShading />
        </mesh>
      ))}
    </group>
  );
}

function BiomeProp({ position, scale = 1, index, style, pine = false }: {
  position: [number, number, number];
  scale?: number;
  index: number;
  style: BiomeStyle;
  pine?: boolean;
}) {
  if (style.foliage === 'candy') {
    const color = CANDY_COLORS[index % CANDY_COLORS.length];
    return index % 3 === 0 ? (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 2.3, 8]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[0, 1.45, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.32, 8]} />
          <meshStandardMaterial color="#E14D6A" />
        </mesh>
        <mesh castShadow position={[0.18, 2.28, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.24, 0.12, 6, 12, Math.PI]} />
          <meshStandardMaterial color="#E14D6A" />
        </mesh>
      </group>
    ) : (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 0.95, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 1.9, 6]} />
          <meshStandardMaterial color="#FFF8F2" />
        </mesh>
        <mesh castShadow position={[0, 2.1, 0]}>
          <sphereGeometry args={[0.72, 10, 8]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
        <mesh position={[0, 2.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.72, 0.08, 6, 12]} />
          <meshStandardMaterial color="#FFFFFF" />
        </mesh>
      </group>
    );
  }

  if (style.foliage === 'mushroom') {
    const cap = MUSHROOM_COLORS[index % MUSHROOM_COLORS.length];
    return (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.18, 0.28, 1.8, 7]} />
          <meshStandardMaterial color="#EDE4F5" flatShading />
        </mesh>
        <mesh castShadow position={[0, 1.85, 0]} scale={[1, 0.55, 1]}>
          <sphereGeometry args={[1.05, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={cap} emissive={cap} emissiveIntensity={0.22} flatShading />
        </mesh>
        <mesh position={[0.35, 2.12, 0.25]}>
          <sphereGeometry args={[0.14, 6, 6]} />
          <meshStandardMaterial color="#F7C6FF" emissive="#F7C6FF" emissiveIntensity={0.45} />
        </mesh>
      </group>
    );
  }

  if (style.foliage === 'palm') {
    return <Palm position={position} scale={scale} />;
  }

  if (style.foliage === 'ruins') {
    return index % 2 === 0 ? (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 1.05, 0]}>
          <cylinderGeometry args={[0.34, 0.42, 2.1, 6]} />
          <meshStandardMaterial color="#87907A" flatShading />
        </mesh>
        <mesh position={[0, 2.15, 0]} scale={[1, 0.35, 1]}>
          <icosahedronGeometry args={[0.48, 0]} />
          <meshStandardMaterial color="#627846" flatShading />
        </mesh>
      </group>
    ) : (
      <Tree position={position} scale={scale} leafDark="#556B45" leafLight="#728B56" trunk="#6E533B" />
    );
  }

  if (style.foliage === 'solar') {
    return index % 2 === 0 ? (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 1.1, 0]}>
          <cylinderGeometry args={[0.25, 0.36, 2.2, 6]} />
          <meshStandardMaterial color="#C99754" flatShading />
        </mesh>
        <mesh position={[0, 2.45, 0]} rotation={[0, Math.PI / 4, 0]}>
          <octahedronGeometry args={[0.42]} />
          <meshStandardMaterial color="#FFE082" emissive="#F59E0B" emissiveIntensity={0.35} flatShading />
        </mesh>
      </group>
    ) : (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 0.95, 0]}>
          <capsuleGeometry args={[0.2, 1.3, 4, 8]} />
          <meshStandardMaterial color="#5E8A48" flatShading />
        </mesh>
        <mesh position={[0.26, 1.15, 0]} rotation={[0, 0, -0.5]}>
          <capsuleGeometry args={[0.11, 0.42, 4, 6]} />
          <meshStandardMaterial color="#5E8A48" flatShading />
        </mesh>
      </group>
    );
  }

  if (style.foliage === 'acacia') {
    return (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 1.0, 0]}>
          <cylinderGeometry args={[0.12, 0.2, 2.0, 6]} />
          <meshStandardMaterial color="#7C5638" flatShading />
        </mesh>
        <mesh castShadow position={[0, 2.1, 0]} scale={[1.45, 0.34, 1.45]}>
          <cylinderGeometry args={[1.05, 0.72, 0.85, 8]} />
          <meshStandardMaterial color="#5C9442" flatShading />
        </mesh>
      </group>
    );
  }

  if (style.foliage === 'crystal') {
    const color = RUBY_COLORS[index % RUBY_COLORS.length];
    return (
      <group position={position} scale={scale}>
        <mesh castShadow position={[0, 1.05, 0]} rotation={[0.08, index, 0.12]}>
          <octahedronGeometry args={[0.72]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.28} flatShading />
        </mesh>
        <mesh position={[0.38, 0.65, 0.2]} rotation={[-0.2, 0.5, -0.25]}>
          <octahedronGeometry args={[0.42]} />
          <meshStandardMaterial color="#D9829D" emissive="#9A4C73" emissiveIntensity={0.22} flatShading />
        </mesh>
      </group>
    );
  }

  return index % 3 === 0 ? (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 1.25, 0]}>
        <coneGeometry args={[0.62, 2.5, 6]} />
        <meshStandardMaterial color="#3E3740" flatShading />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.72, 0.85, 0.35, 6]} />
        <meshStandardMaterial color="#5A4B49" flatShading />
      </mesh>
    </group>
  ) : (
    <Tree position={position} scale={scale} pine={pine} leafDark="#374C42" leafLight="#4C6353" trunk="#5A4032" />
  );
}

function Rock({ position, scale = 1, color = '#82918A' }: { position: [number, number, number]; scale?: number; color?: string }) {
  return (
    <mesh castShadow receiveShadow position={position} scale={scale} rotation={[0.2, scale, 0.1]}>
      <dodecahedronGeometry args={[0.65, 0]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

function BiomeBuilding({
  regionId,
  position,
  rotY = 0,
  wall,
  roof,
  label,
}: {
  regionId: string;
  position: [number, number, number];
  rotY?: number;
  wall: string;
  roof: string;
  label: string;
}) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {regionId === 'caldera' && (
        <>
          <mesh castShadow receiveShadow position={[0, 1.25, 0]}>
            <cylinderGeometry args={[1.65, 2.0, 2.5, 6]} />
            <meshStandardMaterial color="#6D5753" flatShading />
          </mesh>
          <mesh castShadow position={[0, 2.75, 0]}>
            <cylinderGeometry args={[1.82, 1.72, 0.5, 6]} />
            <meshStandardMaterial color={roof} flatShading />
          </mesh>
          <mesh position={[0, 0.8, 1.65]}>
            <boxGeometry args={[0.75, 1.5, 0.15]} />
            <meshStandardMaterial color="#2A1F23" />
          </mesh>
          <mesh position={[0, 1.95, 1.62]}>
            <boxGeometry args={[0.9, 0.24, 0.12]} />
            <meshStandardMaterial color="#FF6B35" emissive="#FF4500" emissiveIntensity={0.45} />
          </mesh>
        </>
      )}

      {regionId === 'candy' && (
        <>
          <mesh castShadow receiveShadow position={[0, 0.75, 0]}>
            <cylinderGeometry args={[1.65, 1.75, 1.5, 12]} />
            <meshStandardMaterial color={wall} flatShading />
          </mesh>
          <mesh castShadow position={[0, 1.75, 0]}>
            <cylinderGeometry args={[1.25, 1.45, 0.7, 12]} />
            <meshStandardMaterial color="#F9A8D4" flatShading />
          </mesh>
          <mesh castShadow position={[0, 2.65, 0]}>
            <coneGeometry args={[1.4, 1.25, 10]} />
            <meshStandardMaterial color={roof} flatShading />
          </mesh>
          <mesh position={[0, 0.72, 1.68]}>
            <boxGeometry args={[0.72, 1.3, 0.08]} />
            <meshStandardMaterial color="#7C3AED" />
          </mesh>
        </>
      )}

      {regionId === 'violet' && (
        <>
          <mesh castShadow receiveShadow position={[0, 1.0, 0]}>
            <cylinderGeometry args={[1.2, 1.45, 2.0, 10]} />
            <meshStandardMaterial color={wall} flatShading />
          </mesh>
          <mesh castShadow position={[0, 2.25, 0]} scale={[1, 0.65, 1]}>
            <sphereGeometry args={[2.0, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={roof} emissive={roof} emissiveIntensity={0.18} flatShading />
          </mesh>
          <mesh position={[0, 0.72, 1.36]}>
            <boxGeometry args={[0.68, 1.35, 0.08]} />
            <meshStandardMaterial color="#3B2452" />
          </mesh>
          <mesh position={[0, 2.95, 0]}>
            <sphereGeometry args={[0.25, 8, 6]} />
            <meshStandardMaterial color="#F7C6FF" emissive="#F7C6FF" emissiveIntensity={0.5} />
          </mesh>
        </>
      )}

      {regionId === 'palm' && (
        <>
          {[-1.2, 1.2].map((x) =>
            [-0.9, 0.9].map((z) => (
              <mesh key={`${x}-${z}`} castShadow position={[x, 0.4, z]}>
                <cylinderGeometry args={[0.12, 0.14, 0.8, 6]} />
                <meshStandardMaterial color="#7C5239" flatShading />
              </mesh>
            )),
          )}
          <mesh castShadow receiveShadow position={[0, 0.78, 0]}>
            <boxGeometry args={[3.1, 0.22, 2.6]} />
            <meshStandardMaterial color="#B98756" flatShading />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 1.55, 0]}>
            <boxGeometry args={[2.5, 1.4, 2.1]} />
            <meshStandardMaterial color={wall} flatShading />
          </mesh>
          <mesh castShadow position={[0, 2.75, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[2.45, 1.3, 4]} />
            <meshStandardMaterial color={roof} flatShading />
          </mesh>
        </>
      )}

      {regionId === 'mossy' && (
        <>
          <mesh castShadow receiveShadow position={[0, 0.25, 0]}>
            <boxGeometry args={[3.5, 0.5, 2.8]} />
            <meshStandardMaterial color="#87907A" flatShading />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 1.3, 0]}>
            <boxGeometry args={[2.7, 1.7, 2.2]} />
            <meshStandardMaterial color={wall} flatShading />
          </mesh>
          {[-1.35, 1.35].map((x) => (
            <mesh key={x} castShadow position={[x, 1.35, 1.15]}>
              <cylinderGeometry args={[0.2, 0.25, 1.9, 6]} />
              <meshStandardMaterial color="#7D8572" flatShading />
            </mesh>
          ))}
          <mesh castShadow position={[0, 2.38, 0]}>
            <boxGeometry args={[3.1, 0.45, 2.5]} />
            <meshStandardMaterial color={roof} flatShading />
          </mesh>
        </>
      )}

      {regionId === 'sunstone' && (
        <>
          <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
            <boxGeometry args={[3.4, 0.9, 3.0]} />
            <meshStandardMaterial color="#D6A14A" flatShading />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 1.25, 0]}>
            <boxGeometry args={[2.5, 0.8, 2.2]} />
            <meshStandardMaterial color={wall} flatShading />
          </mesh>
          <mesh castShadow position={[0, 2.0, 0]}>
            <boxGeometry args={[1.6, 0.7, 1.4]} />
            <meshStandardMaterial color={roof} flatShading />
          </mesh>
          <mesh position={[0, 2.7, 0]} rotation={[0, Math.PI / 4, 0]}>
            <octahedronGeometry args={[0.45]} />
            <meshStandardMaterial color="#FFE082" emissive="#F59E0B" emissiveIntensity={0.4} flatShading />
          </mesh>
        </>
      )}

      {regionId === 'savannah' && (
        <>
          <mesh castShadow receiveShadow position={[0, 1.05, 0]}>
            <cylinderGeometry args={[1.55, 1.65, 2.1, 8]} />
            <meshStandardMaterial color={wall} flatShading />
          </mesh>
          <mesh castShadow position={[0, 2.6, 0]}>
            <coneGeometry args={[2.15, 1.35, 8]} />
            <meshStandardMaterial color={roof} flatShading />
          </mesh>
          <mesh position={[0, 0.72, 1.54]}>
            <boxGeometry args={[0.72, 1.35, 0.08]} />
            <meshStandardMaterial color="#4D3725" />
          </mesh>
        </>
      )}

      {regionId === 'ruby' && (
        <>
          <mesh castShadow receiveShadow position={[0, 1.2, 0]}>
            <cylinderGeometry args={[1.35, 1.65, 2.4, 6]} />
            <meshStandardMaterial color={wall} flatShading />
          </mesh>
          <mesh castShadow position={[0, 3.05, 0]}>
            <coneGeometry args={[1.55, 1.7, 6]} />
            <meshStandardMaterial color={roof} emissive="#7E2D57" emissiveIntensity={0.22} flatShading />
          </mesh>
          <mesh position={[0, 0.75, 1.42]}>
            <boxGeometry args={[0.68, 1.4, 0.08]} />
            <meshStandardMaterial color="#381A2E" />
          </mesh>
        </>
      )}

      <Label position={[0, 4.05, 0]}>{label}</Label>
    </group>
  );
}

function InfoCenter({
  regionId,
  layout,
  wall,
  roof,
}: {
  regionId: string;
  layout: RegionLayout;
  wall: string;
  roof: string;
}) {
  const crystalRef = useRef<THREE.Mesh>(null);
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (crystalRef.current) {
      crystalRef.current.rotation.y += delta * 0.9;
      crystalRef.current.position.y = 1.78 + Math.sin(state.clock.elapsedTime * 2) * 0.08;
    }
  });
  return (
    <group>
      <BiomeBuilding
        regionId={regionId}
        position={[layout.infoCenter.pos[0], 0, layout.infoCenter.pos[1]]}
        rotY={layout.infoCenter.rotY}
        wall={wall}
        roof={roof}
        label={layout.infoCenter.label}
      />
      <group position={[layout.dataCrystal[0], 0, layout.dataCrystal[1]]}>
        <mesh castShadow position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.75, 0.9, 1.5, 6]} />
          <meshStandardMaterial color="#00A7C4" flatShading />
        </mesh>
        <mesh ref={crystalRef} position={[0, 1.78, 0]} rotation={[0, 0, Math.PI / 4]}>
          <octahedronGeometry args={[0.48]} />
          <meshStandardMaterial color="#C1F283" emissive="#00A7C4" emissiveIntensity={0.35} flatShading />
        </mesh>
        <Label position={[0, 2.8, 0]} color="#00687A">Kristal Data · E</Label>
      </group>
    </group>
  );
}

function IpoStation({ position, kind, pedestal }: { position: [number, number, number]; kind: 'input' | 'process' | 'output'; pedestal: string }) {
  const colors = { input: '#00A7C4', process: '#8A6BBE', output: '#E09B3D' };
  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
        <cylinderGeometry args={[1, 1.15, 0.9, 6]} />
        <meshStandardMaterial color={pedestal} flatShading />
      </mesh>
      <mesh castShadow position={[0, 1.35, 0]}>
        <boxGeometry args={[0.95, 0.75, 0.75]} />
        <meshStandardMaterial color={colors[kind]} flatShading />
      </mesh>
      {kind === 'input' && [-0.28, 0, 0.28].map((x) => (
        <mesh key={x} position={[x, 1.76, 0.1]}>
          <boxGeometry args={[0.18, 0.08, 0.2]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
      ))}
      {kind === 'process' && (
        <mesh position={[0, 1.35, 0.4]} rotation={[0, 0, Math.PI / 4]}>
          <torusGeometry args={[0.3, 0.08, 6, 10]} />
          <meshStandardMaterial color="#C1F283" />
        </mesh>
      )}
      {kind === 'output' && (
        <mesh position={[0, 1.35, 0.4]}>
          <planeGeometry args={[0.65, 0.43]} />
          <meshBasicMaterial color="#C1F283" />
        </mesh>
      )}
      <Label position={[0, 2.55, 0]} color={colors[kind]}>{`${kind === 'input' ? 'MASUKAN' : kind === 'process' ? 'PROSES' : 'KELUARAN'} · E`}</Label>
    </group>
  );
}

function CyberZone({ position, accentColor }: { position: [number, number]; accentColor: string }) {
  const coreRef = useRef<THREE.Mesh>(null);
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (coreRef.current) {
      coreRef.current.rotation.y -= delta * 0.65;
      coreRef.current.rotation.x += delta * 0.25;
    }
  });
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[3.4, 8]} />
        <meshStandardMaterial color="#2C3A47" flatShading />
      </mesh>
      {[0, 1, 2, 3].map((index) => {
        const angle = (index / 4) * Math.PI * 2;
        return (
          <mesh key={index} castShadow position={[Math.sin(angle) * 2.6, 1.2, Math.cos(angle) * 2.6]}>
            <boxGeometry args={[0.48, 2.4, 0.48]} />
            <meshStandardMaterial color={index % 2 ? accentColor : '#00687A'} emissive={accentColor} emissiveIntensity={0.2} />
          </mesh>
        );
      })}
      <mesh ref={coreRef} position={[0, 0.9, 0]}>
        <octahedronGeometry args={[0.9]} />
        <meshStandardMaterial color="#C1F283" emissive="#426905" emissiveIntensity={0.35} wireframe />
      </mesh>
      <Label position={[0, 3, 0]} color="#2C3A47">Zona Siber · E</Label>
    </group>
  );
}

function RegionBeacon({ regionId }: { regionId: string }) {
  const region = getRegionContent(regionId);
  const [x, z] = region.discoveryPosition;
  const beaconRef = useRef<THREE.Mesh>(null);
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (beaconRef.current) {
      beaconRef.current.rotation.y += delta * 0.85;
      beaconRef.current.position.y = 1.48 + Math.sin(state.clock.elapsedTime * 2.2 + 1) * 0.08;
    }
  });
  return (
    <group position={[x, 0, z]}>
      <mesh castShadow receiveShadow position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.85, 1, 0.7, 8]} />
        <meshStandardMaterial color="#E7D8B5" flatShading />
      </mesh>
      <mesh ref={beaconRef} castShadow position={[0, 1.48, 0]} rotation={[0, Math.PI / 4, 0]}>
        <octahedronGeometry args={[0.52]} />
        <meshStandardMaterial color={region.theme.cliff} emissive={region.theme.cliff} emissiveIntensity={0.28} flatShading />
      </mesh>
      <mesh position={[0, 0.74, 0]}>
        <torusGeometry args={[0.63, 0.06, 6, 18]} />
        <meshStandardMaterial color="#C1F283" emissive="#C1F283" emissiveIntensity={0.35} />
      </mesh>
      <Label position={[0, 2.65, 0]} color={region.theme.cliff}>{`${region.discoveryName} · E`}</Label>
    </group>
  );
}

function LandmarkFeature({ regionId, layout }: { regionId: string; layout: RegionLayout }) {
  const { pos, rotY, label } = layout.landmark;
  const position: [number, number, number] = [pos[0], 0, pos[1]];

  if (regionId === 'caldera') {
    return (
      <BiomeBuilding regionId="caldera" position={position} rotY={rotY} wall="#9A6C53" roof="#4C3D47" label={label} />
    );
  }
  if (regionId === 'candy') {
    return (
      <BiomeBuilding regionId="candy" position={position} rotY={rotY} wall="#F3D4C4" roof="#B65D65" label={label} />
    );
  }
  if (regionId === 'palm') {
    return (
      <BiomeBuilding regionId="palm" position={position} rotY={rotY} wall="#D7B584" roof="#426905" label={label} />
    );
  }
  if (regionId === 'violet') {
    return (
      <group position={position}>
        {[0, 1, 2, 3, 4].map((index) => (
          <mesh key={index} castShadow position={[Math.sin(index * 1.7) * 2, 0.5 + (index % 2) * 0.35, Math.cos(index * 1.7) * 2]}>
            <sphereGeometry args={[0.55, 7, 5]} />
            <meshStandardMaterial color={index % 2 ? '#9A79B8' : '#77558F'} flatShading />
          </mesh>
        ))}
        <Label position={[0, 2.3, 0]} color="#77558F">{label}</Label>
      </group>
    );
  }
  if (regionId === 'mossy') {
    return (
      <group position={position} rotation={[0, rotY, 0]}>
        {[
          { p: [-0.85, 1.05, 0] as [number, number, number], h: 2.1 },
          { p: [0.75, 0.75, 0.25] as [number, number, number], h: 1.5 },
          { p: [0, 0.55, -0.9] as [number, number, number], h: 1.1 },
        ].map((pillar, index) => (
          <group key={index}>
            <mesh castShadow receiveShadow position={pillar.p}>
              <cylinderGeometry args={[0.42, 0.55, pillar.h, 6]} />
              <meshStandardMaterial color="#87907A" flatShading />
            </mesh>
            <mesh position={[pillar.p[0], pillar.p[1] + pillar.h / 2, pillar.p[2]]} scale={[1, 0.35, 1]}>
              <icosahedronGeometry args={[0.5, 0]} />
              <meshStandardMaterial color="#65734A" flatShading />
            </mesh>
          </group>
        ))}
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[2.1, 10]} />
          <meshStandardMaterial color="#7D9161" flatShading />
        </mesh>
        <Label position={[0, 3.1, 0]} color="#65734A">{label}</Label>
      </group>
    );
  }
  if (regionId === 'sunstone') {
    return (
      <group position={position}>
        <mesh castShadow position={[-0.7, 0.65, 0]} rotation={[0.2, 0.4, 0.1]}>
          <dodecahedronGeometry args={[1.05, 0]} />
          <meshStandardMaterial color="#B67B2C" flatShading />
        </mesh>
        <mesh castShadow position={[0.85, 0.45, 0.25]}>
          <dodecahedronGeometry args={[0.72, 0]} />
          <meshStandardMaterial color="#D6A14A" flatShading />
        </mesh>
        <mesh castShadow position={[0.1, 1.65, -0.35]} rotation={[0, 0, Math.PI / 4]}>
          <octahedronGeometry args={[0.52]} />
          <meshStandardMaterial color="#F2D06B" emissive="#B67B2C" emissiveIntensity={0.25} flatShading />
        </mesh>
        <Label position={[0, 3.1, 0]} color="#B67B2C">{label}</Label>
      </group>
    );
  }
  if (regionId === 'savannah') {
    return (
      <group position={position}>
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[2.5, 12]} />
          <meshStandardMaterial color="#A7BD58" flatShading />
        </mesh>
        <Tree position={[-0.9, 0, -0.35]} scale={0.85} leafDark="#4F8A3D" leafLight="#75AD4D" />
        <Tree position={[1, 0, 0.45]} scale={0.65} leafDark="#4F8A3D" leafLight="#75AD4D" />
        {[-1.4, -0.8, 0.8, 1.45].map((x, index) => (
          <mesh key={x} position={[x, 0.28, index % 2 ? 1.15 : -1.1]} rotation={[0, 0, index % 2 ? -0.2 : 0.2]}>
            <coneGeometry args={[0.14, 0.65, 5]} />
            <meshStandardMaterial color="#D5C45C" flatShading />
          </mesh>
        ))}
        <Label position={[0, 3.1, 0]} color="#4F8A3D">{label}</Label>
      </group>
    );
  }

  return (
    <group position={position}>
      <mesh castShadow position={[-0.65, 0.65, 0]} rotation={[0, 0, -0.2]}>
        <octahedronGeometry args={[0.75]} />
        <meshStandardMaterial color="#B65D7C" emissive="#7E2D57" emissiveIntensity={0.25} flatShading />
      </mesh>
      <mesh castShadow position={[0.55, 0.95, 0.15]} rotation={[0, 0, 0.25]}>
        <octahedronGeometry args={[0.9]} />
        <meshStandardMaterial color="#8E4A79" emissive="#5C2A63" emissiveIntensity={0.3} flatShading />
      </mesh>
      <mesh castShadow position={[0.15, 0.45, -0.8]} rotation={[0.2, 0, 0.2]}>
        <octahedronGeometry args={[0.5]} />
        <meshStandardMaterial color="#D37A96" emissive="#9A4C73" emissiveIntensity={0.25} flatShading />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[2.1, 9]} />
        <meshStandardMaterial color="#6E5B70" flatShading />
      </mesh>
      <Label position={[0, 3.1, 0]} color="#9A4C73">{label}</Label>
    </group>
  );
}

function BiomeAccents({ regionId }: { regionId: string }) {
  if (regionId === 'caldera') {
    return (
      <group>
        {[[-3, -5], [12, 2.5]].map(([x, z], index) => (
          <group key={index} position={[x, 0.03, z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[1.65, 10]} />
              <meshStandardMaterial color="#FF6B35" emissive="#FF4500" emissiveIntensity={0.55} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
              <ringGeometry args={[1.55, 1.95, 10]} />
              <meshStandardMaterial color="#423639" flatShading />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (regionId === 'candy') {
    return (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1, 0.025, -10]}>
          <circleGeometry args={[2.0, 10]} />
          <meshStandardMaterial color="#F9A8D4" />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6, 0.025, 6]}>
          <circleGeometry args={[1.5, 8]} />
          <meshStandardMaterial color="#74EBD5" />
        </mesh>
      </group>
    );
  }
  if (regionId === 'violet') {
    return (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[12, 0.025, 12]}>
          <circleGeometry args={[2.1, 10]} />
          <meshStandardMaterial color="#B983FF" emissive="#6B4E8C" emissiveIntensity={0.25} />
        </mesh>
      </group>
    );
  }
  if (regionId === 'palm') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[18.8, 0.12, 0]}>
          <boxGeometry args={[5.5, 0.22, 2.2]} />
          <meshStandardMaterial color="#B98756" flatShading />
        </mesh>
        {[[14.5, 8.5], [4, 13.5]].map(([x, z], index) => (
          <group key={index} position={[x, 0, z]}>
            <mesh position={[0, 0.9, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 1.8, 6]} />
              <meshStandardMaterial color="#FFFFFF" />
            </mesh>
            <mesh castShadow position={[0, 1.85, 0]}>
              <coneGeometry args={[1.1, 0.55, 8]} />
              <meshStandardMaterial color={index === 0 ? '#FF6B6B' : '#00A7C4'} flatShading />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (regionId === 'mossy') {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[13, 0.025, 4]}>
        <circleGeometry args={[2.1, 10]} />
        <meshStandardMaterial color="#5D878A" roughness={0.3} />
      </mesh>
    );
  }
  if (regionId === 'sunstone') {
    return (
      <group>
        {[[-12, -6], [11, 12]].map(([x, z], index) => (
          <group key={index} position={[x, 0, z]}>
            <mesh castShadow position={[0, 0.7, 0]}>
              <cylinderGeometry args={[0.15, 0.2, 1.4, 6]} />
              <meshStandardMaterial color="#A77B4E" flatShading />
            </mesh>
            <mesh position={[0, 1.45, 0]} rotation={[0.5, index, 0]}>
              <boxGeometry args={[1.4, 0.08, 0.9]} />
              <meshStandardMaterial color="#60A5FA" metalness={0.35} roughness={0.25} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (regionId === 'savannah') {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-3, 0.025, 9]}>
        <circleGeometry args={[2.2, 12]} />
        <meshStandardMaterial color="#4CB5C6" roughness={0.25} />
      </mesh>
    );
  }
  if (regionId === 'ruby') {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-13, 0.025, 6]}>
        <circleGeometry args={[2.0, 9]} />
        <meshStandardMaterial color="#9A4C73" emissive="#5C2A63" emissiveIntensity={0.2} />
      </mesh>
    );
  }
  return null;
}

function PathBetween({ from, to, width = 1.5, color = '#DECDA6' }: { from: [number, number]; to: [number, number]; width?: number; color?: string }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.sqrt(dx * dx + dz * dz);
  const angle = Math.atan2(dx, dz);
  return (
    <mesh receiveShadow position={[(from[0] + to[0]) / 2, 0.025, (from[1] + to[1]) / 2]} rotation={[-Math.PI / 2, 0, angle]}>
      <planeGeometry args={[width, length]} />
      <meshStandardMaterial color={color} flatShading roughness={0.94} />
    </mesh>
  );
}

const CLOUD_CLUSTERS: Array<{ x: number; y: number; z: number; s: number }> = [
  { x: -16, y: 15, z: -12, s: 1.1 },
  { x: 14, y: 16.5, z: -18, s: 1.3 },
  { x: -10, y: 15.8, z: 17, s: 0.95 },
  { x: 18, y: 14.5, z: 12, s: 1.15 },
];

const OUTER_SKERRIES: Array<{ x: number; z: number; r: number }> = [
  { x: -27, z: -14, r: 2.3 },
  { x: 26, z: -16, r: 2.7 },
  { x: 28, z: 15, r: 2.1 },
  { x: -25, z: 19, r: 2.5 },
];

function AtmosphereLayer({ groundColor, cliffColor }: { groundColor: string; cliffColor: string }) {
  const shoreRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (shoreRef.current) {
      const pulse = 1 + Math.sin(t * 1.45) * 0.015;
      shoreRef.current.scale.set(pulse, pulse, 1);
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y = t * 0.014;
    }
  });

  return (
    <>
      <mesh ref={shoreRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]}>
        <ringGeometry args={[21.7, 23.6, 28]} />
        <meshBasicMaterial color="#EFFBFC" transparent opacity={0.46} />
      </mesh>
      {OUTER_SKERRIES.map((islet, index) => (
        <group key={`skerry-${index}`} position={[islet.x, -1.25, islet.z]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[islet.r * 0.85, islet.r, 0.65, 7]} />
            <meshStandardMaterial color={cliffColor} flatShading roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[islet.r * 0.68, islet.r * 0.82, 0.22, 7]} />
            <meshStandardMaterial color={groundColor} flatShading roughness={0.95} />
          </mesh>
        </group>
      ))}
      <group ref={cloudsRef}>
        {CLOUD_CLUSTERS.map((cloud, index) => (
          <group key={`cloud-${index}`} position={[cloud.x, cloud.y, cloud.z]} scale={cloud.s}>
            <mesh position={[0, 0, 0]}>
              <dodecahedronGeometry args={[1.45, 0]} />
              <meshStandardMaterial color="#FFFFFF" flatShading roughness={0.95} transparent opacity={0.88} />
            </mesh>
            <mesh position={[1.25, -0.25, 0.2]}>
              <dodecahedronGeometry args={[1.0, 0]} />
              <meshStandardMaterial color="#F8FCFD" flatShading roughness={0.95} transparent opacity={0.88} />
            </mesh>
            <mesh position={[-1.15, -0.3, -0.15]}>
              <dodecahedronGeometry args={[0.92, 0]} />
              <meshStandardMaterial color="#F8FCFD" flatShading roughness={0.95} transparent opacity={0.88} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}

export const Island = memo(function Island({ regionId = 'caldera' }: { regionId?: string }) {
  const region = getRegionContent(regionId);
  const style = BIOME_STYLES[regionId] || BIOME_STYLES.caldera;
  const layout = getRegionLayout(regionId);
  const interactables = getRegionInteractables(regionId);
  const grainTexture = useMemo(() => getTerrainGrainTexture(), []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]}>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color={region.theme.water} transparent opacity={0.92} roughness={0.32} metalness={0.04} />
      </mesh>
      <AtmosphereLayer groundColor={region.theme.ground} cliffColor={region.theme.cliff} />
      <mesh receiveShadow position={[0, -1, 0]}>
        <cylinderGeometry args={[20, 21.5, 2, 14]} />
        <meshStandardMaterial color={region.theme.ground} map={grainTexture} flatShading roughness={0.95} />
      </mesh>
      <mesh receiveShadow position={[0, -0.8, 0]}>
        <cylinderGeometry args={[21.7, 22.2, 1.1, 14]} />
        <meshStandardMaterial color={region.theme.cliff} map={grainTexture} flatShading roughness={0.95} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[19.6, 14]} />
        <meshStandardMaterial color={region.theme.ground} map={grainTexture} flatShading roughness={0.95} />
      </mesh>

      {layout.paths.map((segment, index) => (
        <PathBetween key={index} from={segment.from} to={segment.to} width={segment.width} color={style.pathColor} />
      ))}

      <IslandDetails regionId={regionId} layout={layout} />

      <InfoCenter regionId={regionId} layout={layout} wall={style.buildingWall} roof={style.buildingRoof} />
      <IpoStation position={interactables.input.position} kind="input" pedestal={style.pedestalColor} />
      <IpoStation position={interactables.process.position} kind="process" pedestal={style.pedestalColor} />
      <IpoStation position={interactables.output.position} kind="output" pedestal={style.pedestalColor} />
      <CyberZone position={layout.cyber} accentColor={style.cyberColor} />
      <RegionBeacon regionId={regionId} />
      <LandmarkFeature regionId={regionId} layout={layout} />
      <BiomeAccents regionId={regionId} />

      {layout.props.map((item, index) => (
        <BiomeProp
          key={index}
          index={index}
          position={[item.pos[0], 0, item.pos[1]]}
          scale={item.scale}
          pine={item.pine}
          style={style}
        />
      ))}
      {layout.rocks.map((rock, index) => (
        <Rock key={index} position={[rock.pos[0], 0.3, rock.pos[1]]} scale={rock.scale} color={style.rockColor} />
      ))}

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[20.5, 1.0, 20.5]} position={[0, -1.0, 0]} />

        <CylinderCollider args={[1.5, 1.75]} position={[layout.infoCenter.pos[0], 1.5, layout.infoCenter.pos[1]]} />
        <CylinderCollider args={[0.9, 0.92]} position={[layout.dataCrystal[0], 0.9, layout.dataCrystal[1]]} />

        <CylinderCollider args={[0.9, 1.15]} position={interactables.input.position} />
        <CylinderCollider args={[0.9, 1.15]} position={interactables.process.position} />
        <CylinderCollider args={[0.9, 1.15]} position={interactables.output.position} />

        {[0, 1, 2, 3].map((index) => {
          const angle = (index / 4) * Math.PI * 2;
          return (
            <CuboidCollider
              key={`cyber-pillar-${index}`}
              args={[0.26, 1.2, 0.26]}
              position={[layout.cyber[0] + Math.sin(angle) * 2.6, 1.2, layout.cyber[1] + Math.cos(angle) * 2.6]}
            />
          );
        })}
        <CylinderCollider args={[0.9, 0.78]} position={[layout.cyber[0], 0.9, layout.cyber[1]]} />

        <CylinderCollider args={[0.9, 1.02]} position={[region.discoveryPosition[0], 0.9, region.discoveryPosition[1]]} />

        {(regionId === 'caldera' || regionId === 'candy' || regionId === 'palm') && (
          <CylinderCollider args={[1.5, 1.75]} position={[layout.landmark.pos[0], 1.5, layout.landmark.pos[1]]} />
        )}
        {regionId === 'violet' &&
          [0, 1, 2, 3, 4].map((index) => (
            <CylinderCollider
              key={`violet-${index}`}
              args={[0.6, 0.55]}
              position={[
                layout.landmark.pos[0] + Math.sin(index * 1.7) * 2,
                0.6,
                layout.landmark.pos[1] + Math.cos(index * 1.7) * 2,
              ]}
            />
          ))}
        {regionId === 'mossy' && (
          <CylinderCollider args={[1.0, 1.4]} position={[layout.landmark.pos[0], 1.0, layout.landmark.pos[1]]} />
        )}
        {regionId === 'sunstone' && (
          <CylinderCollider args={[0.85, 1.4]} position={[layout.landmark.pos[0], 0.85, layout.landmark.pos[1]]} />
        )}
        {regionId === 'savannah' && (
          <CylinderCollider args={[0.9, 1.1]} position={[layout.landmark.pos[0], 0.9, layout.landmark.pos[1]]} />
        )}
        {regionId === 'ruby' && (
          <CylinderCollider args={[0.95, 1.4]} position={[layout.landmark.pos[0], 0.95, layout.landmark.pos[1]]} />
        )}

        {layout.props.map((item, index) => (
          <CylinderCollider
            key={`prop-col-${index}`}
            args={[1.0, 0.34 * item.scale]}
            position={[item.pos[0], 1.0, item.pos[1]]}
          />
        ))}
        {layout.rocks.map((rock, index) => (
          <CylinderCollider
            key={`rock-col-${index}`}
            args={[0.55, 0.6 * rock.scale]}
            position={[rock.pos[0], 0.55, rock.pos[1]]}
          />
        ))}
      </RigidBody>
    </group>
  );
});

export function nearestInteractable(position: THREE.Vector3, regionId = 'caldera') {
  const interactables = getRegionInteractables(regionId);
  let nearest: { id: string; distance: number } | null = null;
  for (const [id, item] of Object.entries(interactables)) {
    const dx = position.x - item.position[0];
    const dz = position.z - item.position[2];
    const distance = Math.sqrt(dx * dx + dz * dz);
    if (distance < item.range && (!nearest || distance < nearest.distance)) nearest = { id, distance };
  }
  const region = getRegionContent(regionId);
  const discoveryDistance = Math.hypot(
    position.x - region.discoveryPosition[0],
    position.z - region.discoveryPosition[1],
  );
  if (discoveryDistance < 2.9 && (!nearest || discoveryDistance < nearest.distance)) {
    nearest = { id: 'discovery', distance: discoveryDistance };
  }
  return nearest?.id || null;
}
