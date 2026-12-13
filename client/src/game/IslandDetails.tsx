import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getRegionContent } from './regions';
import type { RegionLayout } from './Island';

export interface BiomeDetailPalette {
  grassPrimary: string;
  grassSecondary: string;
  grassHighlight: string;
  bushDark: string;
  bushLight: string;
  flowers: [string, string, string];
  pebble: string;
  stone: string;
  mote: string;
  lanternGlow: string;
}

export const BIOME_DETAIL_PALETTES: Record<string, BiomeDetailPalette> = {
  caldera: {
    grassPrimary: '#4B5E47',
    grassSecondary: '#657852',
    grassHighlight: '#838C56',
    bushDark: '#3F4F3E',
    bushLight: '#5E6E4E',
    flowers: ['#FF7B3A', '#FBBF24', '#F87171'],
    pebble: '#5C5254',
    stone: '#8D7D6A',
    mote: '#FFAE52',
    lanternGlow: '#FFB86C',
  },
  candy: {
    grassPrimary: '#7DD8A6',
    grassSecondary: '#A2ECC2',
    grassHighlight: '#C4F7D8',
    bushDark: '#69C695',
    bushLight: '#9CF0C1',
    flowers: ['#FF6B9D', '#C084FC', '#FDE047'],
    pebble: '#F2B8C9',
    stone: '#FFF5F8',
    mote: '#FFD1EC',
    lanternGlow: '#FFE4F2',
  },
  violet: {
    grassPrimary: '#6D5B9E',
    grassSecondary: '#8B74BE',
    grassHighlight: '#A78BFA',
    bushDark: '#594785',
    bushLight: '#7E67B0',
    flowers: ['#F0ABFC', '#7DD3FC', '#E9D5FF'],
    pebble: '#6E5F82',
    stone: '#B29ED1',
    mote: '#E8B4FF',
    lanternGlow: '#E9D5FF',
  },
  palm: {
    grassPrimary: '#4FA356',
    grassSecondary: '#73C267',
    grassHighlight: '#9BE07B',
    bushDark: '#3E8748',
    bushLight: '#68B45E',
    flowers: ['#FF6B6B', '#FACC15', '#FFFFFF'],
    pebble: '#C4AF86',
    stone: '#EFE0BC',
    mote: '#FFF3B0',
    lanternGlow: '#FFE89E',
  },
  mossy: {
    grassPrimary: '#5A8547',
    grassSecondary: '#7AA858',
    grassHighlight: '#9DC96F',
    bushDark: '#486D3A',
    bushLight: '#6E9A4E',
    flowers: ['#FEF08A', '#FFFFFF', '#93C5FD'],
    pebble: '#7B8470',
    stone: '#AEB59A',
    mote: '#D9F99D',
    lanternGlow: '#FEF08A',
  },
  sunstone: {
    grassPrimary: '#A58E44',
    grassSecondary: '#C4AA54',
    grassHighlight: '#E0C86E',
    bushDark: '#7C8A46',
    bushLight: '#9FA956',
    flowers: ['#F59E0B', '#FB7185', '#FEF3C7'],
    pebble: '#B87A44',
    stone: '#E8C582',
    mote: '#FDE68A',
    lanternGlow: '#FCD34D',
  },
  savannah: {
    grassPrimary: '#7E9C43',
    grassSecondary: '#A8BD52',
    grassHighlight: '#D4CE63',
    bushDark: '#5C8237',
    bushLight: '#82A84B',
    flowers: ['#FACC15', '#FB923C', '#FEF9C3'],
    pebble: '#96865D',
    stone: '#D6BC82',
    mote: '#FEF08A',
    lanternGlow: '#FDE68A',
  },
  ruby: {
    grassPrimary: '#6E5066',
    grassSecondary: '#8E647F',
    grassHighlight: '#B07C98',
    bushDark: '#573D52',
    bushLight: '#7D5870',
    flowers: ['#F472B6', '#FDA4AF', '#E879F9'],
    pebble: '#635366',
    stone: '#B296AA',
    mote: '#F9A8D4',
    lanternGlow: '#FBCFE8',
  },
};

