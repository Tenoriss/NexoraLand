import { memo } from 'react';
import { RemotePlayerState, RoomEventState } from '../game/multiplayerTypes';

export interface RadarMarker {
  id: string;
  x: number;
  z: number;
  color: string;
  completed?: boolean;
}

export const MiniRadar = memo(function MiniRadar({
  playerPos,
  cameraYaw,
  markers,
  remotePlayers,
  event,
}: {
  playerPos: { x: number; z: number };
  cameraYaw: number;
  markers: RadarMarker[];
  remotePlayers: RemotePlayerState[];
  event: RoomEventState | null;
}) {
  const toRadar = (wx: number, wz: number): [number, number] => [
    56 + (wx / 20) * 44,
    56 + (wz / 20) * 44,
  ];
  const [px, pz] = toRadar(playerPos.x, playerPos.z);
  const headingDeg = (-cameraYaw * 180) / Math.PI;

  return (
    <div className="pointer-events-none select-none rounded-2xl border border-white/60 bg-teal-dark/85 p-2 shadow-xl">
      <svg viewBox="0 0 112 112" className="h-24 w-24 sm:h-28 sm:w-28" aria-label="Radar pulau">
        <circle cx="56" cy="56" r="50" fill="#0B4A58" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.5" />
        <circle cx="56" cy="56" r="44" fill="#146373" stroke="#C1F283" strokeOpacity="0.3" strokeWidth="1" />
        <circle cx="56" cy="56" r="24" fill="none" stroke="#FFFFFF" strokeOpacity="0.1" strokeDasharray="3 3" />

        {/* Mission & discovery landmarks */}
        {markers.map((marker) => {
          const [mx, mz] = toRadar(marker.x, marker.z);
          return (
            <circle
              key={marker.id}
              cx={mx}
              cy={mz}
              r={marker.completed ? 2.4 : 3.4}
              fill={marker.completed ? '#94A3B8' : marker.color}
              stroke="#FFFFFF"
              strokeWidth="0.9"
              opacity={marker.completed ? 0.55 : 1}
            />
          );
        })}

        {/* Active event orbs */}
        {event?.kind === 'orb-rush' &&
          event.phase === 'active' &&
          event.orbs
            ?.filter((orb) => !orb.collectedBy)
            .map((orb) => {
              const [ox, oz] = toRadar(orb.x, orb.z);
              return (
                <circle
                  key={orb.id}
                  cx={ox}
                  cy={oz}
                  r={orb.gold ? 2.8 : 2}
                  fill={orb.gold ? '#FACC15' : '#38BDF8'}
                />
              );
            })}

        {/* Remote players & bots */}
        {remotePlayers.map((rp) => {
          const [rx, rz] = toRadar(rp.x, rp.z);
          return (
            <circle
              key={rp.id}
              cx={rx}
              cy={rz}
              r="2.8"
              fill={rp.isBot ? '#C1F283' : '#FFFFFF'}
              stroke="#003641"
              strokeWidth="0.8"
            />
          );
        })}

        {/* Local player arrow */}
        <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
          <polygon points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5" fill="#FACC15" stroke="#003641" strokeWidth="1" />
        </g>

        <text x="56" y="10" textAnchor="middle" fill="#C1F283" fontSize="6.5" fontWeight="700">U</text>
      </svg>
    </div>
  );
});
