import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Award,
  Backpack,
  BookOpen,
  Cable,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Copy,
  Eye,
  Gamepad2,
  Hand,
  Keyboard,
  Loader2,
  Map,
  Music,
  QrCode,
  Radio,
  RefreshCw,
  Smartphone,
  Smile,
  Sparkles,
  Terminal,
  Trophy,
  Usb,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Badge, Button, Logo, Modal, Panel } from '../components/ui';
import { useToast } from '../components/ui';
import { useGame } from '../context/GameContext';
import { api, Mission, UsbControllerResult, UsbDevice } from '../lib/api';
import { CameraControl, CameraMode, ControllerInput, emptyInput, GameScene, getDefaultCameraYaw } from '../game/GameScene';
import { EmoteId } from '../game/CharacterModel';
import { getRegionInteractables } from '../game/Island';
import { MissionDialog } from '../components/MissionDialog';
import { InventoryModal } from '../components/InventoryModal';
import { GameErrorBoundary } from '../components/GameErrorBoundary';
import { RegionDiscoveryModal } from '../components/RegionDiscoveryModal';
import { getRegionContent } from '../game/regions';
import { ProfileMenu } from '../components/ProfileMenu';

type PairingMode = 'wifi' | 'usb';
type UsbPlatform = 'android' | 'iphone';
type UsbStatus = 'idle' | 'checking' | 'ready' | 'error';
type UsbNetworkCandidate = { name: string; address: string; reason?: string };

const missionHints: Record<string, string> = {
  'data-explorer': 'Kunjungi Pusat Informasi',
  'input-process-output': 'Temukan Masukan, Proses & Keluaran',
  'cyber-guardian': 'Masuk ke Zona Siber',
};

const REGION_SPAWNS: Record<string, [number, number]> = {
  caldera: [-11, -7],
  candy: [11, -6],
  violet: [-11, 1],
  palm: [9, 11],
  mossy: [-12.5, 8.2],
  sunstone: [0, -12],
  savannah: [-9, 11],
  ruby: [7, 12],
};

const ZOOM_PRESETS: Record<2 | 4 | 8, { distance: number; tppFov: number; fppFov: number }> = {
  2: { distance: 9.8, tppFov: 50, fppFov: 52 },
  4: { distance: 6.6, tppFov: 42, fppFov: 34 },
  8: { distance: 4.2, tppFov: 32, fppFov: 22 },
};

const EMOTES: { id: EmoteId; label: string; icon: typeof Hand }[] = [
  { id: 'wave', label: 'Melambai', icon: Hand },
  { id: 'dance', label: 'Joget Pulau', icon: Music },
  { id: 'spin', label: 'Putar Ceria', icon: RefreshCw },
  { id: 'cheer', label: 'Sorak', icon: Sparkles },
  { id: 'sit', label: 'Santai', icon: Smile },
];

