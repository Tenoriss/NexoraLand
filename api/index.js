import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { createClient } from '@supabase/supabase-js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

function getDb() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi.');
  }
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const cleanText = (value, max = 120) => String(value ?? '').trim().slice(0, max);
const nowIso = () => new Date().toISOString();
const parseConfig = (value) => {
  if (value && typeof value === 'object') return value;
  try {
    return JSON.parse(value || '{}');
  } catch {
    return {};
  }
};

function requestOrigin(req) {
  const proto = (req.get('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const host = (req.get('x-forwarded-host') || req.get('host') || 'nexora-land.vercel.app').split(',')[0].trim();
  return `${proto}://${host}`;
}

function controllerUrlFor(req, sessionId, token) {
  const base = (process.env.PUBLIC_BASE_URL || requestOrigin(req)).replace(/\/$/, '');
  return `${base}/controller?session=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token)}`;
}

async function logActivity(sb, { playerId = null, sessionId = null, type, description }) {
  await sb.from('activity_logs').insert({
    player_id: playerId,
    session_id: sessionId,
    activity_type: type,
    activity_description: description,
  });
}

async function getPlayer(sb, id) {
  const { data } = await sb.from('players').select('*').eq('id', id).maybeSingle();
  if (!data) return null;
  return { ...data, character_config: parseConfig(data.character_config) };
}

async function grantStarterInventory(sb, playerId) {
  const starterCodes = ['explorer-backpack', 'compass', 'coconut-water', 'star-fruit'];
  const { data: items } = await sb.from('inventory_items').select('id, item_code').in('item_code', starterCodes);
  if (!items?.length) return;
  const rows = items.map((item) => ({
    player_id: playerId,
    item_id: item.id,
    quantity: item.item_code === 'coconut-water' || item.item_code === 'star-fruit' ? 2 : 1,
    is_equipped: item.item_code === 'explorer-backpack' ? 1 : 0,
  }));
  await sb.from('player_inventory').upsert(rows, { onConflict: 'player_id,item_id', ignoreDuplicates: true });
}

async function requireAdmin(req, res, next) {
  try {
    const sb = getDb();
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Autentikasi admin diperlukan.' });

    const { data: session } = await sb
      .from('admin_sessions')
      .select('username, expires_at')
      .eq('token', token)
      .maybeSingle();

    if (!session || Number(session.expires_at) < Date.now()) {
      await sb.from('admin_sessions').delete().eq('token', token);
      return res.status(401).json({ error: 'Autentikasi admin diperlukan.' });
    }
    req.admin = session;
    next();
  } catch (err) {
    next(err);
  }
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'nexora-vercel', time: nowIso(), supabase: Boolean(supabaseUrl && supabaseKey) });
});

app.get('/api/network', (req, res) => {
  const origin = requestOrigin(req);
  res.json({
    lanAddress: new URL(origin).hostname,
    addresses: [],
    usbNetworkCandidates: [],
    publicBaseUrl: process.env.PUBLIC_BASE_URL || origin,
    clientPort: 443,
    backendPort: 443,
    usbPort: 443,
  });
});

app.post('/api/players/register', wrap(async (req, res) => {
  const sb = getDb();
  const playerName = cleanText(req.body.playerName, 40);
  const schoolName = cleanText(req.body.schoolName, 80);
  if (playerName.length < 2) {
    return res.status(400).json({ error: 'Nama pemain harus terdiri dari minimal 2 karakter.' });
  }

  const id = crypto.randomUUID();
  const config = {
    gender: 'boy',
    style: 'trailblazer',
    hairStyle: 'classic',
    hatStyle: 'explorer',
    skin: '#C98D64',
    shirt: '#00A7C4',
    pants: '#003641',
    hair: '#2B2118',
    hat: true,
  };

  const { error } = await sb.from('players').insert({
    id,
    player_name: playerName,
    school_name: schoolName || null,
    character_config: JSON.stringify(config),
    created_at: nowIso(),
    updated_at: nowIso(),
  });
  if (error) throw error;

  await grantStarterInventory(sb, id);
  await logActivity(sb, {
    playerId: id,
    type: 'player_registered',
    description: `${playerName} bergabung dengan NEXORA${schoolName ? ` dari ${schoolName}` : ''}.`,
  });

  res.status(201).json({ player: await getPlayer(sb, id) });
}));

app.get('/api/players', wrap(async (req, res) => {
  const sb = getDb();
  const { data: players, error } = await sb
    .from('players')
    .select('id, player_name, school_name, total_xp, total_score, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  res.json({ players: players || [] });
}));

app.get('/api/players/:id', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });
  res.json({ player });
}));

