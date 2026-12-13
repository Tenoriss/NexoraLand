import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Candy, Castle, Compass, Gem, Landmark, Leaf, Mountain, Palmtree, Trees } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { REGION_CONTENT } from '../game/regions';
import { ProfileMenu } from '../components/ProfileMenu';

interface MapDestination {
  id: string;
  name: string;
  position: [number, number];
  spawn: [number, number];
  color: string;
  shore: string;
  land: string;
  hill: string;
  icon: typeof Castle;
}

const locations: MapDestination[] = [
  {
    id: 'violet',
    name: 'Violet Spore Grove',
    position: [19, 25],
    spawn: [-11, 1],
    color: '#7E5CAD',
    shore: '#E8DEC3',
    land: '#6D855C',
    hill: '#8A6BBE',
    icon: Trees,
  },
  {
    id: 'mossy',
    name: 'Mossy Ruins',
    position: [36, 44],
    spawn: [-12.5, 8.2],
    color: '#5E7247',
    shore: '#EADBB6',
    land: '#849A5E',
    hill: '#6B7E4F',
    icon: Landmark,
  },
  {
    id: 'savannah',
    name: 'Emerald Savannah',
    position: [16, 65],
    spawn: [-9, 11],
    color: '#4F8A3D',
    shore: '#EFE0B6',
    land: '#92AE53',
    hill: '#C68B45',
    icon: Leaf,
  },
  {
    id: 'caldera',
    name: 'Caldera Citadel',
    position: [52, 31],
    spawn: [-11, -7],
    color: '#9A5B44',
    shore: '#DFCFAF',
    land: '#8B7D5A',
    hill: '#6F584D',
    icon: Castle,
  },
  {
    id: 'sunstone',
    name: 'Sunstone Highlands',
    position: [69, 18],
    spawn: [0, -12],
    color: '#C2822E',
    shore: '#F3E1B8',
    land: '#DFB66D',
    hill: '#C48142',
    icon: Mountain,
  },
  {
    id: 'candy',
    name: 'Candy Cane Isle',
    position: [83, 33],
    spawn: [11, -6],
    color: '#C95E78',
    shore: '#FCE9EF',
    land: '#9FCF83',
    hill: '#F3B6C6',
    icon: Candy,
  },
  {
    id: 'palm',
    name: 'Palm Cove Hut',
    position: [80, 66],
    spawn: [9, 11],
    color: '#3E7A48',
    shore: '#F6E7BE',
    land: '#7FB25A',
    hill: '#568B49',
    icon: Palmtree,
  },
  {
    id: 'ruby',
    name: 'Ruby Crystal Caves',
    position: [56, 71],
    spawn: [7, 12],
    color: '#9A446E',
    shore: '#E1D5D1',
    land: '#6E747B',
    hill: '#B23E6F',
    icon: Gem,
  },
];

const SEA_ROUTES: [string, string][] = [
  ['violet', 'mossy'],
  ['mossy', 'savannah'],
  ['mossy', 'caldera'],
  ['caldera', 'sunstone'],
  ['sunstone', 'candy'],
  ['candy', 'palm'],
  ['palm', 'ruby'],
  ['ruby', 'mossy'],
];

