import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { supabase } from '../lib/supabase';
import { createRateLimiter } from '../middleware/rateLimit';

const router = Router();

// ─── Admin Credentials & Token Signing ──────────────────────────────────────
function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || '';
}

const TOKEN_SECRET =
  process.env.ADMIN_JWT_SECRET ||
  config.encryption.tokenSecret ||
  crypto.randomBytes(32).toString('hex');

function signAdminToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      email,
      role: 'super_admin',
      exp: Date.now() + 12 * 60 * 60 * 1000, // 12 heures
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): { email: string; role: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const header = req.headers['x-admin-token'] as string | undefined;
  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : undefined;
  const token = header || bearer;

  if (!token) {
    return res.status(401).json({ error: 'Authentification administrateur requise.' });
  }
  const decoded = verifyAdminToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Session administrateur expirée ou invalide.' });
  }
  (req as any).adminUser = decoded;
  next();
}

// ─── Real-Time Audit Log Store ──────────────────────────────────────────────
export interface AuditEntry {
  id: string;
  time: string;
  user: string;
  action: string;
  ip: string;
  status: 'SUCCESS' | 'DENIED' | 'WARNING';
  details?: string;
}

const auditLogs: AuditEntry[] = [];

export function recordAudit(
  user: string,
  action: string,
  ip: string,
  status: 'SUCCESS' | 'DENIED' | 'WARNING' = 'SUCCESS',
  details?: string
) {
  auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    user,
    action,
    ip,
    status,
    details,
  });
  if (auditLogs.length > 200) auditLogs.length = 200;
}

// ─── Real-Time Device Store & Middleware ────────────────────────────────────
export interface TrackedDevice {
  id: string;
  label: string;
  os: string;
  browser: string;
  ip: string;
  userEmail: string;
  status: 'active' | 'blocked';
  firstSeen: string;
  lastSeen: string;
  requestCount: number;
}

const trackedDevices = new Map<string, TrackedDevice>();

function parseUserAgent(ua: string): { os: string; browser: string } {
  let os = 'Inconnu';
  if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Navigateur';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  else if (/PowerShell|curl|node/i.test(ua)) browser = 'Client API';

  return { os, browser };
}

export function deviceTrackerMiddleware(req: Request, res: Response, next: NextFunction) {
  const rawDeviceId = String(req.headers['x-device-id'] || '').trim();
  const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
  const ua = String(req.headers['user-agent'] || '');
  const deviceId =
    rawDeviceId ||
    `dev-${crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 12)}`;

  const existing = trackedDevices.get(deviceId);
  if (existing?.status === 'blocked' && !req.path.startsWith('/admin')) {
    return res.status(403).json({
      error: 'Cet appareil a été bloqué par un administrateur.',
    });
  }

  const reqEmail = String(req.headers['x-user-email'] || '').trim().toLowerCase();
  if (reqEmail && !req.path.startsWith('/admin')) {
    for (const u of managedUsers.values()) {
      if (u.email.toLowerCase() === reqEmail && u.status === 'suspended') {
        return res.status(403).json({
          error: 'Ce compte utilisateur est actuellement suspendu.',
        });
      }
    }
  }

  const now = new Date().toISOString();
  const { os, browser } = parseUserAgent(ua);

  if (existing) {
    existing.lastSeen = now;
    existing.ip = ip;
    existing.requestCount += 1;
    if (req.headers['x-user-email']) {
      existing.userEmail = String(req.headers['x-user-email']);
    }
  } else {
    trackedDevices.set(deviceId, {
      id: deviceId,
      label: `${browser} sur ${os}`,
      os,
      browser,
      ip,
      userEmail: String(req.headers['x-user-email'] || 'createur@creatorflow.ai'),
      status: 'active',
      firstSeen: now,
      lastSeen: now,
      requestCount: 1,
    });
  }

  next();
}

