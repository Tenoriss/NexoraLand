import { Server } from 'socket.io';
import { db, logActivity, now } from '../database/db.js';

const liveSessions = new Map();
const multiplayerRooms = new Map();
const MAX_ROOM_PLAYERS = 7;

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

function sanitizeRoomCode(raw) {
  const cleaned = String(raw || 'public')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 16);
  return cleaned || 'PUBLIC';
}

function resolveAvailableRoom(regionId, requestedCode) {
  const region = String(regionId || 'caldera').slice(0, 32);
  const code = sanitizeRoomCode(requestedCode);
  if (code !== 'PUBLIC') {
    const key = `${region}:${code}`;
    const existing = multiplayerRooms.get(key);
    if (existing && existing.players.size >= MAX_ROOM_PLAYERS) {
      return { error: `Room ${code} sudah penuh (${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS} pemain).` };
    }
    if (!existing) {
      multiplayerRooms.set(key, {
        roomId: key,
        regionId: region,
        roomCode: code,
        players: new Map(),
        claimedOrbs: new Map(),
      });
    }
    return { room: multiplayerRooms.get(key) };
  }

  for (let slot = 1; slot <= 50; slot += 1) {
    const slotCode = `PUBLIC-${slot}`;
    const key = `${region}:${slotCode}`;
    const existing = multiplayerRooms.get(key);
    if (!existing) {
      const created = {
        roomId: key,
        regionId: region,
        roomCode: slotCode,
        players: new Map(),
        claimedOrbs: new Map(),
      };
      multiplayerRooms.set(key, created);
      return { room: created };
    }
    if (existing.players.size < MAX_ROOM_PLAYERS) {
      return { room: existing };
    }
  }
  return { error: 'Semua room di pulau ini sedang penuh.' };
}

function serializeRoomPlayers(room) {
  return [...room.players.values()];
}

function mpRoomChannel(roomId) {
  return `mp:${roomId}`;
}

function sessionForToken(sessionId, token) {
  return db
    .prepare(
      `SELECT s.*, p.player_name FROM game_sessions s
       JOIN players p ON p.id = s.player_id
       WHERE s.id = ? AND s.session_token = ? AND s.status != 'ended'`,
    )
    .get(sessionId, token);
}

function roomName(sessionId) {
  return `session:${sessionId}`;
}

function publicStatus(sessionId, extra = {}) {
  const live = liveSessions.get(sessionId);
  return {
    sessionId,
    desktopConnected: Boolean(live?.desktopSocketId),
    controllerConnected: Boolean(live?.controllerSocketId),
    ...extra,
  };
}

