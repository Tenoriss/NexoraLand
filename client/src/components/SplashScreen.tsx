import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Gamepad2, Mountain, Sparkles } from 'lucide-react';

export function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const duration = 2400;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const next = Math.min(100, Math.round((elapsed / duration) * 100));
      setProgress(next);
      if (next >= 100) {
        window.clearInterval(timer);
        window.setTimeout(onComplete, 350);
      }
    }, 35);
    return () => window.clearInterval(timer);
  }, [onComplete]);

  const loadingLabel =
    progress < 30 ? 'Membangunkan pulau…'
      : progress < 65 ? 'Menyiapkan petualanganmu…'
        : progress < 100 ? 'Menghubungkan sistem pintar…'
          : 'Selamat datang, Penjelajah!';

  return (
    <div className="relative grid h-screen w-screen place-items-center overflow-hidden bg-teal-dark text-white">
      <div className="pointer-events-none absolute inset-0 opacity-25 topo-lines" />
      <div className="pointer-events-none absolute -left-24 top-1/4 h-80 w-80 rounded-full bg-teal-bright/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-1/4 h-80 w-80 rounded-full bg-lime/10 blur-3xl" />

      <motion.div
        className="absolute left-[8%] top-[15%] h-16 w-16 rotate-12 rounded-[1.4rem] border border-white/10 bg-white/5"
        animate={{ y: [0, -14, 0], rotate: [12, 20, 12] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-[16%] right-[9%] h-24 w-24 rounded-full border border-lime/15 bg-lime/5"
        animate={{ y: [0, 12, 0], scale: [1, 1.06, 1] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="absolute left-6 top-6 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[.25em] text-white/40 sm:left-9 sm:top-8">
        <Sparkles size={13} className="text-lime" /> Edisi pameran
      </div>
      <div className="absolute right-6 top-6 font-mono text-[9px] uppercase tracking-[.25em] text-white/30 sm:right-9 sm:top-8">
        Pengalaman lanskap
      </div>

      <main className="relative z-10 flex w-full max-w-3xl flex-col items-center px-6 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.75, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          className="relative"
        >
          <span className="mx-auto grid h-24 w-24 place-items-center rounded-[2rem] bg-gradient-to-br from-teal-bright to-teal text-lime shadow-[0_12px_0_#003641,0_24px_60px_rgba(0,0,0,.3)] sm:h-28 sm:w-28">
            <Mountain size={52} strokeWidth={2.1} />
          </span>
          <motion.span
            className="absolute -right-2 -top-2 h-6 w-6 rounded-full border-4 border-teal-dark bg-lime"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="font-display mt-7 text-6xl tracking-wide text-white sm:text-7xl"
        >
          NEXORA
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-[.5em] text-lime sm:text-xs"
        >
          Smart Island
        </motion.p>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.55 }}
          className="mt-5 max-w-md text-sm leading-6 text-white/50"
        >
          Jelajahi sebuah pulau kecil. Temukan bagaimana sistem informasi membentuk dunia yang luas.
        </motion.p>

        <div className="mt-10 w-full max-w-md">
          <div className="mb-3 flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-left text-[11px] text-white/65">
              <Gamepad2 size={14} className="text-lime" /> {loadingLabel}
            </span>
            <span className="font-mono text-xs font-semibold text-lime">{progress}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full border border-white/10 bg-black/20 p-0.5">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-teal-bright to-lime"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.12, ease: 'linear' }}
            />
          </div>
          <div className="mt-4 flex items-center justify-between font-mono text-[8px] uppercase tracking-[.2em] text-white/25">
            <span>Server pulau lokal</span>
            <span>Siap berpetualang</span>
          </div>
        </div>
      </main>

      <button
        onClick={onComplete}
        className="absolute bottom-6 right-6 rounded-full border border-white/10 px-4 py-2 font-mono text-[8px] uppercase tracking-[.2em] text-white/35 transition hover:border-white/30 hover:text-white/70 sm:bottom-8 sm:right-9"
      >
        Lewati intro
      </button>
      <p className="absolute bottom-7 left-6 font-mono text-[8px] uppercase tracking-[.2em] text-white/20 sm:left-9">
        Belajar · Jelajah · Terhubung
      </p>
    </div>
  );
}

export default SplashScreen;