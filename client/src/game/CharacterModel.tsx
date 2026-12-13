import { memo, MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CharacterConfig } from '../lib/api';
import { getSpriteSheetUrl, resolveSpriteCharacter, SpriteSheetName } from './characterSprites';

export type EmoteId = 'wave' | 'dance' | 'spin' | 'cheer' | 'sit';

const COLS = 8;
const ROWS = 12;

// Sheet PNGs are loaded once and cached cleanly; each CharacterModel clones the Texture
// wrapper (lightweight reference to the same GPU Image) so UV offsets are independent.
const baseTextureCache = new Map<SpriteSheetName, THREE.Texture>();
const textureLoader = new THREE.TextureLoader();

function getBaseSheetTexture(sheet: SpriteSheetName): THREE.Texture {
  const existing = baseTextureCache.get(sheet);
  if (existing) return existing;
  const tex = textureLoader.load(getSpriteSheetUrl(sheet));
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  baseTextureCache.set(sheet, tex);
  return tex;
}

const _worldPos = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();
const _fwd = new THREE.Vector3();
const _toCam = new THREE.Vector3();

// 32x48 sprite cell has 7px bottom padding -> 35px character height -> 1.71m tall at 2.34m plane height
const PLANE_W = 1.56;
const PLANE_H = 2.34;
const FOOT_ALIGNED_Y = PLANE_H / 2 - PLANE_H * (7 / 48); // ~0.829m so boot soles kiss y=0

export const CharacterModel = memo(function CharacterModel({
  config,
  moving = false,
  running = false,
  motionRef,
  emoteRef,
}: {
  config: CharacterConfig;
  moving?: boolean;
  running?: boolean;
  motionRef?: MutableRefObject<{ moving: boolean; running: boolean }>;
  emoteRef?: MutableRefObject<{ name: EmoteId | null; startedAt: number }>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const billboardRef = useRef<THREE.Group>(null);
  const sprite = useMemo(() => resolveSpriteCharacter(config), [config]);

  const texture = useMemo(() => {
    const base = getBaseSheetTexture(sprite.sheet);
    const cloned = base.clone();
    cloned.magFilter = THREE.NearestFilter;
    cloned.minFilter = THREE.NearestFilter;
    cloned.generateMipmaps = false;
    cloned.colorSpace = THREE.SRGBColorSpace;
    cloned.repeat.set(1 / COLS, 1 / ROWS);
    cloned.offset.set(0, 1 - (sprite.slot * 3 + 2) / ROWS);
    cloned.needsUpdate = true;
    return cloned;
  }, [sprite.sheet, sprite.slot]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useFrame((state) => {
    const root = rootRef.current;
    const billboard = billboardRef.current;
    if (!root || !billboard) return;

    const isMoving = motionRef ? motionRef.current.moving : moving;
    const isRunning = motionRef ? motionRef.current.running : running;
    const t = state.clock.elapsedTime;
    const activeEmote = !isMoving && emoteRef?.current.name ? emoteRef.current.name : null;

    // World forward (+Z in local character space) and direction to active camera
    root.getWorldPosition(_worldPos);
    root.getWorldQuaternion(_worldQuat);
    _fwd.set(0, 0, 1).applyQuaternion(_worldQuat);
    _fwd.y = 0;
    if (_fwd.lengthSq() < 0.0001) _fwd.set(0, 0, 1);
    else _fwd.normalize();

    _toCam.set(state.camera.position.x - _worldPos.x, 0, state.camera.position.z - _worldPos.z);
    if (_toCam.lengthSq() < 0.0001) _toCam.set(0, 0, 1);
    else _toCam.normalize();

    const parentYaw = Math.atan2(_fwd.x, _fwd.z);
    const camYaw = Math.atan2(_toCam.x, _toCam.z);

    let spinOffset = 0;
    let bounceY = 0;
    let tiltZ = 0;
    let scaleX = 1;
    let scaleY = 1;

    if (isMoving) {
      const rate = isRunning ? 11 : 7;
      bounceY = Math.abs(Math.sin(t * rate)) * (isRunning ? 0.075 : 0.04);
      tiltZ = Math.sin(t * rate * 0.5) * 0.03;
    } else if (activeEmote === 'wave') {
      bounceY = Math.abs(Math.sin(t * 7)) * 0.07;
      tiltZ = Math.sin(t * 7) * 0.06;
    } else if (activeEmote === 'dance') {
      bounceY = Math.abs(Math.sin(t * 8)) * 0.14;
      tiltZ = Math.sin(t * 4) * 0.14;
      scaleX = 1 + Math.sin(t * 8) * 0.06;
      scaleY = 1 - Math.sin(t * 8) * 0.06;
    } else if (activeEmote === 'cheer') {
      bounceY = Math.abs(Math.sin(t * 9)) * 0.22;
      scaleY = 1 + Math.sin(t * 9) * 0.07;
    } else if (activeEmote === 'spin') {
      spinOffset = t * 6.5;
      bounceY = Math.abs(Math.sin(t * 6)) * 0.08;
    } else if (activeEmote === 'sit') {
      bounceY = -0.22;
      scaleX = 1.08;
      scaleY = 0.84;
    }

    // Rotate forward direction by spinOffset during 'spin' so character cycles Front->Side->Back->Side!
    let effFwdX = _fwd.x;
    let effFwdZ = _fwd.z;
    if (spinOffset !== 0) {
      const c = Math.cos(spinOffset);
      const s = Math.sin(spinOffset);
      effFwdX = _fwd.x * c + _fwd.z * s;
      effFwdZ = -_fwd.x * s + _fwd.z * c;
    }

    const dot = effFwdX * _toCam.x + effFwdZ * _toCam.z;
    const cross = effFwdX * _toCam.z - effFwdZ * _toCam.x;

    const rowBase = sprite.slot * 3;
    let rowOffset = 1; // front
    let flipX = false;

    if (dot > 0.52) {
      rowOffset = 1; // front
    } else if (dot < -0.52) {
      rowOffset = 2; // back
    } else {
      rowOffset = 0; // side profile (native art faces left)
      flipX = cross > 0;
    }

    let col = 0;
    if (isMoving || activeEmote === 'dance') {
      const fps = isRunning || activeEmote === 'dance' ? 11.5 : 8;
      col = 4 + (Math.floor(t * fps) % 4);
    } else {
      col = Math.floor(t * 4) % 4;
    }

    const row = rowBase + rowOffset;
    if (flipX) {
      texture.repeat.set(-1 / COLS, 1 / ROWS);
      texture.offset.set((col + 1) / COLS, 1 - (row + 1) / ROWS);
    } else {
      texture.repeat.set(1 / COLS, 1 / ROWS);
      texture.offset.set(col / COLS, 1 - (row + 1) / ROWS);
    }

    billboard.rotation.y = camYaw - parentYaw;
    billboard.rotation.z = tiltZ;
    billboard.position.y = FOOT_ALIGNED_Y + bounceY;
    billboard.scale.set(scaleX, scaleY, 1);
  });

  return (
    <group ref={rootRef}>
      {/* Grounded contact shadow ellipse right under the boots */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#002A33" transparent opacity={0.3} depthWrite={false} />
      </mesh>

      <group ref={billboardRef} position={[0, FOOT_ALIGNED_Y, 0]}>
        <mesh castShadow>
          <planeGeometry args={[PLANE_W, PLANE_H]} />
          <meshStandardMaterial
            map={texture}
            alphaTest={0.45}
            transparent={false}
            side={THREE.DoubleSide}
            roughness={0.85}
            metalness={0}
          />
        </mesh>
      </group>
    </group>
  );
});