function IslandGlyph({ id, hill, land }: { id: string; hill: string; land: string }) {
  switch (id) {
    case 'caldera':
      return (
        <g>
          <polygon points="-24,14 -8,-22 10,-22 26,14" fill="#685A56" />
          <ellipse cx="1" cy="-21" rx="8" ry="3.5" fill="#FF7842" />
          <rect x="-12" y="-34" width="8" height="14" rx="1.5" fill="#EFE0C9" />
          <polygon points="-14,-34 -8,-42 -2,-34" fill="#A64838" />
          <rect x="3" y="-31" width="9" height="11" rx="1.5" fill="#E3D2B8" />
        </g>
      );
    case 'candy':
      return (
        <g>
          <polygon points="-18,12 -4,-20 12,12" fill="#FFF3F7" />
          <polygon points="0,12 14,-16 26,12" fill={hill} />
          <path d="M-20,10 L-20,-10 C-20,-17 -12,-17 -12,-10" fill="none" stroke="#E04E75" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M-20,10 L-20,-10 C-20,-17 -12,-17 -12,-10" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="3 4" strokeLinecap="round" />
          <circle cx="14" cy="-16" r="5" fill="#FFFFFF" />
        </g>
      );
    case 'violet':
      return (
        <g>
          <rect x="-14" y="-6" width="5" height="18" rx="2" fill="#EFE6FA" />
          <ellipse cx="-11.5" cy="-7" rx="13" ry="8" fill={hill} />
          <circle cx="-15" cy="-9" r="2.2" fill="#EADCF8" />
          <rect x="6" y="-12" width="6" height="24" rx="2" fill="#EFE6FA" />
          <ellipse cx="9" cy="-14" rx="15" ry="9" fill="#6F4CA4" />
          <circle cx="5" cy="-16" r="2.4" fill="#F2E7FF" />
          <circle cx="14" cy="-13" r="1.8" fill="#F2E7FF" />
        </g>
      );
    case 'palm':
      return (
        <g>
          <rect x="-16" y="-4" width="22" height="16" rx="2" fill="#F4E3C2" />
          <polygon points="-20,-3 -5,-16 10,-3" fill="#C48747" />
          <path d="M16,12 Q18,-4 23,-14" fill="none" stroke="#7A5638" strokeWidth="4" strokeLinecap="round" />
          <path d="M23,-14 Q11,-18 7,-10 M23,-14 Q34,-17 36,-9 M23,-14 Q23,-25 30,-23" fill="none" stroke="#3B7A47" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
    case 'mossy':
      return (
        <g>
          <rect x="-19" y="-10" width="8" height="22" rx="1.5" fill="#D4D6C1" />
          <rect x="10" y="-10" width="8" height="22" rx="1.5" fill="#C8CAB4" />
          <rect x="-22" y="-15" width="44" height="7" rx="2" fill="#E3E5D1" />
          <path d="M-12,-15 Q0,-22 14,-13" fill="none" stroke={land} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 'sunstone':
      return (
        <g>
          <polygon points="-26,12 -18,-10 18,-10 26,12" fill={hill} />
          <polygon points="-16,-10 -10,-23 10,-23 16,-10" fill="#DFA254" />
          <circle cx="0" cy="-31" r="7" fill="#FFE07D" />
          <circle cx="0" cy="-31" r="10.5" fill="none" stroke="#FFE07D" strokeWidth="1.5" strokeDasharray="2 3" />
        </g>
      );
    case 'savannah':
      return (
        <g>
          <path d="M-10,12 L-8,-10" stroke="#765338" strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="-8" cy="-13" rx="20" ry="6" fill="#5D8C3D" />
          <ellipse cx="-8" cy="-16" rx="13" ry="4" fill="#77A74E" />
          <polygon points="10,12 18,-6 27,12" fill={hill} />
        </g>
      );
    case 'ruby':
    default:
      return (
        <g>
          <polygon points="-20,12 -14,-14 -4,12" fill="#C93B72" />
          <polygon points="-8,12 1,-24 10,12" fill="#EA4C89" />
          <polygon points="6,12 15,-12 22,12" fill="#AD2D5D" />
          <polygon points="-1,-22 1,-24 5,-5 1,10" fill="#FF9BC0" opacity="0.55" />
        </g>
      );
  }
}

export default function WorldMap() {
  const [controlsVisible, setControlsVisible] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const { session } = useGame();
  const navigate = useNavigate();
  const hideTimer = useRef<number | undefined>(undefined);

  function revealControls() {
    setControlsVisible(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 2800);
  }

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  function travelTo(location: MapDestination) {
    sessionStorage.setItem('nexora_active_region', location.id);
    navigate(`/play?region=${encodeURIComponent(location.id)}`, {
      state: { spawn: location.spawn, region: location.name, regionId: location.id },
    });
  }

  const byId = Object.fromEntries(locations.map((loc) => [loc.id, loc]));
  const hoveredRegion = hoveredId ? REGION_CONTENT[hoveredId] : null;

  return (
    <div
      className="relative grid h-screen w-screen place-items-center overflow-hidden bg-[#4CAEC0]"
      onMouseMove={revealControls}
      onMouseLeave={() => setControlsVisible(false)}
      onPointerDown={(event) => {
        if (event.pointerType !== 'mouse') revealControls();
      }}
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-3xl shadow-2xl" style={{ width: 'min(100vw, 160vh)' }}>
        {/* Hand-crafted vector cartographic archipelago map */}
        <svg
          viewBox="0 0 1600 1000"
          className="absolute inset-0 h-full w-full select-none"
          role="img"
          aria-label="Peta kartografi kepulauan NEXORA"
        >
          <defs>
            <radialGradient id="oceanGrad" cx="50%" cy="46%" r="65%">
              <stop offset="0%" stopColor="#77D4E2" />
              <stop offset="65%" stopColor="#52B6C9" />
              <stop offset="100%" stopColor="#3B96AA" />
            </radialGradient>
            <filter id="islandShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#0B4F60" floodOpacity="0.22" />
            </filter>
          </defs>

          <rect width="1600" height="1000" fill="url(#oceanGrad)" />

          {/* Subtle nautical latitude & longitude grid */}
          <g stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.2">
            {[200, 400, 600, 800].map((y) => (
              <line key={`h-${y}`} x1="0" y1={y} x2="1600" y2={y} strokeDasharray="4 10" />
            ))}
            {[260, 530, 800, 1070, 1340].map((x) => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="1000" strokeDasharray="4 10" />
            ))}
          </g>

          {/* Gentle wave accents */}
          <g fill="none" stroke="#E5FBFF" strokeOpacity="0.26" strokeWidth="2.2" strokeLinecap="round">
            <path d="M120 140 Q150 128 180 140 T240 140" />
            <path d="M1380 155 Q1410 143 1440 155 T1500 155" />
            <path d="M1110 855 Q1145 843 1180 855 T1250 855" />
            <path d="M340 830 Q375 818 410 830 T480 830" />
            <path d="M680 510 Q715 498 750 510 T820 510" />
          </g>

          {/* Dotted sea exploration routes connecting all 8 islands */}
          <g fill="none" stroke="#FFF8E2" strokeOpacity="0.55" strokeWidth="3.2" strokeDasharray="8 9" strokeLinecap="round">
            {SEA_ROUTES.map(([fromId, toId]) => {
              const a = byId[fromId];
              const b = byId[toId];
              if (!a || !b) return null;
              const x1 = a.position[0] * 16;
              const y1 = a.position[1] * 10;
              const x2 = b.position[0] * 16;
              const y2 = b.position[1] * 10;
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2 - 28;
              return <path key={`${fromId}-${toId}`} d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`} />;
            })}
          </g>

          {/* 8 Distinct Cartographic Islands */}
          {locations.map((loc) => {
            const cx = loc.position[0] * 16;
            const cy = loc.position[1] * 10;
            const active = hoveredId === loc.id;
            return (
              <g key={loc.id} transform={`translate(${cx}, ${cy})`} filter="url(#islandShadow)">
                {/* Shallow reef water halo */}
                <ellipse
                  cx="0"
                  cy="10"
                  rx={active ? 118 : 108}
                  ry={active ? 64 : 58}
                  fill="#B2F1FA"
                  fillOpacity={active ? 0.5 : 0.3}
                />
                {/* Sandy shoreline */}
                <path
                  d="M-86,12 C-92,-22 -52,-44 0,-42 C56,-40 94,-16 88,16 C82,42 36,52 -10,50 C-56,48 -82,34 -86,12 Z"
                  fill={loc.shore}
                />
                {/* Main elevated island terrain */}
                <path
                  d="M-70,8 C-74,-18 -40,-34 2,-32 C46,-30 74,-12 70,12 C66,32 28,40 -10,38 C-48,36 -66,26 -70,8 Z"
                  fill={loc.land}
                />
                {/* Topographic contour ring */}
                <ellipse
                  cx="0"
                  cy="4"
                  rx="48"
                  ry="22"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.24"
                  strokeWidth="2"
                />
                {/* Hand-crafted landmark icon */}
                <g transform="translate(0, -6) scale(1.12)">
                  <IslandGlyph id={loc.id} hill={loc.hill} land={loc.land} />
                </g>
              </g>
            );
          })}

          {/* Nautical Compass Rose (Bottom-Left) */}
          <g transform="translate(110, 885)" opacity="0.88">
            <circle cx="0" cy="0" r="46" fill="#003641" fillOpacity="0.24" stroke="#FFF9E9" strokeWidth="2" />
            <circle cx="0" cy="0" r="36" fill="none" stroke="#FFF9E9" strokeOpacity="0.45" strokeDasharray="3 4" />
            <polygon points="0,-38 8,-8 0,-14 -8,-8" fill="#C1F283" />
            <polygon points="0,38 8,8 0,14 -8,8" fill="#FFF9E9" fillOpacity="0.7" />
            <polygon points="38,0 8,8 14,0 8,-8" fill="#FFF9E9" fillOpacity="0.7" />
            <polygon points="-38,0 -8,8 -14,0 -8,-8" fill="#FFF9E9" fillOpacity="0.7" />
            <text x="0" y="-49" textAnchor="middle" fill="#FFF9E9" fontSize="11" fontWeight="700" letterSpacing="2">U</text>
          </g>

          {/* Editorial Title Cartouche (Top-Left) */}
          <g transform="translate(36, 36)">
            <rect width="262" height="54" rx="16" fill="#003641" fillOpacity="0.78" />
            <text x="18" y="24" fill="#C1F283" fontSize="10" fontWeight="700" letterSpacing="2.4">ATLAS KEPULAUAN</text>
            <text x="18" y="42" fill="#FFFFFF" fontSize="16" fontWeight="700">NEXORA · 8 Bioma</text>
          </g>
        </svg>

        {locations.map((location) => {
          const Icon = location.icon;
          const active = hoveredId === location.id;
          return (
            <button
              key={location.id}
              type="button"
              onClick={() => travelTo(location)}
              onMouseEnter={() => setHoveredId(location.id)}
              onMouseLeave={() => setHoveredId((curr) => (curr === location.id ? null : curr))}
              onFocus={() => setHoveredId(location.id)}
              onBlur={() => setHoveredId((curr) => (curr === location.id ? null : curr))}
              className="group absolute h-[18%] w-[13%] -translate-x-1/2 -translate-y-1/2 rounded-[45%] border-2 border-transparent transition duration-200 hover:border-white/75 focus-visible:border-white"
              style={{ left: `${location.position[0]}%`, top: `${location.position[1]}%` }}
              aria-label={`Pergi langsung ke ${location.name}`}
              title={`${location.name} — ${REGION_CONTENT[location.id]?.tagline || 'Jelajahi lokasi ini'}`}
            >
              <span
                className={`map-location-label absolute bottom-[calc(50%+16px)] left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border-2 border-white bg-[#FFFDF5] px-3 py-1.5 font-display text-xs text-teal-dark shadow-lg transition duration-200 ${
                  active ? '-translate-y-1.5 scale-105 shadow-xl' : ''
                }`}
              >
                <span
                  className="map-location-icon grid h-6 w-6 place-items-center rounded-full text-white"
                  style={{ background: location.color }}
                >
                  <Icon size={13} />
                </span>
                {location.name}
              </span>
            </button>
          );
        })}

        <div
          className={`absolute left-4 top-20 transition-opacity duration-300 sm:top-24 ${controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          onFocus={() => setControlsVisible(true)}
        >
          <button
            onClick={() => navigate('/studio')}
            className="flex items-center gap-2 rounded-2xl bg-white/95 px-4 py-2.5 text-xs font-bold text-teal-dark shadow-soft transition hover:bg-white"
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

        <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-white/60 bg-teal-dark/90 px-4 py-2 font-mono text-[8px] uppercase tracking-[.14em] text-white shadow-lg sm:bottom-4 sm:text-[9px]">
          <Compass size={13} className="text-lime" />
          {hoveredRegion
            ? `${hoveredRegion.name} · ${hoveredRegion.tagline}`
            : `Tahap 3 dari 3 · ${locations.length} destinasi · Pilih pulau untuk bermain`}
        </div>
      </div>
    </div>
  );
}
