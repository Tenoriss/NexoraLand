import { memo, MutableRefObject, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics, RigidBody, CapsuleCollider, RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CharacterConfig } from '../lib/api';
import { CharacterModel, EmoteId } from './CharacterModel';
import { Island, nearestInteractable } from './Island';
import { getRegionContent } from './regions';

export interface ControllerInput {
  x: number;
  y: number;
  jump: boolean;
  run: boolean;
  interact: boolean;
}

export type CameraMode = 'tpp' | 'fpp';

export interface CameraControl {
  yaw: number;
  pitch: number;
  distance: number;
  mode: CameraMode;
}

const emptyInput: ControllerInput = { x: 0, y: 0, jump: false, run: false, interact: false };

const _forwardVec = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _playerPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();

const Player = memo(function Player({
  config,
  spawn,
  inputRef,
  cameraRef,
  inputRefEnabled,
  emoteRef,
  onEmoteStop,
  onCharacterClick,
  onPosition,
  onNearest,
  onInteract,
  regionId,
}: {
  config: CharacterConfig;
  spawn: [number, number];
  inputRef: MutableRefObject<ControllerInput>;
  cameraRef: MutableRefObject<CameraControl>;
  inputRefEnabled: MutableRefObject<boolean>;
  emoteRef: MutableRefObject<{ name: EmoteId | null; startedAt: number }>;
  onEmoteStop?: () => void;
  onCharacterClick?: () => void;
  onPosition: (position: THREE.Vector3) => void;
  onNearest: (id: string | null) => void;
  onInteract: () => void;
  regionId: string;
}) {
  const rigidBody = useRef<RapierRigidBody>(null);
  const model = useRef<THREE.Group>(null);
  const keys = useRef<Record<string, boolean>>({});
  const keyboardInteract = useRef(false);
  const keyboardJump = useRef(false);
  const previousJump = useRef(false);
  const previousControllerInteract = useRef(false);
  const nearest = useRef<string | null>(null);
  const smoothedTarget = useRef(new THREE.Vector3(spawn[0], 1.5, spawn[1]));
  const motionRef = useRef({ moving: false, running: false });
  const { camera } = useThree();

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      keys.current[event.code] = true;
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) keyboardJump.current = true;
      }
      if (event.code === 'KeyE' && !event.repeat) keyboardInteract.current = true;
    };
    const up = (event: KeyboardEvent) => {
      keys.current[event.code] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const body = rigidBody.current;
    if (!body) return;
    const enabled = inputRefEnabled.current;
    const controller = enabled ? inputRef.current : emptyInput;

    let side = enabled
      ? (keys.current.KeyD ? 1 : 0) - (keys.current.KeyA ? 1 : 0) + controller.x
      : 0;
    let forward = enabled
      ? (keys.current.KeyW ? 1 : 0) - (keys.current.KeyS ? 1 : 0) + controller.y
      : 0;
    const magnitude = Math.hypot(side, forward);
    if (magnitude > 1) {
      side /= magnitude;
      forward /= magnitude;
    }

    const yaw = cameraRef.current.yaw;
    _forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    _rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));
    _moveDir.copy(_forwardVec).multiplyScalar(forward).addScaledVector(_rightVec, side);
    if (_moveDir.lengthSq() > 1) _moveDir.normalize();

    const running = enabled && (Boolean(controller.run) || Boolean(keys.current.ShiftLeft || keys.current.ShiftRight));
    const speed = running ? 7 : 4.25;
    const velocity = body.linvel();
    const translation = body.translation();
    const grounded = translation.y < 0.98 && Math.abs(velocity.y) < 0.65;
    const jumpPressed = Boolean(controller.jump) && !previousJump.current;
    previousJump.current = Boolean(controller.jump);
    let nextYVelocity = velocity.y;
    if (translation.y < 0.68) {
      body.setTranslation({ x: translation.x, y: 0.78, z: translation.z }, true);
      if (nextYVelocity < 0) nextYVelocity = 0;
    }
    if (enabled && (jumpPressed || keyboardJump.current) && grounded) {
      nextYVelocity = 7.4;
    }
    keyboardJump.current = false;

    let vx = THREE.MathUtils.damp(velocity.x, _moveDir.x * speed, 12, delta);
    let vz = THREE.MathUtils.damp(velocity.z, _moveDir.z * speed, 12, delta);

    const radius = Math.hypot(translation.x, translation.z);
    if (radius > 18.0) {
      const nx = translation.x / radius;
      const nz = translation.z / radius;
      const radialOut = vx * nx + vz * nz;
      if (radialOut > 0) {
        vx -= radialOut * nx;
        vz -= radialOut * nz;
      }
      if (radius > 18.8) {
        const scale = 18.8 / radius;
        body.setTranslation({ x: translation.x * scale, y: translation.y, z: translation.z * scale }, true);
      }
    }

    body.setLinvel({ x: vx, y: nextYVelocity, z: vz }, true);

    const isFpp = cameraRef.current.mode === 'fpp';
    if (model.current) {
      model.current.visible = !isFpp;
      if (isFpp) {
        model.current.rotation.y = yaw + Math.PI;
      } else if (_moveDir.lengthSq() > 0.02) {
        const targetRotation = Math.atan2(_moveDir.x, _moveDir.z);
        const current = model.current.rotation.y;
        const difference = Math.atan2(Math.sin(targetRotation - current), Math.cos(targetRotation - current));
        model.current.rotation.y = current + difference * (1 - Math.exp(-14 * delta));
      }
    }

    const position = body.translation();
    _playerPos.set(position.x, position.y, position.z);
    onPosition(_playerPos);
    const nextNearest = nearestInteractable(_playerPos, regionId);
    if (nextNearest !== nearest.current) {
      nearest.current = nextNearest;
      onNearest(nextNearest);
    }

    const controllerInteract = Boolean(controller.interact) && !previousControllerInteract.current;
    previousControllerInteract.current = Boolean(controller.interact);
    if (enabled && (keyboardInteract.current || controllerInteract)) onInteract();
    keyboardInteract.current = false;

    motionRef.current.moving = _moveDir.lengthSq() > 0.03 && grounded;
    motionRef.current.running = running;

    if ((_moveDir.lengthSq() > 0.05 || !grounded) && emoteRef.current.name) {
      emoteRef.current.name = null;
      onEmoteStop?.();
    }

    if (isFpp) {
      _camTarget.set(position.x, position.y + 1.12, position.z);
      smoothedTarget.current.lerp(_camTarget, 1 - Math.exp(-26 * delta));
      camera.position.copy(smoothedTarget.current);
      const pitch = THREE.MathUtils.clamp(cameraRef.current.pitch, -0.65, 0.72);
      const cosPitch = Math.cos(pitch);
      _camLookAt.set(
        smoothedTarget.current.x - Math.sin(yaw) * cosPitch * 6,
        smoothedTarget.current.y - Math.sin(pitch) * 6,
        smoothedTarget.current.z - Math.cos(yaw) * cosPitch * 6,
      );
      camera.lookAt(_camLookAt);
    } else {
      _camTarget.set(position.x, position.y + 0.8, position.z);
      smoothedTarget.current.lerp(_camTarget, 1 - Math.exp(-16 * delta));
      const { distance, pitch } = cameraRef.current;
      _camDesired.set(
        smoothedTarget.current.x + Math.sin(yaw) * distance,
        Math.max(1.4, smoothedTarget.current.y + 1.2 + pitch * distance),
        smoothedTarget.current.z + Math.cos(yaw) * distance,
      );
      camera.position.lerp(_camDesired, 1 - Math.exp(-12 * delta));
      camera.lookAt(smoothedTarget.current);
    }
  });

  return (
    <RigidBody
      ref={rigidBody}
      position={[spawn[0], 0.85, spawn[1]]}
      colliders={false}
      lockRotations
      ccd
      linearDamping={0.2}
      angularDamping={1}
    >
      <CapsuleCollider args={[0.4, 0.34]} />
      <group
        ref={model}
        position={[0, -0.74, 0]}
        onClick={(event) => {
          if (event.delta <= 6 && onCharacterClick) {
            event.stopPropagation();
            onCharacterClick();
          }
        }}
      >
        <CharacterModel config={config} motionRef={motionRef} emoteRef={emoteRef} />
      </group>
    </RigidBody>
  );
});

