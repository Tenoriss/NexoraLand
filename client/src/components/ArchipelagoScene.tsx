import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Candy, Castle, Gem, Landmark, Leaf, Mountain, Palmtree, Trees } from 'lucide-react';
import { REGION_CONTENT } from '../game/regions';

export interface MapDestination {
  id: string;
  name: string;
  worldPos: [number, number, number];
  spawn: [number, number];
  color: string;
  radius: number;
  icon: typeof Castle;
}

export const MAP_DESTINATIONS: MapDestination[] = [
  {
    id: 'violet',
    name: 'Violet Spore Grove',
    worldPos: [-11.5, 0, -8.2],
    spawn: [-11, 1],
    color: '#8B5CF6',
    radius: 3.1,
    icon: Trees,
  },
  {
    id: 'sunstone',
    name: 'Sunstone Highlands',
    worldPos: [9.5, 0, -9.0],
    spawn: [0, -12],
    color: '#E09B3D',
    radius: 3.15,
    icon: Mountain,
  },
  {
    id: 'mossy',
    name: 'Mossy Ruins',
    worldPos: [-4.8, 0, -1.6],
    spawn: [-12.5, 8.2],
    color: '#659B47',
    radius: 3.0,
    icon: Landmark,
  },
  {
    id: 'caldera',
    name: 'Caldera Citadel',
    worldPos: [3.2, 0, -1.2],
    spawn: [-11, -7],
    color: '#E0643A',
    radius: 3.25,
    icon: Castle,
  },
  {
    id: 'candy',
    name: 'Candy Cane Isle',
    worldPos: [12.4, 0, 0.8],
    spawn: [11, -6],
    color: '#E66795',
    radius: 2.95,
    icon: Candy,
  },
  {
    id: 'savannah',
    name: 'Emerald Savannah',
    worldPos: [-10.2, 0, 7.2],
    spawn: [-9, 11],
    color: '#84B038',
    radius: 3.2,
    icon: Leaf,
  },
  {
    id: 'ruby',
    name: 'Ruby Crystal Caves',
    worldPos: [0.4, 0, 8.2],
    spawn: [7, 12],
    color: '#D9467A',
    radius: 3.05,
    icon: Gem,
  },
  {
    id: 'palm',
    name: 'Palm Cove Hut',
    worldPos: [10.4, 0, 8.2],
    spawn: [9, 11],
    color: '#1EA67A',
    radius: 3.05,
    icon: Palmtree,
  },
];

function PineTree({ position, scale = 1, color = '#2F6F4E' }: { position: [number, number, number]; scale?: number; color?: string }) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.07, 0.1, 0.4, 6]} />
        <meshStandardMaterial color="#6D4C3D" flatShading />
      </mesh>
      <mesh castShadow position={[0, 0.62, 0]}>
        <coneGeometry args={[0.36, 0.72, 6]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh castShadow position={[0, 0.96, 0]}>
        <coneGeometry args={[0.26, 0.56, 6]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
    </group>
  );
}

function PalmTree({ position, lean = [0.18, 0, 0.1] }: { position: [number, number, number]; lean?: [number, number, number] }) {
  return (
    <group position={position} rotation={lean}>
      <mesh castShadow position={[0, 0.48, 0]}>
        <cylinderGeometry args={[0.06, 0.1, 0.96, 6]} />
        <meshStandardMaterial color="#8A6240" flatShading />
      </mesh>
      {[0, 1.25, 2.5, 3.8, 5.1].map((angle) => (
        <mesh
          key={angle}
          castShadow
          position={[Math.cos(angle) * 0.28, 0.94, Math.sin(angle) * 0.28]}
          rotation={[Math.sin(angle) * 0.55, -angle, -Math.cos(angle) * 0.55]}
        >
          <coneGeometry args={[0.14, 0.55, 5]} />
          <meshStandardMaterial color="#4FA34B" flatShading />
        </mesh>
      ))}
    </group>
  );
}

function AcaciaTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.06, 0.1, 0.76, 6]} />
        <meshStandardMaterial color="#71513B" flatShading />
      </mesh>
      <mesh castShadow position={[0, 0.82, 0]} scale={[1.35, 0.34, 1.35]}>
        <cylinderGeometry args={[0.52, 0.32, 0.5, 7]} />
        <meshStandardMaterial color="#679B3E" flatShading />
      </mesh>
    </group>
  );
}

function GlowMushroom({ position, scale = 1, capColor = '#9D4EDD' }: { position: [number, number, number]; scale?: number; capColor?: string }) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 0.26, 0]}>
        <cylinderGeometry args={[0.09, 0.13, 0.52, 7]} />
        <meshStandardMaterial color="#E9D8FD" flatShading />
      </mesh>
      <mesh castShadow position={[0, 0.58, 0]} scale={[1, 0.62, 1]}>
        <sphereGeometry args={[0.38, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={capColor} emissive={capColor} emissiveIntensity={0.22} flatShading />
      </mesh>
    </group>
  );
}

function BiomeDiorama({ id }: { id: string }) {
  const spinRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (spinRef.current) {
      spinRef.current.rotation.y = state.clock.elapsedTime * 1.1;
      spinRef.current.position.y = 1.68 + Math.sin(state.clock.elapsedTime * 2.2) * 0.08;
    }
  });

  if (id === 'caldera') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[0.45, 0.88, -0.3]}>
          <cylinderGeometry args={[0.48, 1.35, 1.35, 8]} />
          <meshStandardMaterial color="#594745" flatShading />
        </mesh>
        <mesh position={[0.45, 1.54, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.4, 8]} />
          <meshStandardMaterial color="#FF6B35" emissive="#FF4500" emissiveIntensity={0.9} />
        </mesh>
        <mesh castShadow receiveShadow position={[-0.78, 0.65, 0.45]}>
          <cylinderGeometry args={[0.62, 0.74, 0.92, 6]} />
          <meshStandardMaterial color="#7C635A" flatShading />
        </mesh>
        <mesh castShadow position={[-0.78, 1.18, 0.45]}>
          <cylinderGeometry args={[0.68, 0.64, 0.22, 6]} />
          <meshStandardMaterial color="#4C3D47" flatShading />
        </mesh>
        <PineTree position={[-1.4, 0.22, -0.7]} scale={0.78} color="#4A5D46" />
        <PineTree position={[1.45, 0.22, 0.75]} scale={0.7} color="#58694B" />
      </group>
    );
  }

  if (id === 'candy') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.72, 0.82, 0.82, 10]} />
          <meshStandardMaterial color="#FFF0F5" flatShading />
        </mesh>
        <mesh castShadow position={[0, 1.12, 0]}>
          <cylinderGeometry args={[0.56, 0.68, 0.34, 10]} />
          <meshStandardMaterial color="#F9A8D4" flatShading />
        </mesh>
        <mesh castShadow position={[0, 1.56, 0]}>
          <coneGeometry args={[0.65, 0.68, 10]} />
          <meshStandardMaterial color="#D95D82" flatShading />
        </mesh>
        {[
          [-1.15, 0.22, 0.55, 0.16],
          [1.1, 0.22, -0.5, -0.18],
          [0.9, 0.22, 0.85, 0.1],
        ].map(([x, y, z, rz], idx) => (
          <group key={idx} position={[x, y, z]} rotation={[0, 0, rz]}>
            <mesh castShadow position={[0, 0.42, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.84, 8]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#FB7185' : '#FFFFFF'} flatShading />
            </mesh>
            <mesh castShadow position={[0.1, 0.86, 0]}>
              <sphereGeometry args={[0.14, 8, 6]} />
              <meshStandardMaterial color="#F472B6" flatShading />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (id === 'violet') {
    return (
      <group>
        <GlowMushroom position={[0, 0.22, 0]} scale={1.45} capColor="#8B5CF6" />
        <GlowMushroom position={[-1.05, 0.22, 0.55]} scale={0.95} capColor="#A855F7" />
        <GlowMushroom position={[1.05, 0.22, -0.45]} scale={1.05} capColor="#C084FC" />
        <GlowMushroom position={[0.7, 0.22, 0.95]} scale={0.78} capColor="#7C3AED" />
        <mesh ref={spinRef} position={[-0.7, 1.5, -0.6]}>
          <octahedronGeometry args={[0.2]} />
          <meshStandardMaterial color="#F5D0FE" emissive="#E879F9" emissiveIntensity={0.65} flatShading />
        </mesh>
      </group>
    );
  }

  if (id === 'palm') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[-0.35, 0.62, -0.15]}>
          <boxGeometry args={[1.05, 0.65, 0.9]} />
          <meshStandardMaterial color="#E6C697" flatShading />
        </mesh>
        <mesh castShadow position={[-0.35, 1.15, -0.15]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[0.92, 0.58, 4]} />
          <meshStandardMaterial color="#426905" flatShading />
        </mesh>
        <mesh castShadow receiveShadow position={[1.35, 0.14, 0.95]} rotation={[0, -0.5, 0]}>
          <boxGeometry args={[1.45, 0.12, 0.46]} />
          <meshStandardMaterial color="#A47449" flatShading />
        </mesh>
        <PalmTree position={[-1.25, 0.22, 0.65]} lean={[0.16, 0, 0.14]} />
        <PalmTree position={[0.75, 0.22, -0.95]} lean={[-0.14, 0, -0.12]} />
        <PalmTree position={[1.15, 0.22, 0.1]} lean={[0.08, 0, -0.18]} />
      </group>
    );
  }

  if (id === 'mossy') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, 0.36, 0]}>
          <boxGeometry args={[1.6, 0.26, 1.35]} />
          <meshStandardMaterial color="#87907A" flatShading />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.78, -0.15]}>
          <boxGeometry args={[1.15, 0.72, 0.9]} />
          <meshStandardMaterial color="#A8B09A" flatShading />
        </mesh>
        <mesh castShadow position={[0, 1.24, -0.15]}>
          <boxGeometry args={[1.32, 0.2, 1.05]} />
          <meshStandardMaterial color="#678D4A" flatShading />
        </mesh>
        {[-0.65, 0.65].map((x) => (
          <mesh key={x} castShadow position={[x, 0.78, 0.52]}>
            <cylinderGeometry args={[0.11, 0.13, 0.78, 6]} />
            <meshStandardMaterial color="#9BA38E" flatShading />
          </mesh>
        ))}
        <PineTree position={[-1.25, 0.22, -0.65]} scale={0.72} color="#5A8547" />
        <PineTree position={[1.25, 0.22, 0.65]} scale={0.68} color="#6E9A4E" />
      </group>
    );
  }

  if (id === 'sunstone') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[0, 0.42, 0]}>
          <boxGeometry args={[1.55, 0.42, 1.4]} />
          <meshStandardMaterial color="#D6A14A" flatShading />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 0.8, 0]}>
          <boxGeometry args={[1.1, 0.38, 0.98]} />
          <meshStandardMaterial color="#E5B763" flatShading />
        </mesh>
        <mesh castShadow position={[0, 1.14, 0]}>
          <boxGeometry args={[0.7, 0.32, 0.62]} />
          <meshStandardMaterial color="#F2CC7E" flatShading />
        </mesh>
        <mesh ref={spinRef} position={[0, 1.68, 0]}>
          <octahedronGeometry args={[0.26]} />
          <meshStandardMaterial color="#FFE082" emissive="#F59E0B" emissiveIntensity={0.55} flatShading />
        </mesh>
        {[-1.15, 1.15].map((x) => (
          <group key={x} position={[x, 0.48, 0.65]} rotation={[-0.38, x > 0 ? -0.4 : 0.4, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.62, 0.06, 0.42]} />
              <meshStandardMaterial color="#1D4ED8" metalness={0.35} roughness={0.35} flatShading />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (id === 'savannah') {
    return (
      <group>
        <mesh castShadow receiveShadow position={[0.2, 0.6, -0.2]}>
          <cylinderGeometry args={[0.62, 0.68, 0.78, 8]} />
          <meshStandardMaterial color="#E8D2A6" flatShading />
        </mesh>
        <mesh castShadow position={[0.2, 1.2, -0.2]}>
          <coneGeometry args={[0.88, 0.56, 8]} />
          <meshStandardMaterial color="#B97340" flatShading />
        </mesh>
        <mesh position={[-0.85, 0.24, 0.65]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.52, 10]} />
          <meshStandardMaterial color="#49B6C6" />
        </mesh>
        <AcaciaTree position={[-1.05, 0.22, -0.6]} scale={0.95} />
        <AcaciaTree position={[1.25, 0.22, 0.65]} scale={0.85} />
        <AcaciaTree position={[0.95, 0.22, -1.0]} scale={0.72} />
      </group>
    );
  }

  return (
    <group>
      <mesh castShadow receiveShadow position={[0, 0.72, -0.25]}>
        <coneGeometry args={[1.05, 1.25, 6]} />
        <meshStandardMaterial color="#57485E" flatShading />
      </mesh>
      {[
        [0, 0.85, 0.25, 0.24, 0.95, 0.1],
        [-0.55, 0.65, 0.55, 0.18, 0.72, -0.28],
        [0.62, 0.68, 0.45, 0.2, 0.78, 0.24],
        [-0.95, 0.52, -0.3, 0.15, 0.58, -0.2],
        [0.98, 0.55, -0.4, 0.16, 0.62, 0.2],
      ].map(([x, y, z, r, h, tilt], idx) => (
        <mesh key={idx} castShadow position={[x, y, z]} rotation={[0.15, idx * 0.8, tilt]}>
          <coneGeometry args={[r, h, 5]} />
          <meshStandardMaterial color="#F43F5E" emissive="#BE123C" emissiveIntensity={0.35} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function IslandNode({
  dest,
  selected,
  hovered,
  isCurrent,
  onHover,
  onSelect,
  onTravel,
}: {
  dest: MapDestination;
  selected: boolean;
  hovered: boolean;
  isCurrent: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  onTravel: (dest: MapDestination) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const foamRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const region = REGION_CONTENT[dest.id];
  const phase = useMemo(() => dest.worldPos[0] * 0.37 + dest.worldPos[2] * 0.29, [dest.worldPos]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime + phase;
    if (groupRef.current) {
      const targetY = (selected ? 0.38 : hovered ? 0.22 : 0) + Math.sin(t * 1.4) * 0.05;
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, Math.min(1, delta * 7));
    }
    if (foamRef.current) {
      const pulse = 1 + Math.sin(t * 2.1) * 0.035;
      foamRef.current.scale.set(pulse, pulse, 1);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 0.45;
    }
  });

  const active = selected || hovered;

  return (
    <group position={dest.worldPos}>
      <mesh ref={foamRef} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[dest.radius * 0.9, dest.radius * 1.12, 24]} />
        <meshBasicMaterial color="#BCEEF5" transparent opacity={active ? 0.85 : 0.48} />
      </mesh>

      {active && (
        <mesh ref={ringRef} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[dest.radius * 1.18, dest.radius * 1.29, 8]} />
          <meshBasicMaterial color={selected ? '#C1F283' : '#FFFFFF'} transparent opacity={0.95} />
        </mesh>
      )}

      <group
        ref={groupRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
          onHover(dest.id);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'auto';
          onHover(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (selected) {
            onTravel(dest);
          } else {
            onSelect(dest.id);
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onTravel(dest);
        }}
      >
        <mesh receiveShadow position={[0, -0.35, 0]}>
          <cylinderGeometry args={[dest.radius * 0.96, dest.radius * 1.12, 0.72, 9]} />
          <meshStandardMaterial color={dest.id === 'palm' ? '#E4CF96' : '#5EA8B5'} flatShading />
        </mesh>

        <mesh castShadow receiveShadow position={[0, -0.02, 0]}>
          <cylinderGeometry args={[dest.radius * 0.84, dest.radius * 0.95, 0.52, 8]} />
          <meshStandardMaterial color={region.theme.cliff} flatShading />
        </mesh>

        <mesh castShadow receiveShadow position={[0, 0.22, 0]}>
          <cylinderGeometry args={[dest.radius * 0.82, dest.radius * 0.86, 0.22, 8]} />
          <meshStandardMaterial color={dest.id === 'palm' ? '#E9D7A2' : region.theme.ground} flatShading />
        </mesh>

        {dest.id === 'palm' && (
          <mesh receiveShadow position={[-0.35, 0.27, -0.1]}>
            <cylinderGeometry args={[dest.radius * 0.52, dest.radius * 0.56, 0.16, 7]} />
            <meshStandardMaterial color={region.theme.ground} flatShading />
          </mesh>
        )}

        <BiomeDiorama id={dest.id} />

        <Html position={[0, 2.35, 0]} center zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (selected) {
                onTravel(dest);
              } else {
                onSelect(dest.id);
              }
            }}
            onMouseEnter={() => onHover(dest.id)}
            onMouseLeave={() => onHover(null)}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-md transition-all ${
              selected
                ? 'scale-105 border-lime bg-teal-dark text-white shadow-lg'
                : hovered
                  ? 'scale-105 border-teal bg-white text-teal-dark'
                  : 'border-teal/15 bg-white/92 text-teal-dark hover:border-teal/50'
            }`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: dest.color }} />
            <span>{dest.name}</span>
            {isCurrent && (
              <span className="rounded-full bg-lime px-1.5 font-mono text-[8px] font-bold uppercase text-teal-dark">
                Aktif
              </span>
            )}
          </button>
        </Html>
      </group>
    </group>
  );
}

function Sailboat() {
  const boatRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!boatRef.current) return;
    const t = state.clock.elapsedTime * 0.22;
    const x = Math.sin(t) * 8.2;
    const z = Math.cos(t * 1.5) * 4.4 + 2.8;
    const nx = Math.sin(t + 0.02) * 8.2;
    const nz = Math.cos((t + 0.02) * 1.5) * 4.4 + 2.8;
    boatRef.current.position.set(x, 0.14 + Math.sin(state.clock.elapsedTime * 2.5) * 0.04, z);
    boatRef.current.rotation.y = Math.atan2(nx - x, nz - z);
    boatRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 2.1) * 0.06;
  });

  return (
    <group ref={boatRef}>
      <mesh castShadow position={[0, 0.08, 0]}>
        <boxGeometry args={[0.34, 0.16, 0.78]} />
        <meshStandardMaterial color="#8A5A3B" flatShading />
      </mesh>
      <mesh castShadow position={[0, 0.45, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.75, 5]} />
        <meshStandardMaterial color="#5C3D28" />
      </mesh>
      <mesh castShadow position={[0, 0.52, 0.08]} rotation={[0, Math.PI / 2, 0]}>
        <coneGeometry args={[0.28, 0.56, 3]} />
        <meshStandardMaterial color="#FAF7F0" flatShading />
      </mesh>
    </group>
  );
}

function DriftingClouds() {
  const groupRef = useRef<THREE.Group>(null);
  const clouds = useMemo(
    () => [
      { x: -12, y: 7.5, z: -6, s: 1.1 },
      { x: 6, y: 8.2, z: -10, s: 0.9 },
      { x: 14, y: 7.8, z: 4, s: 1.15 },
      { x: -6, y: 8.4, z: 10, s: 0.95 },
    ],
    [],
  );

  useFrame((state) => {
    if (!groupRef.current) return;
    groupRef.current.children.forEach((child, idx) => {
      const base = clouds[idx];
      child.position.x = ((base.x + state.clock.elapsedTime * 0.35 + 22) % 44) - 22;
    });
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c, idx) => (
        <group key={idx} position={[c.x, c.y, c.z]} scale={c.s}>
          <mesh position={[0, 0, 0]}>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#FFFFFF" flatShading transparent opacity={0.9} />
          </mesh>
          <mesh position={[0.75, -0.1, 0.1]}>
            <dodecahedronGeometry args={[0.62, 0]} />
            <meshStandardMaterial color="#FFFFFF" flatShading transparent opacity={0.9} />
          </mesh>
          <mesh position={[-0.7, -0.14, -0.08]}>
            <dodecahedronGeometry args={[0.58, 0]} />
            <meshStandardMaterial color="#FFFFFF" flatShading transparent opacity={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const _resetCamPos = new THREE.Vector3(0, 22, 26);

function CameraRig({
  selectedId,
  resetSignal,
  controlsRef,
}: {
  selectedId: string;
  resetSignal: number;
  controlsRef: React.MutableRefObject<OrbitControlsImpl | null>;
}) {
  const userInteracting = useRef(false);
  const isAnimating = useRef(false);
  const desiredTarget = useRef(new THREE.Vector3(0, 0, 0));
  const lastSelection = useRef(selectedId);
  const lastReset = useRef(resetSignal);

  useFrame(({ camera }, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (resetSignal !== lastReset.current) {
      lastReset.current = resetSignal;
      desiredTarget.current.set(0, 0, 0);
      isAnimating.current = true;
      userInteracting.current = false;
    } else if (selectedId !== lastSelection.current) {
      lastSelection.current = selectedId;
      const found = MAP_DESTINATIONS.find((d) => d.id === selectedId);
      if (found) {
        desiredTarget.current.set(found.worldPos[0] * 0.55, 0.3, found.worldPos[2] * 0.55);
        isAnimating.current = true;
        userInteracting.current = false;
      }
    }

    if (isAnimating.current && !userInteracting.current) {
      const step = Math.min(1, delta * 4.5);
      controls.target.lerp(desiredTarget.current, step);
      if (desiredTarget.current.lengthSq() === 0) {
        camera.position.lerp(_resetCamPos, step * 0.85);
      }
      controls.update();
      if (controls.target.distanceTo(desiredTarget.current) < 0.08) {
        isAnimating.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={11}
      maxDistance={40}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI / 2.3}
      onStart={() => {
        userInteracting.current = true;
        isAnimating.current = false;
      }}
      onEnd={() => {
        userInteracting.current = false;
      }}
    />
  );
}

export function ArchipelagoScene({
  selectedId,
  hoveredId,
  activeRegionId,
  resetSignal,
  onHover,
  onSelect,
  onTravel,
}: {
  selectedId: string;
  hoveredId: string | null;
  activeRegionId: string | null;
  resetSignal: number;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  onTravel: (dest: MapDestination) => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 22, 26], fov: 38, near: 0.5, far: 140 }}
      className="h-full w-full"
    >
      <color attach="background" args={['#CFEBF0']} />
      <fog attach="fog" args={['#CFEBF0', 42, 88]} />

      <ambientLight intensity={0.72} color="#F6FCFD" />
      <hemisphereLight args={['#E7F8FB', '#2C7E93', 0.65]} />
      <directionalLight
        castShadow
        position={[18, 28, 16]}
        intensity={1.35}
        color="#FFF6DF"
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
      />

      <mesh receiveShadow position={[0, -0.45, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color="#2C8DA3" roughness={0.55} metalness={0.05} />
      </mesh>
      <mesh position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[28, 48]} />
        <meshStandardMaterial color="#3AA1B6" transparent opacity={0.42} roughness={0.4} />
      </mesh>

      {MAP_DESTINATIONS.map((dest) => (
        <IslandNode
          key={dest.id}
          dest={dest}
          selected={selectedId === dest.id}
          hovered={hoveredId === dest.id}
          isCurrent={activeRegionId === dest.id}
          onHover={onHover}
          onSelect={onSelect}
          onTravel={onTravel}
        />
      ))}

      <Sailboat />
      <DriftingClouds />

      <CameraRig selectedId={selectedId} resetSignal={resetSignal} controlsRef={controlsRef} />
    </Canvas>
  );
}
