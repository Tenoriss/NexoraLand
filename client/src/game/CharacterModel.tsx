import { memo, MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CharacterConfig } from '../lib/api';
import { getSpriteSheetUrl, resolveSpriteCharacter, SpriteSheetName } from './characterSprites';

export type EmoteId = 'wave' | 'dance' | 'spin' | 'cheer' | 'sit';

const COLS = 8;
const ROWS = 12;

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

const EMOTE_BADGE_CONFIG: Record<EmoteId, { emoji: string; label: string; bg: string; border: string; text: string }> = {
  wave: { emoji: '👋', label: 'Hai!', bg: '#FFFFFF', border: '#00A7C4', text: '#003641' },
  dance: { emoji: '🎵', label: 'Joget!', bg: '#ECFCCB', border: '#65A30D', text: '#365314' },
  spin: { emoji: '💫', label: 'Putar!', bg: '#E0F2FE', border: '#0284C7', text: '#0C4A6E' },
  cheer: { emoji: '✨', label: 'Hore!', bg: '#FEF3C7', border: '#D97706', text: '#78350F' },
  sit: { emoji: '☕', label: 'Santai', bg: '#F3E8FF', border: '#7C3AED', text: '#4C1D95' },
};

const emoteBubbleCache = new Map<EmoteId, THREE.CanvasTexture>();

function getEmoteBubbleTexture(id: EmoteId): THREE.CanvasTexture {
  const cached = emoteBubbleCache.get(id);
  if (cached) return cached;

  const cfg = EMOTE_BADGE_CONFIG[id];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Pill body + speech tail
    ctx.save();
    ctx.shadowColor = 'rgba(0, 34, 42, 0.25)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.roundRect(18, 12, 220, 80, 38);
    ctx.fillStyle = cfg.bg;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(18, 12, 220, 80, 38);
    ctx.lineWidth = 6;
    ctx.strokeStyle = cfg.border;
    ctx.stroke();

    // Small tail triangle
    ctx.beginPath();
    ctx.moveTo(78, 90);
    ctx.lineTo(64, 114);
    ctx.lineTo(100, 90);
    ctx.closePath();
    ctx.fillStyle = cfg.bg;
    ctx.fill();
    ctx.strokeStyle = cfg.border;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(cfg.emoji, 68, 54);
    ctx.font = '800 32px "Capriola", system-ui, sans-serif';
    ctx.fillStyle = cfg.text;
    ctx.fillText(cfg.label, 158, 54);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  emoteBubbleCache.set(id, tex);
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
  const emoteSpriteRef = useRef<THREE.Sprite>(null);
  const sitMatRef = useRef<THREE.Group>(null);
  const lastEmoteTextureRef = useRef<EmoteId | null>(null);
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
    let forceFront = false;
    let bounceY = 0;
    let tiltZ = 0;
    let scaleX = 1;
    let scaleY = 1;

    if (isMoving) {
      const rate = isRunning ? 11 : 7;
      bounceY = Math.abs(Math.sin(t * rate)) * (isRunning ? 0.075 : 0.04);
      tiltZ = Math.sin(t * rate * 0.5) * 0.03;
    } else if (activeEmote === 'wave') {
      forceFront = true;
      bounceY = Math.abs(Math.sin(t * 7.5)) * 0.11;
      tiltZ = Math.sin(t * 7.5) * 0.14;
      scaleX = 1 + Math.sin(t * 7.5) * 0.04;
      scaleY = 1 - Math.sin(t * 7.5) * 0.04;
    } else if (activeEmote === 'dance') {
      spinOffset = Math.sin(t * 4.2) * 1.45;
      bounceY = Math.abs(Math.sin(t * 8.4)) * 0.18;
      tiltZ = Math.sin(t * 4.2) * 0.16;
      scaleX = 1 + Math.sin(t * 8.4) * 0.08;
      scaleY = 1 - Math.sin(t * 8.4) * 0.08;
    } else if (activeEmote === 'cheer') {
      forceFront = true;
      bounceY = Math.abs(Math.sin(t * 8)) * 0.34;
      tiltZ = Math.sin(t * 8) * 0.08;
      scaleX = 1 - Math.sin(t * 8) * 0.06;
      scaleY = 1 + Math.sin(t * 8) * 0.1;
    } else if (activeEmote === 'spin') {
      spinOffset = t * 7.2;
      bounceY = Math.abs(Math.sin(t * 6.5)) * 0.12;
    } else if (activeEmote === 'sit') {
      forceFront = true;
      bounceY = -0.26 + Math.sin(t * 2.4) * 0.015;
      scaleX = 1.12;
      scaleY = 0.78;
    }

    // Update floating emote bubble sprite & sitting cushion without React re-renders
    if (emoteSpriteRef.current) {
      if (activeEmote) {
        emoteSpriteRef.current.visible = true;
        if (lastEmoteTextureRef.current !== activeEmote) {
          lastEmoteTextureRef.current = activeEmote;
          const mat = emoteSpriteRef.current.material as THREE.SpriteMaterial;
          mat.map = getEmoteBubbleTexture(activeEmote);
          mat.needsUpdate = true;
        }
        const popY = activeEmote === 'sit' ? 1.56 : 1.88 + bounceY * 0.6;
        const relYaw = camYaw - parentYaw;
        emoteSpriteRef.current.position.set(
          Math.cos(relYaw) * 0.58,
          popY + Math.sin(t * 5.2) * 0.06,
          -Math.sin(relYaw) * 0.58,
        );
        const popScale = 1 + Math.sin(t * 6) * 0.04;
        emoteSpriteRef.current.scale.set(1.25 * popScale, 0.625 * popScale, 1);
      } else {
        emoteSpriteRef.current.visible = false;
      }
    }

    if (sitMatRef.current) {
      sitMatRef.current.visible = activeEmote === 'sit';
      sitMatRef.current.rotation.y = camYaw - parentYaw;
    }

    // Rotate forward direction by spinOffset during 'spin' / 'dance'
    let effFwdX = _fwd.x;
    let effFwdZ = _fwd.z;
    if (spinOffset !== 0) {
      const c = Math.cos(spinOffset);
      const s = Math.sin(spinOffset);
      effFwdX = _fwd.x * c + _fwd.z * s;
      effFwdZ = -_fwd.x * s + _fwd.z * c;
    }

    const dot = forceFront ? 1 : effFwdX * _toCam.x + effFwdZ * _toCam.z;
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
    if (isMoving || activeEmote === 'dance' || activeEmote === 'cheer') {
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

      {/* Cozy picnic cushion shown when sitting ('sit' emote) */}
      <group ref={sitMatRef} visible={false} position={[0, 0.04, 0]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[0.52, 0.58, 0.08, 12]} />
          <meshStandardMaterial color="#00A7C4" flatShading roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.045, 0]}>
          <cylinderGeometry args={[0.4, 0.42, 0.02, 12]} />
          <meshStandardMaterial color="#F4E8C8" flatShading roughness={0.9} />
        </mesh>
      </group>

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

      {/* Floating RPG-style emote bubble */}
      <sprite ref={emoteSpriteRef} visible={false} position={[0.58, 1.9, 0]} scale={[1.25, 0.625, 1]} renderOrder={14}>
        <spriteMaterial transparent depthWrite={false} />
      </sprite>
    </group>
  );
});
