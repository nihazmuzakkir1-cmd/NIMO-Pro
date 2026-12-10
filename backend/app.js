import crypto from 'crypto';
import express from 'express';
import {db} from './db.js';

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const PLAN_DURATIONS_MS = {
  '1d': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  lifetime: null,
};

const PLAN_PRICES_CENTS = {
  '1d': 199,
  '7d': 499,
  '30d': 1299,
  lifetime: 2999,
};

function normalizePlan(raw) {
  if (raw === '1d' || raw === '7d' || raw === '30d' || raw === 'lifetime') {
    return raw;
  }
  return null;
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored ?? '').split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const candidate = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function verifyEnvPasscode(passcode, envPasscode) {
  const a = crypto.createHash('sha256').update(passcode).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payloadObj) {
  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function extractBearerPayload(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySignedToken(token);
  if (!payload || typeof payload.exp !== 'number' || Date.now() > payload.exp) {
    return null;
  }
  return payload;
}

function generateActivationKeyString(plan) {
  const planTag =
    plan === '1d'
      ? '1D'
      : plan === '7d'
        ? '7D'
        : plan === '30d'
          ? '30D'
          : 'LT';
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const segment = (len) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };
  return `NIMO-${planTag}-${segment(4)}-${segment(4)}-${segment(4)}`;
}

function maskKey(fullKey) {
  const suffix = fullKey.slice(-4);
  const prefix = fullKey.split('-').slice(0, 2).join('-');
  return `${prefix}-****-****-${suffix}`;
}

function getEffectiveKeyStatus(record) {
  if (record.status === 'revoked') return 'revoked';
  if (record.expires_at && Date.now() > Date.parse(record.expires_at)) {
    return 'expired';
  }
  return 'active';
}

function getEffectiveMembershipStatus(membership, keyRecord) {
  if (!membership) return null;
  if (membership.status === 'revoked' || keyRecord?.status === 'revoked') {
    return 'revoked';
  }
  if (membership.expires_at && Date.now() > Date.parse(membership.expires_at)) {
    return 'expired';
  }
  return 'active';
}

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    deviceId: user.device_id ?? null,
    createdAt: user.created_at,
  };
}

function formatKeyRow(row) {
  return {
    id: row.id,
    keyPreview: row.key_preview,
    plan: row.plan,
    status: getEffectiveKeyStatus(row),
    rawStatus: row.status,
    boundDeviceId: row.bound_device_id ?? null,
    ownerUserId: row.owner_user_id ?? null,
    note: row.note ?? '',
    createdAt: row.created_at,
    activatedAt: row.activated_at ?? null,
    expiresAt: row.expires_at ?? null,
  };
}

function formatOrderRow(row) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    customerEmail: row.customer_email ?? null,
    customerName: row.customer_name ?? null,
    plan: row.plan,
    amountCents: Number(row.amount_cents),
    currency: row.currency,
    paymentReference: row.payment_reference ?? '',
    status: row.status,
    issuedKeyId: row.issued_key_id ?? null,
    issuedKeyPreview: row.issued_key_preview ?? null,
    deviceId: row.device_id ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatMembershipRow(row, keyRow) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    plan: row.plan,
    status: getEffectiveMembershipStatus(row, keyRow),
    keyId: row.key_id ?? null,
    keyPreview: keyRow?.key_preview ?? null,
    deviceId: row.device_id ?? null,
    startedAt: row.started_at,
    expiresAt: row.expires_at ?? null,
    updatedAt: row.updated_at,
  };
}

async function getAdminPasscodeRecord() {
  const row = await db.queryOne(
    'SELECT value FROM app_settings WHERE key = ?',
    ['admin_passcode_hash'],
  );
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch {
    return null;
  }
}