// ─── Managed Users Store (synced with Supabase profiles when available) ─────
export interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  plan: 'free' | 'starter' | 'creator' | 'pro' | 'agency';
  credits: number;
  status: 'active' | 'suspended';
  createdAt: string;
}

const managedUsers = new Map<string, ManagedUser>([
  [
    '00000000-0000-0000-0000-000000000001',
    {
      id: '00000000-0000-0000-0000-000000000001',
      email: 'createur@creatorflow.ai',
      fullName: 'Alexandre Martin',
      role: 'creator',
      plan: 'free',
      credits: 50,
      status: 'active',
      createdAt: new Date().toISOString(),
    },
  ],
]);

// ─── Auth Routes ────────────────────────────────────────────────────────────
const adminLoginLimiter = createRateLimiter({
  windowMs: 5 * 60_000,
  max: 10,
  message: 'Trop de tentatives de connexion administrateur. Patientez 5 minutes.',
});

router.post('/login', adminLoginLimiter, (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';

  const expectedEmail = getAdminEmail();
  const expectedPassword = getAdminPassword();

  if (!expectedEmail || !expectedPassword) {
    return res.status(503).json({ error: 'Compte administrateur non configuré sur le serveur.' });
  }

  if (email !== expectedEmail || !safeCompare(password, expectedPassword)) {
    recordAudit(email || 'inconnu', 'ADMIN_LOGIN_FAILED', ip, 'DENIED');
    return res.status(401).json({ error: 'Identifiants administrateur invalides.' });
  }

  const token = signAdminToken(email);
  recordAudit(email, 'ADMIN_LOGIN_SUCCESS', ip, 'SUCCESS');
  return res.json({
    success: true,
    token,
    admin: { email, role: 'super_admin' },
  });
});

router.get('/me', requireAdmin, (req: Request, res: Response) => {
  res.json({ success: true, admin: (req as any).adminUser });
});

// ─── Overview & System Health ───────────────────────────────────────────────
router.get('/overview', requireAdmin, async (_req: Request, res: Response) => {
  const ttsUrl = process.env.TTS_SERVICE_URL || 'http://localhost:5500';
  const ttsStart = Date.now();
  const ttsOk = await fetch(`${ttsUrl}/health`)
    .then((r) => r.ok)
    .catch(() => false);
  const ttsLatency = Date.now() - ttsStart;

  const dbStart = Date.now();
  const { count: projectsCount, error: dbErr } = await supabase
    .from('content_projects')
    .select('id', { count: 'exact', head: true });
  const dbLatency = Date.now() - dbStart;

  const { count: accountsCount } = await supabase
    .from('social_accounts')
    .select('id', { count: 'exact', head: true });

  const devices = Array.from(trackedDevices.values());

  res.json({
    data: {
      services: [
        {
          name: 'API Principale CreatorFlow',
          status: 'Opérationnel',
          latency: '1ms',
          ok: true,
        },
        {
          name: 'Base de données principale',
          status: dbErr ? 'Dégradé' : 'Opérationnel',
          latency: `${dbLatency}ms`,
          ok: !dbErr,
        },
        {
          name: 'Moteur Audio & Vidéo IA',
          status: ttsOk ? 'Opérationnel' : 'Hors ligne',
          latency: ttsOk ? `${ttsLatency}ms` : '—',
          ok: ttsOk,
        },
      ],
      metrics: {
        usersCount: managedUsers.size,
        devicesCount: devices.length,
        blockedDevicesCount: devices.filter((d) => d.status === 'blocked').length,
        projectsCount: projectsCount || 0,
        socialAccountsCount: accountsCount || 0,
      },
    },
  });
});

// ─── Devices Management ─────────────────────────────────────────────────────
router.get('/devices', requireAdmin, (_req: Request, res: Response) => {
  const list = Array.from(trackedDevices.values()).sort((a, b) =>
    b.lastSeen.localeCompare(a.lastSeen)
  );
  res.json({ data: list });
});

