import express from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, logActivity, now } from '../database/db.js';
import { grantStarterInventory } from '../database/initialize.js';
import { createControllerUrl, createUsbControllerUrl, getLanAddress, getNetworkCandidates, getPublicBaseUrl, getUsbNetworkCandidates } from '../utils/network.js';
import { controllerPort, enableUsbController } from '../utils/usb.js';
import { issueAdminToken, requireAdmin, revokeAdminToken } from '../middleware/auth.js';

export const api = express.Router();

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const cleanText = (value, max = 120) => String(value ?? '').trim().slice(0, max);
const parseConfig = (value) => {
  try {
    return JSON.parse(value || '{}');
  } catch {
    return {};
  }
};

function getPlayer(id) {
  const player = db.prepare('SELECT * FROM players WHERE id = ?').get(id);
  if (!player) return null;
  return { ...player, character_config: parseConfig(player.character_config) };
}

function getSession(id) {
  return db.prepare(
    `SELECT s.*, p.player_name, p.school_name
     FROM game_sessions s JOIN players p ON p.id = s.player_id WHERE s.id = ?`,
  ).get(id);
}

function requirePlayer(req, res) {
  const player = getPlayer(req.params.id || req.body.playerId);
  if (!player) {
    res.status(404).json({ error: 'Pemain tidak ditemukan.' });
    return null;
  }
  return player;
}

api.get('/health', (req, res) => {
  res.json({ ok: true, service: 'nexora', time: now() });
});

api.get('/network', (req, res) => {
  res.json({
    lanAddress: getLanAddress(),
    addresses: getNetworkCandidates(),
    usbNetworkCandidates: getUsbNetworkCandidates(),
    publicBaseUrl: getPublicBaseUrl(req),
    clientPort: Number(process.env.CLIENT_PORT || 5173),
    backendPort: Number(process.env.PORT || 3001),
    usbPort: controllerPort(),
  });
});

