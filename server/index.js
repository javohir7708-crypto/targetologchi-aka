import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import {
  getAppConfig,
  getEffectiveUserConfig,
  initDb,
  insertReturnId,
  isPostgres,
  queryAll,
  queryGet,
  queryRun,
  setAppSetting,
  updateUserIntegration,
} from './db.js';
import {
  clearAuthCookie,
  hashPassword,
  requireAuth,
  setAuthCookie,
  verifyPassword,
} from './auth.js';
import {
  createMetaCampaign,
  isMetaConfigured,
  testMetaConnection,
  updateMetaCampaignStatus,
} from './services/metaAds.js';
import {
  createGoogleCampaign,
  isGoogleConfigured,
  testGoogleConnection,
  updateGoogleCampaignStatus,
} from './services/googleAds.js';
import {
  getBotUsername,
  getTelegramBotStatus,
  sendUserTelegramReport,
  startTelegramBot,
  testTelegramConnection,
  tgApi,
} from './services/telegramBot.js';
import { startReportScheduler, syncUserLiveCampaigns } from './services/monitor.js';
import {
  getGoogleOAuthUrl,
  getMetaOAuthUrl,
  handleGoogleOAuthCallback,
  handleMetaOAuthCallback,
} from './services/oauth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 5000);

app.set('trust proxy', true);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', async (_req, res) => {
  try {
    await queryGet('SELECT 1 as ok');
    res.json({
      ok: true,
      service: 'targetologchi-aka-by-javokhir',
      db: isPostgres ? 'postgres' : 'sqlite',
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ================= AUTH (OPEN & FREE FOR EVERYONE) =================
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password, phone = '', role = 'user' } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Ism, email va parol kiritilishi shart' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await queryGet('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing) {
      return res.status(409).json({ error: 'Bu email allaqachon ro‘yxatdan o‘tgan' });
    }

    const totalRow = await queryGet('SELECT COUNT(*) as cnt FROM users');
    const totalUsers = Number(totalRow?.cnt || 0);
    const finalRole = totalUsers === 0 ? 'admin' : role === 'admin' ? 'user' : role;

    const userId = await insertReturnId(
      'INSERT INTO users (name, email, phone, role, password_hash) VALUES (?, ?, ?, ?, ?)',
      [String(name).trim(), cleanEmail, String(phone).trim(), finalRole, hashPassword(password)]
    );

    const user = await queryGet('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?', [
      userId,
    ]);

    // Notify Admin(s) on Telegram if configured (non-blocking)
    if (finalRole !== 'admin') {
      (async () => {
        try {
          const appCfg = await getAppConfig();
          if (!appCfg.telegramBotToken) return;
          const admins = await queryAll(
            "SELECT ui.telegram_chat_id FROM users u JOIN user_integrations ui ON ui.user_id = u.id WHERE u.role = 'admin' AND ui.telegram_chat_id != ''"
          );
          const msg =
            `🆕 <b>Yangi foydalanuvchi ro‘yxatdan o‘tdi!</b>\n\n` +
            `👤 <b>Ism:</b> ${user.name}\n` +
            `📧 <b>Email:</b> ${user.email}\n` +
            `📱 <b>Telefon:</b> ${user.phone || '—'}\n` +
            `🕒 <b>Vaqt:</b> ${new Date().toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' })}`;
          for (const adm of admins) {
            const ids = String(adm.telegram_chat_id).split(',').map((s) => s.trim()).filter(Boolean);
            for (const cid of ids) {
              await tgApi(appCfg.telegramBotToken, 'sendMessage', {
                chat_id: cid,
                text: msg,
                parse_mode: 'HTML',
              }).catch(() => {});
            }
          }
        } catch {
          // ignore notification failure
        }
      })();
    }

    const token = setAuthCookie(res, user, req);
    res.status(201).json({ user, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email va parolni kiriting' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const row = await queryGet('SELECT * FROM users WHERE email = ?', [cleanEmail]);
    if (!row || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
    }
    await queryRun(
      'UPDATE users SET login_count = COALESCE(login_count, 0) + 1, last_login_at = CURRENT_TIMESTAMP, last_seen_at = CURRENT_TIMESTAMP WHERE id = ?',
      [row.id]
    );
    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      created_at: row.created_at,
    };
    const token = setAuthCookie(res, user, req);
    res.json({ user, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// ================= OAUTH =================
app.get('/api/oauth/meta/url', requireAuth, async (req, res) => {
  try {
    const url = await getMetaOAuthUrl(req, req.user.id);
    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/oauth/meta/callback', async (req, res) => {
  try {
    await handleMetaOAuthCallback(req);
    res.redirect('/app?tab=settings&connected=meta');
  } catch (err) {
    res.redirect(`/app?tab=settings&oauth_error=${encodeURIComponent(err.message)}`);
  }
});

app.get('/api/oauth/google/url', requireAuth, async (req, res) => {
  try {
    const url = await getGoogleOAuthUrl(req, req.user.id);
    res.json({ url });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/oauth/google/callback', async (req, res) => {
  try {
    await handleGoogleOAuthCallback(req);
    res.redirect('/app?tab=settings&connected=google');
  } catch (err) {
    res.redirect(`/app?tab=settings&oauth_error=${encodeURIComponent(err.message)}`);
  }
});

// ================= LEGAL & META DATA DELETION ENDPOINTS =================
app.post('/api/public/data-deletion', async (req, res) => {
  const { email } = req.body || {};
  if (!email) {
    return res.status(400).json({ error: 'Email kiritilishi shart' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const user = await queryGet('SELECT id FROM users WHERE email = ?', [cleanEmail]);
  if (user) {
    await queryRun('DELETE FROM campaigns WHERE user_id = ?', [user.id]);
    await queryRun('DELETE FROM leads WHERE user_id = ?', [user.id]);
    await queryRun('DELETE FROM report_logs WHERE user_id = ?', [user.id]);
    await queryRun('DELETE FROM user_integrations WHERE user_id = ?', [user.id]);
    await queryRun('DELETE FROM users WHERE id = ?', [user.id]);
  }
  const confirmationCode = `DEL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  res.json({
    ok: true,
    confirmationCode,
    message: 'Ma’lumotlaringizni o‘chirish so‘rovi bajarildi/qabul qilindi',
  });
});

app.post('/api/oauth/meta/data-deletion', express.urlencoded({ extended: true }), async (req, res) => {
  const confirmationCode = `META-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const baseUrl =
    (await getAppConfig()).publicBaseUrl?.replace(/\/+$/, '') || 'https://targetologchi-aka.onrender.com';
  res.json({
    url: `${baseUrl}/data-deletion?code=${confirmationCode}`,
    confirmation_code: confirmationCode,
  });
});

// ================= USER-ISOLATED DASHBOARD & CAMPAIGNS =================
app.get('/api/dashboard', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const [cfg, campaigns, leads, reportLogs, telegramStatus] = await Promise.all([
      getEffectiveUserConfig(userId),
      queryAll('SELECT * FROM campaigns WHERE user_id = ? ORDER BY id DESC', [userId]),
      queryAll('SELECT * FROM leads WHERE user_id = ? ORDER BY id DESC LIMIT 100', [userId]),
      queryAll('SELECT * FROM report_logs WHERE user_id = ? ORDER BY id DESC LIMIT 15', [userId]),
      getTelegramBotStatus(userId),
    ]);

    const stats = campaigns.reduce(
      (acc, c) => {
        acc.totalSpendUzs += Number(c.spend_uzs || 0);
        acc.totalImpressions += Number(c.impressions || 0);
        acc.totalClicks += Number(c.clicks || 0);
        acc.totalLeads += Number(c.leads || 0);
        if (c.status === 'ACTIVE') acc.activeCount += 1;
        return acc;
      },
      { totalSpendUzs: 0, totalImpressions: 0, totalClicks: 0, totalLeads: 0, activeCount: 0 }
    );

    stats.avgCtr = stats.totalImpressions
      ? Number(((stats.totalClicks / stats.totalImpressions) * 100).toFixed(2))
      : 0;
    stats.avgCplUzs = stats.totalLeads ? Math.round(stats.totalSpendUzs / stats.totalLeads) : 0;

    const alerts = campaigns
      .filter(
        (c) =>
          c.status === 'ACTIVE' &&
          ((c.cpl_uzs > 0 && c.cpl_uzs > cfg.maxCplAlertUzs) || (c.impressions > 1000 && c.ctr < 1.2))
      )
      .map((c) => ({
        campaignId: c.id,
        campaignName: c.name,
        platform: c.platform,
        reason:
          c.cpl_uzs > cfg.maxCplAlertUzs
            ? `CPL (${Math.round(c.cpl_uzs).toLocaleString('ru-RU')} so‘m) belgilangan chegaradan yuqori`
            : `CTR past (${c.ctr}%) — kreativni yangilash tavsiya etiladi`,
      }));

    res.json({
      stats,
      campaigns,
      leads,
      reportLogs,
      alerts,
      integrations: {
        metaConfigured: isMetaConfigured(cfg),
        metaOAuthReady: Boolean(cfg.metaAppId && cfg.metaAppSecret),
        googleConfigured: isGoogleConfigured(cfg),
        googleOAuthReady: Boolean(cfg.googleClientId && cfg.googleClientSecret),
        telegram: telegramStatus,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/campaigns', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const {
    platform,
    name,
    objective = 'LEADS',
    daily_budget_uzs = 150000,
    target_geo = 'Toshkent, O‘zbekiston',
    target_age = '20-45',
    creative_title = '',
    creative_url = '',
    activateNow = false,
  } = req.body || {};

  if (!platform || !['meta', 'google'].includes(platform)) {
    return res.status(400).json({ error: 'Platforma meta yoki google bo‘lishi kerak' });
  }
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'Kampaniya nomini kiriting' });
  }

  const cfg = await getEffectiveUserConfig(userId);
  const status = activateNow ? 'ACTIVE' : 'PAUSED';
  let externalId = `local_${platform}_${Date.now()}`;
  let isDemo = 1;
  let warning = null;

  try {
    if (platform === 'meta' && isMetaConfigured(cfg)) {
      const result = await createMetaCampaign(cfg, {
        name,
        objective,
        daily_budget_uzs,
        target_geo,
        target_age,
        status,
      });
      externalId = result.externalId;
      isDemo = 0;
      warning = result.adSetWarning;
    } else if (platform === 'google' && isGoogleConfigured(cfg)) {
      const result = await createGoogleCampaign(cfg, {
        name,
        objective,
        daily_budget_uzs,
        status,
      });
      externalId = result.externalId;
      isDemo = 0;
    }
  } catch (err) {
    return res.status(502).json({
      error: `${platform === 'meta' ? 'Meta' : 'Google'} API xatosi: ${err.message}`,
    });
  }

  const newId = await insertReturnId(
    `INSERT INTO campaigns (
      user_id, external_id, platform, name, objective, daily_budget_uzs, status,
      target_geo, target_age, creative_title, creative_url, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      externalId,
      platform,
      String(name).trim(),
      objective,
      Number(daily_budget_uzs),
      status,
      target_geo,
      target_age,
      creative_title,
      creative_url,
      isDemo,
    ]
  );

  const campaign = await queryGet('SELECT * FROM campaigns WHERE id = ? AND user_id = ?', [newId, userId]);
  res.status(201).json({ campaign, mode: isDemo ? 'demo' : 'live', warning });
});

app.patch('/api/campaigns/:id/status', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!['ACTIVE', 'PAUSED'].includes(status)) {
    return res.status(400).json({ error: 'Status ACTIVE yoki PAUSED bo‘lishi kerak' });
  }
  const campaign = await queryGet('SELECT * FROM campaigns WHERE id = ? AND user_id = ?', [id, userId]);
  if (!campaign) {
    return res.status(404).json({ error: 'Kampaniya topilmadi' });
  }

  const cfg = await getEffectiveUserConfig(userId);
  if (!campaign.is_demo && campaign.external_id) {
    try {
      if (campaign.platform === 'meta' && isMetaConfigured(cfg)) {
        await updateMetaCampaignStatus(cfg, campaign.external_id, status);
      } else if (campaign.platform === 'google' && isGoogleConfigured(cfg)) {
        await updateGoogleCampaignStatus(cfg, campaign.external_id, status);
      }
    } catch (err) {
      return res.status(502).json({ error: `API status yangilashda xato: ${err.message}` });
    }
  }

  await queryRun('UPDATE campaigns SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?', [
    status,
    id,
    userId,
  ]);
  const updated = await queryGet('SELECT * FROM campaigns WHERE id = ? AND user_id = ?', [id, userId]);
  res.json({ campaign: updated });
});

app.post('/api/campaigns/sync', requireAuth, async (req, res) => {
  const summary = await syncUserLiveCampaigns(req.user.id);
  res.json(summary);
});

app.delete('/api/demo-data', requireAuth, async (req, res) => {
  await queryRun('DELETE FROM campaigns WHERE user_id = ? AND is_demo = 1', [req.user.id]);
  await queryRun('DELETE FROM leads WHERE user_id = ? AND is_demo = 1', [req.user.id]);
  res.json({ ok: true });
});

// ================= LEADS =================
app.post('/api/leads', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const { full_name, phone, platform = 'meta', campaign_name = 'Qo‘lda qo‘shilgan', source = 'Manual' } =
    req.body || {};
  if (!full_name || !phone) {
    return res.status(400).json({ error: 'Ism va telefon raqam shart' });
  }
  const newId = await insertReturnId(
    'INSERT INTO leads (user_id, campaign_name, platform, full_name, phone, source, status, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, 0)',
    [userId, campaign_name, platform, full_name, phone, source, 'new']
  );
  const lead = await queryGet('SELECT * FROM leads WHERE id = ? AND user_id = ?', [newId, userId]);
  res.status(201).json({ lead });
});

app.patch('/api/leads/:id', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!['new', 'contacted', 'qualified'].includes(status)) {
    return res.status(400).json({ error: 'Noto‘g‘ri status' });
  }
  await queryRun('UPDATE leads SET status = ? WHERE id = ? AND user_id = ?', [status, id, userId]);
  const lead = await queryGet('SELECT * FROM leads WHERE id = ? AND user_id = ?', [id, userId]);
  res.json({ lead });
});

// ================= USER PERSONAL SETTINGS =================
function maskSecret(val) {
  if (!val) return '';
  if (val.length <= 8) return '••••••••';
  return `${val.slice(0, 4)}••••${val.slice(-4)}`;
}

app.get('/api/settings', requireAuth, async (req, res) => {
  const [cfg, appCfg, tgStatus] = await Promise.all([
    getEffectiveUserConfig(req.user.id),
    getAppConfig(),
    getTelegramBotStatus(req.user.id),
  ]);
  res.json({
    metaAccessTokenSet: Boolean(cfg.metaAccessToken),
    metaAccessTokenPreview: maskSecret(cfg.metaAccessToken),
    metaAdAccountId: cfg.metaAdAccountId,
    metaAdAccounts: cfg.metaAdAccounts,
    metaUserName: cfg.metaUserName,
    metaPageId: cfg.metaPageId,
    metaPixelId: cfg.metaPixelId,
    metaOAuthReady: Boolean(appCfg.metaAppId && appCfg.metaAppSecret),

    googleRefreshTokenSet: Boolean(cfg.googleRefreshToken),
    googleDeveloperTokenSet: Boolean(cfg.googleDeveloperToken),
    googleClientSecretSet: Boolean(cfg.googleClientSecret),
    googleClientId: cfg.googleClientId,
    googleCustomerId: cfg.googleCustomerId,
    googleLoginCustomerId: cfg.googleLoginCustomerId,
    googleCustomers: cfg.googleCustomers,
    googleOAuthReady: Boolean(appCfg.googleClientId && appCfg.googleClientSecret),

    telegramChatId: cfg.telegramChatId,
    telegramBotConfigured: Boolean(appCfg.telegramBotToken),
    telegramBotUsername: tgStatus.botUsername,
    maxCplAlertUzs: cfg.maxCplAlertUzs,
  });
});

app.put('/api/settings', requireAuth, async (req, res) => {
  const b = req.body || {};
  const updates = {};

  if (b.metaAccessToken && b.metaAccessToken.trim()) updates.meta_access_token = b.metaAccessToken.trim();
  if (b.metaAdAccountId !== undefined) updates.meta_ad_account_id = String(b.metaAdAccountId).trim();
  if (b.metaPageId !== undefined) updates.meta_page_id = String(b.metaPageId).trim();
  if (b.metaPixelId !== undefined) updates.meta_pixel_id = String(b.metaPixelId).trim();

  if (b.googleDeveloperToken && b.googleDeveloperToken.trim()) {
    updates.google_developer_token = b.googleDeveloperToken.trim();
  }
  if (b.googleClientId !== undefined) updates.google_client_id = String(b.googleClientId).trim();
  if (b.googleClientSecret && b.googleClientSecret.trim()) updates.google_client_secret = b.googleClientSecret.trim();
  if (b.googleRefreshToken && b.googleRefreshToken.trim()) updates.google_refresh_token = b.googleRefreshToken.trim();
  if (b.googleCustomerId !== undefined) updates.google_customer_id = String(b.googleCustomerId).trim();
  if (b.googleLoginCustomerId !== undefined) updates.google_login_customer_id = String(b.googleLoginCustomerId).trim();

  if (b.telegramChatId !== undefined) updates.telegram_chat_id = String(b.telegramChatId).trim();
  if (b.maxCplAlertUzs !== undefined) updates.max_cpl_alert_uzs = Number(b.maxCplAlertUzs) || 45000;

  await updateUserIntegration(req.user.id, updates);
  res.json({ ok: true, message: 'Shaxsiy API va Telegram sozlamalaringiz saqlandi' });
});

app.post('/api/settings/disconnect/meta', requireAuth, async (req, res) => {
  await updateUserIntegration(req.user.id, {
    meta_access_token: '',
    meta_ad_account_id: '',
    meta_ad_accounts_json: '[]',
    meta_user_name: '',
  });
  res.json({ ok: true });
});

app.post('/api/settings/disconnect/google', requireAuth, async (req, res) => {
  await updateUserIntegration(req.user.id, {
    google_refresh_token: '',
    google_customer_id: '',
    google_customers_json: '[]',
  });
  res.json({ ok: true });
});

// ================= ADMIN PLATFORM SETTINGS & USERS =================
app.get('/api/admin/users', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Faqat Admin uchun' });
  }
  const rows = await queryAll(`
    SELECT
      u.id,
      u.name,
      u.email,
      u.phone,
      u.role,
      COALESCE(u.login_count, 1) as login_count,
      u.last_login_at,
      u.last_seen_at,
      u.created_at,
      ui.meta_access_token,
      ui.meta_user_name,
      ui.meta_ad_account_id,
      ui.google_refresh_token,
      ui.telegram_chat_id,
      (SELECT COUNT(*) FROM campaigns c WHERE c.user_id = u.id) as campaigns_count
    FROM users u
    LEFT JOIN user_integrations ui ON ui.user_id = u.id
    ORDER BY u.id DESC
  `);

  const users = rows.map((r) => ({
    id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    login_count: Number(r.login_count || 1),
    last_login_at: r.last_login_at,
    last_seen_at: r.last_seen_at,
    created_at: r.created_at,
    campaigns_count: Number(r.campaigns_count || 0),
    meta_connected: Boolean(r.meta_access_token),
    meta_user_name: r.meta_user_name || '',
    meta_ad_account_id: r.meta_ad_account_id || '',
    google_connected: Boolean(r.google_refresh_token),
    telegram_connected: Boolean(r.telegram_chat_id),
  }));

  res.json({ users });
});

app.get('/api/admin/settings', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Faqat Admin uchun' });
  }
  const appCfg = await getAppConfig();
  res.json({
    metaAppId: appCfg.metaAppId,
    metaAppSecretSet: Boolean(appCfg.metaAppSecret),
    googleClientId: appCfg.googleClientId,
    googleClientSecretSet: Boolean(appCfg.googleClientSecret),
    googleDeveloperTokenSet: Boolean(appCfg.googleDeveloperToken),
    telegramBotTokenSet: Boolean(appCfg.telegramBotToken),
    telegramBotTokenPreview: maskSecret(appCfg.telegramBotToken),
    telegramReportCron: appCfg.telegramReportCron,
    publicBaseUrl: appCfg.publicBaseUrl,
  });
});

app.put('/api/admin/settings', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Faqat Admin uchun' });
  }
  const b = req.body || {};
  const map = {
    metaAppId: 'META_APP_ID',
    metaAppSecret: 'META_APP_SECRET',
    googleClientId: 'GOOGLE_ADS_CLIENT_ID',
    googleClientSecret: 'GOOGLE_ADS_CLIENT_SECRET',
    googleDeveloperToken: 'GOOGLE_ADS_DEVELOPER_TOKEN',
    telegramBotToken: 'TELEGRAM_BOT_TOKEN',
    telegramReportCron: 'TELEGRAM_REPORT_CRON',
    publicBaseUrl: 'PUBLIC_BASE_URL',
  };

  for (const [field, key] of Object.entries(map)) {
    if (b[field] !== undefined && b[field] !== null) {
      const isSecret = field.includes('Secret') || field.includes('Token');
      if (isSecret && String(b[field]).trim() === '') continue;
      await setAppSetting(key, String(b[field]).trim());
    }
  }

  await startTelegramBot();
  await startReportScheduler();
  res.json({ ok: true, message: 'Platforma (OAuth & Telegram Bot) sozlamalari yangilandi' });
});

app.post('/api/admin/test/meta-app', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ connected: false, message: 'Faqat Admin uchun' });
  }
  const appCfg = await getAppConfig();
  if (!appCfg.metaAppId || !appCfg.metaAppSecret) {
    return res.status(400).json({ connected: false, message: 'Meta App ID va App Secret kiritilmagan' });
  }
  try {
    const params = new URLSearchParams({
      client_id: appCfg.metaAppId,
      client_secret: appCfg.metaAppSecret,
      grant_type: 'client_credentials',
    });
    const r = await fetch(`https://graph.facebook.com/oauth/access_token?${params.toString()}`);
    const data = await r.json().catch(() => ({}));
    if (!r.ok || data.error || !data.access_token) {
      return res.status(400).json({
        connected: false,
        message: data?.error?.message || `Meta xatosi (HTTP ${r.status})`,
      });
    }
    res.json({
      connected: true,
      message: `Meta App ID (${appCfg.metaAppId}) va App Secret to‘g‘ri ishlayapti! ✓`,
    });
  } catch (err) {
    res.status(500).json({ connected: false, message: err.message });
  }
});

// ================= CONNECTION TESTS & TELEGRAM =================
app.post('/api/integrations/test/meta', requireAuth, async (req, res) => {
  try {
    const result = await testMetaConnection(await getEffectiveUserConfig(req.user.id));
    res.json(result);
  } catch (err) {
    res.status(400).json({ connected: false, message: err.message });
  }
});

app.post('/api/integrations/test/google', requireAuth, async (req, res) => {
  try {
    const result = await testGoogleConnection(await getEffectiveUserConfig(req.user.id));
    res.json(result);
  } catch (err) {
    res.status(400).json({ connected: false, message: err.message });
  }
});

app.post('/api/integrations/test/telegram', requireAuth, async (_req, res) => {
  try {
    const result = await testTelegramConnection();
    res.json(result);
  } catch (err) {
    res.status(400).json({ connected: false, message: err.message });
  }
});

app.post('/api/telegram/connect-link', requireAuth, async (req, res) => {
  try {
    const username = await getBotUsername();
    const token = crypto.randomBytes(10).toString('hex');
    const expiresAt = Date.now() + 1000 * 60 * 15;
    await queryRun('DELETE FROM telegram_link_tokens WHERE expires_at < ? OR user_id = ?', [Date.now(), req.user.id]);
    await queryRun('INSERT INTO telegram_link_tokens (token, user_id, expires_at) VALUES (?, ?, ?)', [
      token,
      req.user.id,
      expiresAt,
    ]);
    res.json({
      url: `https://t.me/${username}?start=${token}`,
      username,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/telegram/send-report', requireAuth, async (req, res) => {
  try {
    const reason = req.body?.reason || 'Kabinetdan yuborilgan hisobot';
    const result = await sendUserTelegramReport(req.user.id, reason);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

// Serve built client
const distDir = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

initDb()
  .then(async () => {
    app.listen(PORT, () => {
      console.log(`🚀 Targetologchi Aka by JAVOKHIR server: http://localhost:${PORT}`);
    });
    await startTelegramBot();
    await startReportScheduler();
  })
  .catch((err) => {
    console.error('❌ Database ishga tushirishda xatolik:', err);
    process.exit(1);
  });
