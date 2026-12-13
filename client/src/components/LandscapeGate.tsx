import { RotateCcw, Smartphone } from 'lucide-react';

export function LandscapeGate() {
  async function tryLandscape() {
    // Fullscreen and orientation lock are optional browser capabilities. The
    // visible rotate guidance remains the reliable fallback on iOS/iPadOS.
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen can be denied without a browser-specific user setting.
    }

    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (orientation: 'landscape') => Promise<void>;
      };
      await orientation?.lock?.('landscape');
    } catch {
      // Most mobile browsers only allow locking installed/fullscreen web apps.
    }
  }

  return (
    <div className="landscape-gate fixed inset-0 z-[200] flex-col items-center justify-center bg-teal-dark px-8 text-center text-white">
      <div className="relative mb-7">
        <span className="grid h-24 w-24 place-items-center rounded-[2rem] bg-white/10 text-lime">
          <Smartphone size={48} />
        </span>
        <span className="absolute -right-3 -top-3 grid h-10 w-10 place-items-center rounded-full bg-lime text-teal-dark shadow-lg">
          <RotateCcw size={20} />
        </span>
      </div>
      <p className="font-mono text-[9px] uppercase tracking-[.3em] text-lime">Mode lanskap</p>
      <h2 className="font-display mt-3 text-4xl">Putar perangkatmu</h2>
      <p className="mt-3 max-w-xs text-sm leading-6 text-white/55">
        NEXORA dan kontroler ponsel dimainkan dalam posisi lanskap agar pulau terlihat luas dan semua tombol mudah dijangkau.
      </p>
      <button
        onClick={tryLandscape}
        className="mt-7 rounded-2xl bg-lime px-6 py-3 text-sm font-bold text-teal-dark shadow-[0_5px_0_#426905] active:translate-y-1 active:shadow-none"
      >
        Coba layar penuh lanskap
      </button>
      <p className="mt-5 font-mono text-[8px] uppercase tracking-[.2em] text-white/30">
        Miringkan ponsel untuk melanjutkan
      </p>
    </div>
  );
}

export default LandscapeGate;