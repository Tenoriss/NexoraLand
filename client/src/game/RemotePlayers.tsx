import { memo, MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CharacterModel, EmoteId } from './CharacterModel';
import { RemotePlayerState } from './multiplayerTypes';

const labelTextureCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();

function getPlayerTagTexture(name: string, chat?: string, isBot?: boolean) {
  const key = `${name}::${chat || ''}::${isBot ? 1 : 0}`;
  const cached = labelTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = chat ? 180 : 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (chat) {
      ctx.font = 'bold 26px sans-serif';
      const w = Math.min(480, Math.max(150, ctx.measureText(chat).width + 44));
      const x = (canvas.width - w) / 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(x, 8, w, 58, 22);
      ctx.fill();
      ctx.strokeStyle = '#00687A';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#003641';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chat, canvas.width / 2, 38);
    }

    const baseY = chat ? 94 : 18;
    ctx.font = 'bold 28px sans-serif';
    const nw = Math.min(440, Math.max(140, ctx.measureText(name).width + 44));
    const nx = (canvas.width - nw) / 2;
    ctx.fillStyle = isBot ? 'rgba(0, 54, 65, 0.78)' : 'rgba(0, 104, 122, 0.9)';
    ctx.beginPath();
    ctx.roundRect(nx, baseY, nw, 54, 24);
    ctx.fill();
    ctx.fillStyle = isBot ? '#C1F283' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, canvas.width / 2, baseY + 28);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  if (labelTextureCache.size > 60) {
    const first = labelTextureCache.keys().next().value;
    if (first) labelTextureCache.delete(first);
  }
  const entry = { texture, aspect: canvas.width / canvas.height };
  labelTextureCache.set(key, entry);
  return entry;
}

const RemoteAvatar = memo(function RemoteAvatar({
  player,
  stateRef,
}: {
  player: RemotePlayerState;
  stateRef: MutableRefObject<Record<string, RemotePlayerState>>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const motionRef = useRef({ moving: false, running: false });
  const emoteRef = useRef<{ name: EmoteId | null; startedAt: number }>({ name: null, startedAt: 0 });
  const now = Date.now();
  const activeChat = player.chat && player.chatUntil && player.chatUntil > now ? player.chat : undefined;
  const tag = useMemo(
    () => getPlayerTagTexture(player.name, activeChat, player.isBot),
    [player.name, activeChat, player.isBot],
  );

  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.position.set(player.x, Math.max(0, player.y - 0.74), player.z);
      groupRef.current.rotation.y = player.rotY;
    }
  }, [player.id]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const live = stateRef.current[player.id] || player;
    if (groupRef.current) {
      const targetY = Math.max(0, (live.y ?? 0.74) - 0.74);
      groupRef.current.position.x = THREE.MathUtils.damp(groupRef.current.position.x, live.x, 12, delta);
      groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 12, delta);
      groupRef.current.position.z = THREE.MathUtils.damp(groupRef.current.position.z, live.z, 12, delta);
      const curY = groupRef.current.rotation.y;
      const diff = Math.atan2(Math.sin(live.rotY - curY), Math.cos(live.rotY - curY));
      groupRef.current.rotation.y = curY + diff * (1 - Math.exp(-12 * delta));
    }
    motionRef.current.moving = live.moving;
    motionRef.current.running = live.running;
    emoteRef.current.name = live.emote;
  });

  return (
    <group ref={groupRef}>
      <CharacterModel config={player.config} motionRef={motionRef} emoteRef={emoteRef} />
      <sprite position={[0, activeChat ? 2.6 : 2.22, 0]} scale={[activeChat ? 3.2 : 2.6, activeChat ? 1.12 : 0.5, 1]}>
        <spriteMaterial map={tag.texture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
});

export const RemotePlayers = memo(function RemotePlayers({
  players,
  stateRef,
}: {
  players: RemotePlayerState[];
  stateRef: MutableRefObject<Record<string, RemotePlayerState>>;
}) {
  return (
    <>
      {players.map((player) => (
        <RemoteAvatar key={player.id} player={player} stateRef={stateRef} />
      ))}
    </>
  );
});