export const GameScene = memo(function GameScene({
  config,
  spawn,
  inputRef,
  cameraRef,
  inputRefEnabled,
  emoteRef,
  onEmoteStop,
  onCharacterClick,
  onPosition,
  onNearest,
  onInteract,
  regionId = 'caldera',
}: {
  config: CharacterConfig;
  spawn: [number, number];
  inputRef: MutableRefObject<ControllerInput>;
  cameraRef: MutableRefObject<CameraControl>;
  inputRefEnabled: MutableRefObject<boolean>;
  emoteRef: MutableRefObject<{ name: EmoteId | null; startedAt: number }>;
  onEmoteStop?: () => void;
  onCharacterClick?: () => void;
  onPosition: (position: THREE.Vector3) => void;
  onNearest: (id: string | null) => void;
  onInteract: () => void;
  regionId?: string;
}) {
  const region = getRegionContent(regionId);
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.25]}
      camera={{ position: [spawn[0], 4.6, spawn[1] + 8], fov: 48, near: 0.1, far: 160 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="canvas-container"
    >
      <color attach="background" args={[region.theme.sky]} />
      <fog attach="fog" args={[region.theme.fog, 32, 88]} />
      <hemisphereLight args={[region.theme.sky, region.theme.hemisphere, 1.6]} />
      <directionalLight
        castShadow
        position={[14, 24, 10]}
        intensity={2.2}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-far={70}
      />
      <Physics gravity={[0, -20, 0]} timeStep={1 / 60}>
        <Island regionId={regionId} />
        <Player
          config={config}
          spawn={spawn}
          inputRef={inputRef}
          cameraRef={cameraRef}
          inputRefEnabled={inputRefEnabled}
          emoteRef={emoteRef}
          onEmoteStop={onEmoteStop}
          onCharacterClick={onCharacterClick}
          onPosition={onPosition}
          onNearest={onNearest}
          onInteract={onInteract}
          regionId={regionId}
        />
      </Physics>
    </Canvas>
  );
});

export { emptyInput };