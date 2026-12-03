import { ComponentType, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Database,
  Gamepad2,
  LayoutDashboard,
  LucideIcon,
  LoaderCircle,
  LogOut,
  Medal,
  Menu,
  RefreshCw,
  School,
  Search,
  ShieldCheck,
  Smartphone,
  Trophy,
  UserRound,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { api, DashboardData, formatDate } from '../lib/api';
import { Badge, Button, EmptyState, Logo, Modal, Panel } from '../components/ui';
import { useToast } from '../components/ui';

type AdminView = 'overview' | 'players' | 'sessions' | 'missions' | 'activity' | 'leaderboard';

const viewLabels: Record<AdminView, string> = {
  overview: 'Ringkasan',
  players: 'Pemain',
  sessions: 'Sesi',
  missions: 'Misi',
  activity: 'Aktivitas',
  leaderboard: 'Papan Peringkat',
};

const statusLabels: Record<string, string> = {
  active: 'Aktif',
  waiting: 'Menunggu',
  ended: 'Berakhir',
  completed: 'Selesai',
  in_progress: 'Berlangsung',
};

const navItems: { id: AdminView; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'players', label: 'Pemain', icon: Users },
  { id: 'sessions', label: 'Sesi', icon: Gamepad2 },
  { id: 'missions', label: 'Misi', icon: Award },
  { id: 'activity', label: 'Aktivitas', icon: Activity },
  { id: 'leaderboard', label: 'Papan Peringkat', icon: Trophy },
];
function StatCard({ icon: Icon, label, value, detail, color = '#00687A' }: { icon: LucideIcon; label: string; value: string | number; detail: string; color?: string }) {
  return (
    <Panel className="p-5">
      <div className="flex items-start justify-between">
        <span className="grid h-11 w-11 place-items-center rounded-2xl text-white" style={{ background: color }}><Icon size={21} /></span>
        <span className="font-mono text-[8px] uppercase tracking-widest text-teal-dark/30">Langsung</span>
      </div>
      <p className="font-display mt-5 text-4xl leading-none text-teal-dark">{value}</p>
      <p className="mt-2 text-xs font-bold text-teal-dark">{label}</p>
      <p className="mt-1 text-[10px] text-teal-dark/40">{detail}</p>
    </Panel>
  );
}

