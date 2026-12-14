import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DEFAULT_CMS_CONFIG,
  DEFAULT_MANUFACTURING_LINES,
  DEFAULT_PACKAGES,
  DEFAULT_SERVICES,
  DEFAULT_SETTINGS,
  DEFAULT_TRANSLATION_RATES,
} from './src/data/defaults.ts';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

const ENV_ADMIN_PIN = (process.env.ADMIN_PIN || '').trim();

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

const ALLOWED_COLLECTIONS = new Set([
  'cms_config',
  'cms_revisions',
  'packages',
  'services',
  'manufacturing_lines',
  'translation_rates',
  'blog_posts',
  'leads',
  'customers',
  'appointments',
  'projects',
  'sourcing_requests',
  'suppliers',
  'translation_requests',
  'payments',
  'invoices',
  'contracts',
  'notifications',
  'activity_logs',
  'settings',
  'admins',
]);

// Pure in-memory store (no database)
const memoryStore = new Map<string, Map<string, Record<string, unknown>>>();

let claimedPinHash: string | null = null;

interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  accountType: 'staff';
  role: 'Super Admin';
  department: string;
}

interface AuthedRequest extends Request {
  authUser?: AuthSessionUser;
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  const rand = crypto.randomBytes(4).toString('hex');
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const actual = crypto.scryptSync(pin, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function verifyPlainSecretEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionToken(payload: { scope: 'admin'; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const bufSig = Buffer.from(sig);
  const bufExpected = Buffer.from(expectedSig);
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      scope?: unknown;
      exp?: unknown;
    };
    return (
      parsed.scope === 'admin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp >= Date.now()
    );
  } catch {
    return false;
  }
}

function getCollectionMap(collectionName: string): Map<string, Record<string, unknown>> {
  let colMap = memoryStore.get(collectionName);
  if (!colMap) {
    colMap = new Map<string, Record<string, unknown>>();
    memoryStore.set(collectionName, colMap);
  }
  return colMap;
}

function getDoc(collectionName: string, docId: string): Record<string, unknown> | null {
  return getCollectionMap(collectionName).get(docId) || null;
}

function listDocs(collectionName: string, limitCount = 200): Record<string, unknown>[] {
  const safeLimit = Math.max(1, Math.min(500, limitCount));
  const items = Array.from(getCollectionMap(collectionName).values());
  items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return items.slice(0, safeLimit);
}

function setDocRecord(
  collectionName: string,
  docId: string,
  payload: Record<string, unknown>,
  merge = false,
): Record<string, unknown> {
  const now = nowIso();
  const colMap = getCollectionMap(collectionName);
  const existing = merge ? colMap.get(docId) || null : null;
  const createdAt =
    (existing?.createdAt as string | undefined) ||
    (typeof payload.createdAt === 'string' ? payload.createdAt : now);
  const nextObj: Record<string, unknown> = {
    ...(existing || {}),
    ...payload,
    id: docId,
    createdAt,
    updatedAt: now,
  };
  colMap.set(docId, nextObj);
  return nextObj;
}

function deleteDocRecord(collectionName: string, docId: string): boolean {
  return getCollectionMap(collectionName).delete(docId);
}

function seedInitialCatalog(): boolean {
  if (getDoc('cms_config', 'live')) return false;

  setDocRecord('cms_config', 'live', {
    ...DEFAULT_CMS_CONFIG,
    mode: 'live',
    updatedBy: 'system',
  });
  setDocRecord('cms_config', 'draft', {
    ...DEFAULT_CMS_CONFIG,
    mode: 'draft',
    updatedBy: 'system',
  });

  DEFAULT_PACKAGES.forEach((pkg) => {
    setDocRecord('packages', pkg.id, {
      slug: pkg.slug,
      name: pkg.name,
      subtitle: pkg.subtitle,
      tier: pkg.tier,
      price: pkg.price,
      depositAmount: pkg.depositAmount ?? pkg.price,
      ...(pkg.leadIn ? { leadIn: pkg.leadIn } : {}),
      features: pkg.features,
      ctaLabel: pkg.ctaLabel,
      active: pkg.active,
      displayOrder: pkg.displayOrder,
    });
  });

  DEFAULT_SERVICES.forEach((svc) => {
    setDocRecord('services', svc.id, {
      title: svc.title,
      description: svc.description,
      iconKey: svc.iconKey,
      active: svc.active,
      displayOrder: svc.displayOrder,
    });
  });

  DEFAULT_MANUFACTURING_LINES.forEach((line) => {
    setDocRecord('manufacturing_lines', line.id, {
      title: line.title,
      subtitle: line.subtitle,
      description: line.description || '',
      imageUrl: line.imageUrl,
      iconKey: line.iconKey,
      active: line.active,
      displayOrder: line.displayOrder,
    });
  });

  DEFAULT_TRANSLATION_RATES.forEach((rate) => {
    setDocRecord('translation_rates', rate.id, {
      serviceType: rate.serviceType,
      rateAmount: rate.rateAmount,
      unit: rate.unit,
      description: rate.description || '',
      active: rate.active,
      displayOrder: rate.displayOrder,
    });
  });

  setDocRecord('settings', 'global', { ...DEFAULT_SETTINGS });
  return true;
}

seedInitialCatalog();

const ADMIN_SESSION_USER: AuthSessionUser = {
  uid: 'admin-pin-session',
  email: 'Admin Panel',
  displayName: 'Administrator',
  emailVerified: true,
  accountType: 'staff',
  role: 'Super Admin',
  department: 'Executive',
};

function buildAdminProfile() {
  return {
    id: ADMIN_SESSION_USER.uid,
    uid: ADMIN_SESSION_USER.uid,
    email: ADMIN_SESSION_USER.email,
    name: ADMIN_SESSION_USER.displayName,
    role: 'Super Admin',
    department: 'Executive',
    active: true,
    twoFactorEnabled: false,
  };
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  if (!token || !verifySessionToken(token)) {
    res.status(401).json({ error: 'Admin PIN required.' });
    return;
  }
  req.authUser = ADMIN_SESSION_USER;
  next();
}

function recordServerActivity(
  action: string,
  targetCollection: string,
  targetId = '',
  details = '',
) {
  setDocRecord('activity_logs', makeId('act'), {
    actorUid: ADMIN_SESSION_USER.uid,
    actorEmail: 'Admin PIN',
    actorRole: 'Super Admin',
    action: sanitizeString(action, 120),
    targetCollection,
    targetId,
    details: sanitizeString(details, 500),
  });
}

// Simple in-memory PIN failure throttle per IP
const pinFailures = new Map<string, { count: number; resetAt: number }>();

function checkPinThrottle(ip: string): boolean {
  const now = Date.now();
  const entry = pinFailures.get(ip);
  if (!entry || entry.resetAt < now) return true;
  return entry.count < 15;
}

function notePinFailure(ip: string) {
  const now = Date.now();
  const entry = pinFailures.get(ip);
  if (!entry || entry.resetAt < now) {
    pinFailures.set(ip, { count: 1, resetAt: now + 5 * 60_000 });
  } else {
    entry.count += 1;
  }
}

function clearPinFailures(ip: string) {
  pinFailures.delete(ip);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // -------- ADMIN PIN-ONLY LOGIN ROUTES --------
  app.get('/api/auth/status', (_req, res) => {
    res.json({
      needsPinSetup: !ENV_ADMIN_PIN && !claimedPinHash,
      envPinConfigured: Boolean(ENV_ADMIN_PIN),
    });
  });

  app.post('/api/auth/setup-pin', (req, res) => {
    if (ENV_ADMIN_PIN || claimedPinHash) {
      res.status(409).json({
        error: 'Admin PIN is already configured. Please enter your PIN password.',
      });
      return;
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (pin.length < 4 || pin.length > 64) {
      res.status(400).json({ error: 'PIN password must be between 4 and 64 characters.' });
      return;
    }

    claimedPinHash = hashPin(pin);
    const token = signSessionToken({
      scope: 'admin',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      token,
      user: ADMIN_SESSION_USER,
      adminProfile: buildAdminProfile(),
    });
  });

  app.post('/api/auth/pin-login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkPinThrottle(clientIp)) {
      res.status(429).json({ error: 'Too many failed PIN attempts. Wait a few minutes and try again.' });
      return;
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!pin) {
      res.status(400).json({ error: 'Please enter your PIN password.' });
      return;
    }

    let valid = false;
    if (ENV_ADMIN_PIN) {
      valid = verifyPlainSecretEqual(pin, ENV_ADMIN_PIN);
    } else if (claimedPinHash) {
      valid = verifyPinHash(pin, claimedPinHash);
    }

    if (!valid) {
      notePinFailure(clientIp);
      res.status(401).json({ error: 'Incorrect PIN password.' });
      return;
    }

    clearPinFailures(clientIp);
    const token = signSessionToken({
      scope: 'admin',
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      token,
      user: ADMIN_SESSION_USER,
      adminProfile: buildAdminProfile(),
    });
  });

