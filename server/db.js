import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
export const isPostgres = Boolean(DATABASE_URL);

let sqliteDb = null;
let pgPool = null;

function toPgSql(sql) {
  let idx = 0;
  let inSingle = false;
  let out = '';
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingle = !inSingle;
      out += ch;
    } else if (ch === '?' && !inSingle) {
      idx += 1;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

export async function initDb() {
  if (isPostgres) {
    const { default: pg } = await import('pg');
    const useSsl = !DATABASE_URL.includes('localhost') && !DATABASE_URL.includes('127.0.0.1');
    pgPool = new pg.Pool({
      connectionString: DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });

    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT DEFAULT '',
        role TEXT DEFAULT 'user',
        password_hash TEXT NOT NULL,
        login_count INTEGER NOT NULL DEFAULT 1,
        last_login_at TIMESTAMPTZ DEFAULT NOW(),
        last_seen_at TIMESTAMPTZ DEFAULT NOW(),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      ALTER TABLE users ADD COLUMN IF NOT EXISTS login_count INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ DEFAULT NOW();
      ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ DEFAULT NOW();

      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS user_integrations (
        user_id INTEGER PRIMARY KEY,
        meta_access_token TEXT DEFAULT '',
        meta_ad_account_id TEXT DEFAULT '',
        meta_ad_accounts_json TEXT DEFAULT '[]',
        meta_page_id TEXT DEFAULT '',
        meta_pixel_id TEXT DEFAULT '',
        meta_user_name TEXT DEFAULT '',

        google_refresh_token TEXT DEFAULT '',
        google_customer_id TEXT DEFAULT '',
        google_login_customer_id TEXT DEFAULT '',
        google_customers_json TEXT DEFAULT '[]',
        google_developer_token TEXT DEFAULT '',
        google_client_id TEXT DEFAULT '',
        google_client_secret TEXT DEFAULT '',

        telegram_chat_id TEXT DEFAULT '',
        max_cpl_alert_uzs DOUBLE PRECISION DEFAULT 45000,
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS campaigns (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL DEFAULT 0,
        external_id TEXT DEFAULT '',
        platform TEXT NOT NULL CHECK (platform IN ('meta', 'google')),
        name TEXT NOT NULL,
        objective TEXT NOT NULL DEFAULT 'LEADS',
        daily_budget_uzs DOUBLE PRECISION NOT NULL DEFAULT 150000,
        status TEXT NOT NULL DEFAULT 'PAUSED',
        target_geo TEXT DEFAULT 'Toshkent, O''zbekiston',
        target_age TEXT DEFAULT '20-45',
        creative_title TEXT DEFAULT '',
        creative_url TEXT DEFAULT '',
        spend_uzs DOUBLE PRECISION NOT NULL DEFAULT 0,
        impressions INTEGER NOT NULL DEFAULT 0,
        clicks INTEGER NOT NULL DEFAULT 0,
        leads INTEGER NOT NULL DEFAULT 0,
        ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
        cpc_uzs DOUBLE PRECISION NOT NULL DEFAULT 0,
        cpl_uzs DOUBLE PRECISION NOT NULL DEFAULT 0,
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS leads (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL DEFAULT 0,
        campaign_id INTEGER,
        campaign_name TEXT DEFAULT '',
        platform TEXT NOT NULL DEFAULT 'meta',
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        source TEXT DEFAULT 'Instant Form',
        status TEXT NOT NULL DEFAULT 'new',
        notes TEXT DEFAULT '',
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS report_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL DEFAULT 0,
        channel TEXT NOT NULL DEFAULT 'telegram',
        status TEXT NOT NULL DEFAULT 'sent',
        summary TEXT NOT NULL,
        sent_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS telegram_link_tokens (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires_at BIGINT NOT NULL
      );
    `);
    console.log('🗄️  PostgreSQL (Cloud DB) ulandi.');
    return;
  }

  const { DatabaseSync } = await import('node:sqlite');
  const dataDir = path.join(__dirname, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'targetologchi.db');
  sqliteDb = new DatabaseSync(dbPath);

  sqliteDb.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT DEFAULT '',
      role TEXT DEFAULT 'user',
      password_hash TEXT NOT NULL,
      login_count INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT DEFAULT (datetime('now')),
      last_seen_at TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_integrations (
      user_id INTEGER PRIMARY KEY,
      meta_access_token TEXT DEFAULT '',
      meta_ad_account_id TEXT DEFAULT '',
      meta_ad_accounts_json TEXT DEFAULT '[]',
      meta_page_id TEXT DEFAULT '',
      meta_pixel_id TEXT DEFAULT '',
      meta_user_name TEXT DEFAULT '',

      google_refresh_token TEXT DEFAULT '',
      google_customer_id TEXT DEFAULT '',
      google_login_customer_id TEXT DEFAULT '',
      google_customers_json TEXT DEFAULT '[]',
      google_developer_token TEXT DEFAULT '',
      google_client_id TEXT DEFAULT '',
      google_client_secret TEXT DEFAULT '',

      telegram_chat_id TEXT DEFAULT '',
      max_cpl_alert_uzs REAL DEFAULT 45000,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 0,
      external_id TEXT DEFAULT '',
      platform TEXT NOT NULL CHECK (platform IN ('meta', 'google')),
      name TEXT NOT NULL,
      objective TEXT NOT NULL DEFAULT 'LEADS',
      daily_budget_uzs REAL NOT NULL DEFAULT 150000,
      status TEXT NOT NULL DEFAULT 'PAUSED',
      target_geo TEXT DEFAULT 'Toshkent, O''zbekiston',
      target_age TEXT DEFAULT '20-45',
      creative_title TEXT DEFAULT '',
      creative_url TEXT DEFAULT '',
      spend_uzs REAL NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      leads INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      cpc_uzs REAL NOT NULL DEFAULT 0,
      cpl_uzs REAL NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 0,
      campaign_id INTEGER,
      campaign_name TEXT DEFAULT '',
      platform TEXT NOT NULL DEFAULT 'meta',
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      source TEXT DEFAULT 'Instant Form',
      status TEXT NOT NULL DEFAULT 'new',
      notes TEXT DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS report_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL DEFAULT 0,
      channel TEXT NOT NULL DEFAULT 'telegram',
      status TEXT NOT NULL DEFAULT 'sent',
      summary TEXT NOT NULL,
      sent_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS telegram_link_tokens (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);

  ensureSqliteMigrations();
  console.log('🗄️  SQLite (Lokal DB) ulandi.');
}

function ensureSqliteMigrations() {
  if (isPostgres || !sqliteDb) return;
  const cols = sqliteDb.prepare('PRAGMA table_info(users)').all();
  if (!cols.some((c) => c.name === 'login_count')) {
    sqliteDb.exec('ALTER TABLE users ADD COLUMN login_count INTEGER NOT NULL DEFAULT 1');
  }
  if (!cols.some((c) => c.name === 'last_login_at')) {
    sqliteDb.exec('ALTER TABLE users ADD COLUMN last_login_at TEXT');
  }
  if (!cols.some((c) => c.name === 'last_seen_at')) {
    sqliteDb.exec('ALTER TABLE users ADD COLUMN last_seen_at TEXT');
  }
}

export async function queryAll(sql, params = []) {
  if (isPostgres) {
    const res = await pgPool.query(toPgSql(sql), params);
    return res.rows;
  }
  return sqliteDb.prepare(sql).all(...params);
}

export async function queryGet(sql, params = []) {
  if (isPostgres) {
    const res = await pgPool.query(toPgSql(sql), params);
    return res.rows[0];
  }
  return sqliteDb.prepare(sql).get(...params);
}

export async function queryRun(sql, params = []) {
  if (isPostgres) {
    const res = await pgPool.query(toPgSql(sql), params);
    return { changes: res.rowCount || 0, lastInsertRowid: res.rows[0]?.id || 0 };
  }
  const info = sqliteDb.prepare(sql).run(...params);
  return { changes: info.changes, lastInsertRowid: Number(info.lastInsertRowid || 0) };
}

export async function insertReturnId(sql, params = []) {
  if (isPostgres) {
    const pgSql = toPgSql(sql.trim().replace(/;$/, '')) + ' RETURNING id';
    const res = await pgPool.query(pgSql, params);
    return Number(res.rows[0]?.id || 0);
  }
  const info = sqliteDb.prepare(sql).run(...params);
  return Number(info.lastInsertRowid);
}

export async function getAppSetting(key, envFallback = '') {
  const row = await queryGet('SELECT value FROM app_settings WHERE key = ?', [key]);
  if (row && row.value !== '') return row.value;
  return envFallback || '';
}

export async function setAppSetting(key, value) {
  await queryRun(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`,
    [key, String(value ?? '')]
  );
}

export async function getAppConfig() {
  const [
    metaAppId,
    metaAppSecret,
    metaApiVersion,
    googleDeveloperToken,
    googleClientId,
    googleClientSecret,
    googleApiVersion,
    telegramBotToken,
    telegramReportCron,
    publicBaseUrl,
  ] = await Promise.all([
    getAppSetting('META_APP_ID', process.env.META_APP_ID),
    getAppSetting('META_APP_SECRET', process.env.META_APP_SECRET),
    getAppSetting('META_API_VERSION', process.env.META_API_VERSION || 'v21.0'),
    getAppSetting('GOOGLE_ADS_DEVELOPER_TOKEN', process.env.GOOGLE_ADS_DEVELOPER_TOKEN),
    getAppSetting('GOOGLE_ADS_CLIENT_ID', process.env.GOOGLE_ADS_CLIENT_ID),
    getAppSetting('GOOGLE_ADS_CLIENT_SECRET', process.env.GOOGLE_ADS_CLIENT_SECRET),
    getAppSetting('GOOGLE_ADS_API_VERSION', process.env.GOOGLE_ADS_API_VERSION || 'v18'),
    getAppSetting('TELEGRAM_BOT_TOKEN', process.env.TELEGRAM_BOT_TOKEN),
    getAppSetting('TELEGRAM_REPORT_CRON', process.env.TELEGRAM_REPORT_CRON || '0 9,21 * * *'),
    getAppSetting('PUBLIC_BASE_URL', process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5000'),
  ]);

  return {
    metaAppId,
    metaAppSecret,
    metaApiVersion,
    googleDeveloperToken,
    googleClientId,
    googleClientSecret,
    googleApiVersion,
    telegramBotToken,
    telegramReportCron,
    publicBaseUrl,
  };
}

export async function getUserIntegration(userId) {
  let row = await queryGet('SELECT * FROM user_integrations WHERE user_id = ?', [userId]);
  if (!row) {
    await queryRun('INSERT INTO user_integrations (user_id) VALUES (?) ON CONFLICT(user_id) DO NOTHING', [userId]);
    row = await queryGet('SELECT * FROM user_integrations WHERE user_id = ?', [userId]);
  }
  return row;
}

export async function updateUserIntegration(userId, fields) {
  await getUserIntegration(userId);
  const allowed = [
    'meta_access_token',
    'meta_ad_account_id',
    'meta_ad_accounts_json',
    'meta_page_id',
    'meta_pixel_id',
    'meta_user_name',
    'google_refresh_token',
    'google_customer_id',
    'google_login_customer_id',
    'google_customers_json',
    'google_developer_token',
    'google_client_id',
    'google_client_secret',
    'telegram_chat_id',
    'max_cpl_alert_uzs',
  ];
  const sets = [];
  const vals = [];
  for (const key of allowed) {
    if (fields[key] !== undefined && fields[key] !== null) {
      sets.push(`${key} = ?`);
      vals.push(fields[key]);
    }
  }
  if (sets.length === 0) return getUserIntegration(userId);
  sets.push(`updated_at = CURRENT_TIMESTAMP`);
  vals.push(userId);
  await queryRun(`UPDATE user_integrations SET ${sets.join(', ')} WHERE user_id = ?`, vals);
  return getUserIntegration(userId);
}

function safeParseJson(str, fallback) {
  try {
    return JSON.parse(str || '') || fallback;
  } catch {
    return fallback;
  }
}

export async function getEffectiveUserConfig(userId) {
  const [appCfg, u] = await Promise.all([getAppConfig(), getUserIntegration(userId)]);
  return {
    userId,
    metaAppId: appCfg.metaAppId,
    metaAppSecret: appCfg.metaAppSecret,
    metaApiVersion: appCfg.metaApiVersion,
    metaAccessToken: u.meta_access_token || '',
    metaAdAccountId: u.meta_ad_account_id || '',
    metaPageId: u.meta_page_id || '',
    metaPixelId: u.meta_pixel_id || '',
    metaUserName: u.meta_user_name || '',
    metaAdAccounts: safeParseJson(u.meta_ad_accounts_json, []),

    googleDeveloperToken: u.google_developer_token || appCfg.googleDeveloperToken || '',
    googleClientId: u.google_client_id || appCfg.googleClientId || '',
    googleClientSecret: u.google_client_secret || appCfg.googleClientSecret || '',
    googleRefreshToken: u.google_refresh_token || '',
    googleCustomerId: u.google_customer_id || '',
    googleLoginCustomerId: u.google_login_customer_id || '',
    googleCustomers: safeParseJson(u.google_customers_json, []),
    googleApiVersion: appCfg.googleApiVersion,

    telegramBotToken: appCfg.telegramBotToken,
    telegramChatId: u.telegram_chat_id || '',
    telegramReportCron: appCfg.telegramReportCron,
    maxCplAlertUzs: Number(u.max_cpl_alert_uzs || 45000),
  };
}

export async function seedStarterDemoForUser(userId) {
  const existing = await queryGet('SELECT COUNT(*) as cnt FROM campaigns WHERE user_id = ?', [userId]);
  if (Number(existing?.cnt || 0) > 0) return;

  const insertCampaignSql = `
    INSERT INTO campaigns (
      user_id, external_id, platform, name, objective, daily_budget_uzs, status,
      target_geo, target_age, creative_title, spend_uzs, impressions, clicks,
      leads, ctr, cpc_uzs, cpl_uzs, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `;

  await queryRun(insertCampaignSql, [
    userId,
    `demo_meta_${userId}_1`,
    'meta',
    'Demo: Instagram Reels — Lidlar',
    'LEADS',
    200000,
    'ACTIVE',
    'Toshkent, O‘zbekiston',
    '20-45',
    'Bepul konsultatsiya oling',
    820000,
    46200,
    1340,
    38,
    2.9,
    612,
    21579,
  ]);

  await queryRun(insertCampaignSql, [
    userId,
    `demo_google_${userId}_2`,
    'google',
    'Demo: Google Search — Xizmatlar',
    'LEADS',
    250000,
    'ACTIVE',
    'O‘zbekiston',
    '22-55',
    'Tezkor xizmat 24/7',
    960000,
    18900,
    1020,
    42,
    5.4,
    941,
    22857,
  ]);

  const insertLeadSql = `
    INSERT INTO leads (user_id, campaign_name, platform, full_name, phone, source, status, is_demo)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `;
  await queryRun(insertLeadSql, [
    userId,
    'Demo: Instagram Reels — Lidlar',
    'meta',
    'Namuna Mijoz 1',
    '+998 90 000 11 22',
    'Instagram Form',
    'new',
  ]);
  await queryRun(insertLeadSql, [
    userId,
    'Demo: Google Search — Xizmatlar',
    'google',
    'Namuna Mijoz 2',
    '+998 93 000 33 44',
    'Google Search',
    'qualified',
  ]);
}
