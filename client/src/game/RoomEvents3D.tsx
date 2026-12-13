import { memo, MutableRefObject, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEventState } from './multiplayerTypes';
import { getZoneQuizPads } from './eventData';

const padLabelCache = new Map<string, THREE.CanvasTexture>();
function getPadLabelTexture(letter: string, color: string, subtitle?: string) {
  const key = `${letter}::${color}::${subtitle || ''}`;
  const existing = padLabelCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(0, 54, 65, 0.88)';
    ctx.beginPath();
    ctx.roundRect(16, 18, 224, 92, 26);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 128, 66);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  padLabelCache.set(key, texture);
  return texture;
}

function OrbMesh({
  id,
  x,
  z,
  gold,
  value,
  playerPosRef,
  onCollect,
}: {
  id: string;
  x: number;
  z: number;
  gold: boolean;
  value: number;
  playerPosRef: MutableRefObject<THREE.Vector3>;
  onCollect: (orbId: string, value: number, gold: boolean) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const pickedRef = useRef(false);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 2.2;
      meshRef.current.position.y = 0.95 + Math.sin(t * 3 + x) * 0.16;
    }
    if (!pickedRef.current) {
      const dx = playerPosRef.current.x - x;
      const dz = playerPosRef.current.z - z;
      if (dx * dx + dz * dz < 1.95) {
        pickedRef.current = true;
        onCollect(id, value, gold);
      }
    }
  });

  return (
    <group position={[x, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.35, 0.56, 18]} />
        <meshBasicMaterial color={gold ? '#FACC15' : '#38BDF8'} transparent opacity={0.6} />
      </mesh>
      <mesh ref={meshRef} castShadow position={[0, 0.95, 0]}>
        <octahedronGeometry args={[gold ? 0.44 : 0.34, 0]} />
        <meshStandardMaterial
          color={gold ? '#FDE047' : '#38BDF8'}
          emissive={gold ? '#F59E0B' : '#00A7C4'}
          emissiveIntensity={0.65}
          roughness={0.22}
          metalness={0.15}
        />
      </mesh>
    </group>
  );
}

export const RoomEvents3D = memo(function RoomEvents3D({
  regionId,
  event,
  playerPosRef,
  onCollectOrb,
  onZonePadChange,
}: {
  regionId: string;
  event: RoomEventState | null;
  playerPosRef: MutableRefObject<THREE.Vector3>;
  onCollectOrb: (orbId: string, value: number, gold: boolean) => void;
  onZonePadChange?: (padIndex: number | null) => void;
}) {
  const pads = useMemo(() => getZoneQuizPads(regionId), [regionId]);
  const lastPadRef = useRef<number | null>(null);

  useFrame(() => {
    if (!event || event.kind !== 'zone-quiz' || !onZonePadChange) {
      if (lastPadRef.current !== null) {
        lastPadRef.current = null;
        onZonePadChange?.(null);
      }
      return;
    }
    const px = playerPosRef.current.x;
    const pz = playerPosRef.current.z;
    let found: number | null = null;
    for (const pad of pads) {
      const dx = px - pad.pos[0];
      const dz = pz - pad.pos[1];
      if (dx * dx + dz * dz < 2.2 * 2.2) {
        found = pad.index;
        break;
      }
    }
    if (found !== lastPadRef.current) {
      lastPadRef.current = found;
      onZonePadChange(found);
    }
  });

  if (!event || event.phase === 'finished') return null;

  if (event.kind === 'orb-rush' && event.orbs) {
    return (
      <>
        {event.orbs
          .filter((orb) => !orb.collectedBy)
          .map((orb) => (
            <OrbMesh
              key={orb.id}
              id={orb.id}
              x={orb.x}
              z={orb.z}
              gold={orb.gold}
              value={orb.value}
              playerPosRef={playerPosRef}
              onCollect={onCollectOrb}
            />
          ))}
      </>
    );
  }

  if (event.kind === 'zone-quiz') {
    const revealCorrect = event.phase === 'reveal' ? event.question?.answer : null;
    return (
      <>
        {pads.map((pad) => {
          const isCorrect = revealCorrect === pad.index;
          const dimmed = revealCorrect !== null && !isCorrect;
          const tex = getPadLabelTexture(pad.label, pad.color);
          return (
            <group key={pad.label} position={[pad.pos[0], 0.04, pad.pos[1]]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[2.05, 28]} />
                <meshBasicMaterial
                  color={isCorrect ? '#84CC16' : pad.color}
                  transparent
                  opacity={dimmed ? 0.14 : isCorrect ? 0.55 : 0.34}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                <ringGeometry args={[1.88, 2.15, 28]} />
                <meshBasicMaterial color={isCorrect ? '#C1F283' : '#FFFFFF'} transparent opacity={dimmed ? 0.25 : 0.9} />
              </mesh>
              <sprite position={[0, 1.85, 0]} scale={[1.8, 0.9, 1]}>
                <spriteMaterial map={tex} transparent depthWrite={false} opacity={dimmed ? 0.35 : 1} />
              </sprite>
            </group>
          );
        })}
      </>
    );
  }

  return null;
});
