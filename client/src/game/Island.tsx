import { memo, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier';
import * as THREE from 'three';
import { getRegionContent } from './regions';

export const INTERACTABLES = {
  'data-center': { position: [0, 0, -4.8] as [number, number, number], label: 'Pusat Informasi', mission: 'data-explorer', range: 2.9 },
  input: { position: [7, 0, 1] as [number, number, number], label: 'Stasiun Masukan', mission: 'input-process-output', range: 2.9 },
  process: { position: [11, 0, 5] as [number, number, number], label: 'Stasiun Proses', mission: 'input-process-output', range: 2.9 },
  output: { position: [7, 0, 9] as [number, number, number], label: 'Stasiun Keluaran', mission: 'input-process-output', range: 2.9 },
  cyber: { position: [-9, 0, 4] as [number, number, number], label: 'Zona Siber', mission: 'cyber-guardian', range: 3.6 },
};

interface BiomeStyle {
  pathColor: string;
  rockColor: string;
  buildingWall: string;
  buildingRoof: string;
  pedestalColor: string;
  foliage: 'pine' | 'candy' | 'mushroom' | 'palm' | 'ruins' | 'solar' | 'acacia' | 'crystal';
}

const BIOME_STYLES: Record<string, BiomeStyle> = {
  caldera: {
    pathColor: '#A6947D',
    rockColor: '#5A5255',
    buildingWall: '#E6D4BC',
    buildingRoof: '#4C3D47',
    pedestalColor: '#D6C4AD',
    foliage: 'pine',
  },
  candy: {
    pathColor: '#FCE7EF',
    rockColor: '#F7B2BD',
    buildingWall: '#FFF0F5',
    buildingRoof: '#D95D82',
    pedestalColor: '#FDE2EB',
    foliage: 'candy',
  },
  violet: {
    pathColor: '#C2B0DB',
    rockColor: '#746585',
    buildingWall: '#EAE1F5',
    buildingRoof: '#6B4E8C',
    pedestalColor: '#DFD2F0',
    foliage: 'mushroom',
  },
  palm: {
    pathColor: '#F5E2B3',
    rockColor: '#C8B088',
    buildingWall: '#F7EAD2',
    buildingRoof: '#3E7A48',
    pedestalColor: '#EFE0BE',
    foliage: 'palm',
  },
  mossy: {
    pathColor: '#B7BD9C',
    rockColor: '#7D8572',
    buildingWall: '#E3E4D3',
    buildingRoof: '#5B6E46',
    pedestalColor: '#D5D8C2',
    foliage: 'ruins',
  },
  sunstone: {
    pathColor: '#F2D28B',
    rockColor: '#C48349',
    buildingWall: '#F7E5C0',
    buildingRoof: '#B67B2C',
    pedestalColor: '#EDD6A4',
    foliage: 'solar',
  },
  savannah: {
    pathColor: '#DFC487',
    rockColor: '#9C8B63',
    buildingWall: '#F4E8C8',
    buildingRoof: '#5B873A',
    pedestalColor: '#E6D8B5',
    foliage: 'acacia',
  },
  ruby: {
    pathColor: '#9F889A',
    rockColor: '#5E5063',
    buildingWall: '#E5D8E2',
    buildingRoof: '#7E2D57',
    pedestalColor: '#D6C4D2',
    foliage: 'crystal',
  },
};

const TREES: { position: [number, number, number]; scale: number; pine?: boolean }[] = [
  { position: [-5, 0, -12], scale: 1.1, pine: true },
  { position: [-15, 0, -6], scale: 0.9 },
  { position: [-16, 0, 9], scale: 1.15, pine: true },
  { position: [-7, 0, 12], scale: 0.85 },
  { position: [4, 0, 14], scale: 1.05 },
  { position: [15, 0, 7], scale: 0.9 },
  { position: [15, 0, -2], scale: 1.1, pine: true },
  { position: [5, 0, -13], scale: 0.9 },
  { position: [-4, 0, 7], scale: 0.75 },
];

const PALMS: [number, number, number][] = [
  [14, 0, 12],
  [10, 0, 13],
];

const ROCKS: { position: [number, number, number]; scale: number }[] = [
  { position: [-3, 0.35, 10], scale: 0.9 },
  { position: [5, 0.25, -9], scale: 0.65 },
  { position: [14, 0.3, 0], scale: 0.8 },
];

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
          <sphereGeometry args={[0.72, 12, 10]} />
          <meshStandardMaterial color={color} roughness={0.55} />
        </mesh>
        <mesh position={[0, 2.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.72, 0.08, 6, 14]} />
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

  // Caldera volcanic pines + spires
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

function Building({ position, color, roof, label }: { position: [number, number, number]; color: string; roof: string; label: string }) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[0, 1.1, 0]}>
        <boxGeometry args={[3.3, 2.2, 2.8]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh castShadow position={[0, 2.65, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.6, 1.5, 4]} />
        <meshStandardMaterial color={roof} flatShading />
      </mesh>
      <mesh position={[0, 0.72, 1.411]}>
        <boxGeometry args={[0.7, 1.4, 0.04]} />
        <meshStandardMaterial color="#003641" />
      </mesh>
      {[-1, 1].map((x) => (
        <mesh key={x} position={[x, 1.3, 1.412]}>
          <boxGeometry args={[0.55, 0.55, 0.04]} />
          <meshStandardMaterial color="#C1F283" emissive="#C1F283" emissiveIntensity={0.12} />
        </mesh>
      ))}
      <Label position={[0, 3.8, 0]}>{label}</Label>
    </group>
  );
}

