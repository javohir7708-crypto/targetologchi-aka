import cron from 'node-cron';
import { getAppConfig, getEffectiveUserConfig, queryAll, queryRun } from '../db.js';
import { fetchMetaCampaigns, isMetaConfigured } from './metaAds.js';
import { fetchGoogleCampaigns, isGoogleConfigured } from './googleAds.js';
import { sendUserTelegramReport } from './telegramBot.js';

let scheduledTask = null;

export async function syncUserLiveCampaigns(userId) {
  const cfg = await getEffectiveUserConfig(userId);
  const summary = { meta: 0, google: 0, errors: [] };

  const insertSql = `
    INSERT INTO campaigns (
      user_id, external_id, platform, name, objective, daily_budget_uzs, status,
      spend_uzs, impressions, clicks, leads, ctr, cpc_uzs, cpl_uzs, is_demo, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)
  `;

  if (isMetaConfigured(cfg)) {
    try {
      const metaRows = await fetchMetaCampaigns(cfg);
      if (Array.isArray(metaRows)) {
        await queryRun('DELETE FROM campaigns WHERE user_id = ? AND platform = ? AND is_demo = 0', [userId, 'meta']);
        for (const row of metaRows) {
          await queryRun(insertSql, [
            userId,
            row.external_id,
            'meta',
            row.name,
            row.objective,
            row.daily_budget_uzs,
            row.status,
            row.spend_uzs,
            row.impressions,
            row.clicks,
            row.leads,
            row.ctr,
            row.cpc_uzs,
            row.cpl_uzs,
          ]);
          summary.meta += 1;
        }
      }
    } catch (err) {
      summary.errors.push(`Meta Sync: ${err.message}`);
    }
  }

  if (isGoogleConfigured(cfg)) {
    try {
      const googleRows = await fetchGoogleCampaigns(cfg);
      if (Array.isArray(googleRows)) {
        await queryRun('DELETE FROM campaigns WHERE user_id = ? AND platform = ? AND is_demo = 0', [
          userId,
          'google',
        ]);
        for (const row of googleRows) {
          await queryRun(insertSql, [
            userId,
            row.external_id,
            'google',
            row.name,
            row.objective,
            row.daily_budget_uzs,
            row.status,
            row.spend_uzs,
            row.impressions,
            row.clicks,
            row.leads,
            row.ctr,
            row.cpc_uzs,
            row.cpl_uzs,
          ]);
          summary.google += 1;
        }
      }
    } catch (err) {
      summary.errors.push(`Google Sync: ${err.message}`);
    }
  }

  return summary;
}

export async function startReportScheduler() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
  const appCfg = await getAppConfig();
  const expr = appCfg.telegramReportCron || '0 9,21 * * *';
  if (!cron.validate(expr)) {
    console.warn(`[Monitor] Noto'g'ri cron ifoda: ${expr}`);
    return;
  }

  scheduledTask = cron.schedule(
    expr,
    async () => {
      const freshApp = await getAppConfig();
      if (!freshApp.telegramBotToken) return;
      const subscribers = await queryAll(
        "SELECT user_id FROM user_integrations WHERE telegram_chat_id != ''"
      );

      for (const s of subscribers) {
        try {
          await syncUserLiveCampaigns(s.user_id);
          await sendUserTelegramReport(s.user_id, 'Rejali Kunlik Hisobot');
        } catch (err) {
          console.error(`[Monitor] User ${s.user_id} report xatosi:`, err.message);
        }
      }
    },
    { timezone: 'Asia/Tashkent' }
  );
  console.log(`[Monitor] Kunlik hisobot jadvali ishga tushdi (${expr}, Asia/Tashkent)`);
}
