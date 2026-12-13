import { useCallback, useEffect, useRef, useState } from 'react';
import { createRealtimeClient, RealtimeTransport } from '../lib/realtime';
import { ArrowUp, Cable, Check, Eye, Gamepad2, Hand, Link2, LogOut, Maximize, Music, Pause, Play, Radio, RefreshCw, RotateCcw, Smartphone, Sparkles, Unplug, Wifi, WifiOff, X, Zap, type LucideIcon } from 'lucide-react';
import { Button, Logo } from '../components/ui';
import { useToast } from '../components/ui';
import { LandscapeGate } from '../components/LandscapeGate';

interface ControllerQuizState {
  source: 'mission' | 'event';
  title: string;
  question: string;
  options: string[];
  selected: number | null;
  secondsLeft?: number;
}

type ConnectionState = 'idle' | 'connecting' | 'waiting' | 'connected' | 'error';

function Joystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const move = useCallback(
    (clientX: number, clientY: number) => {
      if (!base.current) return;
      const rect = base.current.getBoundingClientRect();
      const radius = rect.width * 0.32;
      let dx = clientX - (rect.left + rect.width / 2);
      let dy = clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(dx, dy);
      if (distance > radius) {
        dx = (dx / distance) * radius;
        dy = (dy / distance) * radius;
      }
      setKnob({ x: dx, y: dy });
      onChange(dx / radius, -dy / radius);
    },
    [onChange],
  );

  function release() {
    pointer.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        ref={base}
        className={`controller-surface joystick-base relative h-52 w-52 rounded-full border-[5px] shadow-2xl transition-colors sm:h-60 sm:w-60 ${active ? 'border-lime bg-white/15' : 'border-white/20 bg-black/15'}`}
        onPointerDown={(event) => {
          event.preventDefault();
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          setActive(true);
          move(event.clientX, event.clientY);
        }}
        onPointerMove={(event) => {
          if (pointer.current !== event.pointerId) return;
          event.preventDefault();
          move(event.clientX, event.clientY);
        }}
        onPointerUp={(event) => {
          if (pointer.current === event.pointerId) release();
        }}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        role="application"
        aria-label="Joystick gerakan virtual"
      >
        <div className="pointer-events-none absolute inset-[17%] rounded-full border border-dashed border-white/15" />
        <div className="pointer-events-none absolute left-1/2 top-2 h-2 w-2 -translate-x-1/2 rounded-full bg-white/25" />
        <div className="pointer-events-none absolute bottom-2 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-white/25" />
        <div
          className={`joystick-knob pointer-events-none absolute left-1/2 top-1/2 grid h-24 w-24 place-items-center rounded-full border-4 shadow-xl ${active ? 'border-white bg-lime text-teal-dark' : 'border-white/60 bg-white text-teal'}`}
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        >
          <Gamepad2 size={35} />
        </div>
      </div>
      <div className="joystick-caption text-center">
        <p className="font-display text-xl text-white">Gerak</p>
        <p className="font-mono text-[8px] uppercase tracking-[.25em] text-white/40">Joystick analog</p>
      </div>
    </div>
  );
}

function ActionButton({
  label,
  icon: Icon,
  color,
  onPress,
  onRelease,
  size = 'normal',
}: {
  label: string;
  icon: LucideIcon;
  color: string;
  onPress: () => void;
  onRelease?: () => void;
  size?: 'normal' | 'large';
}) {
  const [pressed, setPressed] = useState(false);
  const release = () => {
    if (!pressed) return;
    setPressed(false);
    onRelease?.();
  };
  return (
    <button
      className={`controller-surface ${size === 'large' ? 'action-button-large' : 'action-button-normal'} grid place-items-center rounded-full border-4 border-white/35 text-white shadow-xl transition-transform ${size === 'large' ? 'h-24 w-24' : 'h-[4.6rem] w-[4.6rem]'} ${pressed ? 'scale-90 brightness-110' : ''}`}
      style={{ background: color, boxShadow: pressed ? 'inset 0 5px 15px rgba(0,0,0,.25)' : `0 7px 0 ${color}99, 0 12px 25px rgba(0,0,0,.25)` }}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setPressed(true);
        onPress();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(event) => event.preventDefault()}
      aria-label={label}
    >
      <Icon size={size === 'large' ? 34 : 26} strokeWidth={2.4} />
      <span className="sr-only">{label}</span>
    </button>
  );
}

