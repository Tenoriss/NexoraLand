import { FormEvent, useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Code2, ExternalLink, Gamepad2, Github, GraduationCap, Instagram, Rocket, Sparkles, UserRound } from 'lucide-react';
import { Badge, Button, Logo, Panel } from '../components/ui';
import { useToast } from '../components/ui';
import { getRememberedProfile, useGame } from '../context/GameContext';
import { SplashScreen } from '../components/SplashScreen';
import { ProfileMenu } from '../components/ProfileMenu';

function IslandArt() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px]">
      <div className="absolute inset-[8%] rounded-full bg-teal-bright/15 blur-3xl" />
      <svg viewBox="0 0 600 600" className="relative h-full w-full drop-shadow-2xl" role="img" aria-label="Ilustrasi pulau NEXORA">
        <ellipse cx="300" cy="455" rx="230" ry="65" fill="#00687A" opacity=".16" />
        <path d="M82 375 L159 287 268 253 381 263 487 328 522 405 444 464 287 489 130 454Z" fill="#D8BB7D" />
        <path d="M98 358 L172 280 273 244 382 257 475 317 503 374 409 349 341 374 234 344 156 380Z" fill="#8ABA68" />
        <path d="M98 358 L234 344 156 380 130 454Z" fill="#659552" />
        <path d="M234 344 L341 374 287 489 130 454 156 380Z" fill="#79A95B" />
        <path d="M341 374 L409 349 503 374 444 464 287 489Z" fill="#5F914F" />
        <path d="M273 244 L382 257 341 374 234 344Z" fill="#A5CC77" />
        <path d="M172 280 L273 244 234 344 156 380Z" fill="#8ABB67" />
        <path d="M382 257 L475 317 409 349 341 374Z" fill="#91BE6C" />
        <path d="M277 438 Q284 363 262 321 Q246 288 273 244" fill="none" stroke="#EBD9A7" strokeWidth="19" strokeLinecap="round" />
        <path d="M273 354 L389 324 M267 321 L177 299 M280 391 L399 414" fill="none" stroke="#EBD9A7" strokeWidth="11" strokeLinecap="round" />
        <g transform="translate(263 182)">
          <path d="M0 64 L56 31 116 59 60 99Z" fill="#F4E8C8" />
          <path d="M0 64 L60 99 60 155 0 117Z" fill="#DEC48F" />
          <path d="M60 99 L116 59 116 116 60 155Z" fill="#C4A770" />
          <path d="M-10 59 L56 4 125 54 58 101Z" fill="#00687A" />
          <path d="M56 4 L125 54 58 101 39 37Z" fill="#004B5A" />
          <rect x="48" y="95" width="22" height="40" rx="3" fill="#003641" />
          <rect x="12" y="76" width="21" height="20" rx="2" fill="#C1F283" />
          <rect x="80" y="77" width="19" height="20" rx="2" fill="#C1F283" />
        </g>
        <g transform="translate(127 240)">
          <rect x="23" y="54" width="13" height="71" rx="5" fill="#79543A" />
          <path d="M29 0 L-5 70 63 70Z" fill="#2D7353" />
          <path d="M29 12 L6 57 29 57Z" fill="#438B59" />
        </g>
        <g transform="translate(418 236)">
          <rect x="19" y="54" width="12" height="77" rx="5" fill="#79543A" />
          <path d="M25 0 L-8 69 59 69Z" fill="#3B8050" />
          <path d="M25 0 L59 69 26 54Z" fill="#286746" />
        </g>
        <g transform="translate(408 366)">
          <rect x="0" y="28" width="75" height="51" fill="#E8C89E" />
          <path d="M-9 30 L37 0 84 30Z" fill="#B65D65" />
          <rect x="29" y="45" width="18" height="34" fill="#003641" />
        </g>
        <g className="animate-float" transform="translate(322 120)">
          <path d="M0 28 L29 0 60 27 30 58Z" fill="#C1F283" />
          <path d="M0 28 L30 58 30 92 0 60Z" fill="#79B944" />
          <path d="M30 58 L60 27 60 60 30 92Z" fill="#426905" />
        </g>
      </svg>
      <div className="absolute bottom-[13%] right-0 rounded-2xl bg-teal-dark px-4 py-3 text-white shadow-soft">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-lime" />
          <p className="font-mono text-[10px] uppercase tracking-wider">Pulau daring</p>
        </div>
      </div>
    </div>
  );
}

