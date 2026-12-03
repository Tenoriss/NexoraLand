import { MutableRefObject, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics, RigidBody, CapsuleCollider, RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { CharacterConfig } from '../lib/api';
import { CharacterModel } from './CharacterModel';
import { Island, nearestInteractable } from './Island';
import { getRegionContent } from './regions';

export interface ControllerInput {
  x: number;
  y: number;
  jump: boolean;
  run: boolean;
  interact: boolean;
}

export interface CameraControl {
  yaw: number;
  pitch: number;
  distance: number;
}

const emptyInput: ControllerInput = { x: 0, y: 0, jump: false, run: false, interact: false };

function Player({
  config,
  spawn,
  inputRef,
  cameraRef,
  inputRefEnabled,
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
  const [movement, setMovement] = useState({ moving: false, running: false });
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

  useFrame((_, delta) => {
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
    const forwardVector = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const rightVector = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const direction = forwardVector.multiplyScalar(forward).add(rightVector.multiplyScalar(side));
    if (direction.lengthSq() > 1) direction.normalize();

    const running = enabled && (Boolean(controller.run) || Boolean(keys.current.ShiftLeft || keys.current.ShiftRight));
    const speed = running ? 7 : 4.25;
    const velocity = body.linvel();
    const translation = body.translation();
    const grounded = translation.y < 0.98 && Math.abs(velocity.y) < 0.65;
    const jumpPressed = Boolean(controller.jump) && !previousJump.current;
    previousJump.current = Boolean(controller.jump);
    let nextYVelocity = velocity.y;
    if (enabled && (jumpPressed || keyboardJump.current) && grounded) {
      nextYVelocity = 7.4;
    }
    keyboardJump.current = false;

    body.setLinvel(
      {
        x: THREE.MathUtils.damp(velocity.x, direction.x * speed, 12, delta),
        y: nextYVelocity,
        z: THREE.MathUtils.damp(velocity.z, direction.z * speed, 12, delta),
      },
      true,
    );

    if (direction.lengthSq() > 0.02 && model.current) {
      const targetRotation = Math.atan2(direction.x, direction.z);
      const current = model.current.rotation.y;
      const difference = Math.atan2(Math.sin(targetRotation - current), Math.cos(targetRotation - current));
      model.current.rotation.y = current + difference * Math.min(1, delta * 12);
    }

    const position = body.translation();
    const radius = Math.hypot(position.x, position.z);
    if (radius > 18.5) {
      const scale = 18.5 / radius;
      body.setTranslation({ x: position.x * scale, y: position.y, z: position.z * scale }, true);
    }

    const playerPosition = new THREE.Vector3(position.x, position.y, position.z);
    onPosition(playerPosition);
    const nextNearest = nearestInteractable(playerPosition, regionId);
    if (nextNearest !== nearest.current) {
      nearest.current = nextNearest;
      onNearest(nextNearest);
    }

    const controllerInteract = Boolean(controller.interact) && !previousControllerInteract.current;
    previousControllerInteract.current = Boolean(controller.interact);
    if (enabled && (keyboardInteract.current || controllerInteract)) onInteract();
    keyboardInteract.current = false;

    const movingNow = direction.lengthSq() > 0.03 && grounded;
    if (movingNow !== movement.moving || (movingNow && running !== movement.running)) {
      setMovement({ moving: movingNow, running });
    }

    const target = new THREE.Vector3(position.x, position.y + 0.8, position.z);
    const { distance, pitch } = cameraRef.current;
    const desired = new THREE.Vector3(
      target.x + Math.sin(yaw) * distance,
      Math.max(1.4, target.y + 1.2 + pitch * distance),
      target.z + Math.cos(yaw) * distance,
    );
    camera.position.lerp(desired, 1 - Math.pow(0.001, delta));
    camera.lookAt(target);
  });

  return (
    <RigidBody
      ref={rigidBody}
      position={[spawn[0], 1.2, spawn[1]]}
      colliders={false}
      lockRotations
      ccd
      linearDamping={0.2}
      angularDamping={1}
    >
      <CapsuleCollider args={[0.4, 0.34]} />
      <group ref={model} position={[0, -0.74, 0]}>
        <CharacterModel config={config} moving={movement.moving} running={movement.running} />
      </group>
    </RigidBody>
  );
}

export function GameScene({
  config,
  spawn,
  inputRef,
  cameraRef,
  inputRefEnabled,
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
  onPosition: (position: THREE.Vector3) => void;
  onNearest: (id: string | null) => void;
  onInteract: () => void;
  regionId?: string;
}) {
  const region = getRegionContent(regionId);
  return (
    <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 5, 20], fov: 48, near: 0.1, far: 160 }} className="canvas-container">
      <color attach="background" args={[region.theme.sky]} />
      <fog attach="fog" args={[region.theme.fog, 32, 88]} />
      <hemisphereLight args={[region.theme.sky, region.theme.hemisphere, 1.6]} />
      <directionalLight
        castShadow
        position={[14, 24, 10]}
        intensity={2.2}
        shadow-mapSize={[1536, 1536]}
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
          onPosition={onPosition}
          onNearest={onNearest}
          onInteract={onInteract}
          regionId={regionId}
        />
      </Physics>
    </Canvas>
  );
}

export { emptyInput };