router.patch('/devices/:id', requireAdmin, (req: Request, res: Response) => {
  const device = trackedDevices.get(req.params.id);
  if (!device) {
    return res.status(404).json({ error: 'Appareil introuvable.' });
  }
  const { status } = req.body || {};
  if (status !== 'active' && status !== 'blocked') {
    return res.status(400).json({ error: 'Statut invalide (active ou blocked).' });
  }
  device.status = status;
  const adminEmail = (req as any).adminUser?.email || 'admin';
  const ip = req.ip || '127.0.0.1';
  recordAudit(
    adminEmail,
    status === 'blocked' ? 'DEVICE_BLOCKED' : 'DEVICE_UNBLOCKED',
    ip,
    status === 'blocked' ? 'WARNING' : 'SUCCESS',
    `Appareil ${device.id}`
  );
  res.json({ success: true, data: device });
});

router.delete('/devices/:id', requireAdmin, (req: Request, res: Response) => {
  const existed = trackedDevices.delete(req.params.id);
  if (!existed) {
    return res.status(404).json({ error: 'Appareil introuvable.' });
  }
  const adminEmail = (req as any).adminUser?.email || 'admin';
  recordAudit(adminEmail, 'DEVICE_REMOVED', req.ip || '127.0.0.1', 'SUCCESS', req.params.id);
  res.json({ success: true });
});

// ─── Users Management ───────────────────────────────────────────────────────
router.get('/users', requireAdmin, async (_req: Request, res: Response) => {
  try {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, email, full_name, created_at')
      .limit(50);

    if (profiles && profiles.length > 0) {
      for (const p of profiles) {
        if (!managedUsers.has(p.id)) {
          managedUsers.set(p.id, {
            id: p.id,
            email: p.email,
            fullName: p.full_name || p.email,
            role: 'creator',
            plan: 'free',
            credits: 50,
            status: 'active',
            createdAt: p.created_at || new Date().toISOString(),
          });
        }
      }
    }
  } catch {
    // Keep local managedUsers list
  }

  res.json({ data: Array.from(managedUsers.values()) });
});

router.post('/users', requireAdmin, (req: Request, res: Response) => {
  const { email, fullName, plan, credits } = req.body || {};
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Email utilisateur valide requis.' });
  }
  const id = crypto.randomUUID();
  const user: ManagedUser = {
    id,
    email: email.trim().toLowerCase(),
    fullName: String(fullName || email.split('@')[0]).trim(),
    role: 'creator',
    plan: plan || 'free',
    credits: Number.isFinite(Number(credits)) ? Number(credits) : 50,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  managedUsers.set(id, user);
  const adminEmail = (req as any).adminUser?.email || 'admin';
  recordAudit(adminEmail, 'USER_CREATED', req.ip || '127.0.0.1', 'SUCCESS', user.email);
  res.status(201).json({ success: true, data: user });
});

router.patch('/users/:id', requireAdmin, (req: Request, res: Response) => {
  const user = managedUsers.get(req.params.id);
  if (!user) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }
  const { plan, credits, status, role } = req.body || {};
  if (plan) user.plan = plan;
  if (typeof credits === 'number' && Number.isFinite(credits) && credits >= 0) {
    user.credits = Math.round(credits);
  }
  if (status === 'active' || status === 'suspended') user.status = status;
  if (role) user.role = role;

  const adminEmail = (req as any).adminUser?.email || 'admin';
  recordAudit(
    adminEmail,
    'USER_UPDATED',
    req.ip || '127.0.0.1',
    'SUCCESS',
    `${user.email} (${user.plan}, ${user.credits} cr., ${user.status})`
  );
  res.json({ success: true, data: user });
});

// ─── Audit Logs ─────────────────────────────────────────────────────────────
router.get('/audit', requireAdmin, (_req: Request, res: Response) => {
  res.json({ data: auditLogs });
});

export default router;