const DEVELOPER_STACK = [
  'JavaScript',
  'TypeScript',
  'Python',
  'React',
  'Flutter',
  'FastAPI',
  'Tailwind',
  'Figma',
];

const DEVELOPER_PROJECTS = [
  { name: 'Absensi Mahasiswa Informasi B', desc: 'Sistem absensi digital pencatatan & pantauan kehadiran mahasiswa.' },
  { name: 'Agrinusa', desc: 'Solusi digital pengelolaan informasi sektor agribisnis.' },
  { name: 'NirvaUMKM', desc: 'Platform digital promosi produk dan perluasan pasar UMKM.' },
  { name: 'FaceSmart Attendance', desc: 'Absensi cerdas otomatis berbasis pengenalan wajah.' },
  { name: 'POS Sistem Kasir', desc: 'Aplikasi Point of Sale digital untuk transaksi & produk kasir.' },
  { name: 'Web Evaluasi Design UI/UX', desc: 'Platform analisis kualitas antarmuka dan pengalaman pengguna web.' },
  { name: 'Mamyukk', desc: 'Rekomendasi kuliner berbasis lokasi interaktif untuk mahasiswa.' },
  { name: 'AxonAI', desc: 'Konsep asisten akademik berbasis AI pendukung aktivitas kuliah.' },
  { name: 'Synapse AI Studio', desc: 'Eksplorasi platform AI modern untuk interaksi cerdas.' },
  { name: 'Kios Mama', desc: 'Platform web untuk pengelolaan operasional bisnis toko.' },
  { name: 'Code Quest Kids', desc: 'Platform belajar pemrograman interaktif untuk anak-anak.' },
  { name: 'Scoody (STIKOM Code of Design)', desc: 'Platform informasi kampus dengan pendekatan UI/UX modern.' },
  { name: 'KARSA – Karitas Sahabat Belajar', desc: 'Aplikasi belajar interaktif SD Karitas untuk latihan soal dan tugas di luar kelas.' },
  { name: 'NevoraIsland (NEXORA: Smart Island)', desc: 'Game edukasi 3D interaktif berbasis web dengan 8 bioma pulau dan kontroler ponsel real-time.' },
];

