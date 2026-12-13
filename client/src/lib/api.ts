export interface CharacterConfig {
  gender?: 'boy' | 'girl';
  style: string;
  spriteId?: string;
  skin: string;
  shirt: string;
  pants: string;
  hair: string;
  hat: boolean;
  hairStyle?: string;
  hatStyle?: string;
}

export interface Player {
  id: string;
  player_name: string;
  school_name: string | null;
  character_config: CharacterConfig;
  total_xp: number;
  total_score: number;
  created_at: string;
  updated_at?: string;
}

export interface UsbDevice {
  serial: string;
  state: string;
}

export interface UsbControllerResult {
  ok: boolean;
  code: string;
  error?: string;
  detail?: string;
  message?: string;
  device?: string;
  opened?: boolean;
  devices?: UsbDevice[];
  port: number;
  controllerUrl: string;
  command: string;
}

export interface GameSession {
  id: string;
  token: string;
  status: 'waiting' | 'active' | 'ended';
  controllerConnected: boolean;
  controllerUrl: string;
}

export interface Mission {
  id: number;
  mission_code: string;
  title: string;
  description: string;
  location: string;
  reward_xp: number;
  is_active: number;
  player_status?: 'not_started' | 'in_progress' | 'completed';
  player_score?: number;
  completed_at?: string | null;
}

export interface InventoryItem {
  id: number;
  item_code: string;
  item_name: string;
  category: 'Gear' | 'Consumables' | 'Relics';
  description: string;
  icon: string;
  effect_value: number;
  quantity: number;
  is_equipped: boolean;
}

export interface DashboardData {
  stats: {
    totalPlayers: number;
    totalSessions: number;
    activeSessions: number;
    connectedControllers: number;
    completedMissions: number;
    averageScore: number;
  };
  activityByDay: { day: string; count: number }[];
  missionStats: {
    id: number;
    title: string;
    mission_code: string;
    attempts: number;
    completions: number;
    average_score: number;
  }[];
  scoreDistribution: { label: string; count: number }[];
}

const API_ROOT = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request<T>(path: string, options: RequestInit = {}, adminToken?: string): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (adminToken) headers.set('Authorization', `Bearer ${adminToken}`);

  const response = await fetch(`${API_ROOT}/api${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`) as Error & { status?: number; data?: any };
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data as T;
}

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });
const patch = (body: unknown): RequestInit => ({ method: 'PATCH', body: JSON.stringify(body) });

export const api = {
  register: (playerName: string, schoolName: string) =>
    request<{ player: Player }>('/players/register', post({ playerName, schoolName })),
  getPlayer: (id: string) => request<{ player: Player }>(`/players/${id}`),
  updatePlayer: (id: string, body: { playerName?: string; schoolName?: string; characterConfig?: CharacterConfig }) =>
    request<{ player: Player }>(`/players/${id}`, patch(body)),
  createSession: (playerId: string) =>
    request<{ session: GameSession }>('/sessions', post({ playerId })),
  getSession: (id: string) => request<{ session: GameSession & { player_name: string } }>(`/sessions/${id}`),
  endSession: (id: string) => request<{ ok: boolean }>(`/sessions/${id}/end`, post({})),
  getMissions: () => request<{ missions: Mission[] }>('/missions'),
  getPlayerMissions: (playerId: string) =>
    request<{ missions: Mission[] }>(`/players/${playerId}/missions`),
  startMission: (missionId: number, playerId: string, sessionId?: string) =>
    request<{ ok: boolean }>(`/missions/${missionId}/start`, post({ playerId, sessionId })),
  completeMission: (
    missionId: number,
    body: { playerId: string; sessionId?: string; score: number; evidence?: string[] },
  ) =>
    request<{ ok: boolean; firstCompletion: boolean; rewardXp: number; score: number; player: Player }>(
      `/missions/${missionId}/complete`,
      post(body),
    ),
  getInventory: (playerId: string) => request<{ items: InventoryItem[] }>(`/players/${playerId}/inventory`),
  equipItem: (playerId: string, itemId: number, equipped: boolean) =>
    request<{ ok: boolean }>(`/players/${playerId}/inventory/equip`, post({ itemId, equipped })),
  useItem: (playerId: string, itemId: number) =>
    request<{ ok: boolean; player: Player }>(`/players/${playerId}/inventory/use`, post({ itemId })),
  getNetwork: () => request<{ lanAddress: string; addresses: { name: string; address: string }[]; usbNetworkCandidates: { name: string; address: string; reason?: string }[]; publicBaseUrl: string; clientPort: number; backendPort: number; usbPort: number }>('/network'),
  enableUsbController: (sessionId: string, token: string, serial = '') =>
    request<UsbControllerResult>(`/sessions/${sessionId}/usb`, post({ token, serial })),
  adminLogin: (username: string, password: string) =>
    request<{ token: string; username: string }>('/admin/login', post({ username, password })),
  adminDashboard: (token: string) => request<DashboardData>('/admin/dashboard', {}, token),
  adminPlayers: (token: string, search = '') =>
    request<{ players: any[] }>(`/admin/players?search=${encodeURIComponent(search)}`, {}, token),
  adminPlayerDetail: (token: string, id: string) =>
    request<{ player: any; sessions: any[]; missions: any[] }>(`/admin/players/${id}`, {}, token),
  adminSessions: (token: string) => request<{ sessions: any[] }>('/admin/sessions', {}, token),
  adminMissions: (token: string) => request<{ missions: any[] }>('/admin/missions', {}, token),
  setMissionActive: (token: string, id: number, isActive: boolean) =>
    request<{ ok: boolean }>(`/admin/missions/${id}`, patch({ isActive }), token),
  adminActivities: (token: string) => request<{ activities: any[] }>('/admin/activities', {}, token),
  adminLeaderboard: (token: string) => request<{ players: any[] }>('/admin/leaderboard', {}, token),
};

export function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}