async function upsertMembership({userId, plan, keyId, deviceId, startedAt, expiresAt}) {
  const existing = await db.queryOne(
    'SELECT id FROM memberships WHERE user_id = ?',
    [userId],
  );
  const nowIso = new Date().toISOString();
  if (existing) {
    await db.execute(
      `UPDATE memberships
       SET plan = ?, status = 'active', key_id = ?, device_id = ?, started_at = ?, expires_at = ?, updated_at = ?
       WHERE user_id = ?`,
      [plan, keyId, deviceId ?? null, startedAt, expiresAt ?? null, nowIso, userId],
    );
  } else {
    await db.execute(
      `INSERT INTO memberships (id, user_id, plan, status, key_id, device_id, started_at, expires_at, updated_at)
       VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        userId,
        plan,
        keyId,
        deviceId ?? null,
        startedAt,
        expiresAt ?? null,
        nowIso,
      ],
    );
  }
}

function requireAuth(req, res, next) {
  const payload = extractBearerPayload(req);
  if (!payload || !payload.sub) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }
  req.auth = payload;
  next();
}

async function requireAdmin(req, res, next) {
  const payload = extractBearerPayload(req);
  if (!payload || payload.role !== 'admin') {
    res.status(401).json({error: 'Admin authentication required.'});
    return;
  }
  if (payload.sub && payload.sub !== 'passcode-admin') {
    const user = await db.queryOne('SELECT id, role FROM users WHERE id = ?', [
      payload.sub,
    ]);
    if (!user || user.role !== 'admin') {
      res.status(403).json({error: 'Admin privileges required.'});
      return;
    }
  }
  req.auth = payload;
  next();
}

export async function mountApiRoutes(app) {
  await db.init();

  // Explicit CORS allowlist supporting Capacitor Android WebView, APP_URL, and Render origins
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    const allowedOrigins = new Set([
      'https://localhost',
      'http://localhost',
      'capacitor://localhost',
      'http://localhost:3000',
      'https://localhost:3000',
    ]);
    if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
      allowedOrigins.add(process.env.APP_URL.replace(/\/$/, ''));
    }
    if (process.env.RENDER_EXTERNAL_URL) {
      allowedOrigins.add(process.env.RENDER_EXTERNAL_URL.replace(/\/$/, ''));
    }
    if (process.env.CORS_ALLOWED_ORIGINS) {
      for (const item of process.env.CORS_ALLOWED_ORIGINS.split(',')) {
        const cleaned = item.trim().replace(/\/$/, '');
        if (cleaned) allowedOrigins.add(cleaned);
      }
    }

    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PATCH, DELETE, OPTIONS',
    );
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization',
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // 1. Health Check
  app.get('/api/health', async (_req, res) => {
    try {
      const status = await db.ping();
      res.json({
        ok: true,
        status: 'healthy',
        database: status.engine,
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        ok: false,
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
      });
    }
  });

  // 2. Customer & Admin Account Authentication (/api/auth/*)
  app.post('/api/auth/register', async (req, res) => {
    try {
      const email =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : '';
      const name =
        typeof req.body?.name === 'string'
          ? req.body.name.trim().slice(0, 80)
          : '';
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';
      const deviceId =
        typeof req.body?.deviceId === 'string' && req.body.deviceId.trim()
          ? req.body.deviceId.trim().slice(0, 128)
          : null;

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({error: 'Valid email address is required.'});
        return;
      }
      if (name.length < 2) {
        res.status(400).json({error: 'Name must be at least 2 characters.'});
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({
          error: 'Password must be between 8 and 128 characters.',
        });
        return;
      }

      const existing = await db.queryOne(
        'SELECT id FROM users WHERE email = ?',
        [email],
      );
      if (existing) {
        res.status(409).json({error: 'An account with this email already exists.'});
        return;
      }

      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const passwordHash = hashPassword(password);

      await db.execute(
        `INSERT INTO users (id, email, name, role, password_hash, device_id, created_at)
         VALUES (?, ?, ?, 'customer', ?, ?, ?)`,
        [id, email, name, passwordHash, deviceId, createdAt],
      );

      const user = await db.queryOne('SELECT * FROM users WHERE id = ?', [id]);
      const token = signPayload({
        sub: user.id,
        email: user.email,
        role: user.role,
        exp: Date.now() + 24 * 60 * 60 * 1000,
      });

      res.status(201).json({
        token,
        user: sanitizeUser(user),
        membership: null,
      });
    } catch {
      res.status(500).json({error: 'Failed to create customer account.'});
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email =
        typeof req.body?.email === 'string'
          ? req.body.email.trim().toLowerCase()
          : '';
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';
      const deviceId =
        typeof req.body?.deviceId === 'string' && req.body.deviceId.trim()
          ? req.body.deviceId.trim().slice(0, 128)
          : null;

      if (!email || !password) {
        res.status(400).json({error: 'Email and password are required.'});
        return;
      }

      const user = await db.queryOne('SELECT * FROM users WHERE email = ?', [
        email,
      ]);
      if (!user || !verifyPassword(password, user.password_hash)) {
        res.status(401).json({error: 'Invalid email or password.'});
        return;
      }

      if (deviceId && user.device_id !== deviceId) {
        await db.execute('UPDATE users SET device_id = ? WHERE id = ?', [
          deviceId,
          user.id,
        ]);
        user.device_id = deviceId;
      }

      const membershipRow = await db.queryOne(
        'SELECT * FROM memberships WHERE user_id = ?',
        [user.id],
      );
      const keyRow = membershipRow?.key_id
        ? await db.queryOne('SELECT * FROM activation_keys WHERE id = ?', [
            membershipRow.key_id,
          ])
        : null;

      const token = signPayload({
        sub: user.id,
        email: user.email,
        role: user.role,
        exp: Date.now() + 24 * 60 * 60 * 1000,
      });

      res.json({
        token,
        user: sanitizeUser(user),
        membership: formatMembershipRow(membershipRow, keyRow),
      });
    } catch {
      res.status(500).json({error: 'Authentication failed.'});
    }
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    if (req.auth.sub === 'passcode-admin') {
      res.json({
        user: {
          id: 'passcode-admin',
          email: 'admin@local',
          name: 'Administrator',
          role: 'admin',
          deviceId: null,
          createdAt: null,
        },
        membership: null,
      });
      return;
    }

    const user = await db.queryOne('SELECT * FROM users WHERE id = ?', [
      req.auth.sub,
    ]);
    if (!user) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }
    const membershipRow = await db.queryOne(
      'SELECT * FROM memberships WHERE user_id = ?',
      [user.id],
    );
    const keyRow = membershipRow?.key_id
      ? await db.queryOne('SELECT * FROM activation_keys WHERE id = ?', [
          membershipRow.key_id,
        ])
      : null;

    res.json({
      user: sanitizeUser(user),
      membership: formatMembershipRow(membershipRow, keyRow),
    });
  });

  // 3. Customer Orders & Membership APIs
  app.get('/api/orders', requireAuth, async (req, res) => {
    const isAdmin = req.auth.role === 'admin';
    const rows = isAdmin
      ? await db.queryAll(
          `SELECT o.*, u.email AS customer_email, u.name AS customer_name
           FROM orders o
           LEFT JOIN users u ON u.id = o.user_id
           ORDER BY o.created_at DESC`,
        )
      : await db.queryAll(
          `SELECT o.*, u.email AS customer_email, u.name AS customer_name
           FROM orders o
           LEFT JOIN users u ON u.id = o.user_id
           WHERE o.user_id = ?
           ORDER BY o.created_at DESC`,
          [req.auth.sub],
        );
    res.json({orders: rows.map(formatOrderRow)});
  });

  app.post('/api/orders', requireAuth, async (req, res) => {
    if (req.auth.sub === 'passcode-admin') {
      res.status(400).json({error: 'Sign in with a customer account to place an order.'});
      return;
    }
    const plan = normalizePlan(req.body?.plan);
    if (!plan) {
      res.status(400).json({error: 'Valid membership plan is required.'});
      return;
    }
    const deviceId =
      typeof req.body?.deviceId === 'string' && req.body.deviceId.trim()
        ? req.body.deviceId.trim().slice(0, 128)
        : null;
    const paymentReference =
      typeof req.body?.paymentReference === 'string'
        ? req.body.paymentReference.trim().slice(0, 80)
        : '';

    const id = crypto.randomUUID();
    const orderNumber = `ORD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const amountCents = PLAN_PRICES_CENTS[plan];

    await db.execute(
      `INSERT INTO orders (id, order_number, user_id, plan, amount_cents, currency, payment_reference, status, device_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'USD', ?, 'pending', ?, ?, ?)`,
      [id, orderNumber, req.auth.sub, plan, amountCents, paymentReference, deviceId, nowIso, nowIso],
    );

    const row = await db.queryOne(
      `SELECT o.*, u.email AS customer_email, u.name AS customer_name
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`,
      [id],
    );
    res.status(201).json({order: formatOrderRow(row)});
  });

  app.get('/api/memberships/me', requireAuth, async (req, res) => {
    const membershipRow = await db.queryOne(
      'SELECT * FROM memberships WHERE user_id = ?',
      [req.auth.sub],
    );
    const keyRow = membershipRow?.key_id
      ? await db.queryOne('SELECT * FROM activation_keys WHERE id = ?', [
          membershipRow.key_id,
        ])
      : null;
    res.json({membership: formatMembershipRow(membershipRow, keyRow)});
  });

  // 4. Admin Auth, Claim, Keys, Orders, Customers & Memberships
  app.get('/api/admin/status', async (_req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    const stored = await getAdminPasscodeRecord();
    const adminUsers = await db.queryOne(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'admin'",
    );
    res.json({
      configuredViaEnv: envPasscode.length > 0,
      adminClaimed: Boolean(stored) || Number(adminUsers?.count ?? 0) > 0,
    });
  });

  app.post('/api/admin/claim', async (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    if (envPasscode.length > 0) {
      res.status(403).json({
        error: 'Admin passcode is configured via environment secret.',
      });
      return;
    }

    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({
        error: 'Passcode must be between 6 and 128 characters.',
      });
      return;
    }

    const existing = await getAdminPasscodeRecord();
    if (existing) {
      res.status(409).json({error: 'Admin passcode has already been claimed.'});
      return;
    }

    const storedValue = JSON.stringify({
      passwordHash: hashPassword(passcode),
      claimedAt: new Date().toISOString(),
    });
    await db.execute(
      'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)',
      ['admin_passcode_hash', storedValue, new Date().toISOString()],
    );

    const token = signPayload({
      sub: 'passcode-admin',
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.status(201).json({token});
  });

  app.post('/api/admin/login', async (req, res) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const passcode =
      typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

    // Support Admin Email + Password login OR Admin Passcode login
    if (email) {
      const user = await db.queryOne(
        "SELECT * FROM users WHERE email = ? AND role = 'admin'",
        [email],
      );
      if (!user || !verifyPassword(passcode, user.password_hash)) {
        res.status(401).json({error: 'Invalid admin credentials.'});
        return;
      }
      const token = signPayload({
        sub: user.id,
        email: user.email,
        role: 'admin',
        exp: Date.now() + 12 * 60 * 60 * 1000,
      });
      res.json({token, user: sanitizeUser(user)});
      return;
    }

    if (!passcode) {
      res.status(400).json({error: 'Passcode is required.'});
      return;
    }

    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    const stored = await getAdminPasscodeRecord();

    let authenticated = false;
    if (envPasscode.length > 0) {
      authenticated = verifyEnvPasscode(passcode, envPasscode);
    } else if (stored?.passwordHash) {
      authenticated = verifyPassword(passcode, stored.passwordHash);
    } else {
      res.status(409).json({error: 'Admin passcode has not been configured yet.'});
      return;
    }

    if (!authenticated) {
      res.status(401).json({error: 'Invalid admin passcode.'});
      return;
    }

    const token = signPayload({
      sub: 'passcode-admin',
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({token});
  });

  app.post('/api/admin/accounts', requireAdmin, async (req, res) => {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const name =
      typeof req.body?.name === 'string'
        ? req.body.name.trim().slice(0, 80)
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({error: 'Valid email is required.'});
      return;
    }
    if (name.length < 2 || password.length < 8) {
      res.status(400).json({
        error: 'Name (>= 2 chars) and password (>= 8 chars) are required.',
      });
      return;
    }

    const existing = await db.queryOne('SELECT id FROM users WHERE email = ?', [
      email,
    ]);
    if (existing) {
      await db.execute(
        "UPDATE users SET role = 'admin', name = ?, password_hash = ? WHERE id = ?",
        [name, hashPassword(password), existing.id],
      );
      const updated = await db.queryOne('SELECT * FROM users WHERE id = ?', [
        existing.id,
      ]);
      res.json({user: sanitizeUser(updated)});
      return;
    }

    const id = crypto.randomUUID();
    await db.execute(
      `INSERT INTO users (id, email, name, role, password_hash, created_at)
       VALUES (?, ?, ?, 'admin', ?, ?)`,
      [id, email, name, hashPassword(password), new Date().toISOString()],
    );
    const created = await db.queryOne('SELECT * FROM users WHERE id = ?', [id]);
    res.status(201).json({user: sanitizeUser(created)});
  });

  app.get('/api/admin/keys', requireAdmin, async (_req, res) => {
    const rows = await db.queryAll(
      'SELECT * FROM activation_keys ORDER BY created_at DESC',
    );
    res.json({keys: rows.map(formatKeyRow)});
  });

  app.post('/api/admin/keys', requireAdmin, async (req, res) => {
    const plan = normalizePlan(req.body?.plan) ?? '7d';
    const note =
      typeof req.body?.note === 'string'
        ? req.body.note.trim().slice(0, 80)
        : '';
    const ownerUserId =
      typeof req.body?.ownerUserId === 'string' && req.body.ownerUserId.trim()
        ? req.body.ownerUserId.trim()
        : null;

    const fullKey = generateActivationKeyString(plan);
    const keyHash = sha256(fullKey);
    const keyPreview = maskKey(fullKey);
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    await db.execute(
      `INSERT INTO activation_keys (id, key_hash, key_preview, plan, status, owner_user_id, note, created_at)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?)`,
      [id, keyHash, keyPreview, plan, ownerUserId, note, createdAt],
    );

    const row = await db.queryOne('SELECT * FROM activation_keys WHERE id = ?', [
      id,
    ]);
    res.status(201).json({
      key: fullKey,
      record: formatKeyRow(row),
    });
  });

  app.patch('/api/admin/keys/:id/revoke', requireAdmin, async (req, res) => {
    const result = await db.execute(
      "UPDATE activation_keys SET status = 'revoked' WHERE id = ?",
      [req.params.id],
    );
    if (result.changes === 0) {
      res.status(404).json({error: 'Activation key not found.'});
      return;
    }
    await db.execute(
      "UPDATE memberships SET status = 'revoked', updated_at = ? WHERE key_id = ?",
      [new Date().toISOString(), req.params.id],
    );
    res.json({ok: true});
  });

  app.patch('/api/admin/keys/:id/reactivate', requireAdmin, async (req, res) => {
    const result = await db.execute(
      "UPDATE activation_keys SET status = 'active' WHERE id = ?",
      [req.params.id],
    );
    if (result.changes === 0) {
      res.status(404).json({error: 'Activation key not found.'});
      return;
    }
    await db.execute(
      "UPDATE memberships SET status = 'active', updated_at = ? WHERE key_id = ?",
      [new Date().toISOString(), req.params.id],
    );
    res.json({ok: true});
  });

  app.delete('/api/admin/keys/:id', requireAdmin, async (req, res) => {
    const result = await db.execute(
      'DELETE FROM activation_keys WHERE id = ?',
      [req.params.id],
    );
    if (result.changes === 0) {
      res.status(404).json({error: 'Activation key not found.'});
      return;
    }
    res.json({ok: true});
  });

  app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
    const rows = await db.queryAll(
      `SELECT o.*, u.email AS customer_email, u.name AS customer_name
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`,
    );
    res.json({orders: rows.map(formatOrderRow)});
  });

  app.post('/api/admin/orders/:id/fulfill', requireAdmin, async (req, res) => {
    const order = await db.queryOne('SELECT * FROM orders WHERE id = ?', [
      req.params.id,
    ]);
    if (!order) {
      res.status(404).json({error: 'Order not found.'});
      return;
    }
    if (order.status === 'fulfilled') {
      res.status(409).json({error: 'Order is already fulfilled.'});
      return;
    }

    const plan = normalizePlan(order.plan) ?? '7d';
    const fullKey = generateActivationKeyString(plan);
    const keyHash = sha256(fullKey);
    const keyPreview = maskKey(fullKey);
    const keyId = crypto.randomUUID();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const duration = PLAN_DURATIONS_MS[plan];
    const expiresAt =
      duration !== null ? new Date(nowMs + duration).toISOString() : null;

    await db.execute(
      `INSERT INTO activation_keys (id, key_hash, key_preview, plan, status, bound_device_id, owner_user_id, note, created_at, activated_at, expires_at)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)`,
      [
        keyId,
        keyHash,
        keyPreview,
        plan,
        order.device_id ?? null,
        order.user_id,
        `Order ${order.order_number}`,
        nowIso,
        order.device_id ? nowIso : null,
        order.device_id ? expiresAt : null,
      ],
    );

    await db.execute(
      `UPDATE orders
       SET status = 'fulfilled', issued_key_id = ?, issued_key_preview = ?, updated_at = ?
       WHERE id = ?`,
      [keyId, keyPreview, nowIso, order.id],
    );

    await upsertMembership({
      userId: order.user_id,
      plan,
      keyId,
      deviceId: order.device_id,
      startedAt: nowIso,
      expiresAt,
    });

    const updatedOrder = await db.queryOne(
      `SELECT o.*, u.email AS customer_email, u.name AS customer_name
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       WHERE o.id = ?`,
      [order.id],
    );

    res.json({
      key: fullKey,
      order: formatOrderRow(updatedOrder),
    });
  });

  app.patch('/api/admin/orders/:id/cancel', requireAdmin, async (req, res) => {
    const result = await db.execute(
      "UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'pending'",
      [new Date().toISOString(), req.params.id],
    );
    if (result.changes === 0) {
      res.status(404).json({error: 'Pending order not found.'});
      return;
    }
    res.json({ok: true});
  });

  app.get('/api/admin/customers', requireAdmin, async (_req, res) => {
    const users = await db.queryAll(
      'SELECT * FROM users ORDER BY created_at DESC',
    );
    const memberships = await db.queryAll('SELECT * FROM memberships');
    const keys = await db.queryAll('SELECT * FROM activation_keys');
    const keyMap = new Map(keys.map((k) => [k.id, k]));
    const memMap = new Map(memberships.map((m) => [m.user_id, m]));

    const customers = users.map((u) => {
      const m = memMap.get(u.id);
      const k = m?.key_id ? keyMap.get(m.key_id) : null;
      return {
        ...sanitizeUser(u),
        membership: formatMembershipRow(m, k),
      };
    });
    res.json({customers});
  });

  app.get('/api/admin/memberships', requireAdmin, async (_req, res) => {
    const rows = await db.queryAll(
      `SELECT m.*, u.email AS customer_email, u.name AS customer_name, k.key_preview, k.status AS key_status
       FROM memberships m
       LEFT JOIN users u ON u.id = m.user_id
       LEFT JOIN activation_keys k ON k.id = m.key_id
       ORDER BY m.updated_at DESC`,
    );
    res.json({
      memberships: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        customerEmail: r.customer_email,
        customerName: r.customer_name,
        plan: r.plan,
        status: getEffectiveMembershipStatus(r, {status: r.key_status}),
        keyId: r.key_id,
        keyPreview: r.key_preview ?? null,
        deviceId: r.device_id ?? null,
        startedAt: r.started_at,
        expiresAt: r.expires_at ?? null,
        updatedAt: r.updated_at,
      })),
    });
  });

  app.patch(
    '/api/admin/memberships/:userId/revoke',
    requireAdmin,
    async (req, res) => {
      const m = await db.queryOne(
        'SELECT * FROM memberships WHERE user_id = ?',
        [req.params.userId],
      );
      if (!m) {
        res.status(404).json({error: 'Membership not found.'});
        return;
      }
      await db.execute(
        "UPDATE memberships SET status = 'revoked', updated_at = ? WHERE user_id = ?",
        [new Date().toISOString(), req.params.userId],
      );
      if (m.key_id) {
        await db.execute(
          "UPDATE activation_keys SET status = 'revoked' WHERE id = ?",
          [m.key_id],
        );
      }
      res.json({ok: true});
    },
  );

  // 5. Public Activation Verification Endpoints
  app.post('/api/activation/activate', async (req, res) => {
    const rawKey = typeof req.body?.key === 'string' ? req.body.key : '';
    const deviceId =
      typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';

    if (!rawKey.trim() || !deviceId || deviceId.length > 128) {
      res.status(400).json({
        valid: false,
        code: 'INVALID_KEY',
        message: 'Invalid Key',
      });
      return;
    }

    const normalized = rawKey.trim().toUpperCase();
    const keyHash = sha256(normalized);
    const record = await db.queryOne(
      'SELECT * FROM activation_keys WHERE key_hash = ?',
      [keyHash],
    );

    if (!record) {
      res.status(404).json({
        valid: false,
        code: 'INVALID_KEY',
        message: 'Invalid Key',
      });
      return;
    }

    if (record.status === 'revoked') {
      res.status(403).json({
        valid: false,
        code: 'INVALID_KEY',
        message: 'Invalid Key — this key has been revoked.',
      });
      return;
    }

    if (record.expires_at && Date.now() > Date.parse(record.expires_at)) {
      res.status(403).json({
        valid: false,
        code: 'EXPIRED_KEY',
        message: 'Expired Key',
      });
      return;
    }

    if (record.bound_device_id && record.bound_device_id !== deviceId) {
      res.status(403).json({
        valid: false,
        code: 'INVALID_KEY',
        message: 'Invalid Key — bound to a different Device ID.',
      });
      return;
    }

    let activatedAt = record.activated_at;
    let expiresAt = record.expires_at;
    if (!activatedAt) {
      const nowMs = Date.now();
      activatedAt = new Date(nowMs).toISOString();
      const duration = PLAN_DURATIONS_MS[record.plan];
      expiresAt =
        duration !== null ? new Date(nowMs + duration).toISOString() : null;
      await db.execute(
        'UPDATE activation_keys SET activated_at = ?, expires_at = ?, bound_device_id = ? WHERE id = ?',
        [activatedAt, expiresAt, deviceId, record.id],
      );
    }

    const authPayload = extractBearerPayload(req);
    const ownerUserId = record.owner_user_id ?? authPayload?.sub ?? null;
    if (ownerUserId && ownerUserId !== 'passcode-admin') {
      await upsertMembership({
        userId: ownerUserId,
        plan: record.plan,
        keyId: record.id,
        deviceId,
        startedAt: activatedAt,
        expiresAt,
      });
    }

    const receipt = signPayload({
      keyId: record.id,
      deviceId,
      plan: record.plan,
      expiresAt,
    });

    res.json({
      valid: true,
      keyId: record.id,
      keyPreview: record.key_preview,
      plan: record.plan,
      deviceId,
      activatedAt,
      expiresAt,
      receipt,
    });
  });

  app.post('/api/activation/verify', async (req, res) => {
    const keyId = typeof req.body?.keyId === 'string' ? req.body.keyId : '';
    const deviceId =
      typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';
    const receipt =
      typeof req.body?.receipt === 'string' ? req.body.receipt : '';

    const tokenPayload = verifySignedToken(receipt);
    if (
      !tokenPayload ||
      tokenPayload.keyId !== keyId ||
      tokenPayload.deviceId !== deviceId
    ) {
      res.status(401).json({
        valid: false,
        code: 'INVALID_KEY',
        message: 'Invalid Key',
      });
      return;
    }

    const record = await db.queryOne(
      'SELECT * FROM activation_keys WHERE id = ?',
      [keyId],
    );
    if (!record || record.status === 'revoked') {
      res.status(403).json({
        valid: false,
        code: 'INVALID_KEY',
        message: 'Invalid Key — this key is no longer active.',
      });
      return;
    }

    if (record.bound_device_id && record.bound_device_id !== deviceId) {
      res.status(403).json({
        valid: false,
        code: 'INVALID_KEY',
        message: 'Invalid Key — device mismatch.',
      });
      return;
    }

    if (record.expires_at && Date.now() > Date.parse(record.expires_at)) {
      res.status(403).json({
        valid: false,
        code: 'EXPIRED_KEY',
        message: 'Expired Key',
      });
      return;
    }

    res.json({
      valid: true,
      keyId: record.id,
      keyPreview: record.key_preview,
      plan: record.plan,
      deviceId,
      activatedAt: record.activated_at,
      expiresAt: record.expires_at,
      receipt,
    });
  });
}
