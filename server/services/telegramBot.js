import {
  getAppConfig,
  getEffectiveUserConfig,
  queryAll,
  queryGet,
  queryRun,
  updateUserIntegration,
} from '../db.js';

let pollingActive = false;
let pollingAbort = null;
let pollingOffset = 0;
let activeToken = '';
let botInfoCache = null;

function formatNum(n) {
  return Math.round(Number(n || 0)).toLocaleString('ru-RU');
}

export async function tgApi(token, method, body = null) {
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: pollingAbort?.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `Telegram API HTTP ${res.status}`);
  }
  return data.result;
}

export async function testTelegramConnection(tokenOverride = null) {
  const token = tokenOverride || (await getAppConfig()).telegramBotToken;
  if (!token) {
    return { connected: false, message: 'Telegram Bot Token kiritilmagan' };
  }
  const me = await tgApi(token, 'getMe');
  botInfoCache = me;
  return {
    connected: true,
    bot: me,
    message: `Telegram bot ulandi: @${me.username}`,
  };
}

export async function getBotUsername() {
  const token = (await getAppConfig()).telegramBotToken;
  if (!token) {
    throw new Error('Telegram Bot Token hali Admin tomonidan kiritilmagan');
  }
  if (botInfoCache?.username) return botInfoCache.username;
  const me = await tgApi(token, 'getMe');
  botInfoCache = me;
  return me.username;
}

export async function buildUserCampaignReportText(userId, title = 'Shaxsiy Reklama Hisoboti') {
  const [cfg, user, campaigns, leadsRow] = await Promise.all([
    getEffectiveUserConfig(userId),
    queryGet('SELECT name FROM users WHERE id = ?', [userId]),
    queryAll('SELECT * FROM campaigns WHERE user_id = ? ORDER BY spend_uzs DESC', [userId]),
    queryGet('SELECT COUNT(*) as cnt FROM leads WHERE user_id = ?', [userId]),
  ]);

  const leadsCount = Number(leadsRow?.cnt || 0);

  const totals = campaigns.reduce(
    (acc, c) => {
      acc.spend += Number(c.spend_uzs || 0);
      acc.impressions += Number(c.impressions || 0);
      acc.clicks += Number(c.clicks || 0);
      acc.leads += Number(c.leads || 0);
      if (c.status === 'ACTIVE') acc.active += 1;
      return acc;
    },
    { spend: 0, impressions: 0, clicks: 0, leads: 0, active: 0 }
  );

  const avgCtr = totals.impressions ? ((totals.clicks / totals.impressions) * 100).toFixed(2) : '0.00';
  const avgCpl = totals.leads ? Math.round(totals.spend / totals.leads) : 0;

  const alerts = campaigns.filter(
    (c) =>
      c.status === 'ACTIVE' &&
      ((c.cpl_uzs > 0 && c.cpl_uzs > cfg.maxCplAlertUzs) || (c.impressions > 1000 && c.ctr < 1.2))
  );

  const nowStr = new Date().toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' });

  let text = `📊 <b>Targetologchi Aka — ${title}</b>\n`;
  if (user?.name) text += `👤 <b>Kabinet:</b> ${user.name}\n`;
  text += `🕒 <i>${nowStr}</i>\n\n`;
  text += `💰 <b>Jami xarajat:</b> ${formatNum(totals.spend)} so‘m\n`;
  text += `👁 <b>Ko‘rishlar:</b> ${formatNum(totals.impressions)}\n`;
  text += `🖱 <b>Bosishlar:</b> ${formatNum(totals.clicks)} (CTR: ${avgCtr}%)\n`;
  text += `📩 <b>Lidlar:</b> ${totals.leads} ta (Bazada: ${leadsCount} ta)\n`;
  text += `🎯 <b>O‘rtacha CPL:</b> ${avgCpl ? `${formatNum(avgCpl)} so‘m` : '—'}\n`;
  text += `⚡ <b>Faol kampaniyalar:</b> ${totals.active} / ${campaigns.length}\n`;

  if (campaigns.length > 0) {
    text += `\n📌 <b>Kampaniyalar:</b>\n`;
    for (const c of campaigns.slice(0, 5)) {
      const icon = c.platform === 'meta' ? '🔵 Meta' : '🟢 Google';
      const st = c.status === 'ACTIVE' ? '▶️' : '⏸';
      text += `${st} <b>${c.name}</b> (${icon})\n`;
      text += `   Xarajat: ${formatNum(c.spend_uzs)} so‘m · Lid: ${c.leads} · CTR: ${c.ctr}%\n`;
    }
  }

  if (alerts.length > 0) {
    text += `\n⚠️ <b>Diqqat:</b>\n`;
    for (const a of alerts) {
      text += `• <b>${a.name}</b>: CPL ${formatNum(a.cpl_uzs)} so‘m / CTR ${a.ctr}%\n`;
    }
  } else if (campaigns.length > 0) {
    text += `\n✅ <i>Barcha kampaniyalar me’yorida ishlamoqda.</i>\n`;
  }

  text += `\n<i>Targetologchi Aka by JAVOKHIR · /hisobot | /holat</i>`;
  return text;
}