export function attachSocketServer(httpServer, corsOrigin = true) {
  const io = new Server(httpServer, {
    cors: { origin: corsOrigin, methods: ['GET', 'POST'] },
    pingInterval: 10000,
    pingTimeout: 10000,
  });

  io.on('connection', (socket) => {
    socket.on('session:join', (payload = {}, acknowledge) => {
      const ack = typeof acknowledge === 'function' ? acknowledge : () => {};
      const sessionId = String(payload.sessionId || '');
      const token = String(payload.token || '');
      const role = payload.role === 'controller' ? 'controller' : 'desktop';
      const session = sessionForToken(sessionId, token);

      if (!session) {
        ack({ ok: false, error: 'Sesi tidak valid, kedaluwarsa, atau telah berakhir.' });
        socket.emit('session:error', { message: 'Tidak dapat bergabung ke sesi permainan ini.' });
        return;
      }

      const previous = liveSessions.get(sessionId) || {};
      const live = { ...previous, sessionId, token, lastActivity: Date.now() };

      if (role === 'controller') {
        const previousController = previous.controllerSocketId;
        live.controllerSocketId = socket.id;
        liveSessions.set(sessionId, live);
        if (previousController && previousController !== socket.id) {
          io.to(previousController).emit('session:replaced', {
            message: 'Kontroler ini telah terhubung dari perangkat lain.',
          });
          io.sockets.sockets.get(previousController)?.disconnect(true);
        }
        db.prepare(
          `UPDATE game_sessions SET controller_connected = 1, status = 'active', last_activity_at = ? WHERE id = ?`,
        ).run(now(), sessionId);
        logActivity({
          playerId: session.player_id,
          sessionId,
          type: 'controller_connected',
          description: `Kontroler ponsel ${session.player_name} terhubung.`,
        });
      } else {
        live.desktopSocketId = socket.id;
      }

      liveSessions.set(sessionId, live);
      socket.data.nexora = { sessionId, role };
      socket.join(roomName(sessionId));

      const status = publicStatus(sessionId, {
        playerName: session.player_name,
        status: role === 'controller' || live.controllerSocketId ? 'active' : session.status,
      });
      ack({ ok: true, role, ...status });
      io.to(roomName(sessionId)).emit('session:connected', status);
      io.to(roomName(sessionId)).emit('session:status', status);
    });

    socket.on('controller:input', (payload = {}) => {
      const context = socket.data.nexora;
      if (!context || context.role !== 'controller') return;
      const live = liveSessions.get(context.sessionId);
      if (!live || live.controllerSocketId !== socket.id) return;

      const input = {
        x: clamp(payload.x, -1, 1),
        y: clamp(payload.y, -1, 1),
        jump: Boolean(payload.jump),
        run: Boolean(payload.run),
        interact: Boolean(payload.interact),
        sequence: Number(payload.sequence) || 0,
        sentAt: Date.now(),
      };
      live.lastInput = input;
      live.lastActivity = Date.now();
      socket.to(roomName(context.sessionId)).emit('controller:input', input);
    });

    socket.on('controller:ui', (payload = {}) => {
      const context = socket.data.nexora;
      if (!context || context.role !== 'controller') return;
      const live = liveSessions.get(context.sessionId);
      if (!live || live.controllerSocketId !== socket.id) return;
      const action = ['ok', 'cancel', 'exit', 'answer', 'camera', 'emote'].includes(payload.action) ? payload.action : null;
      if (!action) return;
      live.lastActivity = Date.now();
      const index = action === 'answer' && Number.isInteger(payload.index) ? clamp(payload.index, 0, 3) : undefined;
      const emote = action === 'emote' && typeof payload.emote === 'string' ? payload.emote.slice(0, 16) : undefined;
      socket.to(roomName(context.sessionId)).emit('controller:ui', { action, index, emote, sentAt: Date.now() });
    });

    socket.on('desktop:state', (payload = {}) => {
      const context = socket.data.nexora;
      if (!context || context.role !== 'desktop') return;
      const live = liveSessions.get(context.sessionId);
      if (!live || live.desktopSocketId !== socket.id) return;
      live.lastActivity = Date.now();
      socket.to(roomName(context.sessionId)).emit('desktop:state', payload);
    });

    socket.on('session:end', (_, acknowledge) => {
      const context = socket.data.nexora;
      if (!context) return;
      const session = db.prepare('SELECT * FROM game_sessions WHERE id = ?').get(context.sessionId);
      if (session && session.status !== 'ended') {
        db.prepare(
          `UPDATE game_sessions SET status = 'ended', controller_connected = 0, ended_at = ?, last_activity_at = ? WHERE id = ?`,
        ).run(now(), now(), context.sessionId);
      }
      io.to(roomName(context.sessionId)).emit('session:status', {
        sessionId: context.sessionId,
        status: 'ended',
        desktopConnected: false,
        controllerConnected: false,
      });
      liveSessions.delete(context.sessionId);
      if (typeof acknowledge === 'function') acknowledge({ ok: true });
    });

    socket.on('disconnect', () => {
      const context = socket.data.nexora;
      if (!context) return;
      const { sessionId, role } = context;
      const live = liveSessions.get(sessionId);
      if (!live) return;

      if (role === 'controller' && live.controllerSocketId === socket.id) {
        live.controllerSocketId = null;
        db.prepare(
          `UPDATE game_sessions SET controller_connected = 0, last_activity_at = ? WHERE id = ? AND status != 'ended'`,
        ).run(now(), sessionId);
        io.to(roomName(sessionId)).emit('session:status', publicStatus(sessionId, { status: 'waiting' }));
      } else if (role === 'desktop' && live.desktopSocketId === socket.id) {
        live.desktopSocketId = null;
        io.to(roomName(sessionId)).emit('session:status', publicStatus(sessionId, { status: 'waiting' }));
      }

      if (!live.desktopSocketId && !live.controllerSocketId) liveSessions.delete(sessionId);
    });

    // Multiplayer Room events (up to 7 real players per room)
    socket.on('room:join', (payload = {}, acknowledge) => {
      const ack = typeof acknowledge === 'function' ? acknowledge : () => {};
      const prevRoomId = socket.data.mpRoomId;
      if (prevRoomId && multiplayerRooms.has(prevRoomId)) {
        const prevRoom = multiplayerRooms.get(prevRoomId);
        prevRoom.players.delete(socket.id);
        socket.leave(mpRoomChannel(prevRoomId));
        if (prevRoom.players.size === 0) {
          multiplayerRooms.delete(prevRoomId);
        } else {
          io.to(mpRoomChannel(prevRoomId)).emit('room:players', serializeRoomPlayers(prevRoom));
        }
      }

      const { room, error } = resolveAvailableRoom(payload.regionId, payload.roomCode);
      if (error || !room) {
        ack({ ok: false, error: error || 'Gagal bergabung ke room.' });
        return;
      }

      const p = payload.player || {};
      const playerId = String(p.id || socket.id).slice(0, 80);
      for (const [sid, existingPlayer] of room.players.entries()) {
        if (existingPlayer.id === playerId && sid !== socket.id) {
          room.players.delete(sid);
        }
      }

      const state = {
        id: playerId,
        name: String(p.name || 'Penjelajah').slice(0, 40),
        school: p.school ? String(p.school).slice(0, 80) : null,
        config: p.config && typeof p.config === 'object' ? p.config : {},
        x: Number(p.x) || 0,
        y: Number(p.y) || 0.85,
        z: Number(p.z) || 0,
        rotY: Number(p.rotY) || 0,
        moving: false,
        running: false,
        emote: null,
      };

      room.players.set(socket.id, state);
      socket.data.mpRoomId = room.roomId;
      socket.join(mpRoomChannel(room.roomId));

      const roster = serializeRoomPlayers(room);
      ack({
        ok: true,
        roomId: room.roomId,
        regionId: room.regionId,
        roomCode: room.roomCode,
        capacity: MAX_ROOM_PLAYERS,
        players: roster,
        event: room.activeEvent || null,
      });
      socket.to(mpRoomChannel(room.roomId)).emit('room:players', roster);
    });

    socket.on('room:state', (payload = {}) => {
      const roomId = socket.data.mpRoomId;
      if (!roomId) return;
      const room = multiplayerRooms.get(roomId);
      const current = room?.players.get(socket.id);
      if (!current) return;

      current.x = clamp(payload.x, -25, 25);
      current.y = clamp(payload.y, -2, 25);
      current.z = clamp(payload.z, -25, 25);
      current.rotY = Number(payload.rotY) || 0;
      current.moving = Boolean(payload.moving);
      current.running = Boolean(payload.running);
      current.emote = payload.emote ? String(payload.emote).slice(0, 20) : null;

      socket.to(mpRoomChannel(roomId)).volatile.emit('room:player-state', {
        id: current.id,
        x: current.x,
        y: current.y,
        z: current.z,
        rotY: current.rotY,
        moving: current.moving,
        running: current.running,
        emote: current.emote,
      });
    });

    socket.on('room:chat', (payload = {}) => {
      const roomId = socket.data.mpRoomId;
      if (!roomId) return;
      const room = multiplayerRooms.get(roomId);
      const current = room?.players.get(socket.id);
      if (!current) return;
      const text = String(payload.text || '').trim().slice(0, 80);
      if (!text) return;
      io.to(mpRoomChannel(roomId)).emit('room:chat', {
        playerId: current.id,
        name: current.name,
        text,
        sentAt: Date.now(),
      });
    });

    socket.on('room:event', (payload = {}) => {
      const roomId = socket.data.mpRoomId;
      if (!roomId || !Object.prototype.hasOwnProperty.call(payload, 'event')) return;
      const room = multiplayerRooms.get(roomId);
      if (!room) return;
      room.activeEvent = payload.event || null;
      if (payload.event?.id && !room.claimedOrbs.has(payload.event.id)) {
        if (room.claimedOrbs.size > 10) room.claimedOrbs.clear();
        room.claimedOrbs.set(payload.event.id, new Set());
      }
      io.to(mpRoomChannel(roomId)).emit('room:event', room.activeEvent);
    });

    socket.on('room:orb-claim', (payload = {}) => {
      const roomId = socket.data.mpRoomId;
      if (!roomId) return;
      const room = multiplayerRooms.get(roomId);
      const current = room?.players.get(socket.id);
      if (!room || !current) return;
      const eventId = String(payload.eventId || '');
      const orbId = String(payload.orbId || '');
      if (!eventId || !orbId) return;
      let claimedSet = room.claimedOrbs.get(eventId);
      if (!claimedSet) {
        claimedSet = new Set();
        room.claimedOrbs.set(eventId, claimedSet);
      }
      if (claimedSet.has(orbId)) return;
      claimedSet.add(orbId);
      io.to(mpRoomChannel(roomId)).emit('room:orb-claimed', {
        eventId,
        orbId,
        playerId: current.id,
        name: current.name,
        value: clamp(payload.value, 1, 200),
      });
    });

    socket.on('room:zone-score', (payload = {}) => {
      const roomId = socket.data.mpRoomId;
      if (!roomId) return;
      const room = multiplayerRooms.get(roomId);
      const current = room?.players.get(socket.id);
      if (!room || !current) return;
      io.to(mpRoomChannel(roomId)).emit('room:zone-scored', {
        eventId: String(payload.eventId || ''),
        playerId: current.id,
        name: current.name,
        points: clamp(payload.points, 0, 200),
      });
    });

    socket.on('disconnect', () => {
      const roomId = socket.data.mpRoomId;
      if (roomId && multiplayerRooms.has(roomId)) {
        const room = multiplayerRooms.get(roomId);
        room.players.delete(socket.id);
        if (room.players.size === 0) {
          multiplayerRooms.delete(roomId);
        } else {
          io.to(mpRoomChannel(roomId)).emit('room:players', serializeRoomPlayers(room));
        }
      }
    });
  });

  return io;
}

export function getLiveSessionCount() {
  return [...liveSessions.values()].filter((session) => session.controllerSocketId).length;
}