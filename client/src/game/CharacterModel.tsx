import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { CharacterConfig } from '../lib/api';

function ClayMaterial({ color, roughness = 0.9 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={0} />;
}

export function CharacterModel({
  config,
  moving = false,
  running = false,
}: {
  config: CharacterConfig;
  moving?: boolean;
  running?: boolean;
}) {
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);

  useFrame((state) => {
    const time = state.clock.elapsedTime * (running ? 10 : 6.5);
    const swing = moving ? Math.sin(time) * (running ? 0.65 : 0.42) : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = THREE.MathUtils.lerp(leftLeg.current.rotation.x, swing, 0.18);
    if (rightLeg.current) rightLeg.current.rotation.x = THREE.MathUtils.lerp(rightLeg.current.rotation.x, -swing, 0.18);
    if (leftArm.current) leftArm.current.rotation.x = THREE.MathUtils.lerp(leftArm.current.rotation.x, -swing * 0.75, 0.18);
    if (rightArm.current) rightArm.current.rotation.x = THREE.MathUtils.lerp(rightArm.current.rotation.x, swing * 0.75, 0.18);
    if (body.current) {
      body.current.position.y = moving
        ? Math.abs(Math.sin(time)) * 0.055
        : Math.sin(state.clock.elapsedTime * 1.8) * 0.018;
      body.current.rotation.z = moving ? Math.sin(time * 0.5) * 0.018 : 0;
    }
  });

  const skin = config.skin || '#C98D64';
  const shirt = config.shirt || '#00A7C4';
  const pants = config.pants || '#003641';
  const hair = config.hair || '#2B2118';
  const accent = config.style === 'scholar' ? '#C1F283' : config.style === 'ranger' ? '#F4E8C8' : '#00687A';
  const shoe = '#F4F0E8';
  const blush = '#E8948C';

  return (
    <group ref={body}>
      {/* Soft, rounded clay legs */}
      <group position={[0, 0.72, 0]}>
        <group ref={leftLeg} position={[-0.21, 0, 0]}>
          <mesh castShadow position={[0, -0.28, 0]}>
            <capsuleGeometry args={[0.135, 0.38, 8, 18]} />
            <ClayMaterial color={pants} />
          </mesh>
          <RoundedBox args={[0.3, 0.18, 0.46]} radius={0.085} smoothness={5} castShadow position={[0, -0.64, 0.075]}>
            <ClayMaterial color={shoe} roughness={0.95} />
          </RoundedBox>
        </group>
        <group ref={rightLeg} position={[0.21, 0, 0]}>
          <mesh castShadow position={[0, -0.28, 0]}>
            <capsuleGeometry args={[0.135, 0.38, 8, 18]} />
            <ClayMaterial color={pants} />
          </mesh>
          <RoundedBox args={[0.3, 0.18, 0.46]} radius={0.085} smoothness={5} castShadow position={[0, -0.64, 0.075]}>
            <ClayMaterial color={shoe} roughness={0.95} />
          </RoundedBox>
        </group>
      </group>

      {/* Rounded torso and soft clay backpack */}
      <RoundedBox args={[0.84, 0.8, 0.5]} radius={0.2} smoothness={7} castShadow position={[0, 1.15, 0]}>
        <ClayMaterial color={shirt} />
      </RoundedBox>
      <RoundedBox args={[0.34, 0.36, 0.035]} radius={0.09} smoothness={5} position={[0, 1.12, 0.263]}>
        <ClayMaterial color={accent} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[0.6, 0.63, 0.22]} radius={0.11} smoothness={6} castShadow position={[0, 1.13, -0.32]}>
        <ClayMaterial color="#A87350" />
      </RoundedBox>
      {[-0.2, 0.2].map((x) => (
        <RoundedBox key={x} args={[0.07, 0.57, 0.055]} radius={0.025} smoothness={4} position={[x, 1.22, -0.16]}>
          <ClayMaterial color="#7C5239" />
        </RoundedBox>
      ))}

      {/* Soft capsule arms */}
      <group ref={leftArm} position={[-0.51, 1.43, 0]}>
        <mesh castShadow position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.115, 0.37, 8, 18]} />
          <ClayMaterial color={shirt} />
        </mesh>
        <mesh castShadow position={[0, -0.59, 0]}>
          <sphereGeometry args={[0.135, 24, 18]} />
          <ClayMaterial color={skin} />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.51, 1.43, 0]}>
        <mesh castShadow position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.115, 0.37, 8, 18]} />
          <ClayMaterial color={shirt} />
        </mesh>
        <mesh castShadow position={[0, -0.59, 0]}>
          <sphereGeometry args={[0.135, 24, 18]} />
          <ClayMaterial color={skin} />
        </mesh>
      </group>

      {/* Rounded head, ears, and smooth clay hair */}
      <mesh castShadow position={[0, 1.86, 0]} scale={[1, 0.96, 0.96]}>
        <sphereGeometry args={[0.405, 36, 28]} />
        <ClayMaterial color={skin} roughness={0.95} />
      </mesh>
      {[-0.39, 0.39].map((x) => (
        <mesh key={x} castShadow position={[x, 1.86, 0]}>
          <sphereGeometry args={[0.095, 20, 16]} />
          <ClayMaterial color={skin} roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 2.055, -0.015]} scale={[1.015, 0.7, 1.015]}>
        <sphereGeometry args={[0.405, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <ClayMaterial color={hair} roughness={1} />
      </mesh>
      <mesh position={[0, 2.2, 0.26]} scale={[0.75, 0.35, 0.5]}>
        <sphereGeometry args={[0.19, 24, 16]} />
        <ClayMaterial color={hair} roughness={1} />
      </mesh>

      {/* Friendly facial features */}
      {[-0.135, 0.135].map((x) => (
        <group key={x} position={[x, 1.89, 0.36]}>
          <mesh>
            <sphereGeometry args={[0.044, 18, 14]} />
            <meshStandardMaterial color="#24343A" roughness={0.28} />
          </mesh>
          <mesh position={[0.013, 0.015, 0.036]}>
            <sphereGeometry args={[0.012, 10, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      ))}
      {[-0.235, 0.235].map((x) => (
        <mesh key={x} position={[x, 1.76, 0.335]} scale={[1, 0.55, 0.28]}>
          <sphereGeometry args={[0.065, 18, 12]} />
          <meshStandardMaterial color={blush} transparent opacity={0.42} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 1.79, 0.397]} scale={[0.8, 1, 0.65]}>
        <sphereGeometry args={[0.044, 18, 14]} />
        <ClayMaterial color={skin} roughness={1} />
      </mesh>
      <mesh position={[0, 1.705, 0.374]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.085, 0.013, 8, 22, Math.PI]} />
        <meshStandardMaterial color="#834E48" roughness={0.9} />
      </mesh>

      {/* Scholar glasses are a real style variant */}
      {config.style === 'scholar' && (
        <group position={[0, 1.89, 0.387]}>
          {[-0.135, 0.135].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <torusGeometry args={[0.082, 0.013, 8, 24]} />
              <meshStandardMaterial color="#5B4A40" roughness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.1, 0.015, 0.015]} />
            <meshStandardMaterial color="#5B4A40" />
          </mesh>
        </group>
      )}

      {config.style === 'ranger' && (
        <group position={[0, 1.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.29, 0.065, 10, 30]} />
          <ClayMaterial color={accent} />
        </group>
      )}

      {/* Soft clay explorer hat */}
      {config.hat && (
        <group position={[0, 2.25, 0]}>
          <mesh castShadow scale={[1, 0.82, 1]}>
            <sphereGeometry args={[0.37, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <ClayMaterial color={accent} roughness={0.98} />
          </mesh>
          <mesh castShadow position={[0, -0.04, 0.03]} rotation={[-Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.49, 0.5, 0.07, 36]} />
            <ClayMaterial color={accent} roughness={0.98} />
          </mesh>
          <mesh position={[0, 0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.365, 0.035, 10, 36]} />
            <ClayMaterial color="#C1F283" />
          </mesh>
        </group>
      )}
    </group>
  );
}