app.patch('/api/players/:id', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });

  const playerName = req.body.playerName === undefined ? player.player_name : cleanText(req.body.playerName, 40);
  const schoolName = req.body.schoolName === undefined ? player.school_name : cleanText(req.body.schoolName, 80);
  const config = req.body.characterConfig === undefined ? player.character_config : req.body.characterConfig;

  if (playerName.length < 2) return res.status(400).json({ error: 'Nama pemain tidak valid.' });
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return res.status(400).json({ error: 'Konfigurasi karakter harus berupa objek.' });
  }

  const { error } = await sb
    .from('players')
    .update({
      player_name: playerName,
      school_name: schoolName || null,
      character_config: JSON.stringify(config),
      updated_at: nowIso(),
    })
    .eq('id', player.id);
  if (error) throw error;

  res.json({ player: await getPlayer(sb, player.id) });
}));

app.post('/api/sessions', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, cleanText(req.body.playerId, 80));
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });

  const id = crypto.randomUUID();
  const token = crypto.randomBytes(24).toString('base64url');
  const timestamp = nowIso();

  const { error } = await sb.from('game_sessions').insert({
    id,
    player_id: player.id,
    session_token: token,
    status: 'waiting',
    controller_connected: 0,
    started_at: timestamp,
    last_activity_at: timestamp,
  });
  if (error) throw error;

  await logActivity(sb, {
    playerId: player.id,
    sessionId: id,
    type: 'session_created',
    description: `${player.player_name} membuat sesi pulau baru.`,
  });

  res.status(201).json({
    session: {
      id,
      token,
      status: 'waiting',
      controllerConnected: false,
      controllerUrl: controllerUrlFor(req, id, token),
    },
  });
}));

app.post('/api/sessions/:id/usb', (req, res) => {
  res.status(409).json({
    ok: false,
    code: 'ADB_NOT_FOUND',
    error: 'Mode USB lokal (adb) hanya tersedia saat menjalankan server lokal di laptop. Gunakan tab Wi-Fi / QR untuk koneksi jarak jauh.',
  });
});

app.get('/api/sessions/:id', wrap(async (req, res) => {
  const sb = getDb();
  const { data: session } = await sb
    .from('game_sessions')
    .select('*, players(player_name, school_name)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!session) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });

  const { session_token: token, players: pInfo, ...rest } = session;
  res.json({
    session: {
      ...rest,
      player_name: pInfo?.player_name || 'Penjelajah',
      school_name: pInfo?.school_name || null,
      controller_connected: Boolean(session.controller_connected),
      controllerUrl: controllerUrlFor(req, session.id, token),
    },
  });
}));

app.post('/api/sessions/:id/end', wrap(async (req, res) => {
  const sb = getDb();
  const { data: session } = await sb
    .from('game_sessions')
    .select('id, player_id, players(player_name)')
    .eq('id', req.params.id)
    .maybeSingle();
  if (!session) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });

  await sb
    .from('game_sessions')
    .update({ status: 'ended', controller_connected: 0, ended_at: nowIso(), last_activity_at: nowIso() })
    .eq('id', session.id);

  await logActivity(sb, {
    playerId: session.player_id,
    sessionId: session.id,
    type: 'session_ended',
    description: `${session.players?.player_name || 'Penjelajah'} mengakhiri sesi pulau.`,
  });
  res.json({ ok: true });
}));

app.get('/api/missions', wrap(async (req, res) => {
  const sb = getDb();
  const { data: missions, error } = await sb.from('missions').select('*').eq('is_active', 1).order('id');
  if (error) throw error;
  res.json({ missions: missions || [] });
}));

app.get('/api/players/:id/missions', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });

  const [{ data: missions }, { data: progress }] = await Promise.all([
    sb.from('missions').select('*').eq('is_active', 1).order('id'),
    sb.from('player_missions').select('*').eq('player_id', player.id),
  ]);

  const byMission = new Map((progress || []).map((pm) => [pm.mission_id, pm]));
  const combined = (missions || []).map((m) => {
    const pm = byMission.get(m.id);
    return {
      ...m,
      player_status: pm?.status || 'not_started',
      player_score: pm?.score || 0,
      completed_at: pm?.completed_at || null,
    };
  });
  res.json({ missions: combined });
}));

