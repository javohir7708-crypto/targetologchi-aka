function normalizeAdAccountId(id = '') {
  const trimmed = String(id).trim();
  if (!trimmed) return '';
  return trimmed.startsWith('act_') ? trimmed : `act_${trimmed}`;
}

export function isMetaConfigured(cfg) {
  return Boolean(cfg.metaAccessToken && cfg.metaAdAccountId);
}

async function metaFetch(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    const errMsg = data?.error?.message || `Meta API HTTP ${res.status}`;
    const err = new Error(errMsg);
    err.details = data?.error || data;
    throw err;
  }
  return data;
}

export async function testMetaConnection(cfg) {
  if (!isMetaConfigured(cfg)) {
    return {
      connected: false,
      mode: 'demo',
      message: 'Meta Access Token va Ad Account ID kiritilmagan',
    };
  }
  const version = cfg.metaApiVersion || 'v21.0';
  const actId = normalizeAdAccountId(cfg.metaAdAccountId);
  const url = `https://graph.facebook.com/${version}/${actId}?fields=id,name,account_status,currency,timezone_name&access_token=${encodeURIComponent(cfg.metaAccessToken)}`;
  const info = await metaFetch(url);
  return {
    connected: true,
    mode: 'live',
    account: info,
    message: `Meta kabinet ulandi: ${info.name || info.id} (${info.currency || 'USD'})`,
  };
}

function extractLeadCount(actions = []) {
  if (!Array.isArray(actions)) return 0;
  const leadTypes = new Set([
    'lead',
    'onsite_conversion.lead_grouped',
    'offsite_conversion.fb_pixel_lead',
    'onsite_conversion.messaging_first_reply',
  ]);
  return actions.reduce((sum, item) => {
    if (leadTypes.has(item.action_type)) {
      return sum + Number(item.value || 0);
    }
    return sum;
  }, 0);
}

export async function fetchMetaCampaigns(cfg) {
  if (!isMetaConfigured(cfg)) return null;
  const version = cfg.metaApiVersion || 'v21.0';
  const actId = normalizeAdAccountId(cfg.metaAdAccountId);
  const fields = [
    'id',
    'name',
    'objective',
    'status',
    'daily_budget',
    'insights.date_preset(last_7d){spend,impressions,clicks,ctr,cpc,actions}',
  ].join(',');

  const url = `https://graph.facebook.com/${version}/${actId}/campaigns?fields=${encodeURIComponent(fields)}&limit=50&access_token=${encodeURIComponent(cfg.metaAccessToken)}`;
  const data = await metaFetch(url);

  // Also check currency to convert USD -> UZS estimate or keep native amount
  const accInfo = await testMetaConnection(cfg).catch(() => ({ account: { currency: 'USD' } }));
  const currency = accInfo?.account?.currency || 'USD';
  const usdToUzs = 12850;
  const multiplier = currency === 'UZS' ? 1 : usdToUzs;

  return (data.data || []).map((c) => {
    const insight = c.insights?.data?.[0] || {};
    const rawSpend = Number(insight.spend || 0);
    const spendUzs = Math.round(rawSpend * multiplier);
    const impressions = Number(insight.impressions || 0);
    const clicks = Number(insight.clicks || 0);
    const leads = extractLeadCount(insight.actions);
    const ctr = Number(Number(insight.ctr || (impressions ? (clicks / impressions) * 100 : 0)).toFixed(2));
    const cpcUzs = clicks > 0 ? Math.round(spendUzs / clicks) : 0;
    const cplUzs = leads > 0 ? Math.round(spendUzs / leads) : 0;
    const rawBudget = Number(c.daily_budget || 0) / 100;
    const dailyBudgetUzs = Math.round(rawBudget * multiplier) || 150000;

    return {
      external_id: String(c.id),
      platform: 'meta',
      name: c.name,
      objective: c.objective || 'OUTCOME_LEADS',
      daily_budget_uzs: dailyBudgetUzs,
      status: c.status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED',
      spend_uzs: spendUzs,
      impressions,
      clicks,
      leads,
      ctr,
      cpc_uzs: cpcUzs,
      cpl_uzs: cplUzs,
    };
  });
}

const OBJECTIVE_MAP = {
  LEADS: 'OUTCOME_LEADS',
  TRAFFIC: 'OUTCOME_TRAFFIC',
  AWARENESS: 'OUTCOME_AWARENESS',
  SALES: 'OUTCOME_SALES',
};

export async function createMetaCampaign(cfg, input) {
  if (!isMetaConfigured(cfg)) {
    throw new Error('Meta API sozlanmagan');
  }
  const version = cfg.metaApiVersion || 'v21.0';
  const actId = normalizeAdAccountId(cfg.metaAdAccountId);
  const objective = OBJECTIVE_MAP[input.objective] || 'OUTCOME_LEADS';
  const status = input.status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';

  const body = new URLSearchParams({
    name: input.name,
    objective,
    status,
    special_ad_categories: '[]',
    access_token: cfg.metaAccessToken,
  });

  const campaignRes = await metaFetch(`https://graph.facebook.com/${version}/${actId}/campaigns`, {
    method: 'POST',
    body,
  });

  // Attempt to create a matching AdSet when budget & targeting are provided
  let adSetId = null;
  let adSetWarning = null;
  try {
    const accInfo = await testMetaConnection(cfg);
    const currency = accInfo?.account?.currency || 'USD';
    const budgetMinor =
      currency === 'UZS'
        ? Math.round(Number(input.daily_budget_uzs || 150000) * 100)
        : Math.max(100, Math.round((Number(input.daily_budget_uzs || 150000) / 12850) * 100));

    const [ageMin, ageMax] = String(input.target_age || '20-45')
      .split('-')
      .map((n) => parseInt(n, 10) || 20);

    const adSetBody = new URLSearchParams({
      name: `${input.name} — AdSet`,
      campaign_id: campaignRes.id,
      daily_budget: String(budgetMinor),
      billing_event: 'IMPRESSIONS',
      optimization_goal: objective === 'OUTCOME_TRAFFIC' ? 'LINK_CLICKS' : 'REACH',
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      targeting: JSON.stringify({
        geo_locations: { countries: ['UZ'] },
        age_min: Math.max(18, ageMin || 20),
        age_max: Math.min(65, ageMax || 45),
      }),
      status,
      access_token: cfg.metaAccessToken,
    });

    const adSetRes = await metaFetch(`https://graph.facebook.com/${version}/${actId}/adsets`, {
      method: 'POST',
      body: adSetBody,
    });
    adSetId = adSetRes.id;
  } catch (err) {
    adSetWarning = err.message;
  }

  return {
    externalId: String(campaignRes.id),
    adSetId,
    adSetWarning,
  };
}

export async function updateMetaCampaignStatus(cfg, externalId, status) {
  if (!isMetaConfigured(cfg)) {
    throw new Error('Meta API sozlanmagan');
  }
  const version = cfg.metaApiVersion || 'v21.0';
  const body = new URLSearchParams({
    status: status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED',
    access_token: cfg.metaAccessToken,
  });
  return metaFetch(`https://graph.facebook.com/${version}/${externalId}`, {
    method: 'POST',
    body,
  });
}
