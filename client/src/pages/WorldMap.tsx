import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Candy, Castle, Gem, Landmark, Leaf, Mountain, Palmtree, Trees } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { REGION_CONTENT } from '../game/regions';
import { ProfileMenu } from '../components/ProfileMenu';

const MAP_IMAGE = '/assets/nexora-world-map.png';

const locations = [
  {
    id: 'caldera',
    name: 'Caldera Citadel',
    position: [53, 23],
    spawn: [-11, -7],
    color: '#9A6C53',
    icon: Castle,
  },
  {
    id: 'candy',
    name: 'Candy Cane Isle',
    position: [82, 28],
    spawn: [11, -6],
    color: '#B65D65',
    icon: Candy,
  },
  {
    id: 'violet',
    name: 'Violet Spore Grove',
    position: [19, 17],
    spawn: [-11, 1],
    color: '#8A6BBE',
    icon: Trees,
  },
  {
    id: 'palm',
    name: 'Palm Cove Hut',
    position: [81, 51],
    spawn: [9, 11],
    color: '#426905',
    icon: Palmtree,
  },
  {
    id: 'mossy',
    name: 'Mossy Ruins',
    position: [36, 32],
    spawn: [-12.5, 8.2],
    color: '#65734A',
    icon: Landmark,
  },
  {
    id: 'sunstone',
    name: 'Sunstone Highlands',
    position: [68, 13],
    spawn: [0, -12],
    color: '#B67B2C',
    icon: Mountain,
  },
  {
    id: 'savannah',
    name: 'Emerald Savannah',
    position: [14, 45],
    spawn: [-9, 11],
    color: '#4F8A3D',
    icon: Leaf,
  },
  {
    id: 'ruby',
    name: 'Ruby Crystal Caves',
    position: [59, 61],
    spawn: [7, 12],
    color: '#9A4C73',
    icon: Gem,
  },
];

export default function WorldMap() {
  const [controlsVisible, setControlsVisible] = useState(false);
  const { player, session } = useGame();
  const navigate = useNavigate();
  const hideTimer = useRef<number | undefined>(undefined);

  function revealControls() {
    setControlsVisible(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 2800);
  }

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  function travelTo(location: (typeof locations)[number]) {
    sessionStorage.setItem('nexora_active_region', location.id);
    navigate(`/play?region=${encodeURIComponent(location.id)}`, {
      state: { spawn: location.spawn, region: location.name, regionId: location.id },
    });
  }

  return (
    <div
      className="relative grid h-screen w-screen place-items-center overflow-hidden bg-[#77D5E1]"
      onMouseMove={revealControls}
      onMouseLeave={() => setControlsVisible(false)}
      onPointerDown={(event) => {
        if (event.pointerType !== 'mouse') revealControls();
      }}
    >
      <div className="relative aspect-[16/10] shadow-2xl" style={{ width: 'min(100vw, 160vh)' }}>
        <img
          src={MAP_IMAGE}
          alt="Peta dunia NEXORA"
          className="absolute inset-0 h-full w-full select-none"
          draggable={false}
        />

        {locations.map((location) => {
          const Icon = location.icon;
          return (
            <button
              key={location.id}
              type="button"
              onClick={() => travelTo(location)}
              className="group absolute h-[18%] w-[10%] -translate-x-1/2 -translate-y-1/2 rounded-[45%] border-2 border-transparent transition duration-200 hover:border-white/60 hover:bg-white/10 focus-visible:border-white focus-visible:bg-white/10"
              style={{ left: `${location.position[0]}%`, top: `${location.position[1]}%` }}
              aria-label={`Pergi langsung ke ${location.name}`}
              title={`${location.name} — ${REGION_CONTENT[location.id]?.tagline || 'Jelajahi lokasi ini'}`}
            >
              <span className="map-location-label absolute bottom-[calc(50%+10px)] left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border-2 border-white/90 bg-[#FFF9E9]/95 px-3 py-1.5 font-display text-xs text-teal-dark shadow-lg backdrop-blur transition duration-200 group-hover:-translate-y-1 group-hover:bg-white group-hover:shadow-xl">
                <span
                  className="map-location-icon grid h-6 w-6 place-items-center rounded-full text-white"
                  style={{ background: location.color }}
                >
                  <Icon size={13} />
                </span>
                {location.name}
              </span>
              <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-teal-bright opacity-0 shadow transition group-hover:opacity-100" />
            </button>
          );
        })}

        <div
          className={`absolute left-4 top-4 transition-opacity duration-300 ${controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          onFocus={() => setControlsVisible(true)}
        >
          <button
            onClick={() => navigate('/studio')}
            className="flex items-center gap-2 rounded-2xl bg-white/90 px-4 py-3 text-xs font-bold text-teal-dark shadow-soft backdrop-blur transition hover:bg-white"
          >
            <ArrowLeft size={16} /> Studio Karakter
          </button>
        </div>

        <div
          className={`absolute right-4 top-4 flex items-center gap-2 transition-opacity duration-300 ${controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        >
          <div className="hidden items-center gap-2 rounded-full bg-teal-dark/90 px-3.5 py-2 font-mono text-[9px] uppercase tracking-wider text-white shadow-lg sm:flex">
            <span className="h-2 w-2 rounded-full bg-lime" />
            {session?.status === 'active' ? 'aktif' : session?.status === 'ended' ? 'berakhir' : 'siap'}
          </div>
          <ProfileMenu compact />
        </div>

        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/70 bg-teal-dark/85 px-4 py-2 font-mono text-[8px] uppercase tracking-[.15em] text-white shadow-lg backdrop-blur sm:bottom-4 sm:text-[9px]">
          Tahap 3 dari 3 · {locations.length} destinasi · Pilih untuk bermain
        </div>
      </div>
    </div>
  );
}