function ActivityChart({ data }: { data: { day: string; count: number }[] }) {
  const width = 640;
  const height = 210;
  const padding = 28;
  const max = Math.max(4, ...data.map((item) => item.count));
  const points = data.map((item, index) => ({
    x: padding + (index * (width - padding * 2)) / Math.max(1, data.length - 1),
    y: height - padding - (item.count / max) * (height - padding * 2),
    ...item,
  }));
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `${padding},${height - padding} ${line} ${width - padding},${height - padding}`;

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Aktivitas pemain selama tujuh hari terakhir">
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
          <line key={ratio} x1={padding} x2={width - padding} y1={padding + ratio * (height - padding * 2)} y2={padding + ratio * (height - padding * 2)} stroke="#00687A" strokeOpacity=".08" strokeDasharray="4 5" />
        ))}
        <polygon points={area} fill="#00A7C4" opacity=".09" />
        <polyline points={line} fill="none" stroke="#00A7C4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point) => (
          <g key={point.day}>
            <circle cx={point.x} cy={point.y} r="6" fill="#fff" stroke="#00687A" strokeWidth="3" />
            <text x={point.x} y={point.y - 14} textAnchor="middle" fontSize="11" fontWeight="700" fill="#00687A">{point.count}</text>
            <text x={point.x} y={height - 6} textAnchor="middle" fontSize="9" fill="#003641" opacity=".45">{new Date(`${point.day}T00:00:00Z`).toLocaleDateString('id-ID', { weekday: 'short', timeZone: 'UTC' })}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (token: string, username: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await api.adminLogin(username, password);
      onLogin(result.token, result.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="island-grid grid min-h-screen place-items-center px-5 py-6">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <Logo />
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 px-3 py-2 text-xs font-bold text-teal shadow-sm transition hover:bg-white">
            <ArrowLeft size={14} /> Beranda
          </Link>
        </div>
        <Panel className="p-7 sm:p-8">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-[1.4rem] bg-teal text-lime shadow-button"><ShieldCheck size={31} /></span>
          <h1 className="font-display mt-5 text-center text-4xl text-teal-dark">Administrasi Pulau</h1>
          <p className="mt-2 text-center text-sm text-teal-dark/50">Masuk dengan akun admin lokal untuk memantau pameran.</p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block text-xs font-bold text-teal-dark">Nama pengguna
              <input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className="mt-2 w-full rounded-xl border border-teal/15 bg-[#F7FAFA] px-4 py-3 text-sm font-normal outline-none focus:border-teal" placeholder="Nama pengguna admin" />
            </label>
            <label className="block text-xs font-bold text-teal-dark">Kata sandi
              <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-teal/15 bg-[#F7FAFA] px-4 py-3 text-sm font-normal outline-none focus:border-teal" placeholder="••••••••" />
            </label>
            {error && <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? <><LoaderCircle size={18} className="animate-spin" /> Sedang masuk…</> : 'Buka dasbor'}</Button>
          </form>
          <div className="mt-6 rounded-2xl bg-teal-mist/60 p-4 text-[10px] leading-5 text-teal-dark/55">
            <strong className="text-teal-dark">Akses pameran lokal</strong><br />Gunakan kredensial yang diatur melalui ADMIN_USERNAME dan ADMIN_PASSWORD. Kredensial pengembangan bawaan tersedia di README.
          </div>
        </Panel>
        <Link to="/" className="mx-auto mt-6 flex w-fit items-center gap-2 text-xs text-teal hover:underline"><ArrowLeft size={14} /> Kembali ke Dunia NEXORA</Link>
      </div>
    </div>
  );
}

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem('nexora_admin_token') || '');
  const [username, setUsername] = useState(() => localStorage.getItem('nexora_admin_user') || '');
  const [view, setView] = useState<AdminView>('overview');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [missions, setMissions] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [loading, setLoading] = useState(Boolean(token));
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState('all');
  const [mobileNav, setMobileNav] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<any | null>(null);
  const { notify } = useToast();

  const logout = useCallback(() => {
    localStorage.removeItem('nexora_admin_token');
    localStorage.removeItem('nexora_admin_user');
    setToken('');
    setDashboard(null);
  }, []);

  const loadData = useCallback(async (quiet = false) => {
    if (!token) return;
    quiet ? setRefreshing(true) : setLoading(true);
    try {
      const [dashboardData, playerData, sessionData, missionData, activityData, leaderData] = await Promise.all([
        api.adminDashboard(token),
        api.adminPlayers(token),
        api.adminSessions(token),
        api.adminMissions(token),
        api.adminActivities(token),
        api.adminLeaderboard(token),
      ]);
      setDashboard(dashboardData);
      setPlayers(playerData.players);
      setSessions(sessionData.sessions);
      setMissions(missionData.missions);
      setActivities(activityData.activities);
      setLeaderboard(leaderData.players);
    } catch (error: any) {
      if (error.status === 401) {
        logout();
        notify('Sesi admin berakhir. Silakan masuk kembali.', 'info');
      } else {
        notify(error.message || 'Data dasbor tidak dapat dimuat.', 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, logout, notify]);

  useEffect(() => {
    if (!token) return;
    loadData();
    const timer = window.setInterval(() => loadData(true), 15000);
    return () => window.clearInterval(timer);
  }, [token, loadData]);

  async function searchPlayers(event?: FormEvent) {
    event?.preventDefault();
    if (!token) return;
    try {
      const result = await api.adminPlayers(token, search);
      setPlayers(result.players);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Pencarian gagal.', 'error');
    }
  }

  async function openPlayer(id: string) {
    if (!token) return;
    try {
      const detail = await api.adminPlayerDetail(token, id);
      setSelectedPlayer(detail);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Data pemain tidak dapat dimuat.', 'error');
    }
  }

  async function toggleMission(mission: any) {
    if (!token) return;
    try {
      await api.setMissionActive(token, mission.id, !mission.is_active);
      notify(`${mission.title} ${mission.is_active ? 'dinonaktifkan' : 'diaktifkan'}.`, 'success');
      loadData(true);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Misi tidak dapat diperbarui.', 'error');
    }
  }

  const filteredSessions = useMemo(
    () => sessions.filter((session) => sessionFilter === 'all' || session.status === sessionFilter),
    [sessions, sessionFilter],
  );

  if (!token) {
    return <Login onLogin={(newToken, user) => {
      localStorage.setItem('nexora_admin_token', newToken);
      localStorage.setItem('nexora_admin_user', user);
      setToken(newToken);
      setUsername(user);
    }} />;
  }

  if (loading || !dashboard) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#EDF3F2]">
        <div className="text-center"><LoaderCircle className="mx-auto animate-spin text-teal" size={38} /><p className="font-display mt-4 text-2xl text-teal-dark">Memuat data pulau…</p></div>
      </div>
    );
  }

  const stats = dashboard.stats;
  const statCards = [
    { icon: Users, label: 'Total pemain', value: stats.totalPlayers, detail: 'Penjelajah terdaftar', color: '#00687A' },
    { icon: Gamepad2, label: 'Sesi permainan', value: stats.totalSessions, detail: `${stats.activeSessions} sedang aktif`, color: '#00A7C4' },
    { icon: Smartphone, label: 'Kontroler terhubung', value: stats.connectedControllers, detail: 'Sesi ponsel langsung', color: '#426905' },
    { icon: CheckCircle2, label: 'Misi selesai', value: stats.completedMissions, detail: 'Hasil misi tersimpan', color: '#8A6BBE' },
    { icon: BarChart3, label: 'Rata-rata skor', value: stats.averageScore, detail: 'Dari misi yang selesai', color: '#B67B2C' },
    { icon: Database, label: 'Basis data', value: 'Lokal', detail: 'SQLite · selalu tersedia', color: '#2C3A47' },
  ];

  return (
    <div className="min-h-screen bg-[#EDF3F2] text-teal-dark lg:flex">
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 flex-col bg-teal-dark text-white transition-transform lg:static lg:flex lg:translate-x-0 ${mobileNav ? 'flex translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <Logo light />
          <button className="text-white/60 lg:hidden" onClick={() => setMobileNav(false)}><X size={21} /></button>
        </div>
        <div className="px-5 py-5">
          <p className="font-mono text-[8px] uppercase tracking-[.25em] text-lime">Administrasi</p>
          <p className="mt-2 text-xs text-white/45">Pusat kendali pameran</p>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => { setView(id); setMobileNav(false); }} className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${view === id ? 'bg-white/15 text-white' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}>
              <Icon size={18} /> {label} {view === id && <ChevronRight size={15} className="ml-auto text-lime" />}
            </button>
          ))}
        </nav>
        <div className="m-4 rounded-2xl bg-white/10 p-4">
          <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-lime" /><span className="font-mono text-[8px] uppercase tracking-wider text-white/60">Server lokal daring</span></div>
          <p className="mt-3 text-xs font-bold">{username}</p>
          <button onClick={logout} className="mt-3 flex items-center gap-2 text-[10px] text-white/45 hover:text-white"><LogOut size={13} /> Keluar</button>
        </div>
      </aside>
      {mobileNav && <button className="fixed inset-0 z-30 bg-black/35 lg:hidden" onClick={() => setMobileNav(false)} aria-label="Tutup navigasi" />}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-teal/10 bg-white/85 px-5 py-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileNav(true)} className="rounded-xl bg-teal-mist p-2 text-teal lg:hidden"><Menu size={20} /></button>
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[.25em] text-teal">NEXORA Admin</p>
              <h1 className="font-display text-3xl leading-none">{viewLabels[view]}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => loadData(true)} disabled={refreshing}><RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> <span className="hidden sm:inline">Muat ulang</span></Button>
            <Link to="/" className="hidden rounded-xl bg-teal px-4 py-2.5 text-xs font-bold text-white sm:block">Lihat permainan</Link>
          </div>
        </header>

        <main className="p-5 sm:p-7">
          {view === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
                {statCards.map((card) => <StatCard key={card.label} {...card} />)}
              </div>
              <div className="grid gap-6 xl:grid-cols-[1.45fr_.85fr]">
                <Panel className="p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div><h2 className="font-display text-2xl">Aktivitas pemain</h2><p className="text-[10px] text-teal-dark/40">Tindakan penting yang tercatat selama 7 hari terakhir</p></div>
                    <Badge><Activity size={11} /> Waktu nyata</Badge>
                  </div>
                  <ActivityChart data={dashboard.activityByDay} />
                </Panel>
                <Panel className="p-6">
                  <h2 className="font-display text-2xl">Distribusi skor</h2>
                  <p className="text-[10px] text-teal-dark/40">Hasil misi yang telah selesai</p>
                  <div className="mt-7 flex h-48 items-end justify-between gap-3">
                    {dashboard.scoreDistribution.map((bucket) => {
                      const max = Math.max(1, ...dashboard.scoreDistribution.map((item) => item.count));
                      return (
                        <div key={bucket.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                          <span className="font-mono text-[10px] font-bold text-teal">{bucket.count}</span>
                          <div className="w-full rounded-t-xl bg-gradient-to-t from-teal to-teal-bright transition-all" style={{ height: `${Math.max(5, (bucket.count / max) * 145)}px` }} />
                          <span className="font-mono text-[8px] text-teal-dark/40">{bucket.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              </div>
              <div className="grid gap-6 xl:grid-cols-2">
                <Panel className="p-6">
                  <div className="mb-5 flex items-center justify-between"><h2 className="font-display text-2xl">Penyelesaian misi</h2><button onClick={() => setView('missions')} className="text-xs font-bold text-teal hover:underline">Kelola</button></div>
                  <div className="space-y-5">
                    {dashboard.missionStats.map((mission) => {
                      const rate = mission.attempts ? Math.round((mission.completions / mission.attempts) * 100) : 0;
                      return (
                        <div key={mission.id}>
                          <div className="mb-2 flex items-center justify-between gap-3"><span className="text-xs font-bold">{mission.title}</span><span className="font-mono text-[9px] text-teal-dark/45">{mission.completions}/{mission.attempts} · avg {mission.average_score}</span></div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-teal-mist"><div className="h-full rounded-full bg-teal" style={{ width: `${rate}%` }} /></div>
                        </div>
                      );
                    })}
                  </div>
                </Panel>
                <Panel className="p-6">
                  <div className="mb-4 flex items-center justify-between"><h2 className="font-display text-2xl">Aktivitas terbaru</h2><button onClick={() => setView('activity')} className="text-xs font-bold text-teal hover:underline">Lihat semua</button></div>
                  <ActivityList activities={activities.slice(0, 5)} compact />
                </Panel>
              </div>
            </div>
          )}

          {view === 'players' && (
            <Panel className="overflow-hidden">
              <div className="flex flex-col justify-between gap-4 border-b border-teal/10 p-5 sm:flex-row sm:items-center">
                <div><h2 className="font-display text-2xl">Manajemen pemain</h2><p className="text-[10px] text-teal-dark/40">{players.length} penjelajah terdaftar</p></div>
                <form onSubmit={searchPlayers} className="flex gap-2"><div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-teal/45" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau sekolah…" className="w-full rounded-xl border border-teal/15 bg-white py-2.5 pl-9 pr-3 text-xs outline-none focus:border-teal sm:w-64" /></div><Button size="sm" type="submit">Cari</Button></form>
              </div>
              {players.length === 0 ? <div className="p-6"><EmptyState title="Belum ada pemain" description="Pendaftaran baru akan muncul di sini secara otomatis." /></div> : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[800px] text-left">
                    <thead className="bg-[#F5F8F7] font-mono text-[8px] uppercase tracking-widest text-teal-dark/40"><tr><th className="px-5 py-4">Pemain</th><th className="px-4 py-4">Sekolah</th><th className="px-4 py-4">XP</th><th className="px-4 py-4">Skor</th><th className="px-4 py-4">Terdaftar</th><th className="px-4 py-4">Aktivitas terakhir</th><th className="px-4 py-4">Detail</th></tr></thead>
                    <tbody className="divide-y divide-teal/5">
                      {players.map((player) => (
                        <tr key={player.id} className="text-xs transition hover:bg-teal-mist/25">
                          <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-mist font-display text-lg text-teal">{player.player_name[0]?.toUpperCase()}</span><span className="font-bold">{player.player_name}</span></div></td>
                          <td className="px-4 py-4 text-teal-dark/55">{player.school_name || '—'}</td>
                          <td className="px-4 py-4 font-mono font-semibold text-teal">{player.total_xp}</td>
                          <td className="px-4 py-4 font-mono">{player.total_score}</td>
                          <td className="px-4 py-4 text-teal-dark/50">{formatDate(player.created_at)}</td>
                          <td className="px-4 py-4 text-teal-dark/50">{formatDate(player.last_activity)}</td>
                          <td className="px-4 py-4"><button onClick={() => openPlayer(player.id)} className="rounded-lg bg-teal-mist px-3 py-2 text-[10px] font-bold text-teal hover:bg-teal hover:text-white">Lihat</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          )}

          {view === 'sessions' && (
            <Panel className="overflow-hidden">
              <div className="flex flex-col justify-between gap-4 border-b border-teal/10 p-5 sm:flex-row sm:items-center">
                <div><h2 className="font-display text-2xl">Sesi permainan</h2><p className="text-[10px] text-teal-dark/40">Riwayat pemasangan desktop dan ponsel</p></div>
                <select value={sessionFilter} onChange={(event) => setSessionFilter(event.target.value)} className="rounded-xl border border-teal/15 bg-white px-4 py-2.5 text-xs outline-none"><option value="all">Semua status</option><option value="active">Aktif</option><option value="waiting">Menunggu</option><option value="ended">Berakhir</option></select>
              </div>
              {filteredSessions.length === 0 ? <div className="p-6"><EmptyState title="Sesi tidak ditemukan" description="Sesi dibuat ketika pemain memulai petualangan." /></div> : (
                <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left"><thead className="bg-[#F5F8F7] font-mono text-[8px] uppercase tracking-widest text-teal-dark/40"><tr><th className="px-5 py-4">Sesi</th><th className="px-4 py-4">Pemain</th><th className="px-4 py-4">Status</th><th className="px-4 py-4">Kontroler</th><th className="px-4 py-4">Dimulai</th><th className="px-4 py-4">Aktivitas terakhir</th></tr></thead>
                  <tbody className="divide-y divide-teal/5">{filteredSessions.map((session) => (
                    <tr key={session.id} className="text-xs"><td className="px-5 py-4 font-mono text-[10px] text-teal">{session.id.slice(0, 8)}…</td><td className="px-4 py-4"><p className="font-bold">{session.player_name}</p><p className="text-[9px] text-teal-dark/40">{session.school_name || 'Penjelajah mandiri'}</p></td><td className="px-4 py-4"><span className={`rounded-full px-3 py-1 font-mono text-[8px] uppercase ${session.status === 'active' ? 'bg-green-100 text-green-700' : session.status === 'waiting' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{statusLabels[session.status] || session.status}</span></td><td className="px-4 py-4">{session.controller_connected ? <span className="flex items-center gap-1.5 text-green-700"><Smartphone size={14} /> Terhubung</span> : <span className="text-teal-dark/35">Tidak terhubung</span>}</td><td className="px-4 py-4 text-teal-dark/50">{formatDate(session.started_at)}</td><td className="px-4 py-4 text-teal-dark/50">{formatDate(session.last_activity_at)}</td></tr>
                  ))}</tbody></table></div>
              )}
            </Panel>
          )}

          {view === 'missions' && (
            <div className="grid gap-5 xl:grid-cols-3">
              {missions.map((mission) => (
                <Panel key={mission.id} className="p-6">
                  <div className="flex items-start justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-mist text-teal"><Award size={23} /></span><button onClick={() => toggleMission(mission)} className={`rounded-full px-3 py-1.5 font-mono text-[8px] uppercase tracking-wider ${mission.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{mission.is_active ? 'Aktif' : 'Nonaktif'}</button></div>
                  <p className="mt-5 font-mono text-[8px] uppercase tracking-widest text-teal">{mission.location}</p>
                  <h2 className="font-display mt-1 text-3xl">{mission.title}</h2>
                  <p className="mt-3 min-h-[60px] text-xs leading-5 text-teal-dark/55">{mission.description}</p>
                  <div className="mt-5 grid grid-cols-3 gap-2 border-t border-teal/10 pt-5 text-center">
                    <div><p className="font-display text-2xl">{mission.completions || 0}</p><p className="font-mono text-[7px] uppercase tracking-wider text-teal-dark/40">Selesai</p></div>
                    <div><p className="font-display text-2xl">{mission.average_score || 0}</p><p className="font-mono text-[7px] uppercase tracking-wider text-teal-dark/40">Rata-rata skor</p></div>
                    <div><p className="font-display text-2xl">{mission.reward_xp}</p><p className="font-mono text-[7px] uppercase tracking-wider text-teal-dark/40">Hadiah XP</p></div>
                  </div>
                </Panel>
              ))}
            </div>
          )}

          {view === 'activity' && (
            <Panel className="p-6"><div className="mb-5"><h2 className="font-display text-2xl">Monitor aktivitas</h2><p className="text-[10px] text-teal-dark/40">Peristiwa penting terbaru · bingkai gerakan sengaja tidak disimpan</p></div>{activities.length ? <ActivityList activities={activities} /> : <EmptyState title="Belum ada aktivitas" description="Pendaftaran, sesi, dan hasil misi akan muncul di sini." />}</Panel>
          )}

          {view === 'leaderboard' && (
            <div className="space-y-6">
              {leaderboard.length >= 3 && (
                <div className="grid items-end gap-4 md:grid-cols-3">
                  {[leaderboard[1], leaderboard[0], leaderboard[2]].map((player, index) => {
                    const rank = index === 0 ? 2 : index === 1 ? 1 : 3;
                    return (
                      <Panel key={player.id} className={`p-6 text-center ${rank === 1 ? 'border-2 border-lime md:-translate-y-3' : ''}`}>
                        <span className={`mx-auto grid place-items-center rounded-full font-display text-white ${rank === 1 ? 'h-20 w-20 bg-[#C49332] text-4xl' : 'h-16 w-16 bg-teal text-3xl'}`}>{rank}</span>
                        <Medal className={`mx-auto mt-3 ${rank === 1 ? 'text-[#C49332]' : 'text-teal/45'}`} size={22} />
                        <h3 className="font-display mt-2 text-2xl">{player.player_name}</h3>
                        <p className="text-[10px] text-teal-dark/45">{player.school_name || 'Penjelajah mandiri'}</p>
                        <p className="font-display mt-4 text-4xl text-teal">{player.total_score}</p>
                        <p className="font-mono text-[8px] uppercase tracking-widest text-teal-dark/40">{player.total_xp} XP · {player.missions_completed} misi</p>
                      </Panel>
                    );
                  })}
                </div>
              )}
              <Panel className="overflow-hidden">
                <div className="border-b border-teal/10 p-5"><h2 className="font-display text-2xl">Papan peringkat pulau</h2><p className="text-[10px] text-teal-dark/40">Diperingkat berdasarkan skor misi yang benar-benar tersimpan</p></div>
                {leaderboard.length === 0 ? <div className="p-6"><EmptyState title="Belum ada skor" description="Selesaikan misi edukasi untuk tampil di papan peringkat." /></div> : (
                  <div className="divide-y divide-teal/5">
                    {leaderboard.map((player, index) => (
                      <div key={player.id} className="flex items-center gap-4 px-5 py-4">
                        <span className={`grid h-9 w-9 place-items-center rounded-xl font-mono text-xs font-bold ${index < 3 ? 'bg-lime text-teal-dark' : 'bg-teal-mist text-teal'}`}>{index + 1}</span>
                        <span className="grid h-10 w-10 place-items-center rounded-full bg-teal font-display text-xl text-white">{player.player_name[0]?.toUpperCase()}</span>
                        <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{player.player_name}</p><p className="flex items-center gap-1 text-[9px] text-teal-dark/40"><School size={10} /> {player.school_name || 'Penjelajah mandiri'}</p></div>
                        <div className="hidden text-right sm:block"><p className="font-mono text-xs text-teal">{player.total_xp} XP</p><p className="text-[9px] text-teal-dark/40">{player.missions_completed} misi</p></div>
                        <div className="w-20 text-right"><p className="font-display text-2xl">{player.total_score}</p><p className="font-mono text-[7px] uppercase tracking-widest text-teal-dark/35">poin</p></div>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          )}
        </main>
      </div>

      <Modal open={Boolean(selectedPlayer)} onClose={() => setSelectedPlayer(null)} title="Detail pemain" maxWidth="max-w-2xl">
        {selectedPlayer && (
          <div className="p-6">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-teal font-display text-3xl text-white">{selectedPlayer.player.player_name[0]?.toUpperCase()}</span>
              <div><h3 className="font-display text-3xl">{selectedPlayer.player.player_name}</h3><p className="text-xs text-teal-dark/50">{selectedPlayer.player.school_name || 'Penjelajah mandiri'} · bergabung {formatDate(selectedPlayer.player.created_at)}</p></div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-teal-mist p-4 text-center"><p className="font-display text-3xl text-teal">{selectedPlayer.player.total_xp}</p><p className="font-mono text-[8px] uppercase text-teal-dark/45">Total XP</p></div>
              <div className="rounded-2xl bg-lime/40 p-4 text-center"><p className="font-display text-3xl text-teal-dark">{selectedPlayer.player.total_score}</p><p className="font-mono text-[8px] uppercase text-teal-dark/45">Skor</p></div>
              <div className="rounded-2xl bg-[#F4E8C8] p-4 text-center"><p className="font-display text-3xl text-teal-dark">{selectedPlayer.sessions.length}</p><p className="font-mono text-[8px] uppercase text-teal-dark/45">Sesi</p></div>
            </div>
            <h4 className="font-display mt-6 text-xl">Riwayat misi</h4>
            {selectedPlayer.missions.length === 0 ? <p className="mt-2 text-xs text-teal-dark/45">Belum ada misi yang dimulai.</p> : <div className="mt-3 space-y-2">{selectedPlayer.missions.map((mission: any) => <div key={mission.mission_code} className="flex items-center justify-between rounded-xl bg-[#F5F8F7] p-3 text-xs"><span className="font-bold">{mission.title}</span><span className={mission.status === 'completed' ? 'text-green-700' : 'text-amber-700'}>{mission.status === 'completed' ? `Selesai · ${mission.score}` : 'Sedang berlangsung'}</span></div>)}</div>}
            <h4 className="font-display mt-6 text-xl">Riwayat sesi</h4>
            <div className="mt-3 max-h-48 space-y-2 overflow-auto">{selectedPlayer.sessions.map((session: any) => <div key={session.id} className="flex items-center justify-between rounded-xl border border-teal/10 p-3 text-[10px]"><span className="font-mono text-teal">{session.id.slice(0, 8)}…</span><span>{formatDate(session.started_at)}</span><Badge className={session.status === 'active' ? 'bg-green-100 text-green-700' : ''}>{statusLabels[session.status] || session.status}</Badge></div>)}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ActivityList({ activities, compact = false }: { activities: any[]; compact?: boolean }) {
  const iconFor = (type: string) => {
    if (type.includes('mission')) return Award;
    if (type.includes('controller')) return Smartphone;
    if (type.includes('session')) return Gamepad2;
    if (type.includes('player')) return UserRound;
    return Zap;
  };
  return (
    <div className={compact ? 'space-y-3' : 'space-y-1'}>
      {activities.map((activity) => {
        const Icon = iconFor(activity.activity_type);
        return (
          <div key={activity.id} className={`flex items-start gap-3 ${compact ? '' : 'rounded-xl p-3 transition hover:bg-teal-mist/25'}`}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-mist text-teal"><Icon size={16} /></span>
            <div className="min-w-0 flex-1"><p className="text-xs leading-5 text-teal-dark/75">{activity.activity_description}</p><p className="mt-0.5 flex items-center gap-1 font-mono text-[8px] uppercase tracking-wider text-teal-dark/35"><Clock3 size={9} /> {formatDate(activity.created_at)}</p></div>
          </div>
        );
      })}
    </div>
  );
}