function createRng(seedStr: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq === 0) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function createGrassTuftGeometry(): THREE.BufferGeometry {
  // 3 tapered blades splayed outward in a cozy cluster, rooted at y = 0
  const positions: number[] = [];
  const normals: number[] = [];
  const blades = [
    { angle: 0, tilt: 0.16, h: 0.44, w: 0.085, ox: 0, oz: 0 },
    { angle: 2.1, tilt: 0.24, h: 0.36, w: 0.075, ox: 0.04, oz: 0.02 },
    { angle: 4.2, tilt: 0.22, h: 0.39, w: 0.075, ox: -0.04, oz: -0.02 },
  ];

  for (const b of blades) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const rx = cos * b.w;
    const rz = -sin * b.w;
    const tipLeanX = sin * b.tilt;
    const tipLeanZ = cos * b.tilt;

    // Two triangles per blade (quad base -> narrow tip, actually a sharp triangle + mid bend)
    const p0x = b.ox - rx;
    const p0z = b.oz - rz;
    const p1x = b.ox + rx;
    const p1z = b.oz + rz;
    const mx = b.ox + tipLeanX * 0.45;
    const mz = b.oz + tipLeanZ * 0.45;
    const tx = b.ox + tipLeanX;
    const tz = b.oz + tipLeanZ;

    // Lower quad (2 tris)
    positions.push(
      p0x, 0, p0z,
      p1x, 0, p1z,
      mx + rx * 0.45, b.h * 0.52, mz + rz * 0.45,

      p0x, 0, p0z,
      mx + rx * 0.45, b.h * 0.52, mz + rz * 0.45,
      mx - rx * 0.45, b.h * 0.52, mz - rz * 0.45,

      // Upper blade tip tri
      mx - rx * 0.45, b.h * 0.52, mz - rz * 0.45,
      mx + rx * 0.45, b.h * 0.52, mz + rz * 0.45,
      tx, b.h, tz,
    );

    const nx = sin;
    const nz = cos;
    for (let k = 0; k < 9; k += 1) {
      normals.push(nx, 0.35, nz);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.computeVertexNormals();
  return geo;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export const IslandDetails = memo(function IslandDetails({
  regionId,
  layout,
}: {
  regionId: string;
  layout: RegionLayout;
}) {
  const region = getRegionContent(regionId);
  const palette = BIOME_DETAIL_PALETTES[regionId] || BIOME_DETAIL_PALETTES.caldera;

  const staticGrassRef = useRef<THREE.InstancedMesh>(null);
  const swayGrassRef = useRef<THREE.InstancedMesh>(null);
  const flowerStemRef = useRef<THREE.InstancedMesh>(null);
  const flowerHeadRef = useRef<THREE.InstancedMesh>(null);
  const stepStoneRef = useRef<THREE.InstancedMesh>(null);
  const pebbleRef = useRef<THREE.InstancedMesh>(null);
  const reedRef = useRef<THREE.InstancedMesh>(null);
  const moteRef = useRef<THREE.InstancedMesh>(null);

  const grassGeo = useMemo(() => createGrassTuftGeometry(), []);
  useEffect(() => () => grassGeo.dispose(), [grassGeo]);

  const scatter = useMemo(() => {
    const rng = createRng(`nexora-detail-${regionId}`);

    const obstacles: Array<{ x: number; z: number; r: number }> = [
      { x: layout.infoCenter.pos[0], z: layout.infoCenter.pos[1], r: 3.1 },
      { x: layout.dataCrystal[0], z: layout.dataCrystal[1], r: 1.75 },
      { x: layout.ipo.input[0], z: layout.ipo.input[1], r: 1.9 },
      { x: layout.ipo.process[0], z: layout.ipo.process[1], r: 1.9 },
      { x: layout.ipo.output[0], z: layout.ipo.output[1], r: 1.9 },
      { x: layout.cyber[0], z: layout.cyber[1], r: 3.7 },
      { x: layout.landmark.pos[0], z: layout.landmark.pos[1], r: 2.9 },
      { x: region.discoveryPosition[0], z: region.discoveryPosition[1], r: 1.8 },
      ...(layout.paths[0] ? [{ x: layout.paths[0].from[0], z: layout.paths[0].from[1], r: 1.9 }] : []),
      ...layout.props.map((p) => ({ x: p.pos[0], z: p.pos[1], r: 0.95 * p.scale })),
      ...layout.rocks.map((rk) => ({ x: rk.pos[0], z: rk.pos[1], r: 1.05 * rk.scale })),
    ];

    const isClear = (x: number, z: number, extraPathMargin = 0.42, extraObsMargin = 0.25) => {
      if (Math.hypot(x, z) > 18.65) return false;
      for (const path of layout.paths) {
        const w = (path.width || 1.5) * 0.56 + extraPathMargin;
        if (distToSegment(x, z, path.from[0], path.from[1], path.to[0], path.to[1]) < w) return false;
      }
      for (const obs of obstacles) {
        if (Math.hypot(x - obs.x, z - obs.z) < obs.r + extraObsMargin) return false;
      }
      return true;
    };

    // 1. Grass tufts (base static + swaying tall tufts)
    const staticGrass: Array<{ x: number; z: number; ry: number; s: number; tier: 0 | 1 | 2 }> = [];
    const swayGrass: Array<{ x: number; z: number; ry: number; s: number; phase: number; tier: 0 | 1 | 2 }> = [];

    // Cluster grass near rocks & trees first so props feel rooted
    const anchors = [
      ...layout.props.map((p) => ({ x: p.pos[0], z: p.pos[1], r: 1.15 * p.scale })),
      ...layout.rocks.map((rk) => ({ x: rk.pos[0], z: rk.pos[1], r: 1.25 * rk.scale })),
    ];
    for (const a of anchors) {
      for (let k = 0; k < 4; k += 1) {
        const ang = rng() * Math.PI * 2;
        const dist = a.r + 0.15 + rng() * 0.85;
        const x = a.x + Math.cos(ang) * dist;
        const z = a.z + Math.sin(ang) * dist;
        if (!isClear(x, z, 0.25, 0)) continue;
        swayGrass.push({
          x,
          z,
          ry: rng() * Math.PI * 2,
          s: 0.9 + rng() * 0.55,
          phase: rng() * Math.PI * 2,
          tier: (k % 3) as 0 | 1 | 2,
        });
      }
    }

    // General island meadow scatter
    let guard = 0;
    while (staticGrass.length < 155 && guard < 1600) {
      guard += 1;
      const r = Math.sqrt(rng()) * 18.4;
      const theta = rng() * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      if (!isClear(x, z)) continue;
      if (swayGrass.length < 115 && rng() < 0.42) {
        swayGrass.push({
          x,
          z,
          ry: rng() * Math.PI * 2,
          s: 0.85 + rng() * 0.65,
          phase: rng() * Math.PI * 2,
          tier: Math.floor(rng() * 3) as 0 | 1 | 2,
        });
      } else {
        staticGrass.push({
          x,
          z,
          ry: rng() * Math.PI * 2,
          s: 0.72 + rng() * 0.6,
          tier: Math.floor(rng() * 3) as 0 | 1 | 2,
        });
      }
    }

    // 2. Wildflower clusters
    const flowers: Array<{ x: number; z: number; ry: number; s: number; colorIdx: number }> = [];
    guard = 0;
    while (flowers.length < 72 && guard < 900) {
      guard += 1;
      const r = Math.sqrt(rng()) * 18.1;
      const theta = rng() * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      if (!isClear(x, z, 0.28, 0.15)) continue;
      flowers.push({
        x,
        z,
        ry: rng() * Math.PI * 2,
        s: 0.75 + rng() * 0.6,
        colorIdx: Math.floor(rng() * 3),
      });
    }

    // 3. Path stepping stones & roadside pebbles
    const steppingStones: Array<{ x: number; z: number; ry: number; sx: number; sz: number }> = [];
    const pebbles: Array<{ x: number; z: number; ry: number; s: number }> = [];
    for (const path of layout.paths) {
      const dx = path.to[0] - path.from[0];
      const dz = path.to[1] - path.from[1];
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;
      const ux = dx / len;
      const uz = dz / len;
      const px = -uz;
      const pz = ux;
      const halfW = (path.width || 1.5) * 0.48;
      const steps = Math.max(2, Math.floor(len / 1.55));
      for (let i = 1; i < steps; i += 1) {
        const t = i / steps;
        const jitterAlong = (rng() - 0.5) * 0.35;
        const jitterSide = (rng() - 0.5) * halfW * 0.9;
        const sx = path.from[0] + dx * t + ux * jitterAlong + px * jitterSide;
        const sz = path.from[1] + dz * t + uz * jitterAlong + pz * jitterSide;
        steppingStones.push({
          x: sx,
          z: sz,
          ry: rng() * Math.PI * 2,
          sx: 0.34 + rng() * 0.24,
          sz: 0.28 + rng() * 0.22,
        });

        // Roadside border pebbles
        if (rng() < 0.78) {
          const side = rng() < 0.5 ? -1 : 1;
          pebbles.push({
            x: path.from[0] + dx * t + px * (halfW + 0.14 + rng() * 0.22) * side,
            z: path.from[1] + dz * t + pz * (halfW + 0.14 + rng() * 0.22) * side,
            ry: rng() * Math.PI * 2,
            s: 0.11 + rng() * 0.13,
          });
        }
      }
    }

    // Extra natural scatter pebbles
    guard = 0;
    while (pebbles.length < 78 && guard < 400) {
      guard += 1;
      const r = 3 + rng() * 15.5;
      const theta = rng() * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      if (!isClear(x, z, 0.25, 0.1)) continue;
      pebbles.push({ x, z, ry: rng() * Math.PI * 2, s: 0.1 + rng() * 0.16 });
    }

    // 4. Low bushes tucked off walkways
    const bushes: Array<{ x: number; z: number; s: number; ry: number }> = [];
    guard = 0;
    while (bushes.length < 15 && guard < 600) {
      guard += 1;
      const r = 4.5 + rng() * 13.6;
      const theta = rng() * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      if (!isClear(x, z, 0.9, 0.75)) continue;
      if (bushes.some((b) => Math.hypot(b.x - x, b.z - z) < 2.3)) continue;
      bushes.push({ x, z, s: 0.75 + rng() * 0.45, ry: rng() * Math.PI * 2 });
    }

    // 5. Shoreline stones & coastal reeds along rim (r = 18.1..19.3)
    const shoreRocks: Array<{ x: number; z: number; s: number; ry: number }> = [];
    const reeds: Array<{ x: number; z: number; s: number; ry: number }> = [];
    for (let i = 0; i < 24; i += 1) {
      const ang = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.18;
      const r = 18.25 + rng() * 0.95;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      if (i % 2 === 0) {
        shoreRocks.push({ x, z, s: 0.36 + rng() * 0.35, ry: rng() * Math.PI * 2 });
      }
      reeds.push({ x: x + (rng() - 0.5) * 0.6, z: z + (rng() - 0.5) * 0.6, s: 1.05 + rng() * 0.55, ry: rng() * Math.PI * 2 });
    }

    // 6. Cozy lantern posts near path hubs (placed off-path so they never block)
    const lanterns: Array<{ x: number; z: number; ry: number }> = [];
    const hubCandidates = [layout.paths[0]?.to, layout.infoCenter.pos, layout.cyber];
    for (const hub of hubCandidates) {
      if (!hub) continue;
      for (let attempt = 0; attempt < 16; attempt += 1) {
        const ang = rng() * Math.PI * 2;
        const dist = 1.9 + rng() * 1.3;
        const lx = hub[0] + Math.cos(ang) * dist;
        const lz = hub[1] + Math.sin(ang) * dist;
        if (isClear(lx, lz, 0.75, 0.85) && lanterns.every((l) => Math.hypot(l.x - lx, l.z - lz) > 4.5)) {
          lanterns.push({ x: lx, z: lz, ry: ang });
          break;
        }
      }
    }

    // 7. Ambient floating motes (fireflies / pollen / glowing spores)
    const motes = Array.from({ length: 28 }, (_, idx) => {
      const r = 2 + rng() * 15.5;
      const ang = rng() * Math.PI * 2;
      return {
        x: Math.cos(ang) * r,
        y: 0.65 + rng() * 2.1,
        z: Math.sin(ang) * r,
        phase: idx * 0.65 + rng() * 3,
        speed: 0.6 + rng() * 0.8,
        scale: 0.045 + rng() * 0.035,
      };
    });

    return { staticGrass, swayGrass, flowers, steppingStones, pebbles, bushes, shoreRocks, reeds, lanterns, motes };
  }, [regionId, layout, region.discoveryPosition]);

  // Populate static InstancedMeshes once per region change
  useEffect(() => {
    const colors = [palette.grassPrimary, palette.grassSecondary, palette.grassHighlight];

    if (staticGrassRef.current) {
      scatter.staticGrass.forEach((g, i) => {
        _dummy.position.set(g.x, 0.015, g.z);
        _dummy.rotation.set(0, g.ry, 0);
        _dummy.scale.set(g.s, g.s * (0.85 + g.tier * 0.15), g.s);
        _dummy.updateMatrix();
        staticGrassRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(colors[g.tier]);
        staticGrassRef.current!.setColorAt(i, _color);
      });
      staticGrassRef.current.instanceMatrix.needsUpdate = true;
      if (staticGrassRef.current.instanceColor) staticGrassRef.current.instanceColor.needsUpdate = true;
    }

    if (swayGrassRef.current) {
      scatter.swayGrass.forEach((g, i) => {
        _dummy.position.set(g.x, 0.015, g.z);
        _dummy.rotation.set(0, g.ry, 0);
        _dummy.scale.set(g.s, g.s * 1.15, g.s);
        _dummy.updateMatrix();
        swayGrassRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(colors[g.tier]);
        swayGrassRef.current!.setColorAt(i, _color);
      });
      swayGrassRef.current.instanceMatrix.needsUpdate = true;
      if (swayGrassRef.current.instanceColor) swayGrassRef.current.instanceColor.needsUpdate = true;
    }

    if (flowerStemRef.current && flowerHeadRef.current) {
      scatter.flowers.forEach((f, i) => {
        _dummy.position.set(f.x, 0.11 * f.s, f.z);
        _dummy.rotation.set(0, f.ry, 0);
        _dummy.scale.set(f.s, f.s, f.s);
        _dummy.updateMatrix();
        flowerStemRef.current!.setMatrixAt(i, _dummy.matrix);

        _dummy.position.set(f.x, 0.24 * f.s, f.z);
        _dummy.rotation.set(0.2, f.ry, 0.1);
        _dummy.scale.set(f.s, f.s * 0.72, f.s);
        _dummy.updateMatrix();
        flowerHeadRef.current!.setMatrixAt(i, _dummy.matrix);
        _color.set(palette.flowers[f.colorIdx]);
        flowerHeadRef.current!.setColorAt(i, _color);
      });
      flowerStemRef.current.instanceMatrix.needsUpdate = true;
      flowerHeadRef.current.instanceMatrix.needsUpdate = true;
      if (flowerHeadRef.current.instanceColor) flowerHeadRef.current.instanceColor.needsUpdate = true;
    }

    if (stepStoneRef.current) {
      scatter.steppingStones.forEach((st, i) => {
        _dummy.position.set(st.x, 0.032, st.z);
        _dummy.rotation.set(0, st.ry, 0);
        _dummy.scale.set(st.sx, 0.075, st.sz);
        _dummy.updateMatrix();
        stepStoneRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      stepStoneRef.current.instanceMatrix.needsUpdate = true;
    }

    if (pebbleRef.current) {
      scatter.pebbles.forEach((pb, i) => {
        _dummy.position.set(pb.x, pb.s * 0.42, pb.z);
        _dummy.rotation.set(0.3, pb.ry, 0.2);
        _dummy.scale.set(pb.s * 1.25, pb.s * 0.7, pb.s);
        _dummy.updateMatrix();
        pebbleRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      pebbleRef.current.instanceMatrix.needsUpdate = true;
    }

    if (reedRef.current) {
      scatter.reeds.forEach((rd, i) => {
        _dummy.position.set(rd.x, 0.01, rd.z);
        _dummy.rotation.set(0, rd.ry, 0);
        _dummy.scale.set(rd.s, rd.s * 1.35, rd.s);
        _dummy.updateMatrix();
        reedRef.current!.setMatrixAt(i, _dummy.matrix);
      });
      reedRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [scatter, palette]);

  // Gentle wind sway on tall grass tufts + drifting firefly motes
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (swayGrassRef.current) {
      const list = scatter.swayGrass;
      for (let i = 0; i < list.length; i += 1) {
        const g = list[i];
        const sway = Math.sin(t * 2.1 + g.phase + g.x * 0.35) * 0.11;
        _dummy.position.set(g.x, 0.015, g.z);
        _dummy.rotation.set(sway * 0.5, g.ry, sway);
        _dummy.scale.set(g.s, g.s * 1.15, g.s);
        _dummy.updateMatrix();
        swayGrassRef.current.setMatrixAt(i, _dummy.matrix);
      }
      swayGrassRef.current.instanceMatrix.needsUpdate = true;
    }

    if (moteRef.current) {
      const motes = scatter.motes;
      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i];
        const mx = m.x + Math.sin(t * m.speed + m.phase) * 0.45;
        const my = m.y + Math.sin(t * m.speed * 1.3 + m.phase) * 0.22;
        const mz = m.z + Math.cos(t * m.speed * 0.9 + m.phase) * 0.45;
        const pulse = m.scale * (0.75 + Math.sin(t * 3 + m.phase) * 0.3);
        _dummy.position.set(mx, my, mz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(pulse);
        _dummy.updateMatrix();
        moteRef.current.setMatrixAt(i, _dummy.matrix);
      }
      moteRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Dense static grass tufts */}
      {scatter.staticGrass.length > 0 && (
        <instancedMesh ref={staticGrassRef} args={[grassGeo, undefined, scatter.staticGrass.length]}>
          <meshStandardMaterial color="#FFFFFF" side={THREE.DoubleSide} roughness={0.92} flatShading />
        </instancedMesh>
      )}

      {/* Tall wind-swaying grass tufts */}
      {scatter.swayGrass.length > 0 && (
        <instancedMesh ref={swayGrassRef} args={[grassGeo, undefined, scatter.swayGrass.length]}>
          <meshStandardMaterial color="#FFFFFF" side={THREE.DoubleSide} roughness={0.9} flatShading />
        </instancedMesh>
      )}

      {/* Coastal reeds along shoreline rim */}
      {scatter.reeds.length > 0 && (
        <instancedMesh ref={reedRef} args={[grassGeo, undefined, scatter.reeds.length]}>
          <meshStandardMaterial color={palette.grassSecondary} side={THREE.DoubleSide} roughness={0.9} flatShading />
        </instancedMesh>
      )}

      {/* Wildflowers (stems + colored blossom heads) */}
      {scatter.flowers.length > 0 && (
        <>
          <instancedMesh ref={flowerStemRef} args={[undefined, undefined, scatter.flowers.length]}>
            <cylinderGeometry args={[0.018, 0.024, 0.22, 5]} />
            <meshStandardMaterial color={palette.grassPrimary} roughness={0.9} />
          </instancedMesh>
          <instancedMesh ref={flowerHeadRef} args={[undefined, undefined, scatter.flowers.length]}>
            <dodecahedronGeometry args={[0.095, 0]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.75} flatShading />
          </instancedMesh>
        </>
      )}

      {/* Path stepping flagstones */}
      {scatter.steppingStones.length > 0 && (
        <instancedMesh ref={stepStoneRef} receiveShadow args={[undefined, undefined, scatter.steppingStones.length]}>
          <dodecahedronGeometry args={[0.85, 0]} />
          <meshStandardMaterial color={palette.stone} flatShading roughness={0.92} />
        </instancedMesh>
      )}

      {/* Roadside & meadow pebbles */}
      {scatter.pebbles.length > 0 && (
        <instancedMesh ref={pebbleRef} receiveShadow args={[undefined, undefined, scatter.pebbles.length]}>
          <dodecahedronGeometry args={[0.8, 0]} />
          <meshStandardMaterial color={palette.pebble} flatShading roughness={0.95} />
        </instancedMesh>
      )}

      {/* Multi-lobe low bushes */}
      {scatter.bushes.map((b, i) => (
        <group key={`bush-${i}`} position={[b.x, 0, b.z]} rotation={[0, b.ry, 0]} scale={b.s}>
          <mesh castShadow receiveShadow position={[0, 0.28, 0]}>
            <icosahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color={palette.bushDark} flatShading />
          </mesh>
          <mesh castShadow position={[0.26, 0.22, 0.1]}>
            <icosahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color={palette.bushLight} flatShading />
          </mesh>
          <mesh castShadow position={[-0.22, 0.2, -0.1]}>
            <icosahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color={palette.bushLight} flatShading />
          </mesh>
        </group>
      ))}

      {/* Shoreline coastal rocks */}
      {scatter.shoreRocks.map((sr, i) => (
        <mesh
          key={`shore-rock-${i}`}
          receiveShadow
          position={[sr.x, 0.08, sr.z]}
          rotation={[0.2, sr.ry, 0.1]}
          scale={[sr.s * 1.4, sr.s * 0.75, sr.s]}
        >
          <dodecahedronGeometry args={[0.65, 0]} />
          <meshStandardMaterial color={palette.pebble} flatShading roughness={0.95} />
        </mesh>
      ))}

      {/* Warm lantern posts near path hubs */}
      {scatter.lanterns.map((l, i) => (
        <group key={`lantern-${i}`} position={[l.x, 0, l.z]} rotation={[0, l.ry, 0]}>
          <mesh castShadow position={[0, 0.7, 0]}>
            <cylinderGeometry args={[0.055, 0.08, 1.4, 6]} />
            <meshStandardMaterial color="#6B4C35" flatShading />
          </mesh>
          <mesh position={[0.16, 1.32, 0]}>
            <boxGeometry args={[0.38, 0.07, 0.07]} />
            <meshStandardMaterial color="#6B4C35" flatShading />
          </mesh>
          <mesh position={[0.3, 1.15, 0]}>
            <octahedronGeometry args={[0.13]} />
            <meshStandardMaterial
              color={palette.lanternGlow}
              emissive={palette.lanternGlow}
              emissiveIntensity={0.65}
              flatShading
            />
          </mesh>
        </group>
      ))}

      {/* Ambient drifting fireflies / pollen / spores */}
      <instancedMesh ref={moteRef} args={[undefined, undefined, scatter.motes.length]}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color={palette.mote} transparent opacity={0.78} />
      </instancedMesh>
    </group>
  );
});