function InfoCenter({ wall, roof }: { wall: string; roof: string }) {
  const crystalRef = useRef<THREE.Mesh>(null);
  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (crystalRef.current) {
      crystalRef.current.rotation.y += delta * 0.9;
      crystalRef.current.position.y = 1.78 + Math.sin(state.clock.elapsedTime * 2) * 0.08;
    }
  });
  return (
    <group position={[0, 0, -8]}>
      <Building position={[0, 0, 0]} color={wall} roof={roof} label="Information Center" />
      <group position={[0, 0, 3.2]}>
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

function CyberZone() {
  const coreRef = useRef<THREE.Mesh>(null);
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    if (coreRef.current) {
      coreRef.current.rotation.y -= delta * 0.65;
      coreRef.current.rotation.x += delta * 0.25;
    }
  });
  return (
    <group position={[-9, 0, 4]}>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[3.4, 8]} />
        <meshStandardMaterial color="#2C3A47" flatShading />
      </mesh>
      {[0, 1, 2, 3].map((index) => {
        const angle = (index / 4) * Math.PI * 2;
        return (
          <mesh key={index} castShadow position={[Math.sin(angle) * 2.6, 1.2, Math.cos(angle) * 2.6]}>
            <boxGeometry args={[0.48, 2.4, 0.48]} />
            <meshStandardMaterial color={index % 2 ? '#00A7C4' : '#00687A'} emissive="#00A7C4" emissiveIntensity={0.15} />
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

type ScenicKind = 'ruins' | 'highlands' | 'savannah' | 'crystals';

function ScenicLocation({
  position,
  name,
  color,
  kind,
}: {
  position: [number, number, number];
  name: string;
  color: string;
  kind: ScenicKind;
}) {
  return (
    <group position={position}>
      {kind === 'ruins' && (
        <>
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
        </>
      )}

      {kind === 'highlands' && (
        <>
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
        </>
      )}

      {kind === 'savannah' && (
        <>
          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <circleGeometry args={[2.5, 12]} />
            <meshStandardMaterial color="#A7BD58" flatShading />
          </mesh>
          <Tree position={[-0.9, 0, -0.35]} scale={0.85} />
          <Tree position={[1, 0, 0.45]} scale={0.65} />
          {[-1.4, -0.8, 0.8, 1.45].map((x, index) => (
            <mesh key={x} position={[x, 0.28, index % 2 ? 1.15 : -1.1]} rotation={[0, 0, index % 2 ? -0.2 : 0.2]}>
              <coneGeometry args={[0.14, 0.65, 5]} />
              <meshStandardMaterial color="#D5C45C" flatShading />
            </mesh>
          ))}
        </>
      )}

      {kind === 'crystals' && (
        <>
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
        </>
      )}

      <Label position={[0, 3.1, 0]} color={color}>{name}</Label>
    </group>
  );
}

function BiomeAccents({ regionId }: { regionId: string }) {
  if (regionId === 'caldera') {
    return (
      <group>
        {[[-6, -5], [9.5, -3.5]].map(([x, z], index) => (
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
  if (regionId === 'palm') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[18.8, 0.12, 0]}>
          <boxGeometry args={[5.5, 0.22, 2.2]} />
          <meshStandardMaterial color="#B98756" flatShading />
        </mesh>
        <group position={[15.5, 0, 14]}>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 1.8, 6]} />
            <meshStandardMaterial color="#FFFFFF" />
          </mesh>
          <mesh castShadow position={[0, 1.85, 0]}>
            <coneGeometry args={[1.1, 0.55, 8]} />
            <meshStandardMaterial color="#FF6B6B" flatShading />
          </mesh>
        </group>
      </group>
    );
  }
  if (regionId === 'savannah') {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6.5, 0.025, 14.5]}>
        <circleGeometry args={[2.1, 12]} />
        <meshStandardMaterial color="#4CB5C6" roughness={0.25} />
      </mesh>
    );
  }
  if (regionId === 'candy') {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[6, 0.025, -4]}>
        <circleGeometry args={[1.9, 10]} />
        <meshStandardMaterial color="#F9A8D4" />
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
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

export const Island = memo(function Island({ regionId = 'caldera' }: { regionId?: string }) {
  const region = getRegionContent(regionId);
  const style = BIOME_STYLES[regionId] || BIOME_STYLES.caldera;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]}>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color={region.theme.water} transparent opacity={0.92} roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.21, 0]}>
        <ringGeometry args={[21.7, 23.4, 24]} />
        <meshBasicMaterial color="#E8F7F9" transparent opacity={0.42} />
      </mesh>
      <mesh receiveShadow position={[0, -1, 0]}>
        <cylinderGeometry args={[20, 21.5, 2, 12]} />
        <meshStandardMaterial color={region.theme.ground} flatShading />
      </mesh>
      <mesh receiveShadow position={[0, -0.8, 0]}>
        <cylinderGeometry args={[21.7, 22.2, 1.1, 12]} />
        <meshStandardMaterial color={region.theme.cliff} flatShading />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[19.6, 12]} />
        <meshStandardMaterial color={region.theme.ground} flatShading />
      </mesh>

      <PathBetween from={[0, 14]} to={[0, -4]} width={2.1} color={style.pathColor} />
      <PathBetween from={[0, 1]} to={[9, 5]} width={1.5} color={style.pathColor} />
      <PathBetween from={[0, 1]} to={[-9, 4]} width={1.5} color={style.pathColor} />
      <PathBetween from={[0, -3]} to={[-11, -9]} width={1.2} color={style.pathColor} />
      <PathBetween from={[1, -2]} to={[11, -8]} width={1.2} color={style.pathColor} />
      <PathBetween from={[0, 1]} to={[-15, 4]} width={1.1} color={style.pathColor} />
      <PathBetween from={[0, -3]} to={[1, -15]} width={1.1} color={style.pathColor} />
      <PathBetween from={[-1, 5]} to={[-12, 12]} width={1.1} color={style.pathColor} />
      <PathBetween from={[3, 5]} to={[5, 16]} width={1.1} color={style.pathColor} />

      <InfoCenter wall={style.buildingWall} roof={style.buildingRoof} />
      <IpoStation position={INTERACTABLES.input.position} kind="input" pedestal={style.pedestalColor} />
      <IpoStation position={INTERACTABLES.process.position} kind="process" pedestal={style.pedestalColor} />
      <IpoStation position={INTERACTABLES.output.position} kind="output" pedestal={style.pedestalColor} />
      <CyberZone />
      <RegionBeacon regionId={regionId} />
      <BiomeAccents regionId={regionId} />

      {regionId === 'caldera' && <Building position={[-12, 0, -10]} color="#9A6C53" roof="#4C3D47" label="Caldera Citadel" />}
      {regionId === 'candy' && <Building position={[12, 0, -9]} color="#F3D4C4" roof="#B65D65" label="Candy Cane Isle" />}
      {regionId === 'palm' && <Building position={[12, 0, 11]} color="#D7B584" roof="#426905" label="Palm Cove Hut" />}
      {regionId === 'violet' && <group position={[-13, 0, -3]}>
        {[0, 1, 2, 3, 4].map((index) => (
          <mesh key={index} castShadow position={[Math.sin(index * 1.7) * 2, 0.5 + (index % 2) * 0.35, Math.cos(index * 1.7) * 2]}>
            <sphereGeometry args={[0.55, 7, 5]} />
            <meshStandardMaterial color={index % 2 ? '#9A79B8' : '#77558F'} flatShading />
          </mesh>
        ))}
        <Label position={[0, 2.3, 0]} color="#77558F">Violet Spore Grove</Label>
      </group>}

      {regionId === 'mossy' && <ScenicLocation position={[-15, 0, 4]} name="Mossy Ruins" color="#65734A" kind="ruins" />}
      {regionId === 'sunstone' && <ScenicLocation position={[1, 0, -15]} name="Sunstone Highlands" color="#B67B2C" kind="highlands" />}
      {regionId === 'savannah' && <ScenicLocation position={[-12, 0, 12]} name="Emerald Savannah" color="#4F8A3D" kind="savannah" />}
      {regionId === 'ruby' && <ScenicLocation position={[5, 0, 16]} name="Ruby Crystal Caves" color="#9A4C73" kind="crystals" />}

      {TREES.map((tree, index) => (
        <BiomeProp key={index} index={index} position={tree.position} scale={tree.scale} pine={tree.pine} style={style} />
      ))}
      {PALMS.map((pos, index) => (
        style.foliage === 'candy' || style.foliage === 'crystal' || style.foliage === 'mushroom'
          ? <BiomeProp key={`extra-${index}`} index={index + 9} position={pos} scale={0.95} style={style} />
          : <Palm key={index} position={pos} />
      ))}
      {ROCKS.map((rock, index) => (
        <Rock key={index} position={rock.position} scale={rock.scale} color={style.rockColor} />
      ))}

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[19.5, 0.2, 19.5]} position={[0, -0.2, 0]} />
        <CuboidCollider args={[1.7, 1.5, 1.45]} position={[0, 1.5, -8]} />
        <CylinderCollider args={[0.9, 0.92]} position={[0, 0.9, -4.8]} />

        <CylinderCollider args={[0.9, 1.15]} position={[7, 0.9, 1]} />
        <CylinderCollider args={[0.9, 1.15]} position={[11, 0.9, 5]} />
        <CylinderCollider args={[0.9, 1.15]} position={[7, 0.9, 9]} />

        {[0, 1, 2, 3].map((index) => {
          const angle = (index / 4) * Math.PI * 2;
          return (
            <CuboidCollider
              key={`cyber-pillar-${index}`}
              args={[0.26, 1.2, 0.26]}
              position={[-9 + Math.sin(angle) * 2.6, 1.2, 4 + Math.cos(angle) * 2.6]}
            />
          );
        })}
        <CylinderCollider args={[0.9, 0.78]} position={[-9, 0.9, 4]} />

        <CylinderCollider args={[0.9, 1.02]} position={[region.discoveryPosition[0], 0.9, region.discoveryPosition[1]]} />

        {regionId === 'caldera' && <CuboidCollider args={[1.7, 1.5, 1.45]} position={[-12, 1.5, -10]} />}
        {regionId === 'candy' && <CuboidCollider args={[1.7, 1.5, 1.45]} position={[12, 1.5, -9]} />}
        {regionId === 'palm' && <CuboidCollider args={[1.7, 1.5, 1.45]} position={[12, 1.5, 11]} />}
        {regionId === 'violet' &&
          [0, 1, 2, 3, 4].map((index) => (
            <CylinderCollider
              key={`violet-${index}`}
              args={[0.6, 0.55]}
              position={[-13 + Math.sin(index * 1.7) * 2, 0.6, -3 + Math.cos(index * 1.7) * 2]}
            />
          ))}
        {regionId === 'mossy' && (
          <>
            <CylinderCollider args={[1.05, 0.52]} position={[-15.85, 1.05, 4]} />
            <CylinderCollider args={[0.8, 0.52]} position={[-14.25, 0.8, 4.25]} />
            <CylinderCollider args={[0.6, 0.52]} position={[-15, 0.6, 3.1]} />
          </>
        )}
        {regionId === 'sunstone' && (
          <>
            <CylinderCollider args={[0.75, 0.95]} position={[0.3, 0.75, -15]} />
            <CylinderCollider args={[0.55, 0.65]} position={[1.85, 0.55, -14.75]} />
          </>
        )}
        {regionId === 'savannah' && (
          <>
            <CylinderCollider args={[0.9, 0.3]} position={[-12.9, 0.9, 11.65]} />
            <CylinderCollider args={[0.9, 0.25]} position={[-11, 0.9, 12.45]} />
          </>
        )}
        {regionId === 'ruby' && (
          <>
            <CylinderCollider args={[0.75, 0.65]} position={[4.35, 0.75, 16]} />
            <CylinderCollider args={[0.95, 0.75]} position={[5.55, 0.95, 16.15]} />
            <CylinderCollider args={[0.55, 0.45]} position={[5.15, 0.55, 15.2]} />
          </>
        )}

        {TREES.map((tree, index) => (
          <CylinderCollider
            key={`tree-col-${index}`}
            args={[1.0, 0.28 * tree.scale]}
            position={[tree.position[0], 1.0, tree.position[2]]}
          />
        ))}
        {PALMS.map((pos, index) => (
          <CylinderCollider key={`palm-col-${index}`} args={[1.2, 0.26]} position={[pos[0], 1.2, pos[2]]} />
        ))}
        {ROCKS.map((rock, index) => (
          <CylinderCollider
            key={`rock-col-${index}`}
            args={[0.55, 0.6 * rock.scale]}
            position={[rock.position[0], 0.55, rock.position[2]]}
          />
        ))}
      </RigidBody>
    </group>
  );
});

export function nearestInteractable(position: THREE.Vector3, regionId = 'caldera') {
  let nearest: { id: string; distance: number } | null = null;
  for (const [id, item] of Object.entries(INTERACTABLES)) {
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
