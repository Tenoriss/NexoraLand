import { memo, MutableRefObject, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { CharacterConfig } from '../lib/api';

export type EmoteId = 'wave' | 'dance' | 'spin' | 'cheer' | 'sit';

function ClayMaterial({ color, roughness = 0.9 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={0} />;
}

const STYLE_ACCENTS: Record<string, string> = {
  trailblazer: '#00687A',
  scholar: '#C1F283',
  ranger: '#F4E8C8',
  cyber: '#74B9FF',
  navigator: '#FFD166',
  creator: '#F7B2BD',
};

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
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const isMoving = motionRef ? motionRef.current.moving : moving;
    const isRunning = motionRef ? motionRef.current.running : running;
    const t = state.clock.elapsedTime;
    const activeEmote = !isMoving && emoteRef?.current.name ? emoteRef.current.name : null;

    let lLegX = 0;
    let rLegX = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = 0;
    let rArmZ = 0;
    let bodyY = Math.sin(t * 1.8) * 0.018;
    let bodyZ = 0;
    let bodyYRot = 0;
    let spinning = false;

    if (isMoving) {
      const walkTime = t * (isRunning ? 10 : 6.5);
      const swing = Math.sin(walkTime) * (isRunning ? 0.65 : 0.42);
      lLegX = swing;
      rLegX = -swing;
      lArmX = -swing * 0.75;
      rArmX = swing * 0.75;
      bodyY = Math.abs(Math.sin(walkTime)) * 0.055;
      bodyZ = Math.sin(walkTime * 0.5) * 0.018;
    } else if (activeEmote === 'wave') {
      rArmZ = 2.35 + Math.sin(t * 7.5) * 0.35;
      rArmX = 0.24;
      lArmZ = -0.16;
      bodyZ = Math.sin(t * 3.8) * 0.045;
    } else if (activeEmote === 'dance') {
      bodyY = Math.abs(Math.sin(t * 6)) * 0.14;
      bodyZ = Math.sin(t * 3) * 0.12;
      bodyYRot = Math.sin(t * 3) * 0.3;
      lArmX = Math.sin(t * 6) * 0.75;
      rArmX = -Math.sin(t * 6) * 0.75;
      lArmZ = -0.55 - Math.cos(t * 6) * 0.25;
      rArmZ = 0.55 + Math.cos(t * 6) * 0.25;
      lLegX = Math.sin(t * 6) * 0.35;
      rLegX = -Math.sin(t * 6) * 0.35;
    } else if (activeEmote === 'spin') {
      spinning = true;
      bodyY = Math.abs(Math.sin(t * 5)) * 0.09;
      lArmZ = -1.25;
      rArmZ = 1.25;
      if (body.current) {
        body.current.rotation.y += delta * 5.4;
      }
    } else if (activeEmote === 'cheer') {
      bodyY = Math.abs(Math.sin(t * 7)) * 0.18;
      lArmZ = -2.45 - Math.sin(t * 7) * 0.22;
      rArmZ = 2.45 + Math.sin(t * 7) * 0.22;
      lArmX = 0.22;
      rArmX = 0.22;
    } else if (activeEmote === 'sit') {
      bodyY = -0.26 + Math.sin(t * 1.8) * 0.015;
      lLegX = -1.25;
      rLegX = -1.25;
      lArmX = -0.35;
      rArmX = -0.35;
      lArmZ = -0.18;
      rArmZ = 0.18;
    }

    if (leftLeg.current) leftLeg.current.rotation.x = THREE.MathUtils.damp(leftLeg.current.rotation.x, lLegX, 14, delta);
    if (rightLeg.current) rightLeg.current.rotation.x = THREE.MathUtils.damp(rightLeg.current.rotation.x, rLegX, 14, delta);
    if (leftArm.current) {
      leftArm.current.rotation.x = THREE.MathUtils.damp(leftArm.current.rotation.x, lArmX, 14, delta);
      leftArm.current.rotation.z = THREE.MathUtils.damp(leftArm.current.rotation.z, lArmZ, 14, delta);
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = THREE.MathUtils.damp(rightArm.current.rotation.x, rArmX, 14, delta);
      rightArm.current.rotation.z = THREE.MathUtils.damp(rightArm.current.rotation.z, rArmZ, 14, delta);
    }
    if (body.current) {
      const targetLean = isMoving ? (isRunning ? 0.13 : 0.055) : 0;
      const bounce = isMoving ? Math.abs(Math.sin(t * (isRunning ? 10 : 6.5))) : 0;
      const stretchY = activeEmote === 'cheer' || activeEmote === 'dance' ? 1 + Math.abs(Math.sin(t * 6)) * 0.05 : 1 + bounce * 0.035;
      const squashXZ = 1 / Math.sqrt(stretchY);

      body.current.position.y = THREE.MathUtils.damp(body.current.position.y, bodyY, 14, delta);
      body.current.rotation.x = THREE.MathUtils.damp(body.current.rotation.x, targetLean, 12, delta);
      body.current.rotation.z = THREE.MathUtils.damp(body.current.rotation.z, bodyZ, 14, delta);
      body.current.scale.y = THREE.MathUtils.damp(body.current.scale.y, stretchY, 14, delta);
      body.current.scale.x = THREE.MathUtils.damp(body.current.scale.x, squashXZ, 14, delta);
      body.current.scale.z = THREE.MathUtils.damp(body.current.scale.z, squashXZ, 14, delta);
      if (!spinning) {
        const curY = body.current.rotation.y;
        const diff = Math.atan2(Math.sin(bodyYRot - curY), Math.cos(bodyYRot - curY));
        body.current.rotation.y = curY + diff * (1 - Math.exp(-12 * delta));
      }
    }
  });

  const gender = config.gender === 'girl' ? 'girl' : 'boy';
  const isGirl = gender === 'girl';
  const style = config.style || 'trailblazer';
  const hairStyle = config.hairStyle || 'classic';
  const hatStyle = config.hat ? config.hatStyle || 'explorer' : 'none';
  const coveredHead = hatStyle === 'explorer' || hatStyle === 'beanie' || hatStyle === 'cap';

  const skin = config.skin || '#C98D64';
  const shirt = config.shirt || '#00A7C4';
  const pants = config.pants || '#003641';
  const hair = config.hair || '#2B2118';
  const accent = STYLE_ACCENTS[style] || '#00687A';
  const shoe = style === 'cyber' ? '#24343A' : style === 'navigator' ? '#EFE8D8' : '#F4F0E8';
  const shoeAccent = style === 'cyber' ? '#74B9FF' : style === 'creator' ? '#F7B2BD' : '#00A7C4';
  const blush = '#E8948C';
  const sleeveCuffColor =
    style === 'trailblazer' || style === 'creator' || style === 'navigator' ? accent : shirt;

  const legX = isGirl ? 0.175 : 0.21;
  const legRadius = isGirl ? 0.115 : 0.135;
  const torsoWidth = isGirl ? 0.78 : 0.84;
  const torsoDepth = isGirl ? 0.48 : 0.5;
  const armX = isGirl ? 0.46 : 0.49;

  return (
    <group ref={body}>
      {/* Soft, rounded clay legs */}
      <group position={[0, 0.72, 0]}>
        <group ref={leftLeg} position={[-legX, 0, 0]}>
          <mesh castShadow position={[0, -0.28, 0]}>
            <capsuleGeometry args={[legRadius, 0.37, 5, 12]} />
            <ClayMaterial color={isGirl ? skin : pants} />
          </mesh>
          {isGirl && (
            <mesh position={[0, -0.49, 0]}>
              <cylinderGeometry args={[0.123, 0.123, 0.1, 12]} />
              <ClayMaterial color="#F4F0E8" roughness={0.95} />
            </mesh>
          )}
          <RoundedBox args={[isGirl ? 0.27 : 0.3, isGirl ? 0.18 : 0.2, isGirl ? 0.43 : 0.46]} radius={0.07} smoothness={2} castShadow position={[0, -0.63, 0.075]}>
            <ClayMaterial color={isGirl ? pants : shoe} roughness={0.95} />
          </RoundedBox>
          <RoundedBox args={[isGirl ? 0.28 : 0.31, 0.06, isGirl ? 0.44 : 0.47]} radius={0.02} smoothness={2} position={[0, -0.7, 0.075]}>
            <ClayMaterial color={shoeAccent} roughness={0.95} />
          </RoundedBox>
        </group>
        <group ref={rightLeg} position={[legX, 0, 0]}>
          <mesh castShadow position={[0, -0.28, 0]}>
            <capsuleGeometry args={[legRadius, 0.37, 5, 12]} />
            <ClayMaterial color={isGirl ? skin : pants} />
          </mesh>
          {isGirl && (
            <mesh position={[0, -0.49, 0]}>
              <cylinderGeometry args={[0.123, 0.123, 0.1, 12]} />
              <ClayMaterial color="#F4F0E8" roughness={0.95} />
            </mesh>
          )}
          <RoundedBox args={[isGirl ? 0.27 : 0.3, isGirl ? 0.18 : 0.2, isGirl ? 0.43 : 0.46]} radius={0.07} smoothness={2} castShadow position={[0, -0.63, 0.075]}>
            <ClayMaterial color={isGirl ? pants : shoe} roughness={0.95} />
          </RoundedBox>
          <RoundedBox args={[isGirl ? 0.28 : 0.31, 0.06, isGirl ? 0.44 : 0.47]} radius={0.02} smoothness={2} position={[0, -0.7, 0.075]}>
            <ClayMaterial color={shoeAccent} roughness={0.95} />
          </RoundedBox>
        </group>
      </group>

      {/* Flared clay skirt for female character */}
      {isGirl && (
        <mesh castShadow position={[0, 0.74, 0]}>
          <cylinderGeometry args={[0.37, 0.5, 0.34, 18]} />
          <ClayMaterial color={pants} />
        </mesh>
      )}

      {/* Rounded torso and soft clay backpack */}
      <RoundedBox args={[torsoWidth, 0.8, torsoDepth]} radius={0.2} smoothness={3} castShadow position={[0, 1.15, 0]}>
        <ClayMaterial color={shirt} />
      </RoundedBox>
      <RoundedBox args={[0.32, 0.34, 0.08]} radius={0.03} smoothness={2} position={[0, 1.12, torsoDepth / 2 - 0.005]}>
        <ClayMaterial color={accent} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[0.56, 0.62, 0.26]} radius={0.09} smoothness={2} castShadow position={[0, 1.13, -0.31]}>
        <ClayMaterial color={style === 'cyber' ? '#2B3A4B' : style === 'scholar' ? '#6D4F3B' : style === 'creator' ? '#D97B93' : '#A87350'} />
      </RoundedBox>
      <RoundedBox args={[0.46, 0.24, 0.08]} radius={0.04} smoothness={2} position={[0, 0.99, -0.43]}>
        <ClayMaterial color={style === 'cyber' ? '#1E293B' : accent} />
      </RoundedBox>
      {[-0.19, 0.19].map((x) => (
        <RoundedBox key={x} args={[0.08, 0.56, 0.08]} radius={0.025} smoothness={2} position={[x, 1.22, -0.15]}>
          <ClayMaterial color={style === 'cyber' ? '#24343A' : '#7C5239'} />
        </RoundedBox>
      ))}

      {/* Style-specific backpack props & silhouettes */}
      {style === 'trailblazer' && (
        <group>
          <mesh castShadow position={[0, 1.48, -0.31]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.11, 0.11, 0.6, 14]} />
            <ClayMaterial color="#C1F283" />
          </mesh>
          <RoundedBox args={[0.08, 0.85, 0.06]} radius={0.02} smoothness={2} position={[0.02, 1.16, torsoDepth / 2 + 0.01]} rotation={[0, 0, -0.58]}>
            <ClayMaterial color="#7C5239" />
          </RoundedBox>
        </group>
      )}

      {style === 'ranger' && (
        <mesh castShadow position={[0.18, 1.25, -0.43]} rotation={[0.1, 0, -0.38]}>
          <cylinderGeometry args={[0.055, 0.055, 0.58, 12]} />
          <ClayMaterial color="#F4E8C8" />
        </mesh>
      )}

      {style === 'cyber' && (
        <group position={[0, 1.08, -0.46]}>
          {[-0.14, 0.14].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.07, 0.09, 0.34, 12]} />
                <ClayMaterial color="#1E293B" roughness={0.5} />
              </mesh>
              <mesh position={[0, -0.18, 0]}>
                <sphereGeometry args={[0.055, 10, 8]} />
                <meshStandardMaterial color="#38BDF8" emissive="#00E5FF" emissiveIntensity={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {style === 'navigator' && (
        <RoundedBox args={[0.14, 0.38, 0.05]} radius={0.02} smoothness={2} position={[0.16, 1.32, -0.26]} rotation={[0.25, 0, -0.18]}>
          <ClayMaterial color="#FFD166" />
        </RoundedBox>
      )}

      {style === 'creator' && (
        <group position={[0.18, 1.46, -0.32]} rotation={[0.1, 0, -0.32]}>
          <mesh>
            <cylinderGeometry args={[0.022, 0.018, 0.42, 8]} />
            <ClayMaterial color="#7C5239" />
          </mesh>
          <mesh position={[0, 0.23, 0]}>
            <coneGeometry args={[0.045, 0.09, 10]} />
            <ClayMaterial color="#FFF3B0" />
          </mesh>
        </group>
      )}

      {/* Style-specific torso & waist outfits */}
      {(style === 'trailblazer' || style === 'ranger') && (
        <group position={[0, 0.82, 0]}>
          <RoundedBox args={[torsoWidth + 0.03, 0.11, torsoDepth + 0.03]} radius={0.04} smoothness={2} position={[0, 0, 0]}>
            <ClayMaterial color="#7C5239" />
          </RoundedBox>
          <RoundedBox args={[0.16, 0.13, 0.09]} radius={0.03} smoothness={2} position={[0, 0, torsoDepth / 2]}>
            <ClayMaterial color="#F2C14E" roughness={0.55} />
          </RoundedBox>
        </group>
      )}

      {style === 'trailblazer' && (
        <mesh position={[0, 1.12, 0.29]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.075, 0.03, 20]} />
          <ClayMaterial color="#F2C14E" roughness={0.5} />
        </mesh>
      )}

      {style === 'scholar' && (
        <group position={[0, 1.47, 0.23]}>
          <mesh position={[-0.07, 0, 0]} rotation={[0, 0, 0.25]}>
            <coneGeometry args={[0.065, 0.12, 12]} />
            <ClayMaterial color="#00687A" />
          </mesh>
          <mesh position={[0.07, 0, 0]} rotation={[0, 0, -0.25]}>
            <coneGeometry args={[0.065, 0.12, 12]} />
            <ClayMaterial color="#00687A" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.045, 16, 12]} />
            <ClayMaterial color="#C1F283" />
          </mesh>
        </group>
      )}

      {style === 'ranger' && (
        <>
          <group position={[0, 1.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.29, 0.065, 10, 30]} />
            <ClayMaterial color={accent} />
          </group>
          <RoundedBox args={[0.14, 0.26, 0.08]} radius={0.03} smoothness={4} position={[0.14, 1.37, 0.24]} rotation={[0, 0, -0.22]}>
            <ClayMaterial color={accent} />
          </RoundedBox>
        </>
      )}

      {style === 'cyber' && (
        <group position={[0, 1.12, 0.285]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.095, 0.022, 10, 24]} />
            <meshStandardMaterial color="#00E5FF" emissive="#00A7C4" emissiveIntensity={0.45} roughness={0.35} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.055, 18, 14]} />
            <meshStandardMaterial color="#E0FBFF" emissive="#74B9FF" emissiveIntensity={0.5} roughness={0.3} />
          </mesh>
        </group>
      )}

      {style === 'navigator' && (
        <>
          <group position={[0, 1.51, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.29, 0.055, 10, 30]} />
            <ClayMaterial color="#003641" />
          </group>
          {[-0.36, 0.36].map((x) => (
            <RoundedBox key={x} args={[0.18, 0.07, 0.22]} radius={0.025} smoothness={4} position={[x, 1.54, 0]}>
              <ClayMaterial color="#FFD166" roughness={0.6} />
            </RoundedBox>
          ))}
          <mesh position={[0, 1.12, 0.285]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.085, 0.02, 10, 24]} />
            <ClayMaterial color="#003641" />
          </mesh>
        </>
      )}

      {style === 'creator' && (
        <>
          <group position={[0, 1.52, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.28, 0.058, 10, 30]} />
            <ClayMaterial color="#F7B2BD" />
          </group>
          <mesh position={[0, 1.12, 0.29]}>
            <octahedronGeometry args={[0.085, 0]} />
            <ClayMaterial color="#FFF3B0" roughness={0.45} />
          </mesh>
        </>
      )}

      {/* Soft capsule arms */}
      <group ref={leftArm} position={[-armX, 1.41, 0]}>
        <mesh castShadow position={[0, -0.27, 0]}>
          <capsuleGeometry args={[isGirl ? 0.102 : 0.115, 0.37, 5, 12]} />
          <ClayMaterial color={shirt} />
        </mesh>
        {sleeveCuffColor !== shirt && (
          <mesh position={[0, -0.43, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[isGirl ? 0.1 : 0.112, 0.024, 6, 16]} />
            <ClayMaterial color={sleeveCuffColor} />
          </mesh>
        )}
        <mesh castShadow position={[0, -0.56, 0]}>
          <sphereGeometry args={[isGirl ? 0.122 : 0.135, 14, 12]} />
          <ClayMaterial color={skin} />
        </mesh>
      </group>
      <group ref={rightArm} position={[armX, 1.41, 0]}>
        <mesh castShadow position={[0, -0.27, 0]}>
          <capsuleGeometry args={[isGirl ? 0.102 : 0.115, 0.37, 5, 12]} />
          <ClayMaterial color={shirt} />
        </mesh>
        {sleeveCuffColor !== shirt && (
          <mesh position={[0, -0.43, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[isGirl ? 0.1 : 0.112, 0.024, 6, 16]} />
            <ClayMaterial color={sleeveCuffColor} />
          </mesh>
        )}
        <mesh castShadow position={[0, -0.56, 0]}>
          <sphereGeometry args={[isGirl ? 0.122 : 0.135, 14, 12]} />
          <ClayMaterial color={skin} />
        </mesh>
      </group>

      {/* Rounded head and ears */}
      <mesh castShadow position={[0, 1.86, 0]} scale={[1, 0.96, 0.96]}>
        <sphereGeometry args={[0.405, 26, 20]} />
        <ClayMaterial color={skin} roughness={0.95} />
      </mesh>
      {[-0.39, 0.39].map((x) => (
        <mesh key={x} castShadow position={[x, 1.86, 0]}>
          <sphereGeometry args={[0.095, 14, 12]} />
          <ClayMaterial color={skin} roughness={0.95} />
        </mesh>
      ))}

      {/* Hairstyles */}
      <mesh position={[0, 2.055, -0.015]} scale={[1.015, 0.7, 1.015]}>
        <sphereGeometry args={[0.405, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <ClayMaterial color={hair} roughness={1} />
      </mesh>

      {hairStyle === 'classic' && (
        <mesh position={[0, 2.2, 0.26]} scale={[0.75, 0.35, 0.5]}>
          <sphereGeometry args={[0.19, 24, 16]} />
          <ClayMaterial color={hair} roughness={1} />
        </mesh>
      )}

      {hairStyle === 'curly' && (
        <group>
          {[
            [-0.22, 2.18, 0.24, 0.13],
            [0, 2.22, 0.28, 0.14],
            [0.22, 2.18, 0.24, 0.13],
            [-0.33, 2.06, 0.08, 0.12],
            [0.33, 2.06, 0.08, 0.12],
            ...(coveredHead ? [] : [[0, 2.33, 0, 0.16], [-0.18, 2.29, -0.06, 0.13], [0.18, 2.29, -0.06, 0.13]]),
          ].map(([x, y, z, r], index) => (
            <mesh key={index} castShadow position={[x, y, z]}>
              <sphereGeometry args={[r, 18, 14]} />
              <ClayMaterial color={hair} roughness={1} />
            </mesh>
          ))}
        </group>
      )}

      {hairStyle === 'spiky' && (
        <group>
          {[
            { pos: [0, 2.23, 0.24] as [number, number, number], rot: [0.45, 0, 0] as [number, number, number] },
            { pos: [-0.16, 2.21, 0.2] as [number, number, number], rot: [0.4, 0, 0.35] as [number, number, number] },
            { pos: [0.16, 2.21, 0.2] as [number, number, number], rot: [0.4, 0, -0.35] as [number, number, number] },
            ...(coveredHead
              ? []
              : [
                  { pos: [0, 2.37, 0.02] as [number, number, number], rot: [0.1, 0, 0] as [number, number, number] },
                  { pos: [-0.17, 2.33, -0.05] as [number, number, number], rot: [-0.2, 0, 0.32] as [number, number, number] },
                  { pos: [0.17, 2.33, -0.05] as [number, number, number], rot: [-0.2, 0, -0.32] as [number, number, number] },
                ]),
          ].map((spike, index) => (
            <mesh key={index} castShadow position={spike.pos} rotation={spike.rot}>
              <coneGeometry args={[0.105, 0.25, 14]} />
              <ClayMaterial color={hair} roughness={1} />
            </mesh>
          ))}
        </group>
      )}

      {hairStyle === 'bun' && (
        <group>
          <mesh position={[0, 2.18, 0.26]} scale={[0.85, 0.32, 0.45]}>
            <sphereGeometry args={[0.18, 24, 16]} />
            <ClayMaterial color={hair} roughness={1} />
          </mesh>
          <mesh castShadow position={coveredHead ? [0, 2.02, -0.44] : [0, 2.41, -0.14]}>
            <sphereGeometry args={[0.17, 24, 18]} />
            <ClayMaterial color={hair} roughness={1} />
          </mesh>
          <mesh position={coveredHead ? [0, 2.02, -0.37] : [0, 2.31, -0.11]} rotation={[coveredHead ? 0 : Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.13, 0.025, 8, 24]} />
            <ClayMaterial color={accent} />
          </mesh>
        </group>
      )}

      {hairStyle === 'bob' && (
        <group>
          <mesh position={[0, 2.19, 0.25]} scale={[1.1, 0.38, 0.48]}>
            <sphereGeometry args={[0.2, 20, 14]} />
            <ClayMaterial color={hair} roughness={1} />
          </mesh>
          {[-0.36, 0.36].map((x) => (
            <mesh key={x} castShadow position={[x, 1.84, -0.04]} scale={[0.55, 1.25, 0.9]}>
              <sphereGeometry args={[0.16, 16, 14]} />
              <ClayMaterial color={hair} roughness={1} />
            </mesh>
          ))}
          <mesh castShadow position={[0, 1.86, -0.29]} scale={[1.35, 1.15, 0.65]}>
            <sphereGeometry args={[0.27, 20, 16]} />
            <ClayMaterial color={hair} roughness={1} />
          </mesh>
        </group>
      )}

      {hairStyle === 'ponytail' && (
        <group>
          <mesh position={[0, 2.18, 0.26]} scale={[1.05, 0.34, 0.46]}>
            <sphereGeometry args={[0.19, 18, 12]} />
            <ClayMaterial color={hair} roughness={1} />
          </mesh>
          <group position={coveredHead ? [0, 1.98, -0.41] : [0, 2.16, -0.37]}>
            <mesh rotation={[Math.PI / 5, 0, 0]}>
              <torusGeometry args={[0.09, 0.022, 6, 16]} />
              <ClayMaterial color={accent} />
            </mesh>
            <mesh castShadow position={[0, -0.1, -0.11]} rotation={[-0.38, 0, 0]} scale={[0.85, 1.45, 0.95]}>
              <sphereGeometry args={[0.145, 16, 12]} />
              <ClayMaterial color={hair} roughness={1} />
            </mesh>
          </group>
        </group>
      )}

      {hairStyle === 'pigtails' && (
        <group>
          {[-0.12, 0.12].map((x) => (
            <mesh key={x} position={[x, 2.18, 0.25]} scale={[0.72, 0.35, 0.45]}>
              <sphereGeometry args={[0.16, 16, 12]} />
              <ClayMaterial color={hair} roughness={1} />
            </mesh>
          ))}
          {[-0.41, 0.41].map((x) => (
            <group key={x} position={[x, coveredHead ? 1.92 : 2.02, -0.08]}>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[0.075, 0.02, 6, 14]} />
                <ClayMaterial color={accent} />
              </mesh>
              <mesh castShadow position={[x < 0 ? -0.09 : 0.09, -0.07, 0]} rotation={[0, 0, x < 0 ? 0.35 : -0.35]} scale={[0.85, 1.35, 0.9]}>
                <sphereGeometry args={[0.13, 14, 12]} />
                <ClayMaterial color={hair} roughness={1} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Friendly facial features */}
      {[-0.135, 0.135].map((x) => (
        <group key={x} position={[x, 1.89, 0.36]}>
          <mesh>
            <sphereGeometry args={[0.044, 16, 12]} />
            <meshStandardMaterial color="#24343A" roughness={0.28} />
          </mesh>
          <mesh position={[0.013, 0.015, 0.036]}>
            <sphereGeometry args={[0.012, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
          <RoundedBox args={[0.095, 0.022, 0.024]} radius={0.008} smoothness={2} position={[0, 0.072, 0.008]} rotation={[0, 0, x < 0 ? 0.08 : -0.08]}>
            <ClayMaterial color={hair} roughness={0.95} />
          </RoundedBox>
          {isGirl && (
            <mesh position={[x < 0 ? -0.042 : 0.042, 0.03, 0.012]} rotation={[0, 0, x < 0 ? -0.45 : 0.45]}>
              <boxGeometry args={[0.036, 0.011, 0.014]} />
              <meshStandardMaterial color="#24343A" roughness={0.5} />
            </mesh>
          )}
        </group>
      ))}
      {[-0.235, 0.235].map((x) => (
        <mesh key={x} position={[x, 1.76, 0.335]} scale={[1, 0.55, 0.28]}>
          <sphereGeometry args={[0.065, 14, 10]} />
          <meshStandardMaterial color={blush} transparent opacity={isGirl ? 0.54 : 0.42} roughness={1} />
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

      {/* Style-specific headwear / facial gear */}
      {style === 'scholar' && (
        <group position={[0, 1.89, 0.408]}>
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

      {style === 'cyber' && (
        <group>
          <RoundedBox args={[0.56, 0.14, 0.12]} radius={0.045} smoothness={2} position={[0, 1.89, 0.37]}>
            <meshStandardMaterial color="#38BDF8" transparent opacity={0.72} roughness={0.2} metalness={0.1} />
          </RoundedBox>
          {[-0.43, 0.43].map((x) => (
            <mesh key={x} position={[x, 1.89, 0.02]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.085, 0.085, 0.07, 14]} />
              <ClayMaterial color="#24343A" />
            </mesh>
          ))}
          <mesh position={[0.45, 2.03, 0.02]}>
            <cylinderGeometry args={[0.014, 0.018, 0.24, 8]} />
            <ClayMaterial color="#74B9FF" roughness={0.4} />
          </mesh>
        </group>
      )}

      {style === 'navigator' && !coveredHead && (
        <group position={[0, 2.04, 0.355]} rotation={[-0.22, 0, 0]}>
          {[-0.13, 0.13].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh>
                <torusGeometry args={[0.072, 0.018, 8, 20]} />
                <ClayMaterial color="#7C5239" roughness={0.65} />
              </mesh>
              <mesh position={[0, 0, 0.005]}>
                <cylinderGeometry args={[0.06, 0.06, 0.012, 14]} />
                <meshStandardMaterial color="#FFE082" roughness={0.25} metalness={0.15} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.12, 0.022, 0.02]} />
            <ClayMaterial color="#7C5239" />
          </mesh>
        </group>
      )}

      {style === 'creator' && (
        <group>
          <mesh position={[0, 1.9, 0]}>
            <torusGeometry args={[0.44, 0.032, 8, 24, Math.PI]} />
            <ClayMaterial color="#D96B98" />
          </mesh>
          {[-0.44, 0.44].map((x) => (
            <mesh key={x} castShadow position={[x, 1.86, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.12, 0.12, 0.08, 16]} />
              <ClayMaterial color="#F7B2BD" />
            </mesh>
          ))}
        </group>
      )}

      {/* Soft clay hats */}
      {hatStyle === 'explorer' && (
        <group position={[0, 2.23, 0]}>
          <mesh castShadow scale={[1, 0.82, 1]}>
            <sphereGeometry args={[0.37, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <ClayMaterial color={accent} roughness={0.98} />
          </mesh>
          <mesh castShadow position={[0, -0.04, 0.03]}>
            <cylinderGeometry args={[0.49, 0.5, 0.07, 24]} />
            <ClayMaterial color={accent} roughness={0.98} />
          </mesh>
          <mesh position={[0, 0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.365, 0.035, 8, 24]} />
            <ClayMaterial color="#C1F283" />
          </mesh>
        </group>
      )}

      {hatStyle === 'beanie' && (
        <group position={[0, 2.16, -0.01]}>
          <mesh castShadow scale={[1.03, 0.92, 1.03]}>
            <sphereGeometry args={[0.38, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <ClayMaterial color={accent} roughness={0.98} />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.375, 0.055, 10, 24]} />
            <ClayMaterial color="#FFF4E2" />
          </mesh>
          <mesh castShadow position={[0, 0.39, 0]}>
            <sphereGeometry args={[0.095, 14, 12]} />
            <ClayMaterial color="#FFF4E2" />
          </mesh>
        </group>
      )}

      {hatStyle === 'cap' && (
        <group position={[0, 2.17, -0.01]}>
          <mesh castShadow scale={[1.02, 0.78, 1.02]}>
            <sphereGeometry args={[0.385, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <ClayMaterial color={accent} roughness={0.96} />
          </mesh>
          <mesh castShadow position={[0, 0.01, 0.34]} scale={[1.05, 0.16, 0.88]}>
            <cylinderGeometry args={[0.29, 0.31, 0.22, 20]} />
            <ClayMaterial color={accent} roughness={0.96} />
          </mesh>
          <mesh position={[0, 0.31, 0]}>
            <sphereGeometry args={[0.045, 12, 10]} />
            <ClayMaterial color="#C1F283" />
          </mesh>
        </group>
      )}

      {hatStyle === 'headband' && (
        <mesh position={[0, 2.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.385, 0.042, 10, 28]} />
          <ClayMaterial color={accent} />
        </mesh>
      )}
    </group>
  );
});