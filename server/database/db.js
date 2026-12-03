import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const databasePath = process.env.DATABASE_PATH || path.join(__dirname, 'nexora.db');

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export const now = () => new Date().toISOString();

export function logActivity({ playerId = null, sessionId = null, type, description }) {
  db.prepare(
    `INSERT INTO activity_logs (player_id, session_id, activity_type, activity_description, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(playerId, sessionId, type, description, now());
}

export { databasePath };