  app.get('/api/auth/me', requireAdmin, (_req, res) => {
    res.json({
      user: ADMIN_SESSION_USER,
      adminProfile: buildAdminProfile(),
    });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  // -------- ADMIN PANEL DATA ROUTES (PROTECTED BY PIN SESSION) --------
  app.get('/api/admin/bootstrap', requireAdmin, (_req, res) => {
    const cmsConfig = getDoc('cms_config', 'live') || { ...DEFAULT_CMS_CONFIG, mode: 'live' };
    const cmsDraft = getDoc('cms_config', 'draft') || { ...DEFAULT_CMS_CONFIG, mode: 'draft' };
    const packages = listDocs('packages', 50).sort(
      (a, b) => Number(a.displayOrder ?? 0) - Number(b.displayOrder ?? 0),
    );
    const services = listDocs('services', 50).sort(
      (a, b) => Number(a.displayOrder ?? 0) - Number(b.displayOrder ?? 0),
    );
    const manufacturingLines = listDocs('manufacturing_lines', 50).sort(
      (a, b) => Number(a.displayOrder ?? 0) - Number(b.displayOrder ?? 0),
    );
    const translationRates = listDocs('translation_rates', 50).sort(
      (a, b) => Number(a.displayOrder ?? 0) - Number(b.displayOrder ?? 0),
    );
    const publishedPosts = listDocs('blog_posts', 50).filter((p) => p.status === 'Published');
    const settings = getDoc('settings', 'global') || DEFAULT_SETTINGS;

    res.json({
      cmsConfig,
      cmsDraft,
      packages,
      services,
      manufacturingLines,
      translationRates,
      publishedPosts,
      settings,
    });
  });

  app.get('/api/admin/collections/:name', requireAdmin, (req, res) => {
    const col = sanitizeString(req.params.name, 64);
    if (!ALLOWED_COLLECTIONS.has(col)) {
      res.status(400).json({ error: 'Unsupported collection.' });
      return;
    }
    const limitParam = Number(req.query.limit ?? 150);
    const rows = listDocs(col, Number.isNaN(limitParam) ? 150 : limitParam);
    res.json({ items: rows });
  });

  app.get('/api/admin/cms-draft', requireAdmin, (_req, res) => {
    const draft = getDoc('cms_config', 'draft') || { ...DEFAULT_CMS_CONFIG, mode: 'draft' };
    res.json({ draft });
  });

  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    const settings = getDoc('settings', 'global') || DEFAULT_SETTINGS;
    res.json({ settings });
  });