export async function sendUserTelegramReport(userId, reason = 'Qo‘lda yuborilgan hisobot') {
  const cfg = await getEffectiveUserConfig(userId);
  if (!cfg.telegramBotToken) {
    throw new Error('Platforma Telegram Bot Token hali Admin tomonidan sozlanmagan');
  }
  const chatIds = String(cfg.telegramChatId || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (chatIds.length === 0) {
    throw new Error('Avval Telegram botni 1 bosishda ulang yoki Chat ID kiriting');
  }

  const text = await buildUserCampaignReportText(userId, reason);
  const sentTo = [];
  for (const chatId of chatIds) {
    const res = await tgApi(cfg.telegramBotToken, 'sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
    sentTo.push({ chatId, messageId: res.message_id });
  }

  await queryRun('INSERT INTO report_logs (user_id, channel, status, summary) VALUES (?, ?, ?, ?)', [
    userId,
    'telegram',
    'sent',
    `${reason} (${chatIds.length} ta chatga)`,
  ]);

  return { sentTo, preview: text };
}

async function findUsersByChatId(chatId) {
  const target = String(chatId);
  const rows = await queryAll("SELECT user_id, telegram_chat_id FROM user_integrations WHERE telegram_chat_id != ''");
  return rows
    .filter((r) =>
      String(r.telegram_chat_id)
        .split(',')
        .map((s) => s.trim())
        .includes(target)
    )
    .map((r) => r.user_id);
}

async function handleBotUpdate(token, update) {
  const msg = update.message;
  if (!msg || !msg.text) return;

  const chatId = msg.chat.id;
  const parts = msg.text.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const payload = parts[1] || '';

  if (cmd === '/start') {
    if (payload) {
      const row = await queryGet('SELECT user_id, expires_at FROM telegram_link_tokens WHERE token = ?', [payload]);
      if (row && Number(row.expires_at) > Date.now()) {
        const user = await queryGet('SELECT id, name FROM users WHERE id = ?', [row.user_id]);
        const existingCfg = await getEffectiveUserConfig(row.user_id);
        const existingIds = String(existingCfg.telegramChatId || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (!existingIds.includes(String(chatId))) {
          existingIds.push(String(chatId));
        }

        await updateUserIntegration(row.user_id, { telegram_chat_id: existingIds.join(', ') });
        await queryRun('DELETE FROM telegram_link_tokens WHERE token = ?', [payload]);

        const linkedMsg =
          `✅ <b>Muvaffaqiyatli ulandi, ${user?.name || msg.from?.first_name || 'Do‘stim'}!</b>\n\n` +
          `Sizning Telegramingiz saytdagi kabinetingizga avtomatik bog‘landi (ID qo‘lda kiritish shart emas).\n\n` +
          `<b>Buyruqlar:</b>\n` +
          `/hisobot — Shaxsiy Meta & Google Ads hisoboti\n` +
          `/kampaniyalar — Sizning kampaniyalaringiz\n` +
          `/holat — Sizning API ulanishlaringiz holati`;
        await tgApi(token, 'sendMessage', { chat_id: chatId, text: linkedMsg, parse_mode: 'HTML' });
        return;
      }
    }

    const welcome =
      `👋 <b>Assalomu alaykum, ${msg.from?.first_name || 'Do‘stim'}!</b>\n\n` +
      `Bu <b>Targetologchi Aka by JAVOKHIR</b> platformasining bepul shaxsiy hisobot boti.\n\n` +
      `📲 Avtomatik ulash uchun saytdagi <b>Kabinetlarni ulash → Telegram botni 1 bosishda ulash</b> tugmasini bosing!\n\n` +
      `<i>(Yoki qo‘lda kiritish uchun Chat ID ingiz: <code>${chatId}</code>)</i>\n\n` +
      `<b>Buyruqlar:</b>\n` +
      `/hisobot — Shaxsiy Meta & Google Ads hisoboti\n` +
      `/kampaniyalar — Sizning kampaniyalaringiz\n` +
      `/holat — Sizning API ulanishlaringiz holati`;
    await tgApi(token, 'sendMessage', { chat_id: chatId, text: welcome, parse_mode: 'HTML' });
    return;
  }

  const userIds = await findUsersByChatId(chatId);
  if (userIds.length === 0) {
    await tgApi(token, 'sendMessage', {
      chat_id: chatId,
      text: `ℹ️ Bu Chat ID (<code>${chatId}</code>) hali saytdagi birorta akkauntga ulanmagan.\n\nSaytda kabinetingizga kirib, "Telegram botni 1 bosishda ulash" tugmasini bosing.`,
      parse_mode: 'HTML',
    });
    return;
  }

  if (cmd === '/hisobot' || cmd === '/report') {
    for (const uid of userIds) {
      const report = await buildUserCampaignReportText(uid, 'Tezkor Hisobot');
      await tgApi(token, 'sendMessage', { chat_id: chatId, text: report, parse_mode: 'HTML' });
    }
    return;
  }

  if (cmd === '/kampaniyalar' || cmd === '/campaigns') {
    for (const uid of userIds) {
      const campaigns = await queryAll('SELECT * FROM campaigns WHERE user_id = ? ORDER BY id DESC LIMIT 12', [uid]);
      if (campaigns.length === 0) {
        await tgApi(token, 'sendMessage', { chat_id: chatId, text: 'Sizda hozircha kampaniyalar yo‘q.' });
        continue;
      }
      let out = `📋 <b>Sizning kampaniyalaringiz (${campaigns.length} ta):</b>\n\n`;
      for (const c of campaigns) {
        const icon = c.platform === 'meta' ? '🔵 Meta' : '🟢 Google';
        const st = c.status === 'ACTIVE' ? '▶️ Faol' : '⏸ Pauza';
        out += `<b>${c.name}</b>\n${icon} · ${st} · Kunlik: ${formatNum(c.daily_budget_uzs)} so‘m · Lid: ${c.leads}\n\n`;
      }
      await tgApi(token, 'sendMessage', { chat_id: chatId, text: out, parse_mode: 'HTML' });
    }
    return;
  }

  if (cmd === '/holat' || cmd === '/status') {
    for (const uid of userIds) {
      const cfg = await getEffectiveUserConfig(uid);
      const metaOk = Boolean(cfg.metaAccessToken && cfg.metaAdAccountId);
      const googleOk = Boolean(cfg.googleDeveloperToken && cfg.googleRefreshToken && cfg.googleCustomerId);
      const out =
        `⚙️ <b>Sizning ulanishlaringiz holati:</b>\n\n` +
        `🔵 Meta Ads: ${metaOk ? '✅ Ulangan' : '🟡 Ulanmagan'}\n` +
        `🟢 Google Ads: ${googleOk ? '✅ Ulangan' : '🟡 Ulanmagan'}\n` +
        `🤖 Telegram Bot: ✅ Ulangan\n` +
        `⏰ Jadval: <code>${cfg.telegramReportCron}</code>\n` +
        `⚠️ CPL chegarasi: ${formatNum(cfg.maxCplAlertUzs)} so‘m`;
      await tgApi(token, 'sendMessage', { chat_id: chatId, text: out, parse_mode: 'HTML' });
    }
  }
}

async function pollLoop(token) {
  while (pollingActive && activeToken === token) {
    try {
      const updates = await tgApi(token, 'getUpdates', {
        offset: pollingOffset,
        timeout: 25,
        allowed_updates: ['message'],
      });
      for (const u of updates || []) {
        pollingOffset = u.update_id + 1;
        await handleBotUpdate(token, u).catch((err) => {
          console.error('[Telegram] Update error:', err.message);
        });
      }
    } catch (err) {
      if (!pollingActive || err.name === 'AbortError') break;
      console.error('[Telegram] Polling error:', err.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

export async function startTelegramBot() {
  stopTelegramBot();
  const cfg = await getAppConfig();
  if (!cfg.telegramBotToken) {
    console.log('[Telegram] Token kiritilmagan — bot kutish rejimida.');
    return false;
  }
  activeToken = cfg.telegramBotToken;
  pollingActive = true;
  pollingAbort = new AbortController();
  console.log('[Telegram] Bot polling ishga tushdi.');
  pollLoop(activeToken);
  return true;
}

export function stopTelegramBot() {
  pollingActive = false;
  activeToken = '';
  if (pollingAbort) {
    pollingAbort.abort();
    pollingAbort = null;
  }
}

export async function getTelegramBotStatus(userId) {
  const [appCfg, userCfg] = await Promise.all([getAppConfig(), getEffectiveUserConfig(userId)]);
  return {
    botConfigured: Boolean(appCfg.telegramBotToken),
    polling: pollingActive,
    botUsername: botInfoCache?.username || null,
    userChatConfigured: Boolean(userCfg.telegramChatId),
  };
}
