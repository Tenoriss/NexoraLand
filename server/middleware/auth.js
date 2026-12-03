import crypto from 'node:crypto';
import { db } from '../database/db.js';

const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;
let tableReady = false;

function ensureAdminSessionsTable() {
  if (tableReady) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  tableReady = true;
}

export function issueAdminToken(username) {
  ensureAdminSessionsTable();
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO admin_sessions (token, username, expires_at) VALUES (?, ?, ?)').run(
    token,
    username,
    expiresAt,
  );
  return token;
}

export function requireAdmin(req, res, next) {
  ensureAdminSessionsTable();
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    return res.status(401).json({ error: 'Autentikasi admin diperlukan.' });
  }

  const session = db
    .prepare('SELECT username, expires_at AS expiresAt FROM admin_sessions WHERE token = ?')
    .get(token);

  if (!session || session.expiresAt < Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    return res.status(401).json({ error: 'Autentikasi admin diperlukan.' });
  }

  req.admin = session;
  next();
}

export function revokeAdminToken(token) {
  if (!token) return;
  ensureAdminSessionsTable();
  db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
}
