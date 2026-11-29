import { getAppConfig, updateUserIntegration } from '../db.js';
import { signToken, verifyToken } from '../auth.js';

export async function buildOAuthBaseUrl(req) {
  const cfg = await getAppConfig();
  if (cfg.publicBaseUrl && !cfg.publicBaseUrl.includes('localhost')) {
    return cfg.publicBaseUrl.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${proto}://${host}`;
}

export function createOAuthState(userId) {
  return signToken({ userId, nonce: Date.now() });
}

export function verifyOAuthState(state) {
  const decoded = verifyToken(state);
  if (!decoded || !decoded.userId) return null;
  return decoded.userId;
}

// ================= META (FACEBOOK) OAUTH =================
export async function getMetaOAuthUrl(req, userId) {
  const cfg = await getAppConfig();
  if (!cfg.metaAppId || !cfg.metaAppSecret) {
    throw new Error('Platforma Meta App ID va App Secret hali Admin tomonidan kiritilmagan');
  }
  const baseUrl = await buildOAuthBaseUrl(req);
  const redirectUri = `${baseUrl}/api/oauth/meta/callback`;
  const state = createOAuthState(userId);
  const version = cfg.metaApiVersion || 'v21.0';
  const params = new URLSearchParams({
    client_id: cfg.metaAppId,
    redirect_uri: redirectUri,
    state,
    scope: 'ads_management,ads_read,business_management',
    response_type: 'code',
  });
  return `https://www.facebook.com/${version}/dialog/oauth?${params.toString()}`;
}

export async function handleMetaOAuthCallback(req) {
  const { code, state, error, error_description } = req.query;
  if (error) {
    throw new Error(error_description || error);
  }
  const userId = verifyOAuthState(String(state || ''));
  if (!userId) {
    throw new Error('OAuth state yaroqsiz yoki eskirgan');
  }

  const cfg = await getAppConfig();
  const version = cfg.metaApiVersion || 'v21.0';
  const baseUrl = await buildOAuthBaseUrl(req);
  const redirectUri = `${baseUrl}/api/oauth/meta/callback`;

  const tokenParams = new URLSearchParams({
    client_id: cfg.metaAppId,
    client_secret: cfg.metaAppSecret,
    redirect_uri: redirectUri,
    code: String(code || ''),
  });
  const tokenRes = await fetch(`https://graph.facebook.com/${version}/oauth/access_token?${tokenParams.toString()}`);
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || tokenData.error || !tokenData.access_token) {
    throw new Error(tokenData?.error?.message || 'Meta OAuth token olishda xato');
  }

  let accessToken = tokenData.access_token;

  const longParams = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: cfg.metaAppId,
    client_secret: cfg.metaAppSecret,
    fb_exchange_token: accessToken,
  });
  const longRes = await fetch(`https://graph.facebook.com/${version}/oauth/access_token?${longParams.toString()}`);
  const longData = await longRes.json().catch(() => ({}));
  if (longRes.ok && longData.access_token) {
    accessToken = longData.access_token;
  }

  const meRes = await fetch(
    `https://graph.facebook.com/${version}/me?fields=id,name&access_token=${encodeURIComponent(accessToken)}`
  );
  const meData = await meRes.json().catch(() => ({}));

  const accRes = await fetch(
    `https://graph.facebook.com/${version}/me/adaccounts?fields=id,name,account_status,currency&limit=50&access_token=${encodeURIComponent(accessToken)}`
  );
  const accData = await accRes.json().catch(() => ({ data: [] }));
  const accounts = Array.isArray(accData.data) ? accData.data : [];

  await updateUserIntegration(userId, {
    meta_access_token: accessToken,
    meta_user_name: meData.name || '',
    meta_ad_accounts_json: JSON.stringify(accounts),
    meta_ad_account_id: accounts[0]?.id || '',
  });

  return { userId, accountsCount: accounts.length, userName: meData.name || '' };
}

// ================= GOOGLE ADS OAUTH =================
export async function getGoogleOAuthUrl(req, userId) {
  const cfg = await getAppConfig();
  if (!cfg.googleClientId || !cfg.googleClientSecret) {
    throw new Error('Platforma Google OAuth Client ID va Secret hali Admin tomonidan kiritilmagan');
  }
  const baseUrl = await buildOAuthBaseUrl(req);
  const redirectUri = `${baseUrl}/api/oauth/google/callback`;
  const state = createOAuthState(userId);
  const params = new URLSearchParams({
    client_id: cfg.googleClientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/adwords',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function handleGoogleOAuthCallback(req) {
  const { code, state, error } = req.query;
  if (error) {
    throw new Error(String(error));
  }
  const userId = verifyOAuthState(String(state || ''));
  if (!userId) {
    throw new Error('Google OAuth state yaroqsiz yoki eskirgan');
  }

  const cfg = await getAppConfig();
  const baseUrl = await buildOAuthBaseUrl(req);
  const redirectUri = `${baseUrl}/api/oauth/google/callback`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code || ''),
      client_id: cfg.googleClientId,
      client_secret: cfg.googleClientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'Google token olishda xato');
  }

  let customers = [];
  if (cfg.googleDeveloperToken) {
    const version = cfg.googleApiVersion || 'v18';
    const custRes = await fetch(
      `https://googleads.googleapis.com/${version}/customers:listAccessibleCustomers`,
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'developer-token': cfg.googleDeveloperToken,
        },
      }
    );
    const custData = await custRes.json().catch(() => ({}));
    customers = (custData.resourceNames || []).map((r) => r.replace('customers/', ''));
  }

  const updateFields = {
    google_customers_json: JSON.stringify(customers),
  };
  if (tokenData.refresh_token) {
    updateFields.google_refresh_token = tokenData.refresh_token;
  }
  if (customers[0]) {
    updateFields.google_customer_id = customers[0];
  }

  await updateUserIntegration(userId, updateFields);
  return { userId, customersCount: customers.length };
}
