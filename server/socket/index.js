import { Server } from 'socket.io';
import { db, logActivity, now } from '../database/db.js';

const liveSessions = new Map();

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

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
      const action = ['ok', 'cancel', 'exit'].includes(payload.action) ? payload.action : null;
      if (!action) return;
      live.lastActivity = Date.now();
      socket.to(roomName(context.sessionId)).emit('controller:ui', { action, sentAt: Date.now() });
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
  });

  return io;
}

export function getLiveSessionCount() {
  return [...liveSessions.values()].filter((session) => session.controllerSocketId).length;
}