app.post('/api/missions/:id/start', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, cleanText(req.body.playerId, 80));
  const { data: mission } = await sb.from('missions').select('*').eq('id', Number(req.params.id)).eq('is_active', 1).maybeSingle();
  if (!player || !mission) return res.status(404).json({ error: 'Pemain atau misi tidak ditemukan.' });

  await sb
    .from('player_missions')
    .upsert({ player_id: player.id, mission_id: mission.id, status: 'in_progress', score: 0 }, { onConflict: 'player_id,mission_id', ignoreDuplicates: true });

  await logActivity(sb, {
    playerId: player.id,
    sessionId: req.body.sessionId || null,
    type: 'mission_started',
    description: `${player.player_name} memulai ${mission.title}.`,
  });
  res.json({ ok: true, status: 'in_progress' });
}));

app.post('/api/missions/:id/complete', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, cleanText(req.body.playerId, 80));
  const { data: mission } = await sb.from('missions').select('*').eq('id', Number(req.params.id)).eq('is_active', 1).maybeSingle();
  if (!player || !mission) return res.status(404).json({ error: 'Pemain atau misi tidak ditemukan.' });

  if (mission.mission_code === 'input-process-output') {
    const evidence = Array.isArray(req.body.evidence) ? req.body.evidence : [];
    if (!['input', 'process', 'output'].every((item) => evidence.includes(item))) {
      return res.status(400).json({ error: 'Temukan ketiga stasiun IPO sebelum menyelesaikan misi ini.' });
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(Number(req.body.score ?? 100))));
  const { data: existing } = await sb
    .from('player_missions')
    .select('*')
    .eq('player_id', player.id)
    .eq('mission_id', mission.id)
    .maybeSingle();

  const firstCompletion = !existing || existing.status !== 'completed';
  if (existing) {
    await sb
      .from('player_missions')
      .update({
        status: 'completed',
        score: Math.max(existing.score || 0, score),
        completed_at: existing.completed_at || nowIso(),
      })
      .eq('id', existing.id);
  } else {
    await sb.from('player_missions').insert({
      player_id: player.id,
      mission_id: mission.id,
      status: 'completed',
      score,
      completed_at: nowIso(),
    });
  }

  if (firstCompletion) {
    await sb
      .from('players')
      .update({
        total_xp: (player.total_xp || 0) + mission.reward_xp,
        total_score: (player.total_score || 0) + score,
        updated_at: nowIso(),
      })
      .eq('id', player.id);
  }

  await logActivity(sb, {
    playerId: player.id,
    sessionId: req.body.sessionId || null,
    type: 'mission_completed',
    description: `${player.player_name} menyelesaikan ${mission.title} dengan skor ${score}.`,
  });

  res.json({
    ok: true,
    firstCompletion,
    rewardXp: firstCompletion ? mission.reward_xp : 0,
    score,
    player: await getPlayer(sb, player.id),
  });
}));

app.get('/api/players/:id/inventory', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });

  const { data: rows, error } = await sb
    .from('player_inventory')
    .select('quantity, is_equipped, inventory_items(*)')
    .eq('player_id', player.id)
    .gt('quantity', 0);
  if (error) throw error;

  const orderWeight = { Gear: 1, Consumables: 2, Relics: 3 };
  const items = (rows || [])
    .filter((r) => r.inventory_items)
    .map((r) => ({
      ...r.inventory_items,
      quantity: r.quantity,
      is_equipped: Boolean(r.is_equipped),
    }))
    .sort((a, b) => (orderWeight[a.category] || 9) - (orderWeight[b.category] || 9) || a.id - b.id);

  res.json({ items });
}));

app.post('/api/players/:id/inventory/equip', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });
  const itemId = Number(req.body.itemId);
  const equipped = Boolean(req.body.equipped);

  const { data: row } = await sb
    .from('player_inventory')
    .select('id, quantity, inventory_items(category)')
    .eq('player_id', player.id)
    .eq('item_id', itemId)
    .gt('quantity', 0)
    .maybeSingle();

  if (!row) return res.status(404).json({ error: 'Barang inventaris tidak ditemukan.' });
  if (row.inventory_items?.category === 'Consumables') {
    return res.status(400).json({ error: 'Barang konsumsi tidak dapat dipakai.' });
  }

  await sb.from('player_inventory').update({ is_equipped: equipped ? 1 : 0 }).eq('id', row.id);
  res.json({ ok: true, itemId, equipped });
}));

