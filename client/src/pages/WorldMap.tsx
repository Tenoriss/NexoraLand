import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Candy, Castle, Compass, Gem, Landmark, Leaf, MapPin, Mountain, Palmtree, Sparkles, Trees } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { REGION_CONTENT } from '../game/regions';
import { ProfileMenu } from '../components/ProfileMenu';

interface MapDestination {
  id: string;
  name: string;
  /** Island hitbox center [x%, y%] aligned to nexora-archipelago-map.webp */
  position: [number, number];
  /** Label placement relative to island center so landmark pixel art stays unobstructed */
  labelPos: 'top' | 'bottom' | 'left' | 'top-left' | 'bottom-left';
  spawn: [number, number];
  color: string;
  icon: typeof Castle;
}

const locations: MapDestination[] = [
  {
    id: 'violet',
    name: 'Violet Spore Grove',
    position: [14.5, 19.5],
    labelPos: 'bottom',
    spawn: [-11, 1],
    color: '#9D6CE8',
    icon: Trees,
  },
  {
    id: 'mossy',
    name: 'Mossy Ruins',
    position: [33.5, 40.5],
    labelPos: 'bottom',
    spawn: [-12.5, 8.2],
    color: '#76A947',
    icon: Landmark,
  },
  {
    id: 'savannah',
    name: 'Emerald Savannah',
    position: [19.5, 76.0],
    labelPos: 'top',
    spawn: [-9, 11],
    color: '#8CB843',
    icon: Leaf,
  },
  {
    id: 'sunstone',
    name: 'Sunstone Highlands',
    position: [65.5, 19.5],
    labelPos: 'bottom',
    spawn: [0, -12],
    color: '#E09B3D',
    icon: Mountain,
  },
  {
    id: 'caldera',
    name: 'Caldera Citadel',
    position: [60.0, 51.0],
    labelPos: 'bottom',
    spawn: [-11, -7],
    color: '#E0643A',
    icon: Castle,
  },
  {
    id: 'candy',
    name: 'Candy Cane Isle',
    position: [90.0, 44.5],
    labelPos: 'bottom-left',
    spawn: [11, -6],
    color: '#E66795',
    icon: Candy,
  },
  {
    id: 'palm',
    name: 'Palm Cove Hut',
    position: [85.5, 76.5],
    labelPos: 'top-left',
    spawn: [9, 11],
    color: '#2FB380',
    icon: Palmtree,
  },
  {
    id: 'ruby',
    name: 'Ruby Crystal Caves',
    position: [58.5, 84.5],
    labelPos: 'top',
    spawn: [7, 12],
    color: '#D9467A',
    icon: Gem,
  },
];

const LABEL_ANCHOR_CLASS: Record<MapDestination['labelPos'], string> = {
  top: 'bottom-[calc(50%+34px)] left-1/2 -translate-x-1/2',
  bottom: 'top-[calc(50%+34px)] left-1/2 -translate-x-1/2',
  left: 'right-[calc(50%+36px)] top-1/2 -translate-y-1/2',
  'top-left': 'bottom-[calc(50%+32px)] right-[12%]',
  'bottom-left': 'top-[calc(50%+34px)] right-[12%]',
};

