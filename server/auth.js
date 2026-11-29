import crypto from 'node:crypto';
import { queryGet, queryRun } from './db.js';

const TOKEN_SECRET = process.env.JWT_SECRET || 'targetologchi-aka-by-javokhir-local-secret';
const COOKIE_NAME = 'tk_session';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash).split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signToken(payload) {
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 14 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setAuthCookie(res, user, req = null) {
  const token = signToken({ id: user.id, email: user.email, name: user.name, role: user.role });
  const isHttps = Boolean(req?.secure || req?.headers?.['x-forwarded-proto'] === 'https');
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: 1000 * 60 * 60 * 24 * 14,
  });
  return token;
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

export async function requireAuth(req, res, next) {
  try {
    const bearer = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
    const token = bearer || req.cookies?.[COOKIE_NAME];
    const decoded = verifyToken(token);
    if (!decoded) {
      return res.status(401).json({ error: 'Avtorizatsiya talab qilinadi' });
    }
    const user = await queryGet('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?', [
      decoded.id,
    ]);
    if (!user) {
      return res.status(401).json({ error: 'Foydalanuvchi topilmadi' });
    }
    queryRun('UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?', [user.id]).catch(() => {});
    req.user = user;
    next();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