  app.post('/api/admin/records/:collection', requireAdmin, (req, res) => {
    const col = sanitizeString(req.params.collection, 64);
    if (!ALLOWED_COLLECTIONS.has(col)) {
      res.status(400).json({ error: 'Unsupported collection.' });
      return;
    }

    const rawId = sanitizeString(req.body?.id, 128);
    const id = rawId || makeId(col.slice(0, 3));
    if (!VALID_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid record identifier.' });
      return;
    }

    const data = req.body?.data as Record<string, unknown> | undefined;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      res.status(400).json({ error: 'Valid data object is required.' });
      return;
    }

    const merge = Boolean(req.body?.merge ?? Boolean(rawId));
    const actionLabel = sanitizeString(req.body?.actionLabel, 120) || `Updated ${col}`;
    const saved = setDocRecord(col, id, data, merge);
    recordServerActivity(actionLabel, col, id, JSON.stringify(data).slice(0, 200));

    res.status(200).json({ id, record: saved });
  });

  app.delete('/api/admin/records/:collection/:id', requireAdmin, (req, res) => {
    const col = sanitizeString(req.params.collection, 64);
    const id = sanitizeString(req.params.id, 128);
    if (!ALLOWED_COLLECTIONS.has(col) || !VALID_ID_RE.test(id)) {
      res.status(400).json({ error: 'Invalid collection or record ID.' });
      return;
    }
    const actionLabel = sanitizeString(req.body?.actionLabel, 120) || `Deleted ${col}`;
    deleteDocRecord(col, id);
    recordServerActivity(actionLabel, col, id);
    res.json({ ok: true });
  });

  app.post('/api/admin/cms/:mode', requireAdmin, (req, res) => {
    const mode = req.params.mode === 'live' ? 'live' : 'draft';
    const config = req.body?.config as Record<string, unknown> | undefined;
    if (!config || typeof config !== 'object') {
      res.status(400).json({ error: 'CMS config payload is required.' });
      return;
    }
    const versionLabel = sanitizeString(req.body?.versionLabel, 160);
    const saved = setDocRecord('cms_config', mode, {
      ...config,
      mode,
      updatedBy: 'admin',
    });

    if (mode === 'live') {
      setDocRecord('cms_revisions', makeId('rev'), {
        versionLabel: versionLabel || `Publish ${new Date().toLocaleString()}`,
        snapshot: { ...config, mode: 'live' },
        createdBy: 'admin',
        createdByEmail: 'Admin PIN',
      });
    }

    recordServerActivity(
      mode === 'live' ? 'Published CMS Changes' : 'Saved CMS Draft',
      'cms_config',
      mode,
    );
    res.json({ config: saved });
  });

  app.post('/api/admin/seed-catalog', requireAdmin, (_req, res) => {
    const seeded = seedInitialCatalog();
    res.json({ seeded });
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // -------- VITE / STATIC SERVING --------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
