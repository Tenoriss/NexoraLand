import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Compass, RotateCcw, Sparkles } from 'lucide-react';
import { Badge, Button, Logo, Panel } from '../components/ui';
import { ProfileMenu } from '../components/ProfileMenu';
import { REGION_CONTENT } from '../game/regions';
import { ArchipelagoScene, MAP_DESTINATIONS, MapDestination } from '../components/ArchipelagoScene';

export default function WorldMap() {
  const navigate = useNavigate();
  const activeRegionId = sessionStorage.getItem('nexora_active_region');
  const [selectedId, setSelectedId] = useState<string>(
    () => (activeRegionId && REGION_CONTENT[activeRegionId] ? activeRegionId : 'caldera'),
  );
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const selectedDest = useMemo(
    () => MAP_DESTINATIONS.find((d) => d.id === selectedId) || MAP_DESTINATIONS[0],
    [selectedId],
  );
  const selectedRegion = REGION_CONTENT[selectedDest.id] || REGION_CONTENT.caldera;
  const SelectedIcon = selectedDest.icon;

  const travelTo = useCallback(
    (dest: MapDestination) => {
      sessionStorage.setItem('nexora_active_region', dest.id);
      navigate(`/play?region=${encodeURIComponent(dest.id)}`, {
        state: { spawn: dest.spawn, region: dest.name, regionId: dest.id },
      });
    },
    [navigate],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const idx = MAP_DESTINATIONS.findIndex((d) => d.id === selectedId);
        setSelectedId(MAP_DESTINATIONS[(idx + 1) % MAP_DESTINATIONS.length].id);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = MAP_DESTINATIONS.findIndex((d) => d.id === selectedId);
        setSelectedId(MAP_DESTINATIONS[(idx - 1 + MAP_DESTINATIONS.length) % MAP_DESTINATIONS.length].id);
      } else if (e.key === 'Enter') {
        travelTo(selectedDest);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, selectedDest, travelTo]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#CFEBF0]">
      {/* Interactive 3D Low-Poly Archipelago */}
      <div className="canvas-container absolute inset-0">
        <ArchipelagoScene
          selectedId={selectedId}
          hoveredId={hoveredId}
          activeRegionId={activeRegionId}
          resetSignal={resetSignal}
          onHover={setHoveredId}
          onSelect={setSelectedId}
          onTravel={travelTo}
        />
      </div>

      {/* Top Navigation Header — cohesive with Landing & CharacterStudio */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 px-4 py-4 sm:px-7 sm:py-5">
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          <div className="flex items-center gap-3 rounded-2xl border border-teal/15 bg-white/90 px-3.5 py-2 shadow-soft backdrop-blur-md">
            <Logo compact />
            <div className="leading-tight">
              <p className="font-display text-xl text-teal-dark">Peta Kepulauan</p>
              <p className="font-mono text-[9px] font-semibold uppercase tracking-[.2em] text-teal">
                Tahap 3 dari 3 · 8 Bioma 3D
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-teal/10 bg-white/85 px-3 py-1 font-mono text-[10px] text-teal-dark/80 shadow-sm backdrop-blur-sm md:inline-flex">
            <Compass size={12} className="text-teal" />
            <span>Seret untuk memutar · Scroll zoom · Klik pulau lagi untuk mendarat</span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <ProfileMenu compact />
          <Button variant="secondary" size="sm" onClick={() => navigate('/studio')}>
            <ArrowLeft size={14} /> <span className="hidden sm:inline">Studio Karakter</span>
          </Button>
        </div>
      </header>

      {/* Bottom HUD: Region Quick Strip + Selected Island Card */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col-reverse gap-3 p-4 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
        {/* 8-Island Quick Switcher */}
        <div className="pointer-events-auto no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto rounded-2xl border border-teal/15 bg-white/90 p-1.5 shadow-soft backdrop-blur-md">
          {MAP_DESTINATIONS.map((dest) => {
            const Icon = dest.icon;
            const active = dest.id === selectedId;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => {
                  if (active) {
                    travelTo(dest);
                  } else {
                    setSelectedId(dest.id);
                  }
                }}
                onMouseEnter={() => setHoveredId(dest.id)}
                onMouseLeave={() => setHoveredId((curr) => (curr === dest.id ? null : curr))}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-teal-dark text-white shadow-sm'
                    : 'text-teal-dark/80 hover:bg-teal-mist/70 hover:text-teal-dark'
                }`}
                title={`${dest.name} — ${active ? 'Klik lagi untuk mendarat' : 'Lihat di peta 3D'}`}
              >
                <span
                  className="grid h-5 w-5 place-items-center rounded-md text-white"
                  style={{ backgroundColor: dest.color }}
                >
                  <Icon size={12} />
                </span>
                <span className="whitespace-nowrap">{dest.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Island Inspector Card */}
        <Panel className="pointer-events-auto w-full bg-white/95 p-4 backdrop-blur-md sm:p-5 lg:w-[400px] lg:shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-sm"
                style={{ backgroundColor: selectedDest.color }}
              >
                <SelectedIcon size={21} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display truncate text-2xl leading-none text-teal-dark sm:text-[1.7rem]">
                    {selectedRegion.name}
                  </h1>
                  {activeRegionId === selectedDest.id && <Badge>Aktif</Badge>}
                </div>
                <p className="mt-1 text-xs text-ink/75">{selectedRegion.tagline}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setResetSignal((n) => n + 1)}
              className="shrink-0 rounded-xl border border-teal/15 p-2 text-teal transition hover:bg-teal-mist"
              title="Reset sudut kamera peta"
              aria-label="Reset sudut kamera peta"
            >
              <RotateCcw size={15} />
            </button>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-teal-mist/55 px-3 py-2">
              <p className="flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-teal">
                <BookOpen size={11} /> Materi
              </p>
              <p className="mt-0.5 line-clamp-1 text-xs font-bold text-teal-dark">{selectedRegion.lessonTitle}</p>
            </div>
            <div className="rounded-xl bg-lime/30 px-3 py-2">
              <p className="flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-wider text-lime-dark">
                <Sparkles size={11} /> Temuan Unik
              </p>
              <p className="mt-0.5 line-clamp-1 text-xs font-bold text-teal-dark">{selectedRegion.discoveryName}</p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2.5">
            <Button variant="lime" size="md" className="w-full" onClick={() => travelTo(selectedDest)}>
              Mendarat di {selectedRegion.name} <ArrowRight size={16} />
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