function DeveloperProfileSection() {
  const [avatarError, setAvatarError] = useState(false);

  return (
    <section className="mx-auto max-w-7xl px-5 pb-14 pt-2 sm:px-8">
      <Panel className="overflow-hidden border border-teal/10 bg-white/90 p-6 sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr]">
          <div>
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[1.4rem] border-2 border-teal/15 bg-teal-dark shadow-soft">
                {!avatarError ? (
                  <img
                    src="https://github.com/Tenoriss.png"
                    alt="Foto profil Aten (SleepyDev)"
                    className="h-full w-full object-cover"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center font-display text-3xl text-lime">
                    A
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>Profil Developer</Badge>
                  <span className="inline-flex items-center gap-1 rounded-full bg-lime/45 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-wider text-teal-dark">
                    SleepyDev · @Tenoriss
                  </span>
                </div>
                <h2 className="font-display mt-2 text-3xl leading-none text-teal-dark sm:text-4xl">
                  Hey, I&apos;m Aten! 👋
                </h2>
                <p className="mt-1.5 text-xs font-semibold text-teal">
                  Information Systems Student · Aspiring Software Engineer · AI Enthusiast · Game Developer
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-2xl border border-teal/10 bg-[#F7FAFA] px-4 py-3 text-xs italic text-teal-dark/75">
              &ldquo;Building things, breaking things, learning how to fix them.&rdquo;
            </p>

            <ul className="mt-4 space-y-2 text-xs leading-5 text-teal-dark/75 sm:text-sm">
              <li className="flex items-start gap-2.5">
                <GraduationCap size={16} className="mt-0.5 shrink-0 text-teal" />
                <span>Information Systems student at <strong className="text-teal-dark">STIKOM Yos Sudarso Purwokerto</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Code2 size={16} className="mt-0.5 shrink-0 text-teal" />
                <span>Interested in <strong className="text-teal-dark">Web Development, Mobile Apps, UI/UX, and AI</strong> — exploring Python, React, Flutter, and backend development.</span>
              </li>
            </ul>

            <div className="mt-5">
              <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[.2em] text-teal/80">Tech Stack</p>
              <div className="flex flex-wrap gap-1.5">
                {DEVELOPER_STACK.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-xl border border-teal/15 bg-teal-mist/55 px-2.5 py-1 font-mono text-[10px] font-semibold text-teal-dark"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href="https://github.com/Tenoriss"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-dark px-4 py-2.5 text-xs font-bold text-white shadow-soft transition hover:bg-teal"
                >
                  <Github size={15} /> GitHub @Tenoriss <ExternalLink size={12} className="opacity-70" />
                </a>
                <a
                  href="https://www.instagram.com/atennnnnnanakbaik/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] px-4 py-2.5 text-xs font-bold text-white shadow-soft transition hover:brightness-110"
                >
                  <Instagram size={15} /> @atennnnnnanakbaik <ExternalLink size={12} className="opacity-80" />
                </a>
              </div>

              <a
                href="https://www.instagram.com/atennnnnnanakbaik/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 rounded-2xl border border-teal/15 bg-white p-2 pr-3.5 shadow-sm transition hover:border-teal/35"
                title="Scan atau klik QR Instagram @atennnnnnanakbaik"
              >
                <img
                  src="/instagram-qr.png"
                  alt="QR Instagram @atennnnnnanakbaik"
                  className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain"
                />
                <div className="text-left">
                  <p className="font-mono text-[8px] font-bold uppercase tracking-widest text-teal">Scan QR IG</p>
                  <p className="mt-0.5 text-[11px] font-bold text-teal-dark">@atennnnnnanakbaik</p>
                  <p className="text-[10px] text-teal-dark/55">Follow di Instagram</p>
                </div>
              </a>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-[1.5rem] border border-teal/10 bg-[#F7FAFA] p-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-lime text-teal-dark">
                  <Rocket size={16} />
                </span>
                <div>
                  <p className="font-mono text-[9px] font-bold uppercase tracking-[.2em] text-teal">Selected Projects</p>
                  <p className="text-xs font-bold text-teal-dark">Karya & Eksperimen Pilihan</p>
                </div>
              </div>

              <div className="mt-3.5 grid gap-2 sm:grid-cols-2">
                {DEVELOPER_PROJECTS.map((project, index) => (
                  <div
                    key={project.name}
                    className={`rounded-xl border px-3 py-2.5 shadow-sm transition ${
                      index === DEVELOPER_PROJECTS.length - 1
                        ? 'border-teal/25 bg-lime/25'
                        : 'border-teal/10 bg-white hover:border-teal/30'
                    }`}
                  >
                    <p className="text-[11px] font-extrabold leading-snug text-teal-dark">
                      <span className="mr-1 font-mono text-[9px] text-teal">{String(index + 1).padStart(2, '0')}.</span>
                      {project.name}
                    </p>
                    <p className="mt-0.5 text-[10px] leading-3.5 text-teal-dark/60">{project.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-4 border-t border-teal/10 pt-3 font-mono text-[9px] uppercase tracking-[.16em] text-teal-dark/45">
              Dibuat dengan semangat eksplorasi untuk pameran NEXORA: Smart Island
            </p>
          </div>
        </div>
      </Panel>
    </section>
  );
}

function RegistrationScreen() {
  const { player, rememberMe, register } = useGame();
  const [playerName, setPlayerName] = useState(() => getRememberedProfile().playerName);
  const [schoolName, setSchoolName] = useState(() => getRememberedProfile().schoolName);
  const [remember, setRemember] = useState(rememberMe);
  const [submitting, setSubmitting] = useState(false);
  const { notify } = useToast();
  const navigate = useNavigate();
  const pendingInvite = sessionStorage.getItem('nexora_pending_invite');
  const invitedRoom = pendingInvite ? new URLSearchParams(pendingInvite.split('?')[1] || '').get('room') : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (playerName.trim().length < 2) {
      notify('Masukkan nama pemain minimal 2 karakter.', 'error');
      return;
    }
    if (schoolName.trim().length < 2) {
      notify('Masukkan asal sekolah agar tim pulaumu dapat mengenalimu.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await register(playerName.trim(), schoolName.trim(), remember);
      notify('Pemain siap! Sekarang pilih penjelajah pikselmu.', 'success');
      navigate('/studio');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Petualangan tidak dapat dimulai.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="island-grid min-h-screen overflow-x-hidden">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <div className="flex items-center gap-3">
          <Badge className="hidden sm:inline-flex"><Sparkles size={12} /> Edisi pameran</Badge>
          <ProfileMenu />
          <Link to="/admin" className="rounded-xl px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-teal transition hover:bg-white">Admin</Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-10 pt-4 sm:px-8 lg:min-h-[calc(100vh-96px)] lg:grid-cols-[1fr_.88fr] lg:pb-16">
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="order-2 lg:order-1"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal/15 bg-white/70 px-4 py-2 text-xs text-teal shadow-sm">
            <Gamepad2 size={16} /> Ponselmu adalah kontroler
          </div>
          <h1 className="font-display text-[3.3rem] leading-[.95] text-teal-dark sm:text-6xl lg:text-[4.8rem]">
            Belajar. Jelajah.<br /><span className="text-teal">Terhubung.</span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-6 text-teal-dark/60 sm:text-base">
            Pulau kecil penuh ide besar. Masukkan data pemain, pilih penjelajah piksel, tentukan tujuan, dan mulai petualanganmu.
          </p>
          <div className="mt-7 hidden lg:block"><IslandArt /></div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 22, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="order-1 lg:order-2"
        >
          <Panel className="mx-auto w-full max-w-xl p-6 sm:p-8">
            <div className="mb-7 flex items-center justify-between gap-2">
              {[
                { number: '1', label: 'Pemain', active: true },
                { number: '2', label: 'Karakter', active: false },
                { number: '3', label: 'Peta', active: false },
              ].map((step, index) => (
                <div key={step.number} className="flex flex-1 items-center gap-2">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-xs font-bold ${step.active ? 'bg-teal text-white' : 'bg-teal-mist text-teal/45'}`}>
                    {step.number}
                  </span>
                  <span className={`hidden font-mono text-[9px] uppercase tracking-wider sm:inline ${step.active ? 'text-teal' : 'text-teal-dark/35'}`}>
                    {step.label}
                  </span>
                  {index < 2 && <span className="mx-1 h-px flex-1 bg-teal/10" />}
                </div>
              ))}
            </div>

            <div className="mb-6 flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime text-teal-dark"><UserRound size={23} /></span>
              <div>
                <p className="font-mono text-[9px] font-semibold uppercase tracking-[.22em] text-teal-bright">Tahap 1 dari 3</p>
                <h2 className="font-display text-3xl text-teal-dark">Buat penjelajahmu</h2>
              </div>
            </div>

            {invitedRoom && (
              <div className="mb-4 rounded-2xl border border-lime bg-lime/25 px-4 py-3 text-xs text-teal-dark">
                <p className="font-bold">Undangan Ruang: <span className="font-mono">{invitedRoom}</span></p>
                <p className="mt-0.5 text-[11px] text-teal-dark/70">Isi nama & sekolah lalu pilih karakter — kamu akan langsung masuk ke pulau temanmu!</p>
              </div>
            )}

            {player && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal/15 bg-teal-mist/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-[8px] uppercase tracking-widest text-teal">Masuk sebagai</p>
                  <p className="truncate text-xs font-bold text-teal-dark">
                    {player.player_name} · {player.school_name || 'Tanpa sekolah'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    if (pendingInvite) {
                      sessionStorage.removeItem('nexora_pending_invite');
                      navigate(pendingInvite);
                    } else {
                      navigate('/studio');
                    }
                  }}
                >
                  {pendingInvite ? 'Masuk Ruang' : 'Lanjut'} <ArrowRight size={14} />
                </Button>
              </div>
            )}

            <form onSubmit={submit}>
              <label className="block text-xs font-bold text-teal-dark">
                Nama pemain <span className="text-red-500">*</span>
                <input
                  autoFocus
                  value={playerName}
                  onChange={(event) => setPlayerName(event.target.value)}
                  maxLength={40}
                  placeholder="cth. Nara"
                  className="mt-2 w-full rounded-2xl border border-teal/15 bg-[#F7FAFA] px-4 py-3.5 text-sm font-normal outline-none transition focus:border-teal-bright focus:bg-white"
                />
              </label>
              <label className="mt-4 block text-xs font-bold text-teal-dark">
                Asal sekolah <span className="text-red-500">*</span>
                <input
                  value={schoolName}
                  onChange={(event) => setSchoolName(event.target.value)}
                  maxLength={80}
                  placeholder="cth. SMA Negeri 1 Jakarta"
                  className="mt-2 w-full rounded-2xl border border-teal/15 bg-[#F7FAFA] px-4 py-3.5 text-sm font-normal outline-none transition focus:border-teal-bright focus:bg-white"
                />
              </label>

              <label className="mt-4 flex cursor-pointer select-none items-center gap-2.5 text-xs text-teal-dark">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                  className="sr-only"
                />
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${remember ? 'border-teal bg-teal text-white' : 'border-teal/25 bg-white text-transparent'}`}
                >
                  <Check size={13} />
                </span>
                <span className="font-bold">Ingat saya</span>
                <span className="text-[11px] text-teal-dark/50">Simpan nama, sekolah & sesi di perangkat ini</span>
              </label>

              <p className="mt-3 text-[10px] leading-5 text-teal-dark/40">Hanya nama pemain dan asal sekolah yang diperlukan untuk papan peringkat pameran.</p>
              <Button type="submit" size="lg" className="mt-5 w-full" disabled={submitting}>
                {submitting ? 'Membuat pulaumu…' : <>Mulai Petualangan <ArrowRight size={19} /></>}
              </Button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 border-t border-teal/10 pt-5 font-mono text-[8px] uppercase tracking-[.18em] text-teal-dark/35">
              <Gamepad2 size={12} /> Berikutnya: pilih penjelajah pikselmu
            </div>
          </Panel>
        </motion.div>
      </main>

      <DeveloperProfileSection />
    </div>
  );
}

export default function Landing() {
  const [splashComplete, setSplashComplete] = useState(
    () => sessionStorage.getItem('nexora_splash_seen') === '1',
  );

  const completeSplash = useCallback(() => {
    sessionStorage.setItem('nexora_splash_seen', '1');
    setSplashComplete(true);
  }, []);

  if (!splashComplete) return <SplashScreen onComplete={completeSplash} />;
  return <RegistrationScreen />;
}