export default function WorldMap() {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const { session } = useGame();
  const navigate = useNavigate();

  function travelTo(location: MapDestination) {
    sessionStorage.setItem('nexora_active_region', location.id);
    navigate(`/play?region=${encodeURIComponent(location.id)}`, {
      state: { spawn: location.spawn, region: location.name, regionId: location.id },
    });
  }

  const hoveredRegion = hoveredId ? REGION_CONTENT[hoveredId] : null;
  const activeRegionId = sessionStorage.getItem('nexora_active_region');

  return (
    <div className="relative grid h-screen w-screen place-items-center overflow-hidden bg-[#0A3542]">
      {/* Subtle deep sea ambiance behind the 16:10 pixel map frame */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(34,154,178,0.38)_0%,rgba(6,33,42,0.92)_100%)]" />

      <div
        className="relative aspect-[16/10] overflow-hidden rounded-3xl border-2 border-[#E6C77E]/45 shadow-[0_28px_80px_rgba(0,12,18,0.65)]"
        style={{ width: 'min(98vw, 156vh)' }}
      >
        <img
          src="/assets/nexora-archipelago-map.webp"
          alt="Peta piksel kepulauan NEXORA dengan 8 pulau bioma"
          draggable={false}
          className="h-full w-full select-none object-cover"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Soft top & bottom vignette so HUD badges stay effortlessly readable */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#072630]/55 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#072630]/60 to-transparent" />

        {/* Interactive 8 Island Pins */}
        {locations.map((location) => {
          const Icon = location.icon;
          const active = hoveredId === location.id;
          const isCurrent = activeRegionId === location.id;
          return (
            <button
              key={location.id}
              type="button"
              onClick={() => travelTo(location)}
              onMouseEnter={() => setHoveredId(location.id)}
              onMouseLeave={() => setHoveredId((curr) => (curr === location.id ? null : curr))}
              onFocus={() => setHoveredId(location.id)}
              onBlur={() => setHoveredId((curr) => (curr === location.id ? null : curr))}
              className="group absolute h-[19%] w-[15%] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-[42%] transition duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lime"
              style={{ left: `${location.position[0]}%`, top: `${location.position[1]}%` }}
              aria-label={`Pergi langsung ke ${location.name}`}
              title={`${location.name} — ${REGION_CONTENT[location.id]?.tagline || 'Jelajahi lokasi ini'}`}
            >
              {/* Glowing beacon ring on hover/current */}
              <span
                className={`pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition duration-200 ${
                  active
                    ? 'scale-125 border-lime bg-lime/25 shadow-[0_0_22px_rgba(193,242,131,0.75)]'
                    : isCurrent
                      ? 'border-[#FFE07D] bg-[#FFE07D]/15'
                      : 'border-white/0 bg-transparent group-hover:border-white/75'
                }`}
              />

              {/* Crisp RPG wood/brass signpost label */}
              <span
                className={`map-location-label absolute ${LABEL_ANCHOR_CLASS[location.labelPos]} flex items-center gap-1.5 whitespace-nowrap rounded-xl border-2 px-2.5 py-1 text-[11px] font-bold tracking-wide shadow-[0_6px_16px_rgba(0,18,24,0.55)] transition duration-200 ${
                  active
                    ? 'z-20 scale-105 border-lime bg-[#0E2B34] text-white'
                    : isCurrent
                      ? 'z-10 border-[#FFE07D] bg-[#132F38]/95 text-[#FFF7DE]'
                      : 'z-10 border-[#E6C77E]/80 bg-[#132B33]/90 text-[#FFF7E2]'
                }`}
              >
                <span
                  className="map-location-icon grid h-5 w-5 shrink-0 place-items-center rounded-md text-white shadow-sm"
                  style={{ background: location.color }}
                >
                  <Icon size={12} />
                </span>
                <span>{location.name}</span>
                {isCurrent && <MapPin size={11} className="text-[#FFE07D]" />}
              </span>
            </button>
          );
        })}

        {/* Top Bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 p-3.5 sm:p-4">
          <div className="pointer-events-auto flex items-center gap-2.5">
            <button
              onClick={() => navigate('/studio')}
              className="flex items-center gap-2 rounded-xl border border-[#E6C77E]/60 bg-[#132B33]/90 px-3.5 py-2 text-xs font-bold text-[#FFF7E2] shadow-lg backdrop-blur-sm transition hover:border-lime hover:bg-[#193A45]"
            >
              <ArrowLeft size={15} /> Studio Karakter
            </button>
            <div className="hidden rounded-xl border border-[#E6C77E]/45 bg-[#132B33]/85 px-3.5 py-1.5 text-[#FFF7E2] shadow-lg backdrop-blur-sm sm:block">
              <p className="font-mono text-[8px] font-bold uppercase tracking-[0.22em] text-lime">Atlas Kepulauan</p>
              <p className="font-display text-base leading-tight">NEXORA · 8 Bioma</p>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="hidden items-center gap-2 rounded-full border border-[#E6C77E]/40 bg-[#132B33]/90 px-3 py-1.5 font-mono text-[9px] uppercase tracking-wider text-white shadow-lg sm:flex">
              <span className="h-2 w-2 rounded-full bg-lime" />
              {session?.status === 'active' ? 'aktif' : session?.status === 'ended' ? 'berakhir' : 'siap'}
            </div>
            <ProfileMenu compact />
          </div>
        </div>

        {/* Bottom Explorer Hint / Hover Preview Bar */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-30 flex max-w-[92%] -translate-x-1/2 items-center gap-2.5 rounded-xl border border-[#E6C77E]/60 bg-[#11272E]/92 px-4 py-2 text-[#FFF7E2] shadow-xl backdrop-blur-sm sm:bottom-3.5">
          {hoveredRegion ? (
            <>
              <Sparkles size={14} className="shrink-0 text-lime" />
              <span className="truncate text-xs font-bold">
                {hoveredRegion.name} <span className="font-normal text-white/75">— {hoveredRegion.tagline} · Temuan: {hoveredRegion.discoveryName}</span>
              </span>
            </>
          ) : (
            <>
              <Compass size={14} className="shrink-0 text-lime" />
              <span className="truncate font-mono text-[9px] uppercase tracking-[.14em] text-white/90">
                Tahap 3 dari 3 · Pilih salah satu pulau piksel untuk mendarat
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
