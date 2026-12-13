import { memo, MutableRefObject, ReactNode, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics, RigidBody, CapsuleCollider, RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CharacterConfig } from '../lib/api';
import { sound } from '../lib/sound';
import { CharacterModel, EmoteId } from './CharacterModel';
import { Island, getRegionCameraObstacles, nearestInteractable } from './Island';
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
  fov?: number;
  manualOrbit?: boolean;
}

export function getDefaultCameraYaw(spawn: [number, number]): number {
  return Math.atan2(spawn[0], spawn[1]);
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
  onPosition: (position: THREE.Vector3, rotY: number, moving: boolean, running: boolean) => void;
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
  const smoothedTarget = useRef(new THREE.Vector3(spawn[0], 1.55, spawn[1]));
  const smoothedCam = useRef({
    yaw: cameraRef.current.yaw,
    pitch: cameraRef.current.pitch,
    distance: cameraRef.current.distance,
  });
  const prevCameraMode = useRef<CameraMode>(cameraRef.current.mode);
  const motionRef = useRef({ moving: false, running: false });
  const { camera } = useThree();

  useEffect(() => {
    const defaultYaw = getDefaultCameraYaw(spawn);
    cameraRef.current.yaw = defaultYaw;
    smoothedCam.current.yaw = defaultYaw;
    smoothedCam.current.pitch = cameraRef.current.pitch;
    smoothedCam.current.distance = cameraRef.current.distance;
  }, [regionId, spawn, cameraRef]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      keys.current[event.code] = true;
      if (event.code.startsWith('Arrow')) {
        event.preventDefault();
      }
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) keyboardJump.current = true;
      }
      if (event.code === 'KeyE' && !event.repeat) keyboardInteract.current = true;
      if (event.code === 'KeyR' && !event.repeat && inputRefEnabled.current) {
        cameraRef.current.yaw = getDefaultCameraYaw(spawn);
        cameraRef.current.pitch = cameraRef.current.mode === 'fpp' ? 0.04 : 0.34;
        cameraRef.current.distance = 9.8;
        cameraRef.current.fov = cameraRef.current.mode === 'fpp' ? 52 : 50;
      }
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
  }, [spawn, cameraRef, inputRefEnabled]);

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

    const isFpp = cameraRef.current.mode === 'fpp';
    if (enabled) {
      const yawTurn = (keys.current.ArrowLeft ? 1 : 0) - (keys.current.ArrowRight ? 1 : 0);
      if (yawTurn !== 0) {
        cameraRef.current.yaw += yawTurn * 1.9 * delta;
      } else if (!cameraRef.current.manualOrbit && Math.abs(side) > 0.06) {
        // Auto-follow camera smoothly toward left/right movement direction
        cameraRef.current.yaw -= side * 1.45 * delta;
      }
      const pitchTurn = (keys.current.ArrowDown ? 1 : 0) - (keys.current.ArrowUp ? 1 : 0);
      if (pitchTurn !== 0) {
        const minP = isFpp ? -0.72 : 0.08;
        const maxP = isFpp ? 0.76 : 1.12;
        cameraRef.current.pitch = THREE.MathUtils.clamp(
          cameraRef.current.pitch + pitchTurn * 1.25 * delta,
          minP,
          maxP,
        );
      }
    }

    const yawDiff = Math.atan2(
      Math.sin(cameraRef.current.yaw - smoothedCam.current.yaw),
      Math.cos(cameraRef.current.yaw - smoothedCam.current.yaw),
    );
    smoothedCam.current.yaw += yawDiff * (1 - Math.exp(-18 * delta));
    smoothedCam.current.pitch = THREE.MathUtils.damp(smoothedCam.current.pitch, cameraRef.current.pitch, 18, delta);
    smoothedCam.current.distance = THREE.MathUtils.damp(smoothedCam.current.distance, cameraRef.current.distance, 16, delta);

    const yaw = smoothedCam.current.yaw;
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
      sound.playJump();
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
    const movingNow = _moveDir.lengthSq() > 0.03 && grounded;
    motionRef.current.moving = movingNow;
    motionRef.current.running = running;
    onPosition(_playerPos, model.current?.rotation.y || 0, movingNow, running);
    const nextNearest = nearestInteractable(_playerPos, regionId);
    if (nextNearest !== nearest.current) {
      nearest.current = nextNearest;
      onNearest(nextNearest);
    }

    const controllerInteract = Boolean(controller.interact) && !previousControllerInteract.current;
    previousControllerInteract.current = Boolean(controller.interact);
    if (enabled && (keyboardInteract.current || controllerInteract)) onInteract();
    keyboardInteract.current = false;

    if ((_moveDir.lengthSq() > 0.05 || !grounded) && emoteRef.current.name) {
      emoteRef.current.name = null;
      onEmoteStop?.();
    }

    const targetFov = cameraRef.current.fov ?? 48;
    if ('isPerspectiveCamera' in camera && camera instanceof THREE.PerspectiveCamera) {
      const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 14, delta);
      if (Math.abs(camera.fov - nextFov) > 0.02) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }

    if (isFpp) {
      prevCameraMode.current = 'fpp';
      _camTarget.set(position.x, position.y + 1.12, position.z);
      smoothedTarget.current.lerp(_camTarget, 1 - Math.exp(-26 * delta));
      camera.position.copy(smoothedTarget.current);
      const pitch = THREE.MathUtils.clamp(smoothedCam.current.pitch, -0.72, 0.76);
      const cosPitch = Math.cos(pitch);
      _camLookAt.set(
        smoothedTarget.current.x - Math.sin(yaw) * cosPitch * 6,
        smoothedTarget.current.y - Math.sin(pitch) * 6,
        smoothedTarget.current.z - Math.cos(yaw) * cosPitch * 6,
      );
      camera.lookAt(_camLookAt);
    } else {
      const switchedFromFpp = prevCameraMode.current !== 'tpp';
      prevCameraMode.current = 'tpp';
      _camTarget.set(position.x, position.y + 0.85, position.z);
      if (switchedFromFpp) {
        smoothedTarget.current.copy(_camTarget);
      } else {
        smoothedTarget.current.lerp(_camTarget, 1 - Math.exp(-16 * delta));
      }

      const pitch = THREE.MathUtils.clamp(smoothedCam.current.pitch, 0.08, 1.12);
      let distance = smoothedCam.current.distance;
      const cosPitch = Math.cos(pitch);
      const sinPitch = Math.sin(pitch);

      for (const obs of getRegionCameraObstacles(regionId)) {
        const camX = smoothedTarget.current.x + Math.sin(yaw) * cosPitch * distance;
        const camZ = smoothedTarget.current.z + Math.cos(yaw) * cosPitch * distance;
        const camY = smoothedTarget.current.y + 0.35 + sinPitch * distance;
        if (camY < 3.6) {
          const dx = camX - obs.x;
          const dz = camZ - obs.z;
          if (dx * dx + dz * dz < obs.r * obs.r) {
            distance = Math.max(3.6, distance - 2.2);
          }
        }
      }

      _camDesired.set(
        smoothedTarget.current.x + Math.sin(yaw) * cosPitch * distance,
        Math.max(1.25, smoothedTarget.current.y + 0.35 + sinPitch * distance),
        smoothedTarget.current.z + Math.cos(yaw) * cosPitch * distance,
      );
      if (switchedFromFpp) {
        camera.position.copy(_camDesired);
      } else {
        camera.position.lerp(_camDesired, 1 - Math.exp(-14 * delta));
      }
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
  children,
}: {
  config: CharacterConfig;
  spawn: [number, number];
  inputRef: MutableRefObject<ControllerInput>;
  cameraRef: MutableRefObject<CameraControl>;
  inputRefEnabled: MutableRefObject<boolean>;
  emoteRef: MutableRefObject<{ name: EmoteId | null; startedAt: number }>;
  onEmoteStop?: () => void;
  onCharacterClick?: () => void;
  onPosition: (position: THREE.Vector3, rotY: number, moving: boolean, running: boolean) => void;
  onNearest: (id: string | null) => void;
  onInteract: () => void;
  regionId?: string;
  children?: ReactNode;
}) {
  const region = getRegionContent(regionId);
  const initialYaw = getDefaultCameraYaw(spawn);
  const initialPitch = 0.34;
  const initialDistance = 9.8;
  const initialCamX = spawn[0] + Math.sin(initialYaw) * Math.cos(initialPitch) * initialDistance;
  const initialCamY = 1.9 + Math.sin(initialPitch) * initialDistance;
  const initialCamZ = spawn[1] + Math.cos(initialYaw) * Math.cos(initialPitch) * initialDistance;
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 1.25]}
      camera={{ position: [initialCamX, initialCamY, initialCamZ], fov: 48, near: 0.1, far: 160 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      className="canvas-container"
    >
      <color attach="background" args={[region.theme.sky]} />
      <fog attach="fog" args={[region.theme.fog, 34, 92]} />
      <ambientLight intensity={0.28} color="#FFF4E0" />
      <hemisphereLight args={[region.theme.sky, region.theme.hemisphere, 1.45]} />
      <directionalLight
        castShadow
        position={[14, 24, 10]}
        intensity={2.25}
        color="#FFF5DF"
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
      {children}
    </Canvas>
  );
});

export { emptyInput };