app.post('/api/players/:id/inventory/use', wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });
  const itemId = Number(req.body.itemId);

  const { data: row } = await sb
    .from('player_inventory')
    .select('id, quantity, inventory_items(item_name, category, effect_value)')
    .eq('player_id', player.id)
    .eq('item_id', itemId)
    .maybeSingle();

  if (!row || row.quantity < 1) return res.status(404).json({ error: 'Barang tidak tersedia.' });
  if (row.inventory_items?.category !== 'Consumables') {
    return res.status(400).json({ error: 'Barang ini tidak dapat dikonsumsi.' });
  }

  const effectValue = Number(row.inventory_items.effect_value || 0);
  await Promise.all([
    sb.from('player_inventory').update({ quantity: row.quantity - 1 }).eq('id', row.id),
    sb.from('players').update({ total_xp: (player.total_xp || 0) + effectValue, updated_at: nowIso() }).eq('id', player.id),
    logActivity(sb, {
      playerId: player.id,
      type: 'item_used',
      description: `${player.player_name} menggunakan ${row.inventory_items.item_name} dan mendapat ${effectValue} XP.`,
    }),
  ]);

  res.json({ ok: true, player: await getPlayer(sb, player.id) });
}));

app.post('/api/admin/login', wrap(async (req, res) => {
  const sb = getDb();
  const username = cleanText(req.body.username, 60);
  const password = String(req.body.password ?? '');
  const { data: admin } = await sb.from('admins').select('*').eq('username', username).maybeSingle();
  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    return res.status(401).json({ error: 'Nama pengguna atau kata sandi salah.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 12;
  await sb.from('admin_sessions').delete().lt('expires_at', Date.now());
  await sb.from('admin_sessions').insert({ token, username, expires_at: expiresAt });

  res.json({ token, username });
}));

app.post('/api/admin/logout', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const token = (req.get('authorization') || '').replace(/^Bearer /, '');
  if (token) await sb.from('admin_sessions').delete().eq('token', token);
  res.json({ ok: true });
}));

app.get('/api/admin/dashboard', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const [
    { count: totalPlayers },
    { count: totalSessions },
    { count: activeSessions },
    { count: connectedControllers },
    { data: completedPm },
    { data: missions },
    { data: allPm },
    { data: recentActs },
  ] = await Promise.all([
    sb.from('players').select('*', { count: 'exact', head: true }),
    sb.from('game_sessions').select('*', { count: 'exact', head: true }),
    sb.from('game_sessions').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    sb.from('game_sessions').select('*', { count: 'exact', head: true }).eq('controller_connected', 1).neq('status', 'ended'),
    sb.from('player_missions').select('score').eq('status', 'completed'),
    sb.from('missions').select('*').order('id'),
    sb.from('player_missions').select('mission_id, status, score'),
    sb.from('activity_logs').select('created_at').order('created_at', { ascending: false }).limit(500),
  ]);

  const completedScores = (completedPm || []).map((r) => Number(r.score || 0));
  const avgScore = completedScores.length
    ? Math.round(completedScores.reduce((a, b) => a + b, 0) / completedScores.length)
    : 0;

  const dayCounts = new Map();
  for (const row of recentActs || []) {
    const day = String(row.created_at || '').slice(0, 10);
    if (day) dayCounts.set(day, (dayCounts.get(day) || 0) + 1);
  }
  const activityByDay = Array.from({ length: 7 }, (_, index) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (6 - index));
    const day = d.toISOString().slice(0, 10);
    return { day, count: dayCounts.get(day) || 0 };
  });

  const missionStats = (missions || []).map((m) => {
    const rows = (allPm || []).filter((pm) => pm.mission_id === m.id);
    const done = rows.filter((pm) => pm.status === 'completed');
    const avg = done.length ? Math.round(done.reduce((s, r) => s + Number(r.score || 0), 0) / done.length) : 0;
    return {
      id: m.id,
      title: m.title,
      mission_code: m.mission_code,
      attempts: rows.length,
      completions: done.length,
      average_score: avg,
    };
  });

  const scoreDistribution = [
    { label: '0–20', min: 0, max: 20 },
    { label: '21–40', min: 21, max: 40 },
    { label: '41–60', min: 41, max: 60 },
    { label: '61–80', min: 61, max: 80 },
    { label: '81–100', min: 81, max: 100 },
  ].map((b) => ({
    label: b.label,
    count: completedScores.filter((s) => s >= b.min && s <= b.max).length,
  }));

  res.json({
    stats: {
      totalPlayers: totalPlayers || 0,
      totalSessions: totalSessions || 0,
      activeSessions: activeSessions || 0,
      connectedControllers: connectedControllers || 0,
      completedMissions: completedScores.length,
      averageScore: avgScore,
    },
    activityByDay,
    missionStats,
    scoreDistribution,
  });
}));