export default function GameWorld() {
  const { player, session, ensureSession, renewSession, setPlayer } = useGame();
  const location = useLocation();
  const navigate = useNavigate();
  const { notify } = useToast();
  const regionId = useMemo(() => {
    const fromState = typeof location.state?.regionId === 'string' ? location.state.regionId : '';
    const fromQuery = new URLSearchParams(location.search).get('region') || '';
    const fromStorage = sessionStorage.getItem('nexora_active_region') || '';
    return fromState || fromQuery || fromStorage || 'caldera';
  }, [location.search, location.state?.regionId]);

  useEffect(() => {
    sessionStorage.setItem('nexora_active_region', regionId);
  }, [regionId]);

  const spawn = useMemo(
    () => (location.state?.spawn || REGION_SPAWNS[regionId] || [0, 13]) as [number, number],
    [location.state?.spawn, regionId],
  );
  const regionContent = getRegionContent(regionId);
  const regionInteractables = useMemo(() => getRegionInteractables(regionId), [regionId]);
  const region = typeof location.state?.region === 'string' ? location.state.region : regionContent.name;
  const inputRef = useRef<ControllerInput>({ ...emptyInput });
  const cameraRef = useRef<CameraControl>({ yaw: getDefaultCameraYaw(spawn), pitch: 0.34, distance: 9.8, mode: 'tpp', fov: 50 });
  const emoteRef = useRef<{ name: EmoteId | null; startedAt: number }>({ name: null, startedAt: 0 });
  const inputEnabled = useRef(true);
  const dragging = useRef(false);
  const lastPointer = useRef({ x: 0, y: 0 });
  const socketRef = useRef<Socket | null>(null);
  const remoteUiHandlerRef = useRef<(action: 'ok' | 'cancel' | 'exit') => void>(() => {});
  const sessionRetry = useRef(false);
  const nearestRef = useRef<string | null>(null);
  const announcedRegion = useRef('');
  const [nearest, setNearest] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('tpp');
  const [zoomLevel, setZoomLevel] = useState<2 | 4 | 8 | null>(2);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [activeEmote, setActiveEmote] = useState<EmoteId | null>(null);
  const [controllerConnected, setControllerConnected] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [pairingOpen, setPairingOpen] = useState(false);
  const [pairingMode, setPairingMode] = useState<PairingMode>('wifi');
  const [usbPlatform, setUsbPlatform] = useState<UsbPlatform>('android');
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [activeStation, setActiveStation] = useState<'input' | 'process' | 'output' | null>(null);
  const [atMissionLocation, setAtMissionLocation] = useState(false);
  const [controllerUrl, setControllerUrl] = useState(session?.controllerUrl || '');
  const [customControllerBase, setCustomControllerBase] = useState(() => localStorage.getItem('nexora_controller_base') || '');
  const [controllerBaseDraft, setControllerBaseDraft] = useState(() => localStorage.getItem('nexora_controller_base') || '');
  const [networkAddresses, setNetworkAddresses] = useState<{ name: string; address: string }[]>([]);
  const [networkPublicBaseUrl, setNetworkPublicBaseUrl] = useState('');
  const [usbNetworkCandidates, setUsbNetworkCandidates] = useState<UsbNetworkCandidate[]>([]);
  const [iphoneUsbBase, setIphoneUsbBase] = useState('');
  const [iphoneDetecting, setIphoneDetecting] = useState(false);
  const [iphoneMessage, setIphoneMessage] = useState('');
  const [usbStatus, setUsbStatus] = useState<UsbStatus>('idle');
  const [usbMessage, setUsbMessage] = useState('');
  const [usbDetail, setUsbDetail] = useState('');
  const [usbDevices, setUsbDevices] = useState<UsbDevice[]>([]);
  const [usbPort, setUsbPort] = useState(() => Number(window.location.port) || (window.location.protocol === 'https:' ? 443 : 80));
  const [usbControllerUrl, setUsbControllerUrl] = useState('');
  const [usbCommand, setUsbCommand] = useState('');
  const [ipoFound, setIpoFound] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(`nexora_ipo_${player!.id}`) || '[]'));
    } catch {
      return new Set();
    }
  });

  const modalOpen = pairingOpen || inventoryOpen || journalOpen || discoveryOpen || Boolean(activeMission);
  inputEnabled.current = !modalOpen;

  const loadMissions = useCallback(async () => {
    if (!player) return;
    const { missions: loaded } = await api.getPlayerMissions(player.id);
    setMissions(loaded);
  }, [player]);

  useEffect(() => {
    loadMissions().catch(() => notify('Progres misi tidak dapat dimuat.', 'error'));
  }, [loadMissions]);

  useEffect(() => {
    if (announcedRegion.current === regionId) return;
    announcedRegion.current = regionId;
    notify(`Selamat datang di ${regionContent.name}. Temukan ${regionContent.discoveryName} untuk membuka wawasan lokasi.`, 'info');
  }, [regionId, regionContent.name, regionContent.discoveryName, notify]);

  useEffect(() => {
    if (!session) {
      ensureSession().catch((error) => notify(error.message, 'error'));
    }
  }, [session, ensureSession]);

  const buildControllerUrl = useCallback((baseUrl: string) => {
    if (!session) return '';
    return `${baseUrl.trim().replace(/\/$/, '')}/controller?session=${encodeURIComponent(session.id)}&token=${encodeURIComponent(session.token)}`;
  }, [session]);

  useEffect(() => {
    if (!session) return;

    // When NEXORA is opened through a LAN address or an Arena preview, that
    // browser origin is already reachable by the phone. Only fall back to the
    // server-detected LAN address when the desktop uses localhost.
    const hostname = window.location.hostname;
    const browserOriginIsShareable = !['localhost', '127.0.0.1', '0.0.0.0'].includes(hostname);
    if (customControllerBase) {
      setControllerUrl(buildControllerUrl(customControllerBase));
    } else if (browserOriginIsShareable) {
      setControllerUrl(buildControllerUrl(window.location.origin));
    }

    api
      .getNetwork()
      .then(({ publicBaseUrl, addresses, usbNetworkCandidates: detectedUsbNetworks, usbPort: detectedUsbPort }) => {
        setNetworkAddresses(addresses || []);
        setNetworkPublicBaseUrl(publicBaseUrl || '');
        setUsbNetworkCandidates(detectedUsbNetworks || []);
        if (detectedUsbPort) setUsbPort(detectedUsbPort);
        if (!customControllerBase && !browserOriginIsShareable) {
          setControllerUrl(buildControllerUrl(publicBaseUrl));
        }
      })
      .catch(() => {
        if (!customControllerBase && !browserOriginIsShareable) setControllerUrl(session.controllerUrl);
      });
  }, [session, customControllerBase, buildControllerUrl]);

  function applyControllerBase(value: string) {
    const base = value.trim().replace(/\/$/, '');
    if (!/^https?:\/\//i.test(base)) {
      notify('Alamat harus diawali http:// atau https://.', 'error');
      return;
    }
    localStorage.setItem('nexora_controller_base', base);
    setCustomControllerBase(base);
    setControllerBaseDraft(base);
    if (session) setControllerUrl(buildControllerUrl(base));
    notify('Alamat kontroler diperbarui. Pindai ulang kode QR.', 'success');
  }

  function resetControllerBase() {
    localStorage.removeItem('nexora_controller_base');
    setCustomControllerBase('');
    setControllerBaseDraft('');
    notify('Alamat otomatis dipulihkan. Pindai ulang kode QR.', 'info');
  }

  const usbBase = `http://127.0.0.1:${usbPort}`;
  const usbPairingUrl = usbControllerUrl || buildControllerUrl(usbBase);
  const usbManualCommand = usbCommand || `adb reverse tcp:${usbPort} tcp:${usbPort}`;
  const iphoneControllerUrl = iphoneUsbBase ? `${buildControllerUrl(iphoneUsbBase)}&via=usb-iphone` : '';
  const usbReady = usbPlatform === 'android' ? usbStatus === 'ready' : Boolean(iphoneControllerUrl);

  useEffect(() => {
    setUsbStatus('idle');
    setUsbMessage('');
    setUsbDetail('');
    setUsbDevices([]);
    setUsbControllerUrl('');
    setUsbCommand('');
    setIphoneUsbBase('');
    setIphoneMessage('');
  }, [session?.id, session?.token]);

  function selectIphoneAddress(address: string) {
    const base = `http://${address}:${usbPort}`;
    setIphoneUsbBase(base);
    setIphoneMessage(`Alamat USB dipilih: ${address}. Pindai QR dengan aplikasi Kamera iPhone.`);
  }

  async function detectIphoneUsb() {
    setIphoneDetecting(true);
    setIphoneMessage('Mencari jaringan iPhone melalui USB…');
    try {
      const network = await api.getNetwork();
      setNetworkAddresses(network.addresses || []);
      setUsbNetworkCandidates(network.usbNetworkCandidates || []);
      if (network.usbPort) setUsbPort(network.usbPort);
      const candidates = network.usbNetworkCandidates || [];
      if (candidates.length) {
        const base = `http://${candidates[0].address}:${network.usbPort}`;
        setIphoneUsbBase(base);
        setIphoneMessage(`Jaringan USB ditemukan: ${candidates[0].address}. Pindai QR dengan Kamera iPhone.`);
      } else {
        setIphoneUsbBase('');
        setIphoneMessage('Jaringan USB belum ditemukan. Aktifkan Personal Hotspot, sambungkan kabel, lalu deteksi ulang.');
      }
    } catch {
      setIphoneMessage('Jaringan laptop tidak dapat diperiksa. Pastikan server NEXORA berjalan di laptop.');
    } finally {
      setIphoneDetecting(false);
    }
  }

  async function activateUsb(serial = '') {
    if (!session) return;
    setUsbStatus('checking');
    setUsbMessage('Mencari HP Android dan menyiapkan terowongan USB…');
    setUsbDetail('');
    setUsbDevices([]);

    try {
      const result = await api.enableUsbController(session.id, session.token, serial);
      setUsbPort(result.port);
      setUsbControllerUrl(result.controllerUrl);
      setUsbCommand(result.command);
      setUsbStatus('ready');
      const readyMessage = result.message || `USB siap${result.device ? ` · ${result.device}` : ''}.`;
      setUsbMessage(result.opened ? `${readyMessage} Kontroler sedang dibuka di HP; jika tidak muncul, pindai QR di bawah.` : `${readyMessage} Pindai QR di bawah.`);
      notify('Koneksi USB siap. Pindai QR baru menggunakan HP.', 'success');
    } catch (error) {
      const apiError = error as Error & { data?: UsbControllerResult };
      const result = apiError.data;
      if (result?.port) setUsbPort(result.port);
      if (result?.controllerUrl) setUsbControllerUrl(result.controllerUrl);
      if (result?.command) setUsbCommand(result.command);
      setUsbDevices(result?.devices || []);
      setUsbStatus('error');
      setUsbMessage(result?.error || apiError.message || 'Koneksi USB belum dapat disiapkan.');
      setUsbDetail(result?.detail || '');
    }
  }

  useEffect(() => {
    if (!session || !player) return;
    const socket = io(window.location.origin, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 700,
    });
    socketRef.current = socket;

    const join = () => {
      socket.emit(
        'session:join',
        { sessionId: session.id, token: session.token, role: 'desktop' },
        (response: any) => {
          if (!response?.ok) {
            notify(response?.error || 'Tidak dapat bergabung ke sesi permainan.', 'error');
            if (!sessionRetry.current) {
              sessionRetry.current = true;
              renewSession()
                .then(() => notify('Sesi permainan baru telah dibuat.', 'info'))
                .catch(() => notify('Sesi permainan tidak dapat diperbarui.', 'error'));
            }
            return;
          }
          sessionRetry.current = false;
          setSocketConnected(true);
          setControllerConnected(Boolean(response.controllerConnected));
        },
      );
    };

    socket.on('connect', join);
    socket.on('disconnect', () => {
      setSocketConnected(false);
      setControllerConnected(false);
      inputRef.current = { ...emptyInput };
    });
    socket.on('session:status', (status) => {
      setControllerConnected(Boolean(status.controllerConnected));
      if (!status.controllerConnected) inputRef.current = { ...emptyInput };
      if (status.status === 'ended') notify('Sesi permainan ini telah berakhir.', 'info');
    });
    socket.on('session:connected', (status) => {
      setControllerConnected(Boolean(status.controllerConnected));
      if (status.controllerConnected) notify('Kontroler ponsel terhubung!', 'success');
    });
    socket.on('controller:input', (input: ControllerInput) => {
      inputRef.current = input;
    });
    socket.on('controller:ui', (payload: { action?: 'ok' | 'cancel' | 'exit' }) => {
      if (payload?.action) remoteUiHandlerRef.current(payload.action);
    });
    socket.on('session:error', ({ message }) => notify(message, 'error'));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [session?.id, player?.id]);

  const openMission = useCallback(
    async (
      mission: Mission,
      station: 'input' | 'process' | 'output' | null = null,
      atLocation = false,
    ) => {
      setActiveMission(mission);
      setActiveStation(station);
      setAtMissionLocation(atLocation);
      if (player && mission.player_status === 'not_started') {
        try {
          await api.startMission(mission.id, player.id, session?.id);
          setMissions((current) => current.map((item) => item.id === mission.id ? { ...item, player_status: 'in_progress' } : item));
        } catch {
          // The completion endpoint remains authoritative if a start log cannot be written.
        }
      }
    },
    [player, session?.id],
  );

  const handleInteract = useCallback(() => {
    if (modalOpen || !nearestRef.current) return;
    if (nearestRef.current === 'discovery') {
      setDiscoveryOpen(true);
      return;
    }
    const target = regionInteractables[nearestRef.current as keyof typeof regionInteractables];
    if (!target) return;
    const mission = missions.find((item) => item.mission_code === target.mission);
    if (!mission) {
      notify('Data misi masih dimuat. Coba lagi sebentar.', 'info');
      return;
    }

    if (target.mission === 'input-process-output') {
      const station = nearestRef.current as 'input' | 'process' | 'output';
      setIpoFound((current) => {
        const next = new Set(current).add(station);
        localStorage.setItem(`nexora_ipo_${player!.id}`, JSON.stringify([...next]));
        return next;
      });
      openMission(mission, station, true);
    } else {
      openMission(mission, null, true);
    }
  }, [missions, modalOpen, notify, openMission, player, regionInteractables]);

  async function completeMission(mission: Mission, score: number, evidence?: string[]) {
    if (!player) return;
    try {
      const result = await api.completeMission(mission.id, {
        playerId: player.id,
        sessionId: session?.id,
        score,
        evidence,
      });
      setPlayer(result.player);
      await loadMissions();
      setActiveMission(null);
      setActiveStation(null);
      notify(
        result.firstCompletion
          ? `Misi selesai! +${result.rewardXp} XP · Skor ${result.score}`
          : `Hasil misi diperbarui · Skor ${Math.max(score, mission.player_score || 0)}`,
        'success',
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Progres misi tidak dapat disimpan.', 'error');
    }
  }

  const applyZoomPreset = useCallback((level: 2 | 4 | 8) => {
    const preset = ZOOM_PRESETS[level];
    cameraRef.current.distance = preset.distance;
    cameraRef.current.fov = cameraRef.current.mode === 'fpp' ? preset.fppFov : preset.tppFov;
    setZoomLevel(level);
  }, []);

  const toggleCameraMode = useCallback(() => {
    setCameraMode((current) => {
      const next: CameraMode = current === 'tpp' ? 'fpp' : 'tpp';
      cameraRef.current.mode = next;
      cameraRef.current.pitch = next === 'fpp' ? 0.04 : 0.34;
      const preset = ZOOM_PRESETS[zoomLevel || 2];
      cameraRef.current.fov = next === 'fpp' ? preset.fppFov : preset.tppFov;
      return next;
    });
  }, [zoomLevel]);

  const closeAllOverlays = useCallback(() => {
    setActiveMission(null);
    setDiscoveryOpen(false);
    setInventoryOpen(false);
    setJournalOpen(false);
    setPairingOpen(false);
    setEmoteMenuOpen(false);
  }, []);

  remoteUiHandlerRef.current = (action: 'ok' | 'cancel' | 'exit') => {
    if (action === 'exit') {
      closeAllOverlays();
      return;
    }

    const dialog = document.querySelector('[role="dialog"]');
    if (action === 'cancel') {
      const cancelBtn = dialog?.querySelector<HTMLButtonElement>('[data-remote-cancel="true"]:not(:disabled)');
      if (cancelBtn) {
        cancelBtn.click();
        return;
      }
      closeAllOverlays();
      return;
    }

    // action === 'ok'
    if (dialog) {
      const okBtn = dialog.querySelector<HTMLButtonElement>('[data-remote-ok="true"]:not(:disabled)');
      if (okBtn) {
        okBtn.click();
        return;
      }
      if (pairingOpen || inventoryOpen || journalOpen) {
        closeAllOverlays();
        return;
      }
      const closeBtn = dialog.querySelector<HTMLButtonElement>('button[aria-label="Tutup dialog"]');
      if (closeBtn) {
        closeBtn.click();
        return;
      }
      return;
    }

    if (emoteMenuOpen) {
      setEmoteMenuOpen(false);
      return;
    }

    handleInteract();
  };

  const triggerEmote = useCallback((id: EmoteId | null) => {
    if (!id || emoteRef.current.name === id) {
      emoteRef.current = { name: null, startedAt: 0 };
      setActiveEmote(null);
      setEmoteMenuOpen(false);
      return;
    }
    if (cameraRef.current.mode === 'fpp') {
      cameraRef.current.mode = 'tpp';
      cameraRef.current.pitch = 0.34;
      setCameraMode('tpp');
    }
    emoteRef.current = { name: id, startedAt: performance.now() / 1000 };
    setActiveEmote(id);
    setEmoteMenuOpen(false);
  }, []);

  const handleEmoteStop = useCallback(() => {
    setActiveEmote(null);
  }, []);

  const toggleEmoteMenu = useCallback(() => {
    setEmoteMenuOpen((value) => !value);
  }, []);

  useEffect(() => {
    const keyHandler = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.code === 'KeyI') setInventoryOpen((value) => !value);
      if (event.code === 'KeyM') setJournalOpen((value) => !value);
      if (event.code === 'KeyQ') setPairingOpen((value) => !value);
      if (event.code === 'KeyB' && !event.repeat) setEmoteMenuOpen((value) => !value);
      if (event.code === 'KeyV' && !event.repeat) toggleCameraMode();
      if (event.code === 'Escape') {
        setActiveMission(null);
        setInventoryOpen(false);
        setJournalOpen(false);
        setPairingOpen(false);
        setEmoteMenuOpen(false);
      }
    };
    window.addEventListener('keydown', keyHandler);
    return () => window.removeEventListener('keydown', keyHandler);
  }, [toggleCameraMode]);

  const handleNearestChange = useCallback((id: string | null) => {
    nearestRef.current = id;
    setNearest((prev) => (prev === id ? prev : id));
  }, []);

  const noopPosition = useCallback(() => {}, []);

  const completedCount = useMemo(() => missions.filter((mission) => mission.player_status === 'completed').length, [missions]);
  const nearestLabel = nearest === 'discovery'
    ? `${regionContent.discoveryName} · E`
    : nearest
      ? regionInteractables[nearest as keyof typeof regionInteractables]?.label
      : null;

  return (
    <div
      className="relative h-screen w-screen select-none overflow-hidden bg-[#B9DDE2]"
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).tagName !== 'CANVAS') return;
        if (event.button !== 0 && event.button !== 2) return;
        dragging.current = true;
        cameraRef.current.manualOrbit = true;
        lastPointer.current = { x: event.clientX, y: event.clientY };
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!dragging.current) return;
        const dx = event.clientX - lastPointer.current.x;
        const dy = event.clientY - lastPointer.current.y;
        lastPointer.current = { x: event.clientX, y: event.clientY };
        cameraRef.current.yaw -= dx * 0.0055;
        const minPitch = cameraRef.current.mode === 'fpp' ? -0.72 : 0.08;
        const maxPitch = cameraRef.current.mode === 'fpp' ? 0.76 : 1.12;
        cameraRef.current.pitch = Math.max(minPitch, Math.min(maxPitch, cameraRef.current.pitch + dy * 0.0038));
      }}
      onPointerUp={() => {
        dragging.current = false;
        cameraRef.current.manualOrbit = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
        cameraRef.current.manualOrbit = false;
      }}
      onWheel={(event) => {
        if (cameraRef.current.mode === 'fpp') return;
        cameraRef.current.distance = Math.max(4.0, Math.min(13.5, cameraRef.current.distance + event.deltaY * 0.005));
        cameraRef.current.fov = 48;
        setZoomLevel(null);
      }}
    >
      <GameErrorBoundary>
        <GameScene
          key={regionId}
          config={player!.character_config}
          spawn={spawn}
          inputRef={inputRef}
          cameraRef={cameraRef}
          inputRefEnabled={inputEnabled}
          emoteRef={emoteRef}
          onEmoteStop={handleEmoteStop}
          onCharacterClick={toggleEmoteMenu}
          onPosition={noopPosition}
          onNearest={handleNearestChange}
          onInteract={handleInteract}
          regionId={regionId}
        />
      </GameErrorBoundary>

      <div className="pointer-events-none absolute inset-0">
        <header className="game-header flex items-start justify-between p-4 sm:p-5">
          <div className="pointer-events-auto flex items-center gap-3">
            <button onClick={() => navigate('/map')} className="grid h-11 w-11 place-items-center rounded-2xl bg-white/95 text-teal shadow-soft transition hover:bg-white" aria-label="Kembali ke peta dunia">
              <ArrowLeft size={20} />
            </button>
            <div className="hidden rounded-2xl bg-white/95 px-4 py-2.5 shadow-soft sm:block">
              <Logo compact />
            </div>
            <div className="rounded-2xl bg-white/95 px-4 py-2.5 shadow-soft">
              <div className="flex items-center gap-2">
                <p className="font-display text-lg leading-none text-teal-dark">{player!.player_name}</p>
                <span title={regionContent.tagline} className="hidden max-w-[10rem] items-center gap-1 truncate rounded-full bg-teal-mist px-2 py-1 font-mono text-[7px] uppercase tracking-wider text-teal md:flex">
                  <Map size={9} className="shrink-0" /> <span className="truncate">{region}</span>
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <Award size={12} className="text-teal" />
                <span className="font-mono text-[9px] font-semibold text-teal">{player!.total_xp} XP</span>
                <span className="h-1 w-1 rounded-full bg-teal/25" />
                <Trophy size={11} className="text-[#B67B2C]" />
                <span className="font-mono text-[9px] text-teal-dark/55">{player!.total_score}</span>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="flex items-center rounded-2xl bg-white/95 p-1 shadow-soft" role="group" aria-label="Zoom kamera">
              {([2, 4, 8] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => applyZoomPreset(level)}
                  className={`rounded-xl px-2 py-1.5 font-mono text-[10px] font-bold transition ${zoomLevel === level ? 'bg-teal text-white' : 'text-teal-dark/65 hover:bg-teal-mist/70'}`}
                  title={`Atur zoom ${level}x`}
                  aria-label={`Zoom ${level}x`}
                >
                  {level}x
                </button>
              ))}
            </div>
            <button
              onClick={toggleCameraMode}
              className={`game-hud-button ${cameraMode === 'fpp' ? '!bg-teal !text-white' : ''}`}
              title="Ganti kamera FPP / TPP (V)"
              aria-label={`Mode kamera ${cameraMode.toUpperCase()}`}
            >
              <Eye size={19} />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider">{cameraMode.toUpperCase()}</span>
            </button>
            <button onClick={() => setJournalOpen(true)} className="game-hud-button" title="Jurnal misi (M)"><ClipboardList size={19} /><span className="hidden lg:inline">Misi</span><span className="rounded-full bg-lime px-1.5 py-0.5 font-mono text-[8px] text-teal-dark">{completedCount}/3</span></button>
            <button onClick={() => setInventoryOpen(true)} className="game-hud-button" title="Inventaris (I)"><Backpack size={19} /><span className="hidden lg:inline">Ransel</span></button>
            <button onClick={() => setPairingOpen(true)} className={`game-hud-button ${controllerConnected ? '!bg-teal !text-white' : ''}`} title="Pasangkan ponsel (Q)">
              {controllerConnected ? <Smartphone size={19} /> : <QrCode size={19} />}<span className="hidden lg:inline">{controllerConnected ? 'Terhubung' : 'Pasangkan Ponsel'}</span>
            </button>
            <ProfileMenu compact />
          </div>
        </header>

        {cameraMode === 'fpp' && !modalOpen && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <span className="block h-2 w-2 rounded-full border border-teal-dark/70 bg-white/90 shadow-sm" />
          </div>
        )}

        <aside className="game-mission-sidebar pointer-events-auto absolute left-5 top-24 hidden w-64 md:block">
          <Panel className="bg-white/95 p-4">
            <div className="mb-3 border-b border-teal/10 pb-3">
              <p className="font-mono text-[8px] uppercase tracking-[.18em] text-teal">Destinasi aktif</p>
              <p className="font-display mt-1 text-xl leading-none text-teal-dark">{regionContent.name}</p>
              <p className="mt-1.5 text-[9px] leading-4 text-teal-dark/50">{regionContent.tagline}</p>
              <p className="mt-2 font-mono text-[8px] uppercase tracking-wider text-teal">Temuan: {regionContent.discoveryName}</p>
            </div>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-mono text-[9px] font-semibold uppercase tracking-[.2em] text-teal">Misi pulau</p>
              <span className="font-mono text-[9px] text-teal-dark/40">{completedCount}/3 selesai</span>
            </div>
            <div className="space-y-2">
              {missions.map((mission) => {
                const done = mission.player_status === 'completed';
                return (
                  <button key={mission.id} onClick={() => openMission(mission)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-teal-mist/70">
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${done ? 'bg-lime text-teal-dark' : 'bg-teal-mist text-teal'}`}>
                      {done ? <CheckCircle2 size={16} /> : <BookOpen size={15} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-bold text-teal-dark">{mission.title}</span>
                      <span className="block truncate text-[8px] text-teal-dark/45">{done ? `Selesai · ${mission.player_score} poin` : missionHints[mission.mission_code]}</span>
                    </span>
                    <ChevronRight size={13} className="text-teal/35" />
                  </button>
                );
              })}
            </div>
          </Panel>
        </aside>

        <div className="game-connection-status absolute bottom-24 left-5 hidden items-center gap-2 rounded-full bg-teal-dark/92 px-4 py-2 text-white shadow-lg sm:flex">
          {controllerConnected ? <Smartphone size={14} className="text-lime" /> : socketConnected ? <Radio size={14} className="text-lime" /> : <WifiOff size={14} className="text-red-300" />}
          <span className="font-mono text-[9px] uppercase tracking-wider">
            {controllerConnected ? 'Kontroler ponsel terhubung' : socketConnected ? 'Menunggu kontroler ponsel' : 'Menghubungkan sesi permainan…'}
          </span>
        </div>

        {nearestLabel && !modalOpen && (
          <div className="absolute bottom-28 left-1/2 -translate-x-1/2">
            <div className="flex items-center gap-3 rounded-2xl border border-white/30 bg-teal-dark/95 px-5 py-3 text-white shadow-2xl">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-lime font-mono text-sm font-bold text-teal-dark">E</span>
              <div>
                <p className="font-display text-lg leading-none">{nearestLabel}</p>
                <p className="mt-1 font-mono text-[8px] uppercase tracking-widest text-white/55">Berinteraksi · atau gunakan tombol ponsel</p>
              </div>
            </div>
          </div>
        )}

        <div className="game-controls-hint absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-4 rounded-2xl bg-white/95 px-5 py-3 shadow-soft lg:flex">
          <span className="flex items-center gap-1.5 text-[9px] font-bold text-teal-dark/60"><Keyboard size={14} className="text-teal" /> WASD Gerak</span>
          <span className="h-4 w-px bg-teal/15" />
          <span className="text-[9px] font-bold text-teal-dark/60"><kbd className="font-mono text-teal">SPASI</kbd> Lompat</span>
          <span className="text-[9px] font-bold text-teal-dark/60"><kbd className="font-mono text-teal">SHIFT</kbd> Lari</span>
          <span className="text-[9px] font-bold text-teal-dark/60"><kbd className="font-mono text-teal">E</kbd> Berinteraksi</span>
          <span className="text-[9px] font-bold text-teal-dark/60"><kbd className="font-mono text-teal">B</kbd> Emote</span>
          <span className="text-[9px] font-bold text-teal-dark/60"><kbd className="font-mono text-teal">V</kbd> {cameraMode === 'tpp' ? 'FPP' : 'TPP'}</span>
          <span className="text-[9px] font-bold text-teal-dark/60"><kbd className="font-mono text-teal">R</kbd> Reset Kamera</span>
          <span className="h-4 w-px bg-teal/15" />
          <span className="text-[9px] text-teal-dark/40">Geser / Panah untuk lihat{cameraMode === 'tpp' ? ' · Gulir zum' : ''}</span>
        </div>

        <div className="pointer-events-auto absolute bottom-5 right-5 z-20 flex flex-col items-end gap-2">
          {emoteMenuOpen && !modalOpen && (
            <div className="w-48 rounded-2xl border border-teal/15 bg-white p-2 shadow-xl">
              <p className="px-2 pb-1.5 font-mono text-[8px] font-bold uppercase tracking-widest text-teal-dark/45">
                Pilih Emote / Dance
              </p>
              <div className="space-y-1">
                {EMOTES.map((item) => {
                  const Icon = item.icon;
                  const active = activeEmote === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => triggerEmote(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold transition ${active ? 'bg-teal text-white' : 'text-teal-dark hover:bg-teal-mist/70'}`}
                    >
                      <Icon size={14} className={active ? 'text-lime' : 'text-teal'} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                {activeEmote && (
                  <button
                    type="button"
                    onClick={() => triggerEmote(null)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[11px] font-bold text-red-600 hover:bg-red-50"
                  >
                    <X size={13} /> Hentikan emote
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEmoteMenuOpen((value) => !value)}
              className={`flex items-center gap-2 rounded-2xl border border-teal/15 px-3.5 py-2.5 text-xs font-bold shadow-soft transition ${activeEmote ? 'bg-teal text-white' : 'bg-white/95 text-teal-dark hover:bg-white'}`}
              title="Pilih Emote / Dance (B)"
            >
              <Smile size={16} className={activeEmote ? 'text-lime' : 'text-teal'} />
              <span>{activeEmote ? EMOTES.find((e) => e.id === activeEmote)?.label : 'Emote'}</span>
            </button>
            <div className="hidden items-center gap-2 rounded-full bg-white/90 px-3 py-2 font-mono text-[8px] uppercase tracking-wider text-teal-dark/55 shadow-sm xl:flex">
              <Volume2 size={12} /> Suara aktif
            </div>
          </div>
        </div>
      </div>

      <Modal open={pairingOpen} onClose={() => setPairingOpen(false)} title="Hubungkan kontroler" maxWidth="max-w-xl">
        <div className="p-6 sm:p-8">
          <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-[#EDF5F4] p-1.5" role="tablist" aria-label="Metode koneksi kontroler">
            <button
              role="tab"
              aria-selected={pairingMode === 'wifi'}
              onClick={() => setPairingMode('wifi')}
              className={`flex items-center justify-center gap-3 rounded-xl px-4 py-3 text-left transition ${pairingMode === 'wifi' ? 'bg-white text-teal shadow-soft' : 'text-teal-dark/45 hover:text-teal'}`}
            >
              <Wifi size={20} />
              <span><span className="block text-xs font-bold">Wi-Fi / QR</span><span className="mt-0.5 block font-mono text-[8px] uppercase tracking-wider opacity-60">Jaringan yang sama</span></span>
            </button>
            <button
              role="tab"
              aria-selected={pairingMode === 'usb'}
              onClick={() => setPairingMode('usb')}
              className={`flex items-center justify-center gap-3 rounded-xl px-4 py-3 text-left transition ${pairingMode === 'usb' ? 'bg-white text-teal shadow-soft' : 'text-teal-dark/45 hover:text-teal'}`}
            >
              <Usb size={20} />
              <span><span className="block text-xs font-bold">Kabel USB</span><span className="mt-0.5 block font-mono text-[8px] uppercase tracking-wider opacity-60">Android + iPhone</span></span>
            </button>
          </div>

          {pairingMode === 'wifi' ? (
            <>
              <div className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-teal-mist text-teal"><Smartphone size={27} /></span>
                <h3 className="font-display mt-4 text-3xl text-teal-dark">Ponselmu adalah kontroler</h3>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-teal-dark/55">Hubungkan ponsel ke Wi-Fi yang sama dengan laptop, lalu pindai kode QR. Tidak perlu memasang aplikasi.</p>
                <div className="mx-auto my-6 w-fit rounded-[1.6rem] border border-teal/10 bg-white p-5 shadow-soft">
                  {controllerUrl ? <QRCodeSVG value={controllerUrl} size={205} fgColor="#003641" bgColor="#FFFFFF" level="M" includeMargin={false} /> : <div className="h-[205px] w-[205px] animate-pulse rounded-xl bg-teal-mist" />}
                </div>
                {/(localhost|127\.0\.0\.1|0\.0\.0\.0)/.test(controllerUrl) && (
                  <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-left text-[10px] leading-5 text-red-600">Alamat ini menunjuk ke laptop/perangkat itu sendiri. Gunakan alamat LAN laptop agar HP dapat membukanya.</p>
                )}
              </div>

              <div className="rounded-2xl bg-[#F4F8F7] p-4 text-left">
                <p className="font-mono text-[8px] uppercase tracking-widest text-teal-dark/40">Alamat kontroler Wi-Fi</p>
                <div className="mt-2 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate text-[10px] text-teal">{controllerUrl || 'Menyiapkan alamat lokal…'}</code>
                  <button onClick={() => { navigator.clipboard?.writeText(controllerUrl); notify('Tautan kontroler disalin.', 'success'); }} className="rounded-lg bg-white p-2 text-teal shadow-sm" aria-label="Salin tautan kontroler"><Copy size={14} /></button>
                </div>
              </div>

              <details className="mt-4 rounded-2xl border border-teal/10 bg-white p-4 text-left">
                <summary className="cursor-pointer text-xs font-bold text-teal">Tidak bisa terhubung? Perbaiki alamat QR</summary>
                <p className="mt-2 text-[10px] leading-5 text-teal-dark/50">HP harus dapat membuka alamat di bawah. Jika QR gagal, pilih alamat LAN laptop atau masukkan alamat secara manual.</p>
                {networkAddresses.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {networkAddresses.map(({ name, address }) => {
                      let base = `http://${address}:${window.location.port || 5173}`;
                      try {
                        const reachable = new URL(networkPublicBaseUrl);
                        reachable.hostname = address;
                        base = reachable.origin;
                      } catch {
                        // Keep the local development fallback above.
                      }
                      return (
                        <button key={`${name}-${address}`} onClick={() => setControllerBaseDraft(base)} className="rounded-lg bg-teal-mist px-2.5 py-1.5 font-mono text-[9px] text-teal hover:bg-teal hover:text-white">
                          {address}
                        </button>
                      );
                    })}
                  </div>
                )}
                <label className="mt-3 block font-mono text-[8px] uppercase tracking-wider text-teal-dark/40">Alamat dasar kontroler
                  <input value={controllerBaseDraft} onChange={(event) => setControllerBaseDraft(event.target.value)} placeholder="http://192.168.1.25:5173" className="mt-1.5 w-full rounded-xl border border-teal/15 bg-[#F7FAFA] px-3 py-2.5 font-mono text-[10px] font-normal normal-case tracking-normal outline-none focus:border-teal" />
                </label>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" className="flex-1" onClick={() => applyControllerBase(controllerBaseDraft)}>Terapkan alamat</Button>
                  <Button size="sm" variant="secondary" onClick={resetControllerBase}>Otomatis</Button>
                </div>
              </details>
            </>
          ) : (
            <>
              <div className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-teal-mist text-teal"><Cable size={28} /></span>
                <h3 className="font-display mt-4 text-3xl text-teal-dark">Satu kabel, tanpa Wi-Fi</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-teal-dark/55">Pilih sistem HP. Android memakai <strong>ADB</strong>, sedangkan iPhone memakai <strong>Personal Hotspot melalui USB</strong>.</p>
              </div>

              <div className="my-5 grid grid-cols-2 gap-2 rounded-2xl bg-[#EDF5F4] p-1.5" role="tablist" aria-label="Sistem operasi ponsel">
                <button
                  role="tab"
                  aria-selected={usbPlatform === 'android'}
                  onClick={() => setUsbPlatform('android')}
                  className={`rounded-xl px-3 py-2.5 text-center transition ${usbPlatform === 'android' ? 'bg-white text-teal shadow-soft' : 'text-teal-dark/45 hover:text-teal'}`}
                >
                  <span className="block text-xs font-bold">Android</span>
                  <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-wider opacity-60">ADB · Debugging USB</span>
                </button>
                <button
                  role="tab"
                  aria-selected={usbPlatform === 'iphone'}
                  onClick={() => {
                    setUsbPlatform('iphone');
                    void detectIphoneUsb();
                  }}
                  className={`rounded-xl px-3 py-2.5 text-center transition ${usbPlatform === 'iphone' ? 'bg-white text-teal shadow-soft' : 'text-teal-dark/45 hover:text-teal'}`}
                >
                  <span className="block text-xs font-bold">iPhone</span>
                  <span className="mt-0.5 block font-mono text-[8px] uppercase tracking-wider opacity-60">Personal Hotspot USB</span>
                </button>
              </div>

              {usbPlatform === 'android' ? (
                <>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-[10px] leading-5 text-amber-900">
                Mode USB otomatis berjalan jika NEXORA dibuka <strong>langsung di laptop</strong> dengan <code>npm run dev</code> atau <code>npm start</code>. Server pratinjau cloud tidak dapat melihat HP yang terhubung ke laptopmu.
              </div>

              <div className="my-5 space-y-2 text-left">
                {[
                  'Aktifkan Opsi developer → Debugging USB di HP, lalu sambungkan dengan kabel data.',
                  'Tekan “Aktifkan koneksi USB” dan izinkan debugging pada layar HP.',
                  'Setelah status siap, pindai QR. Jika otomatis gagal, gunakan perintah manual di bawah.',
                ].map((step, index) => (
                  <div key={step} className="flex items-start gap-3 rounded-2xl bg-[#F4F8F7] p-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-teal font-mono text-[10px] text-white">{index + 1}</span>
                    <span className="text-[11px] leading-5 text-teal-dark/70">{step}</span>
                  </div>
                ))}
              </div>

              <Button className="w-full" onClick={() => activateUsb()} disabled={usbStatus === 'checking' || !session}>
                {usbStatus === 'checking' ? <Loader2 size={18} className="animate-spin" /> : <Usb size={18} />}
                {usbStatus === 'checking' ? 'Menyiapkan koneksi USB…' : usbStatus === 'ready' ? 'Periksa / hubungkan ulang USB' : 'Aktifkan koneksi USB'}
              </Button>

              {usbMessage && (
                <div role="status" className={`mt-3 rounded-2xl px-4 py-3 text-left text-[11px] leading-5 ${usbStatus === 'ready' ? 'bg-green-50 text-green-800' : usbStatus === 'error' ? 'bg-red-50 text-red-700' : 'bg-teal-mist text-teal-dark'}`}>
                  <p className="font-bold">{usbMessage}</p>
                  {usbDetail && <p className="mt-1 break-words font-mono text-[9px] opacity-70">{usbDetail}</p>}
                </div>
              )}

              {usbDevices.length > 0 && (
                <div className="mt-3 space-y-2 text-left">
                  <p className="font-mono text-[8px] uppercase tracking-widest text-teal-dark/40">Perangkat terdeteksi</p>
                  {usbDevices.map((device) => (
                    <button
                      key={device.serial}
                      disabled={device.state !== 'device' || usbStatus === 'checking'}
                      onClick={() => activateUsb(device.serial)}
                      className="flex w-full items-center justify-between rounded-xl border border-teal/10 bg-white px-3 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span className="font-mono text-[10px] text-teal-dark">{device.serial}</span>
                      <span className={`rounded-full px-2 py-1 font-mono text-[8px] uppercase ${device.state === 'device' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-800'}`}>
                        {device.state === 'device' ? 'Siap · pilih' : device.state === 'unauthorized' ? 'Perlu izin' : device.state}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className={`mx-auto my-5 w-fit rounded-[1.6rem] border bg-white p-5 shadow-soft ${usbStatus === 'ready' ? 'border-green-300' : 'border-amber-200'}`}>
                {usbPairingUrl ? <QRCodeSVG value={usbPairingUrl} size={190} fgColor="#003641" bgColor="#FFFFFF" level="M" includeMargin={false} /> : <div className="h-[190px] w-[190px] animate-pulse rounded-xl bg-teal-mist" />}
              </div>
              <p className={`mb-4 text-center text-[10px] leading-5 ${usbStatus === 'ready' ? 'text-green-700' : 'text-amber-700'}`}>
                {usbStatus === 'ready' ? 'USB siap. Kontroler akan dibuka di HP; QR ini adalah cadangannya.' : 'Pindai setelah “Aktifkan koneksi USB” atau perintah manual berhasil.'}
              </p>

              <div className="rounded-2xl bg-[#F4F8F7] p-4 text-left">
                <p className="font-mono text-[8px] uppercase tracking-widest text-teal-dark/40">Alamat kontroler USB</p>
                <div className="mt-2 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate text-[10px] text-teal">{usbPairingUrl || 'Menyiapkan alamat USB…'}</code>
                  <button onClick={() => { navigator.clipboard?.writeText(usbPairingUrl); notify('Tautan USB disalin.', 'success'); }} className="rounded-lg bg-white p-2 text-teal shadow-sm" aria-label="Salin tautan USB"><Copy size={14} /></button>
                </div>
                <p className="mt-2 text-[9px] leading-4 text-teal-dark/45">Alamat <code>127.0.0.1</code> memang benar untuk mode USB setelah <code>adb reverse</code> aktif.</p>
              </div>

              <details className="mt-4 rounded-2xl border border-teal/10 bg-white p-4 text-left">
                <summary className="flex cursor-pointer items-center gap-2 text-xs font-bold text-teal"><Terminal size={15} /> Perintah manual jika adb tidak terdeteksi</summary>
                <p className="mt-2 text-[10px] leading-5 text-teal-dark/50">Pasang Android SDK Platform-Tools, buka terminal di laptop, lalu jalankan:</p>
                <div className="mt-2 flex items-center gap-2 rounded-xl bg-teal-dark px-3 py-2.5">
                  <code className="min-w-0 flex-1 break-all font-mono text-[10px] text-lime">{usbManualCommand}</code>
                  <button onClick={() => { navigator.clipboard?.writeText(usbManualCommand); notify('Perintah ADB disalin.', 'success'); }} className="rounded-lg bg-white/10 p-2 text-white" aria-label="Salin perintah ADB"><Copy size={14} /></button>
                </div>
                <p className="mt-2 text-[9px] leading-4 text-teal-dark/45">Biarkan HP terhubung, kemudian pindai QR di atas. Jika <code>adb</code> berada di luar PATH, gunakan lokasi lengkapnya atau setel <code>ADB_PATH</code>. Untuk iPhone/iPad, pilih sub-opsi <strong>iPhone</strong> di atas.</p>
              </details>
                </>
              ) : (
                <>
                  <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-left text-[10px] leading-5 text-sky-950">
                    iPhone memakai <strong>Personal Hotspot melalui USB</strong>, bukan ADB. Tidak perlu aplikasi kontroler, tetapi laptop harus melihat jaringan USB iPhone.
                  </div>

                  <div className="my-5 space-y-2 text-left">
                    {[
                      'Sambungkan iPhone dengan kabel data, buka kuncinya, lalu ketuk “Percaya” pada komputer ini.',
                      'Aktifkan Pengaturan → Personal Hotspot → Izinkan Orang Lain. Di Windows, pasang Apple Devices/iTunes bila driver USB belum tersedia.',
                      'Tekan “Deteksi iPhone USB”, pilih alamat jaringan USB, lalu pindai QR dengan Kamera iPhone.',
                    ].map((step, index) => (
                      <div key={step} className="flex items-start gap-3 rounded-2xl bg-[#F4F8F7] p-3">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-teal font-mono text-[10px] text-white">{index + 1}</span>
                        <span className="text-[11px] leading-5 text-teal-dark/70">{step}</span>
                      </div>
                    ))}
                  </div>

                  <Button className="w-full" onClick={() => void detectIphoneUsb()} disabled={iphoneDetecting}>
                    {iphoneDetecting ? <Loader2 size={18} className="animate-spin" /> : <RefreshCw size={18} />}
                    {iphoneDetecting ? 'Mencari jaringan USB…' : 'Deteksi iPhone USB'}
                  </Button>

                  {iphoneMessage && (
                    <div role="status" className={`mt-3 rounded-2xl px-4 py-3 text-left text-[11px] leading-5 ${iphoneControllerUrl ? 'bg-green-50 text-green-800' : 'bg-teal-mist text-teal-dark'}`}>
                      {iphoneMessage}
                    </div>
                  )}

                  {usbNetworkCandidates.length > 0 && (
                    <div className="mt-3 space-y-2 text-left">
                      <p className="font-mono text-[8px] uppercase tracking-widest text-teal-dark/40">Jaringan USB terdeteksi</p>
                      {usbNetworkCandidates.map((candidate) => {
                        const selected = iphoneUsbBase === `http://${candidate.address}:${usbPort}`;
                        return (
                          <button
                            key={`${candidate.name}-${candidate.address}`}
                            onClick={() => selectIphoneAddress(candidate.address)}
                            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left ${selected ? 'border-green-300 bg-green-50' : 'border-teal/10 bg-white hover:border-teal/35'}`}
                          >
                            <span>
                              <span className="block font-mono text-[10px] font-bold text-teal-dark">{candidate.address}</span>
                              <span className="mt-0.5 block text-[9px] text-teal-dark/45">{candidate.reason || candidate.name}</span>
                            </span>
                            <span className={`rounded-full px-2 py-1 font-mono text-[8px] uppercase ${selected ? 'bg-green-500 text-white' : 'bg-teal-mist text-teal'}`}>
                              {selected ? 'Dipilih' : 'Pilih'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {networkAddresses.length > 0 && (
                    <details className="mt-3 rounded-2xl border border-teal/10 bg-white p-4 text-left">
                      <summary className="cursor-pointer text-xs font-bold text-teal">Pilih alamat lain secara manual</summary>
                      <p className="mt-2 text-[10px] leading-5 text-teal-dark/50">Gunakan hanya jika kamu mengenali alamat antarmuka USB. Jangan pilih alamat Wi-Fi jika ingin koneksi melalui kabel.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {networkAddresses.map(({ name, address }) => (
                          <button key={`${name}-${address}`} onClick={() => selectIphoneAddress(address)} className="rounded-lg bg-teal-mist px-2.5 py-1.5 font-mono text-[9px] text-teal hover:bg-teal hover:text-white">
                            {address}
                          </button>
                        ))}
                      </div>
                    </details>
                  )}

                  <div className={`mx-auto my-5 grid h-[222px] w-[222px] place-items-center rounded-[1.6rem] border bg-white p-4 shadow-soft ${iphoneControllerUrl ? 'border-green-300' : 'border-dashed border-teal/20'}`}>
                    {iphoneControllerUrl ? <QRCodeSVG value={iphoneControllerUrl} size={190} fgColor="#003641" bgColor="#FFFFFF" level="M" includeMargin={false} /> : <div className="px-5 text-center"><Cable size={30} className="mx-auto text-teal/30" /><p className="mt-3 text-[10px] leading-5 text-teal-dark/45">Deteksi jaringan USB untuk membuat QR iPhone.</p></div>}
                  </div>
                  <p className={`mb-4 text-center text-[10px] leading-5 ${iphoneControllerUrl ? 'text-green-700' : 'text-amber-700'}`}>
                    {iphoneControllerUrl ? 'QR iPhone siap. Buka Kamera iPhone dan pindai kode ini.' : 'QR akan dibuat setelah alamat jaringan USB dipilih.'}
                  </p>

                  <div className="rounded-2xl bg-[#F4F8F7] p-4 text-left">
                    <p className="font-mono text-[8px] uppercase tracking-widest text-teal-dark/40">Alamat kontroler iPhone USB</p>
                    <div className="mt-2 flex items-center gap-2">
                      <code className="min-w-0 flex-1 truncate text-[10px] text-teal">{iphoneControllerUrl || 'Belum ada alamat USB'}</code>
                      <button onClick={() => { navigator.clipboard?.writeText(iphoneControllerUrl); notify('Tautan iPhone USB disalin.', 'success'); }} disabled={!iphoneControllerUrl} className="rounded-lg bg-white p-2 text-teal shadow-sm disabled:opacity-40" aria-label="Salin tautan iPhone USB"><Copy size={14} /></button>
                    </div>
                    <p className="mt-2 text-[9px] leading-4 text-teal-dark/45">Alamat ini harus berasal dari jaringan USB iPhone, umumnya <code>172.20.10.x</code>. Biarkan Personal Hotspot aktif selama bermain.</p>
                  </div>

                  <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-left text-[10px] leading-5 text-amber-900">
                    Jika Safari tidak terbuka, izinkan NEXORA/Node.js pada firewall laptop dan pastikan port <code>{usbPort}</code> dapat diakses. Jangan gunakan alamat <code>127.0.0.1</code> untuk iPhone.
                  </p>
                </>
              )}
            </>
          )}

          <div className="mb-5 mt-6 grid grid-cols-3 gap-2 text-left">
            {[
              { label: 'Sesi dibuat', ready: Boolean(session) },
              { label: 'Desktop daring', ready: socketConnected },
              { label: 'Ponsel terhubung', ready: controllerConnected },
            ].map((step, index) => (
              <div key={step.label} className={`rounded-xl border p-3 ${step.ready ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'}`}>
                <span className={`grid h-6 w-6 place-items-center rounded-full font-mono text-[9px] ${step.ready ? 'bg-green-500 text-white' : 'bg-amber-200 text-amber-800'}`}>
                  {step.ready ? '✓' : index + 1}
                </span>
                <p className={`mt-2 text-[9px] font-bold ${step.ready ? 'text-green-800' : 'text-amber-800'}`}>{step.label}</p>
              </div>
            ))}
          </div>
          <div className={`mx-auto flex w-fit items-center gap-2 rounded-full px-4 py-2 font-mono text-[9px] uppercase tracking-wider ${controllerConnected ? 'bg-green-100 text-green-700' : 'bg-[#FFF4DB] text-[#8A641C]'}`}>
            <span className={`h-2 w-2 rounded-full ${controllerConnected ? 'bg-green-500' : 'animate-pulse bg-[#D39A32]'}`} />
            {controllerConnected ? 'Kontroler terhubung' : !socketConnected ? 'Menghubungkan desktop…' : pairingMode === 'usb' && !usbReady ? 'Menunggu koneksi USB…' : 'Menunggu ponsel…'}
          </div>
          <p className="mt-5 text-center text-[10px] leading-4 text-teal-dark/40">
            {pairingMode === 'wifi'
              ? 'Pastikan laptop dan HP memakai jaringan yang sama. Setelah mengganti alamat, pindai ulang QR dan jangan gunakan tautan lama.'
              : usbPlatform === 'android' ? 'Biarkan kabel terpasang dan tab permainan laptop tetap terbuka. Jika sesi berubah, aktifkan USB lalu pindai QR baru.' : 'Biarkan kabel dan Personal Hotspot aktif. Jika alamat USB berubah atau sesi berakhir, deteksi ulang lalu pindai QR baru.'}
          </p>
        </div>
      </Modal>

      <Modal open={journalOpen} onClose={() => setJournalOpen(false)} title="Jurnal Misi" maxWidth="max-w-2xl">
        <div className="p-6">
          <div className="mb-5 flex items-center gap-4 rounded-[1.4rem] bg-teal-dark p-5 text-white">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-lime text-teal-dark"><Trophy size={27} /></span>
            <div className="flex-1">
              <p className="font-display text-2xl">{completedCount === 3 ? 'Pulau dikuasai!' : 'Perjalanan belajarmu'}</p>
              <p className="mt-1 text-xs text-white/55">{completedCount} dari 3 misi selesai · {player!.total_xp} XP diperoleh</p>
            </div>
            <span className="font-display text-4xl text-lime">{Math.round((completedCount / 3) * 100)}%</span>
          </div>
          <div className="space-y-3">
            {missions.map((mission, index) => {
              const done = mission.player_status === 'completed';
              return (
                <button key={mission.id} onClick={() => { setJournalOpen(false); openMission(mission); }} className="flex w-full items-center gap-4 rounded-2xl border border-teal/10 bg-[#FAFBFB] p-4 text-left transition hover:border-teal/35 hover:bg-teal-mist/30">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl font-display text-xl ${done ? 'bg-lime text-teal-dark' : 'bg-teal-mist text-teal'}`}>{done ? <CheckCircle2 /> : index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2"><span className="font-display text-xl text-teal-dark">{mission.title}</span>{done && <Badge className="bg-green-100 text-green-700">Selesai</Badge>}</span>
                    <span className="mt-1 block text-xs leading-5 text-teal-dark/50">{mission.description}</span>
                    <span className="mt-2 block font-mono text-[8px] uppercase tracking-wider text-teal">{mission.location} · {mission.reward_xp} XP</span>
                  </span>
                  <ChevronRight className="text-teal/35" />
                </button>
              );
            })}
          </div>
        </div>
      </Modal>

      {activeMission && (
        <MissionDialog
          mission={{ ...activeMission, player_status: missions.find((item) => item.id === activeMission.id)?.player_status || activeMission.player_status, player_score: missions.find((item) => item.id === activeMission.id)?.player_score }}
          station={activeStation}
          ipoFound={ipoFound}
          atLocation={atMissionLocation}
          onClose={() => { setActiveMission(null); setActiveStation(null); setAtMissionLocation(false); }}
          onComplete={completeMission}
        />
      )}

      <InventoryModal open={inventoryOpen} playerId={player!.id} onClose={() => setInventoryOpen(false)} onPlayerUpdate={setPlayer} />
      <RegionDiscoveryModal
        open={discoveryOpen}
        region={regionContent}
        playerId={player!.id}
        onClose={() => setDiscoveryOpen(false)}
      />
      <style>{`.game-hud-button{pointer-events:auto;display:flex;align-items:center;gap:.5rem;border-radius:1rem;background:rgba(255,255,255,.9);padding:.7rem .85rem;color:#00687A;font-size:11px;font-weight:700;box-shadow:0 10px 30px rgba(0,54,65,.12);backdrop-filter:blur(8px);transition:.15s}.game-hud-button:hover{background:white;transform:translateY(-1px)}`}</style>
    </div>
  );
}