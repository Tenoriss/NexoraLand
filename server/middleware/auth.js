import crypto from 'node:crypto';

const adminTokens = new Map();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12;

export function issueAdminToken(username) {
  const token = crypto.randomBytes(32).toString('hex');
  adminTokens.set(token, { username, expiresAt: Date.now() + TOKEN_TTL_MS });
  return token;
}

export function requireAdmin(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const session = adminTokens.get(token);

  if (!session || session.expiresAt < Date.now()) {
    adminTokens.delete(token);
    return res.status(401).json({ error: 'Autentikasi admin diperlukan.' });
  }

  req.admin = session;
  next();
}

export function revokeAdminToken(token) {
  adminTokens.delete(token);
}