// Players
api.post('/players/register', (req, res) => {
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

  db.transaction(() => {
    db.prepare(
      `INSERT INTO players (id, player_name, school_name, character_config, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(id, playerName, schoolName || null, JSON.stringify(config), now(), now());
    grantStarterInventory(id);
    logActivity({
      playerId: id,
      type: 'player_registered',
      description: `${playerName} bergabung dengan NEXORA${schoolName ? ` dari ${schoolName}` : ''}.`,
    });
  })();

  res.status(201).json({ player: getPlayer(id) });
});

api.get('/players', (req, res) => {
  const players = db
    .prepare('SELECT id, player_name, school_name, total_xp, total_score, created_at FROM players ORDER BY created_at DESC LIMIT 200')
    .all();
  res.json({ players });
});

api.get('/players/:id', (req, res) => {
  const player = requirePlayer(req, res);
  if (player) res.json({ player });
});

api.patch('/players/:id', (req, res) => {
  const player = requirePlayer(req, res);
  if (!player) return;

  const playerName = req.body.playerName === undefined ? player.player_name : cleanText(req.body.playerName, 40);
  const schoolName = req.body.schoolName === undefined ? player.school_name : cleanText(req.body.schoolName, 80);
  const config = req.body.characterConfig === undefined ? player.character_config : req.body.characterConfig;

  if (playerName.length < 2) return res.status(400).json({ error: 'Nama pemain tidak valid.' });
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return res.status(400).json({ error: 'Konfigurasi karakter harus berupa objek.' });
  }

  db.prepare(
    `UPDATE players SET player_name = ?, school_name = ?, character_config = ?, updated_at = ? WHERE id = ?`,
  ).run(playerName, schoolName || null, JSON.stringify(config), now(), player.id);

  res.json({ player: getPlayer(player.id) });
});

// Game sessions
api.post('/sessions', (req, res) => {
  const player = getPlayer(cleanText(req.body.playerId, 80));
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });

  const id = crypto.randomUUID();
  const token = crypto.randomBytes(24).toString('base64url');
  const timestamp = now();

  db.prepare(
    `INSERT INTO game_sessions
      (id, player_id, session_token, status, controller_connected, started_at, last_activity_at)
     VALUES (?, ?, ?, 'waiting', 0, ?, ?)`,
  ).run(id, player.id, token, timestamp, timestamp);

  logActivity({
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
      controllerUrl: createControllerUrl(req, id, token),
    },
  });
});

api.post('/sessions/:id/usb', asyncHandler(async (req, res) => {
  const session = db.prepare('SELECT * FROM game_sessions WHERE id = ?').get(req.params.id);
  const token = cleanText(req.body?.token, 200);

  if (!session || session.status === 'ended' || !token || token !== session.session_token) {
    return res.status(403).json({
      ok: false,
      code: 'INVALID_SESSION',
      error: 'Sesi tidak valid atau telah berakhir. Buka ulang pairing dari laptop.',
    });
  }

  const port = controllerPort();
  const controllerUrl = createUsbControllerUrl(session.id, session.session_token, port);
  const result = await enableUsbController({
    port,
    serial: cleanText(req.body?.serial, 160),
    openUrl: controllerUrl,
  });
  const command = `adb reverse tcp:${port} tcp:${port}`;

  if (!result.ok) {
    const status = result.code === 'ADB_NOT_FOUND' ? 503 : 409;
    return res.status(status).json({ ...result, controllerUrl, command });
  }

  logActivity({
    playerId: session.player_id,
    sessionId: session.id,
    type: 'controller_usb_ready',
    description: `Terowongan kontroler USB disiapkan pada ${result.device}.`,
  });

  res.json({ ...result, controllerUrl, command });
}));

api.get('/sessions/:id', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  const { session_token: token, ...publicSession } = session;
  res.json({
    session: {
      ...publicSession,
      controller_connected: Boolean(session.controller_connected),
      controllerUrl: createControllerUrl(req, session.id, token),
    },
  });
});

api.post('/sessions/:id/end', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Sesi tidak ditemukan.' });

  db.prepare(
    `UPDATE game_sessions SET status = 'ended', controller_connected = 0, ended_at = ?, last_activity_at = ? WHERE id = ?`,
  ).run(now(), now(), session.id);
  logActivity({
    playerId: session.player_id,
    sessionId: session.id,
    type: 'session_ended',
    description: `${session.player_name} mengakhiri sesi pulau.`,
  });
  res.json({ ok: true });
});

// Missions
api.get('/missions', (req, res) => {
  const missions = db.prepare('SELECT * FROM missions WHERE is_active = 1 ORDER BY id').all();
  res.json({ missions });
});

api.get('/players/:id/missions', (req, res) => {
  const player = requirePlayer(req, res);
  if (!player) return;
  const missions = db
    .prepare(
      `SELECT m.*, COALESCE(pm.status, 'not_started') AS player_status,
              COALESCE(pm.score, 0) AS player_score, pm.completed_at
       FROM missions m
       LEFT JOIN player_missions pm ON pm.mission_id = m.id AND pm.player_id = ?
       WHERE m.is_active = 1 ORDER BY m.id`,
    )
    .all(player.id);
  res.json({ missions });
});

api.post('/missions/:id/start', (req, res) => {
  const player = getPlayer(cleanText(req.body.playerId, 80));
  const mission = db.prepare('SELECT * FROM missions WHERE id = ? AND is_active = 1').get(req.params.id);
  if (!player || !mission) return res.status(404).json({ error: 'Pemain atau misi tidak ditemukan.' });

  db.prepare(
    `INSERT OR IGNORE INTO player_missions (player_id, mission_id, status, score)
     VALUES (?, ?, 'in_progress', 0)`,
  ).run(player.id, mission.id);
  logActivity({
    playerId: player.id,
    sessionId: req.body.sessionId || null,
    type: 'mission_started',
    description: `${player.player_name} memulai ${mission.title}.`,
  });
  res.json({ ok: true, status: 'in_progress' });
});

api.post('/missions/:id/complete', (req, res) => {
  const player = getPlayer(cleanText(req.body.playerId, 80));
  const mission = db.prepare('SELECT * FROM missions WHERE id = ? AND is_active = 1').get(req.params.id);
  if (!player || !mission) return res.status(404).json({ error: 'Pemain atau misi tidak ditemukan.' });

  if (mission.mission_code === 'input-process-output') {
    const evidence = Array.isArray(req.body.evidence) ? req.body.evidence : [];
    const required = ['input', 'process', 'output'];
    if (!required.every((item) => evidence.includes(item))) {
      return res.status(400).json({ error: 'Temukan ketiga stasiun IPO sebelum menyelesaikan misi ini.' });
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(Number(req.body.score ?? 100))));
  let firstCompletion = false;

  db.transaction(() => {
    const existing = db
      .prepare('SELECT * FROM player_missions WHERE player_id = ? AND mission_id = ?')
      .get(player.id, mission.id);
    firstCompletion = !existing || existing.status !== 'completed';

    if (existing) {
      db.prepare(
        `UPDATE player_missions SET status = 'completed', score = MAX(score, ?), completed_at = COALESCE(completed_at, ?) WHERE id = ?`,
      ).run(score, now(), existing.id);
    } else {
      db.prepare(
        `INSERT INTO player_missions (player_id, mission_id, status, score, completed_at)
         VALUES (?, ?, 'completed', ?, ?)`,
      ).run(player.id, mission.id, score, now());
    }

    if (firstCompletion) {
      db.prepare(
        'UPDATE players SET total_xp = total_xp + ?, total_score = total_score + ?, updated_at = ? WHERE id = ?',
      ).run(mission.reward_xp, score, now(), player.id);
    }

    logActivity({
      playerId: player.id,
      sessionId: req.body.sessionId || null,
      type: 'mission_completed',
      description: `${player.player_name} menyelesaikan ${mission.title} dengan skor ${score}.`,
    });
  })();

  res.json({
    ok: true,
    firstCompletion,
    rewardXp: firstCompletion ? mission.reward_xp : 0,
    score,
    player: getPlayer(player.id),
  });
});

// Inventory
api.get('/players/:id/inventory', (req, res) => {
  const player = requirePlayer(req, res);
  if (!player) return;
  const items = db
    .prepare(
      `SELECT i.*, pi.quantity, pi.is_equipped
       FROM player_inventory pi JOIN inventory_items i ON i.id = pi.item_id
       WHERE pi.player_id = ? AND pi.quantity > 0
       ORDER BY CASE i.category WHEN 'Gear' THEN 1 WHEN 'Consumables' THEN 2 ELSE 3 END, i.id`,
    )
    .all(player.id)
    .map((item) => ({ ...item, is_equipped: Boolean(item.is_equipped) }));
  res.json({ items });
});

api.post('/players/:id/inventory/equip', (req, res) => {
  const player = requirePlayer(req, res);
  if (!player) return;
  const itemId = Number(req.body.itemId);
  const equipped = Boolean(req.body.equipped);
  const item = db
    .prepare(
      `SELECT pi.*, i.item_name, i.category FROM player_inventory pi
       JOIN inventory_items i ON i.id = pi.item_id
       WHERE pi.player_id = ? AND pi.item_id = ? AND pi.quantity > 0`,
    )
    .get(player.id, itemId);

  if (!item) return res.status(404).json({ error: 'Barang inventaris tidak ditemukan.' });
  if (item.category === 'Consumables') {
    return res.status(400).json({ error: 'Barang konsumsi tidak dapat dipakai.' });
  }

  db.prepare('UPDATE player_inventory SET is_equipped = ? WHERE player_id = ? AND item_id = ?').run(
    equipped ? 1 : 0,
    player.id,
    itemId,
  );
  res.json({ ok: true, itemId, equipped });
});

api.post('/players/:id/inventory/use', (req, res) => {
  const player = requirePlayer(req, res);
  if (!player) return;
  const itemId = Number(req.body.itemId);
  const item = db
    .prepare(
      `SELECT pi.*, i.item_name, i.category, i.effect_value FROM player_inventory pi
       JOIN inventory_items i ON i.id = pi.item_id
       WHERE pi.player_id = ? AND pi.item_id = ?`,
    )
    .get(player.id, itemId);

  if (!item || item.quantity < 1) return res.status(404).json({ error: 'Barang tidak tersedia.' });
  if (item.category !== 'Consumables') {
    return res.status(400).json({ error: 'Barang ini tidak dapat dikonsumsi.' });
  }

  db.transaction(() => {
    db.prepare('UPDATE player_inventory SET quantity = quantity - 1 WHERE id = ?').run(item.id);
    db.prepare('UPDATE players SET total_xp = total_xp + ?, updated_at = ? WHERE id = ?').run(
      item.effect_value,
      now(),
      player.id,
    );
    logActivity({
      playerId: player.id,
      type: 'item_used',
      description: `${player.player_name} menggunakan ${item.item_name} dan mendapat ${item.effect_value} XP.`,
    });
  })();

  res.json({ ok: true, player: getPlayer(player.id) });
});

// Admin authentication
api.post('/admin/login', (req, res) => {
  const username = cleanText(req.body.username, 60);
  const password = String(req.body.password ?? '');
  const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);

  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    return res.status(401).json({ error: 'Nama pengguna atau kata sandi salah.' });
  }

  res.json({ token: issueAdminToken(username), username });
});

api.post('/admin/logout', requireAdmin, (req, res) => {
  const token = (req.get('authorization') || '').replace(/^Bearer /, '');
  revokeAdminToken(token);
  res.json({ ok: true });
});

api.get('/admin/dashboard', requireAdmin, (req, res) => {
  const stats = {
    totalPlayers: db.prepare('SELECT COUNT(*) AS value FROM players').get().value,
    totalSessions: db.prepare('SELECT COUNT(*) AS value FROM game_sessions').get().value,
    activeSessions: db.prepare("SELECT COUNT(*) AS value FROM game_sessions WHERE status = 'active'").get().value,
    connectedControllers: db
      .prepare("SELECT COUNT(*) AS value FROM game_sessions WHERE controller_connected = 1 AND status != 'ended'")
      .get().value,
    completedMissions: db.prepare("SELECT COUNT(*) AS value FROM player_missions WHERE status = 'completed'").get().value,
    averageScore: Math.round(
      db.prepare("SELECT COALESCE(AVG(score), 0) AS value FROM player_missions WHERE status = 'completed'").get().value,
    ),
  };

  const activityRows = db
    .prepare(
      `SELECT date(created_at) AS day, COUNT(*) AS count FROM activity_logs
       WHERE date(created_at) >= date('now', '-6 days') GROUP BY date(created_at)`,
    )
    .all();
  const activityByDay = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const day = date.toISOString().slice(0, 10);
    return { day, count: activityRows.find((row) => row.day === day)?.count || 0 };
  });

  const missionStats = db
    .prepare(
      `SELECT m.id, m.title, m.mission_code, COUNT(pm.id) AS attempts,
              SUM(CASE WHEN pm.status = 'completed' THEN 1 ELSE 0 END) AS completions,
              COALESCE(ROUND(AVG(CASE WHEN pm.status = 'completed' THEN pm.score END)), 0) AS average_score
       FROM missions m LEFT JOIN player_missions pm ON pm.mission_id = m.id
       GROUP BY m.id ORDER BY m.id`,
    )
    .all();

  const scoreRows = db.prepare("SELECT score FROM player_missions WHERE status = 'completed'").all();
  const scoreDistribution = [
    { label: '0–20', min: 0, max: 20 },
    { label: '21–40', min: 21, max: 40 },
    { label: '41–60', min: 41, max: 60 },
    { label: '61–80', min: 61, max: 80 },
    { label: '81–100', min: 81, max: 100 },
  ].map((bucket) => ({
    label: bucket.label,
    count: scoreRows.filter((row) => row.score >= bucket.min && row.score <= bucket.max).length,
  }));

  res.json({ stats, activityByDay, missionStats, scoreDistribution });
});

api.get('/admin/players', requireAdmin, (req, res) => {
  const search = cleanText(req.query.search, 60);
  const players = db
    .prepare(
      `SELECT p.*, MAX(a.created_at) AS last_activity
       FROM players p LEFT JOIN activity_logs a ON a.player_id = p.id
       WHERE p.player_name LIKE ? OR p.school_name LIKE ?
       GROUP BY p.id ORDER BY p.created_at DESC LIMIT 200`,
    )
    .all(`%${search}%`, `%${search}%`)
    .map((player) => ({ ...player, character_config: parseConfig(player.character_config) }));
  res.json({ players });
});

api.get('/admin/players/:id', requireAdmin, (req, res) => {
  const player = getPlayer(req.params.id);
  if (!player) return res.status(404).json({ error: 'Pemain tidak ditemukan.' });
  const sessions = db
    .prepare('SELECT * FROM game_sessions WHERE player_id = ? ORDER BY started_at DESC')
    .all(player.id);
  const missions = db
    .prepare(
      `SELECT m.title, m.mission_code, pm.status, pm.score, pm.completed_at
       FROM player_missions pm JOIN missions m ON m.id = pm.mission_id WHERE pm.player_id = ?`,
    )
    .all(player.id);
  res.json({ player, sessions, missions });
});

api.get('/admin/sessions', requireAdmin, (req, res) => {
  const sessions = db
    .prepare(
      `SELECT s.*, p.player_name, p.school_name FROM game_sessions s
       JOIN players p ON p.id = s.player_id ORDER BY s.started_at DESC LIMIT 200`,
    )
    .all()
    .map((session) => ({ ...session, controller_connected: Boolean(session.controller_connected) }));
  res.json({ sessions });
});

api.get('/admin/missions', requireAdmin, (req, res) => {
  const missions = db
    .prepare(
      `SELECT m.*, COUNT(pm.id) AS attempts,
        SUM(CASE WHEN pm.status = 'completed' THEN 1 ELSE 0 END) AS completions,
        COALESCE(ROUND(AVG(CASE WHEN pm.status = 'completed' THEN pm.score END)), 0) AS average_score
       FROM missions m LEFT JOIN player_missions pm ON pm.mission_id = m.id
       GROUP BY m.id ORDER BY m.id`,
    )
    .all();
  res.json({ missions });
});

api.patch('/admin/missions/:id', requireAdmin, (req, res) => {
  const mission = db.prepare('SELECT * FROM missions WHERE id = ?').get(req.params.id);
  if (!mission) return res.status(404).json({ error: 'Misi tidak ditemukan.' });
  const isActive = req.body.isActive === undefined ? mission.is_active : req.body.isActive ? 1 : 0;
  db.prepare('UPDATE missions SET is_active = ? WHERE id = ?').run(isActive, mission.id);
  res.json({ ok: true, isActive: Boolean(isActive) });
});

api.get('/admin/activities', requireAdmin, (req, res) => {
  const activities = db
    .prepare(
      `SELECT a.*, p.player_name FROM activity_logs a
       LEFT JOIN players p ON p.id = a.player_id ORDER BY a.created_at DESC LIMIT 100`,
    )
    .all();
  res.json({ activities });
});

api.get('/admin/leaderboard', requireAdmin, (req, res) => {
  const players = db
    .prepare(
      `SELECT p.id, p.player_name, p.school_name, p.total_xp, p.total_score,
        COUNT(CASE WHEN pm.status = 'completed' THEN 1 END) AS missions_completed
       FROM players p LEFT JOIN player_missions pm ON pm.player_id = p.id
       GROUP BY p.id ORDER BY p.total_score DESC, p.total_xp DESC, p.created_at ASC LIMIT 50`,
    )
    .all();
  res.json({ players });
});

api.use((req, res) => res.status(404).json({ error: 'Rute API tidak ditemukan.' }));