function cleanCustomerId(id = '') {
  return String(id).replace(/-/g, '').trim();
}

export function isGoogleConfigured(cfg) {
  return Boolean(
    cfg.googleDeveloperToken &&
      cfg.googleClientId &&
      cfg.googleClientSecret &&
      cfg.googleRefreshToken &&
      cfg.googleCustomerId
  );
}

async function getGoogleAccessToken(cfg) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.googleClientId,
      client_secret: cfg.googleClientSecret,
      refresh_token: cfg.googleRefreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Google OAuth token olishda xatolik');
  }
  return data.access_token;
}

async function googleAdsFetch(cfg, pathSuffix, options = {}) {
  const accessToken = await getGoogleAccessToken(cfg);
  const version = cfg.googleApiVersion || 'v18';
  const cid = cleanCustomerId(cfg.googleCustomerId);
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'developer-token': cfg.googleDeveloperToken,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (cfg.googleLoginCustomerId) {
    headers['login-customer-id'] = cleanCustomerId(cfg.googleLoginCustomerId);
  }

  const url = `https://googleads.googleapis.com/${version}/customers/${cid}/${pathSuffix}`;
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const firstErr = Array.isArray(data) ? data[0]?.error?.message : data?.error?.message;
    throw new Error(firstErr || `Google Ads API HTTP ${res.status}`);
  }
  return data;
}

export async function testGoogleConnection(cfg) {
  if (!isGoogleConfigured(cfg)) {
    return {
      connected: false,
      mode: 'demo',
      message: 'Google Ads API kalitlari to‘liq kiritilmagan',
    };
  }
  const result = await googleAdsFetch(cfg, 'googleAds:searchStream', {
    method: 'POST',
    body: JSON.stringify({
      query: 'SELECT customer.id, customer.descriptive_name, customer.currency_code FROM customer LIMIT 1',
    }),
  });
  const customer = result?.[0]?.results?.[0]?.customer || {};
  return {
    connected: true,
    mode: 'live',
    account: customer,
    message: `Google Ads ulandi: ${customer.descriptiveName || customer.id || cfg.googleCustomerId} (${customer.currencyCode || 'USD'})`,
  };
}

export async function fetchGoogleCampaigns(cfg) {
  if (!isGoogleConfigured(cfg)) return null;
  const acc = await testGoogleConnection(cfg).catch(() => ({ account: { currencyCode: 'USD' } }));
  const currency = acc?.account?.currencyCode || 'USD';
  const multiplier = currency === 'UZS' ? 1 : 12850;

  const result = await googleAdsFetch(cfg, 'googleAds:searchStream', {
    method: 'POST',
    body: JSON.stringify({
      query: `
        SELECT
          campaign.id,
          campaign.name,
          campaign.status,
          campaign.advertising_channel_type,
          campaign_budget.amount_micros,
          metrics.impressions,
          metrics.clicks,
          metrics.cost_micros,
          metrics.conversions,
          metrics.ctr
        FROM campaign
        WHERE campaign.status != 'REMOVED'
        ORDER BY metrics.cost_micros DESC
        LIMIT 50
      `,
    }),
  });

  const rows = [];
  for (const chunk of Array.isArray(result) ? result : []) {
    for (const r of chunk.results || []) {
      const c = r.campaign || {};
      const m = r.metrics || {};
      const b = r.campaignBudget || {};
      const rawCost = Number(m.costMicros || 0) / 1_000_000;
      const spendUzs = Math.round(rawCost * multiplier);
      const impressions = Number(m.impressions || 0);
      const clicks = Number(m.clicks || 0);
      const leads = Math.round(Number(m.conversions || 0));
      const ctr = Number(((Number(m.ctr || 0) || (impressions ? clicks / impressions : 0)) * 100).toFixed(2));
      const cpcUzs = clicks > 0 ? Math.round(spendUzs / clicks) : 0;
      const cplUzs = leads > 0 ? Math.round(spendUzs / leads) : 0;
      const dailyBudgetUzs = Math.round((Number(b.amountMicros || 0) / 1_000_000) * multiplier) || 150000;

      rows.push({
        external_id: String(c.id),
        platform: 'google',
        name: c.name,
        objective: c.advertisingChannelType || 'SEARCH',
        daily_budget_uzs: dailyBudgetUzs,
        status: c.status === 'ENABLED' ? 'ACTIVE' : 'PAUSED',
        spend_uzs: spendUzs,
        impressions,
        clicks,
        leads,
        ctr,
        cpc_uzs: cpcUzs,
        cpl_uzs: cplUzs,
      });
    }
  }
  return rows;
}

export async function createGoogleCampaign(cfg, input) {
  if (!isGoogleConfigured(cfg)) {
    throw new Error('Google Ads API sozlanmagan');
  }
  const acc = await testGoogleConnection(cfg);
  const currency = acc?.account?.currencyCode || 'USD';
  const amountUnits =
    currency === 'UZS'
      ? Number(input.daily_budget_uzs || 150000)
      : Math.max(1, Number(input.daily_budget_uzs || 150000) / 12850);
  const amountMicros = String(Math.round(amountUnits * 1_000_000));

  const budgetRes = await googleAdsFetch(cfg, 'campaignBudgets:mutate', {
    method: 'POST',
    body: JSON.stringify({
      operations: [
        {
          create: {
            name: `${input.name} Budget ${Date.now()}`,
            amountMicros,
            deliveryMethod: 'STANDARD',
          },
        },
      ],
    }),
  });

  const budgetResourceName = budgetRes?.results?.[0]?.resourceName;
  if (!budgetResourceName) {
    throw new Error('Google Ads byudjet yaratib bo‘lmadi');
  }

  const campaignRes = await googleAdsFetch(cfg, 'campaigns:mutate', {
    method: 'POST',
    body: JSON.stringify({
      operations: [
        {
          create: {
            name: input.name,
            advertisingChannelType: input.objective === 'AWARENESS' ? 'DISPLAY' : 'SEARCH',
            status: input.status === 'ACTIVE' ? 'ENABLED' : 'PAUSED',
            manualCpc: {},
            campaignBudget: budgetResourceName,
            networkSettings: {
              targetGoogleSearch: true,
              targetSearchNetwork: true,
            },
          },
        },
      ],
    }),
  });

  const resourceName = campaignRes?.results?.[0]?.resourceName || '';
  const externalId = resourceName.split('/').pop() || resourceName;
  return { externalId, resourceName };
}

export async function updateGoogleCampaignStatus(cfg, externalId, status) {
  if (!isGoogleConfigured(cfg)) {
    throw new Error('Google Ads API sozlanmagan');
  }
  const cid = cleanCustomerId(cfg.googleCustomerId);
  const resourceName = `customers/${cid}/campaigns/${externalId}`;
  return googleAdsFetch(cfg, 'campaigns:mutate', {
    method: 'POST',
    body: JSON.stringify({
      operations: [
        {
          updateMask: 'status',
          update: {
            resourceName,
            status: status === 'ACTIVE' ? 'ENABLED' : 'PAUSED',
          },
        },
      ],
    }),
  });
}