export default function Controller() {
  const initial = new URLSearchParams(window.location.search);
  const viaUsbAndroid = ['127.0.0.1', 'localhost', '::1'].includes(window.location.hostname) || initial.get('via') === 'usb-android';
  const viaUsbIphone = initial.get('via') === 'usb-iphone';
  const viaUsb = viaUsbAndroid || viaUsbIphone;
  const [sessionId, setSessionId] = useState(initial.get('session') || '');
  const [token, setToken] = useState(initial.get('token') || '');
  const [manualLink, setManualLink] = useState('');
  const [connection, setConnection] = useState<ConnectionState>('idle');
  const [connectionDetail, setConnectionDetail] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [desktopConnected, setDesktopConnected] = useState(false);
  const [runHeld, setRunHeld] = useState(false);
  const [lastUiTap, setLastUiTap] = useState<string | null>(null);
  const [desktopQuiz, setDesktopQuiz] = useState<ControllerQuizState | null>(null);
  const [desktopCameraMode, setDesktopCameraMode] = useState<'tpp' | 'fpp'>('tpp');
  const socketRef = useRef<RealtimeTransport | null>(null);
  const inputRef = useRef({ x: 0, y: 0, jump: false, run: false, interact: false });
  const sequence = useRef(0);
  const joined = useRef(false);
  const { notify } = useToast();

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const sendInput = useCallback(() => {
    if (!socketRef.current?.connected || !joined.current) return;
    sequence.current += 1;
    socketRef.current.volatile.emit('controller:input', { ...inputRef.current, sequence: sequence.current });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(sendInput, 33);
    return () => window.clearInterval(timer);
  }, [sendInput]);

  const connect = useCallback(() => {
    if (!sessionId || !token) return;
    socketRef.current?.disconnect();
    joined.current = false;
    setConnection('connecting');

    const socket = createRealtimeClient();
    socketRef.current = socket;
    setConnectionDetail('Menghubungi server NEXORA…');

    const join = () => {
      let acknowledged = false;
      setConnectionDetail('Server terhubung. Memvalidasi sesi…');
      socket.emit('session:join', { sessionId, token, role: 'controller' }, (response: any) => {
        acknowledged = true;
        if (!response?.ok) {
          joined.current = false;
          setConnection('error');
          setConnectionDetail(response?.error || 'Sesi ditolak oleh server.');
          notify(response?.error || 'Tidak dapat bergabung ke sesi ini.', 'error');
          return;
        }
        joined.current = true;
        setPlayerName(response.playerName || 'Penjelajah');
        setDesktopConnected(Boolean(response.desktopConnected));
        setConnection('connected');
        setConnectionDetail(response.desktopConnected ? 'Desktop dan ponsel berada di sesi yang sama.' : 'Ponsel terhubung ke server, tetapi desktop belum bergabung.');
      });
      window.setTimeout(() => {
        if (!acknowledged && socket.connected && socketRef.current === socket) {
          setConnection('error');
          setConnectionDetail('Server terhubung, tetapi sesi tidak merespons. Buka ulang pairing di laptop lalu pindai QR baru.');
        }
      }, 10000);
    };

    socket.on('connect', join);
    socket.on('disconnect', (reason) => {
      joined.current = false;
      setConnection('connecting');
      setConnectionDetail(`Koneksi terputus (${reason}). Mencoba menghubungkan ulang…`);
    });
    socket.on('connect_error', (error) => {
      setConnection('error');
      setConnectionDetail(`Server tidak dapat dihubungi: ${error.message}. ${viaUsbAndroid ? 'Periksa kabel, Debugging USB, dan adb reverse.' : viaUsbIphone ? 'Periksa kabel, Personal Hotspot, dan alamat USB laptop.' : 'Periksa alamat QR dan jaringan.'}`);
    });
    socket.on('session:status', (status) => {
      setDesktopConnected(Boolean(status.desktopConnected));
      if (status.status === 'ended') {
        joined.current = false;
        setConnection('error');
        setConnectionDetail('Sesi telah diakhiri oleh desktop. Buka pairing di laptop dan pindai QR baru.');
        notify('Permainan desktop telah mengakhiri sesi ini.', 'info');
      } else if (status.desktopConnected) {
        setConnectionDetail('Desktop dan ponsel berada di sesi yang sama.');
      } else {
        setConnectionDetail('Ponsel terhubung ke server, tetapi desktop belum bergabung.');
      }
    });
    socket.on('session:replaced', ({ message }) => {
      joined.current = false;
      setConnection('error');
      setConnectionDetail(message);
      notify(message, 'error');
      socket.disconnect();
    });
    socket.on('desktop:state', (state: { quiz?: ControllerQuizState | null; cameraMode?: 'tpp' | 'fpp' }) => {
      if (!state) return;
      if ('quiz' in state) setDesktopQuiz(state.quiz || null);
      if (state.cameraMode === 'tpp' || state.cameraMode === 'fpp') setDesktopCameraMode(state.cameraMode);
    });
  }, [sessionId, token, notify]);

  useEffect(() => {
    if (sessionId && token) connect();
    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [sessionId, token]);

  function setMovement(x: number, y: number) {
    inputRef.current.x = Math.abs(x) < 0.08 ? 0 : x;
    inputRef.current.y = Math.abs(y) < 0.08 ? 0 : y;
    sendInput();
  }

  function pulse(button: 'jump' | 'interact') {
    inputRef.current[button] = true;
    sendInput();
    window.setTimeout(() => {
      inputRef.current[button] = false;
      sendInput();
    }, 130);
  }

  function setRun(pressed: boolean) {
    inputRef.current.run = pressed;
    setRunHeld(pressed);
    sendInput();
  }

  function sendUiAction(
    action: 'ok' | 'cancel' | 'exit' | 'answer' | 'camera' | 'emote',
    extra?: { index?: number; emote?: string },
  ) {
    const key = action === 'answer' ? `answer-${extra?.index}` : action === 'emote' ? `emote-${extra?.emote}` : action;
    setLastUiTap(key);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(14);
    }
    window.setTimeout(() => setLastUiTap((current) => (current === key ? null : current)), 180);
    if (!socketRef.current?.connected || !joined.current) return;
    socketRef.current.emit('controller:ui', { action, ...extra });
  }

  function parseManualLink() {
    try {
      const url = new URL(manualLink);
      const session = url.searchParams.get('session');
      const accessToken = url.searchParams.get('token');
      if (!session || !accessToken) throw new Error('missing');
      const params = new URLSearchParams({ session, token: accessToken });
      const via = url.searchParams.get('via');
      if (via) params.set('via', via);
      window.history.replaceState({}, '', `/controller?${params.toString()}`);
      setSessionId(session);
      setToken(accessToken);
      notify('Tautan kontroler diterima. Menghubungkan…', 'success');
    } catch {
      notify('Tempel tautan kontroler lengkap yang tertera di laptop.', 'error');
    }
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      notify('Layar penuh tidak tersedia di peramban ini.', 'info');
    }
  }

  if (!sessionId || !token) {
    return (
      <div className="island-grid min-h-screen px-5 py-6">
        <header className="mx-auto flex max-w-lg items-center justify-between"><Logo /><span className="rounded-full bg-teal-mist px-3 py-1.5 font-mono text-[9px] uppercase tracking-wider text-teal">Kontroler</span></header>
        <main className="mx-auto mt-10 max-w-lg">
          <div className="paper rounded-[2rem] p-7 text-center">
            <span className="mx-auto grid h-20 w-20 place-items-center rounded-[1.7rem] bg-teal text-lime shadow-button"><Smartphone size={38} /></span>
            <h1 className="font-display mt-6 text-4xl text-teal-dark">Hubungkan dengan pulaumu</h1>
            <p className="mt-3 text-sm leading-6 text-teal-dark/55">Buka NEXORA di laptop, masuk ke pulau, lalu pilih Wi-Fi/QR atau Kabel USB pada dialog pairing.</p>
            <div className="my-7 space-y-3 text-left">
              {['Pilih Wi-Fi/QR atau Kabel USB di laptop', 'Untuk USB: Debugging USB di Android atau Personal Hotspot di iPhone', 'Pindai kode QR dan mulai menjelajah'].map((step, index) => (
                <div key={step} className="flex items-center gap-3 rounded-2xl bg-[#F4F8F7] p-3">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-teal font-mono text-xs text-white">{index + 1}</span>
                  <span className="text-xs font-bold text-teal-dark">{step}</span>
                </div>
              ))}
            </div>
            <label className="block text-left text-xs font-bold text-teal-dark">Atau tempel tautan kontroler lengkap
              <input value={manualLink} onChange={(event) => setManualLink(event.target.value)} placeholder="http://192.168…/controller?session=…" className="mt-2 w-full rounded-xl border border-teal/15 bg-white px-4 py-3 font-mono text-[10px] font-normal outline-none focus:border-teal" />
            </label>
            <Button className="mt-4 w-full" onClick={parseManualLink}><Link2 size={17} /> Hubungkan dengan tautan</Button>
          </div>
        </main>
      </div>
    );
  }

  const statusConfig = connection === 'connected' && !desktopConnected
    ? { label: 'Desktop luring', color: 'bg-[#FFF1C9] text-[#735313]' }
    : {
        idle: { label: 'Tidak terhubung', color: 'bg-white/15 text-white' },
        connecting: { label: 'Menghubungkan…', color: 'bg-[#FFF1C9] text-[#735313]' },
        waiting: { label: 'Menunggu permainan', color: 'bg-[#FFF1C9] text-[#735313]' },
        connected: { label: 'Terhubung', color: 'bg-lime text-teal-dark' },
        error: { label: 'Masalah koneksi', color: 'bg-red-100 text-red-700' },
      }[connection];

  return (
    <div className="controller-surface safe-top safe-bottom relative flex min-h-screen flex-col overflow-hidden bg-teal-dark text-white">
      <LandscapeGate />
      <div className="pointer-events-none absolute inset-0 opacity-20 topo-lines" />
      <div className="pointer-events-none absolute -left-24 top-20 h-72 w-72 rounded-full bg-teal-bright/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-lime/10 blur-3xl" />

      <header className="controller-header relative z-10 flex items-center justify-between px-5 py-3">
        <Logo light compact={false} />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              sendUiAction('camera');
            }}
            className={`flex h-10 items-center gap-1.5 rounded-xl px-3 font-mono text-[10px] font-bold uppercase tracking-wider transition ${desktopCameraMode === 'fpp' ? 'bg-lime text-teal-dark' : 'bg-white/10 text-white/85'}`}
            aria-label="Ganti kamera FPP atau TPP"
          >
            <Eye size={15} /> {desktopCameraMode.toUpperCase()}
          </button>
          <button onClick={toggleFullscreen} className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white/75" aria-label="Layar penuh"><Maximize size={18} /></button>
          <button onClick={connect} className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white/75" aria-label="Hubungkan ulang"><RotateCcw size={18} /></button>
        </div>
      </header>

      <div className="controller-status relative z-10 mx-5 flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <span className={`grid h-10 w-10 place-items-center rounded-xl ${connection === 'connected' ? 'bg-lime text-teal-dark' : 'bg-white/10 text-white'}`}>
            {viaUsb ? <Cable size={20} /> : connection === 'connected' ? <Wifi size={20} /> : connection === 'error' ? <WifiOff size={20} /> : <Radio size={20} className="animate-pulse" />}
          </span>
          <div>
            <p className="font-display text-lg leading-none">{playerName || 'Kontroler NEXORA'}</p>
            <p className="mt-1 font-mono text-[8px] uppercase tracking-widest text-white/40">{viaUsb ? 'USB' : 'Wi-Fi'} · Session {sessionId.slice(0, 8)}</p>
          </div>
        </div>
        <div className="text-right">
          <span className={`inline-flex rounded-full px-3 py-1.5 font-mono text-[8px] font-semibold uppercase tracking-wider ${statusConfig.color}`}>{statusConfig.label}</span>
          <p className="mt-1.5 font-mono text-[7px] uppercase tracking-wider text-white/35">Desktop {desktopConnected ? 'daring' : 'luring'}</p>
        </div>
      </div>

      {connection === 'error' && (
        <div className="relative z-10 mx-5 mt-3 flex items-start gap-3 rounded-2xl bg-red-500/20 px-4 py-3 text-xs text-red-100">
          <Unplug size={17} className="mt-0.5 shrink-0" />
          <span>{connectionDetail || 'Pastikan permainan di laptop terbuka dan kedua perangkat memakai Wi-Fi yang sama.'}</span>
          <button onClick={connect} className="ml-auto shrink-0 rounded-lg bg-white/15 px-3 py-1.5 font-bold">Coba lagi</button>
        </div>
      )}
      {connection === 'connected' && !desktopConnected && (
        <div className="relative z-10 mx-5 mt-3 flex items-start gap-3 rounded-2xl bg-amber-300/20 px-4 py-3 text-xs text-amber-100">
          <Radio size={17} className="mt-0.5 shrink-0" />
          <span>HP sudah terhubung ke server, tetapi desktop belum masuk. Buka tab <strong>/play</strong> di laptop, tunggu status Desktop daring, lalu tekan coba lagi.</span>
          <button onClick={connect} className="ml-auto shrink-0 rounded-lg bg-white/15 px-3 py-1.5 font-bold">Coba lagi</button>
        </div>
      )}

      <main className="controller-main relative z-10 flex flex-1 items-center justify-around gap-3 px-4 py-3 sm:px-10">
        <Joystick onChange={setMovement} />

        <div className="controller-center-panel flex w-[min(42vw,20rem)] flex-col gap-2 rounded-2xl border border-white/15 bg-black/20 p-2.5 backdrop-blur-md">
          {desktopQuiz ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-[8px] font-bold uppercase tracking-wider text-lime">
                  {desktopQuiz.title}
                </span>
                {typeof desktopQuiz.secondsLeft === 'number' && (
                  <span className="shrink-0 rounded-lg bg-lime/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-lime">
                    {desktopQuiz.secondsLeft}d
                  </span>
                )}
              </div>
              <p className="line-clamp-2 text-[11px] font-bold leading-snug text-white">
                {desktopQuiz.question}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {desktopQuiz.options.slice(0, 4).map((opt, idx) => {
                  const letter = ['A', 'B', 'C', 'D'][idx];
                  const selected = desktopQuiz.selected === idx;
                  return (
                    <button
                      key={letter}
                      type="button"
                      onPointerDown={(event) => {
                        event.preventDefault();
                        sendUiAction('answer', { index: idx });
                      }}
                      onContextMenu={(event) => event.preventDefault()}
                      className={`controller-surface flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-[10px] font-bold transition-transform ${
                        selected
                          ? 'border-lime bg-lime text-teal-dark shadow-md'
                          : 'border-white/20 bg-white/10 text-white'
                      } ${lastUiTap === `answer-${idx}` ? 'scale-95' : ''}`}
                    >
                      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded font-mono text-[9px] font-extrabold ${selected ? 'bg-teal-dark text-lime' : 'bg-white/20 text-white'}`}>
                        {letter}
                      </span>
                      <span className="truncate">{opt}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                <button
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    sendUiAction('ok');
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  className={`controller-surface flex items-center justify-center gap-1 rounded-xl bg-lime py-1.5 text-[11px] font-extrabold text-teal-dark ${lastUiTap === 'ok' ? 'scale-95' : ''}`}
                >
                  <Check size={13} strokeWidth={2.8} /> OKE / Lanjut
                </button>
                <button
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    sendUiAction('cancel');
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  className={`controller-surface flex items-center justify-center gap-1 rounded-xl border border-white/20 bg-white/10 py-1.5 text-[11px] font-bold text-white ${lastUiTap === 'cancel' ? 'scale-95' : ''}`}
                >
                  <X size={13} /> Tutup
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[7px] uppercase tracking-[.2em] text-white/45">Menu & Jawab Cepat</span>
                <span className="font-mono text-[7px] uppercase tracking-wider text-lime/80">Live Sync</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    sendUiAction('ok');
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  className={`controller-surface flex items-center justify-center gap-1 rounded-xl border border-white/30 bg-lime py-2 text-[11px] font-extrabold text-teal-dark shadow ${lastUiTap === 'ok' ? 'scale-90 brightness-110' : ''}`}
                  aria-label="OKE / Konfirmasi di layar"
                >
                  <Check size={13} strokeWidth={2.8} /> OKE
                </button>
                <button
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    sendUiAction('cancel');
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  className={`controller-surface flex items-center justify-center gap-1 rounded-xl border border-white/25 bg-white/15 py-2 text-[11px] font-bold text-white shadow ${lastUiTap === 'cancel' ? 'scale-90 bg-white/25' : ''}`}
                  aria-label="Batal di layar"
                >
                  <X size={13} strokeWidth={2.6} /> Batal
                </button>
                <button
                  type="button"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    sendUiAction('exit');
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  className={`controller-surface flex items-center justify-center gap-1 rounded-xl border border-red-300/40 bg-red-500/35 py-2 text-[11px] font-bold text-red-100 shadow ${lastUiTap === 'exit' ? 'scale-90 bg-red-500/55' : ''}`}
                  aria-label="Exit / Tutup dialog di layar"
                >
                  <LogOut size={12} strokeWidth={2.5} /> Exit
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(['A', 'B', 'C', 'D'] as const).map((letter, idx) => (
                  <button
                    key={letter}
                    type="button"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      sendUiAction('answer', { index: idx });
                    }}
                    onContextMenu={(event) => event.preventDefault()}
                    className={`controller-surface rounded-xl border border-white/20 bg-white/10 py-1.5 font-mono text-xs font-extrabold text-white transition ${lastUiTap === `answer-${idx}` ? 'scale-90 border-lime bg-lime text-teal-dark' : ''}`}
                    aria-label={`Pilih jawaban ${letter}`}
                  >
                    {letter}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {([
                  { id: 'wave', label: 'Hai', Icon: Hand },
                  { id: 'dance', label: 'Joget', Icon: Music },
                  { id: 'spin', label: 'Putar', Icon: RefreshCw },
                  { id: 'cheer', label: 'Sorak', Icon: Sparkles },
                ] as const).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      sendUiAction('emote', { emote: id });
                    }}
                    onContextMenu={(event) => event.preventDefault()}
                    className={`controller-surface flex flex-col items-center justify-center gap-0.5 rounded-xl border border-white/10 bg-white/5 py-1.5 text-[9px] font-semibold text-white/80 ${lastUiTap === `emote-${id}` ? 'scale-90 bg-white/25 text-lime' : ''}`}
                    aria-label={`Emote ${label}`}
                  >
                    <Icon size={12} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="action-group flex flex-col items-center gap-5">
          <div className="flex items-end gap-4">
            <div className="flex flex-col items-center gap-2">
              <ActionButton label="Interaksi" icon={Hand} color="#8A6BBE" onPress={() => pulse('interact')} />
              <span className="action-label font-mono text-[8px] uppercase tracking-widest text-white/50">Interaksi</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <ActionButton label="Lompat" icon={ArrowUp} color="#00A7C4" size="large" onPress={() => pulse('jump')} />
              <span className="action-label font-mono text-[8px] uppercase tracking-widest text-white/50">Lompat</span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <ActionButton label="Run" icon={runHeld ? Pause : Zap} color={runHeld ? '#426905' : '#B67B2C'} onPress={() => setRun(true)} onRelease={() => setRun(false)} />
            <span className="action-label font-mono text-[8px] uppercase tracking-widest text-white/50">{runHeld ? 'Berlari · lepas untuk jalan' : 'Tahan untuk berlari'}</span>
          </div>
        </div>
      </main>

      <footer className="controller-footer relative z-10 flex items-center justify-between px-6 pb-3 font-mono text-[8px] uppercase tracking-[.18em] text-white/30">
        <span className="flex items-center gap-2">{viaUsb ? <Cable size={12} /> : <Gamepad2 size={12} />} {viaUsb ? `USB · ${window.location.host}` : window.location.host}</span>
        <span className="flex items-center gap-1"><Play size={9} /> Masukan langsung · 30 Hz</span>
      </footer>
    </div>
  );
}