app.get('/api/admin/players', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const search = cleanText(req.query.search, 60).toLowerCase();
  const { data: players } = await sb.from('players').select('*').order('created_at', { ascending: false }).limit(200);
  const filtered = (players || [])
    .filter(
      (p) =>
        !search ||
        String(p.player_name || '').toLowerCase().includes(search) ||
        String(p.school_name || '').toLowerCase().includes(search),
    )
    .map((p) => ({ ...p, character_config: parseConfig(p.character_config), last_activity: p.updated_at }));
  res.json({ players: filtered });
}));

app.get('/api/admin/players/:id', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const player = await getPlayer(sb, req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });
  const [{ data: sessions }, { data: pmRows }] = await Promise.all([
    sb.from('game_sessions').select('*').eq('player_id', player.id).order('started_at', { ascending: false }),
    sb.from('player_missions').select('status, score, completed_at, missions(title, mission_code)').eq('player_id', player.id),
  ]);
  const missions = (pmRows || []).map((r) => ({
    title: r.missions?.title,
    mission_code: r.missions?.mission_code,
    status: r.status,
    score: r.score,
    completed_at: r.completed_at,
  }));
  res.json({ player, sessions: sessions || [], missions });
}));

app.get('/api/admin/sessions', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const { data: rows } = await sb
    .from('game_sessions')
    .select('*, players(player_name, school_name)')
    .order('started_at', { ascending: false })
    .limit(200);
  const sessions = (rows || []).map((s) => ({
    ...s,
    player_name: s.players?.player_name || 'Penjelajah',
    school_name: s.players?.school_name || null,
    controller_connected: Boolean(s.controller_connected),
  }));
  res.json({ sessions });
}));

app.get('/api/admin/missions', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const [{ data: missions }, { data: allPm }] = await Promise.all([
    sb.from('missions').select('*').order('id'),
    sb.from('player_missions').select('mission_id, status, score'),
  ]);
  const result = (missions || []).map((m) => {
    const rows = (allPm || []).filter((pm) => pm.mission_id === m.id);
    const done = rows.filter((pm) => pm.status === 'completed');
    const avg = done.length ? Math.round(done.reduce((s, r) => s + Number(r.score || 0), 0) / done.length) : 0;
    return { ...m, attempts: rows.length, completions: done.length, average_score: avg };
  });
  res.json({ missions: result });
}));

app.patch('/api/admin/missions/:id', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const { data: mission } = await sb.from('missions').select('*').eq('id', Number(req.params.id)).maybeSingle();
  if (!mission) return res.status(404).json({ error: 'Misi tidak ditemukan.' });
  const isActive = req.body.isActive === undefined ? mission.is_active : req.body.isActive ? 1 : 0;
  await sb.from('missions').update({ is_active: isActive }).eq('id', mission.id);
  res.json({ ok: true, isActive: Boolean(isActive) });
}));

app.get('/api/admin/activities', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const { data: rows } = await sb
    .from('activity_logs')
    .select('*, players(player_name)')
    .order('created_at', { ascending: false })
    .limit(100);
  const activities = (rows || []).map((a) => ({
    ...a,
    player_name: a.players?.player_name || null,
  }));
  res.json({ activities });
}));

app.get('/api/admin/leaderboard', requireAdmin, wrap(async (req, res) => {
  const sb = getDb();
  const [{ data: players }, { data: pmRows }] = await Promise.all([
    sb
      .from('players')
      .select('id, player_name, school_name, total_xp, total_score, created_at')
      .order('total_score', { ascending: false })
      .order('total_xp', { ascending: false })
      .limit(50),
    sb.from('player_missions').select('player_id, status').eq('status', 'completed'),
  ]);
  const counts = new Map();
  for (const r of pmRows || []) {
    counts.set(r.player_id, (counts.get(r.player_id) || 0) + 1);
  }
  const leaderboard = (players || []).map((p) => ({
    ...p,
    missions_completed: counts.get(p.id) || 0,
  }));
  res.json({ players: leaderboard });
}));

app.use((req, res) => res.status(404).json({ error: 'Rute API tidak ditemukan.' }));

app.use((error, req, res, _next) => {
  console.error('[api/vercel] error:', error);
  res.status(500).json({ error: error?.message || 'Terjadi kesalahan server.' });
});

export default app;
