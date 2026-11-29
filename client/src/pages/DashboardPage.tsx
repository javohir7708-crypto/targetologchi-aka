import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Settings,
  Shield,
  Sun,
  Trash2,
  Unlink,
  Users,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiFetch } from '../lib/api';

type Tab = 'overview' | 'launch' | 'campaigns' | 'leads' | 'settings' | 'users';

function fmtDate(val: string | null | undefined) {
  if (!val) return '—';
  const normalized = val.includes('T') ? val : val.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' });
}

function fmt(n: number) {
  return Math.round(Number(n || 0)).toLocaleString('ru-RU');
}

export function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();

  const [tab, setTab] = useState<Tab>(() => {
    const q = searchParams.get('tab');
    return q === 'launch' || q === 'campaigns' || q === 'leads' || q === 'settings' ? q : 'overview';
  });
  const [data, setData] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [showManualTokens, setShowManualTokens] = useState(false);

  const [launchForm, setLaunchForm] = useState({
    platform: 'meta',
    name: '',
    objective: 'LEADS',
    daily_budget_uzs: 200000,
    target_geo: 'Toshkent, O‘zbekiston',
    target_age: '20-45',
    creative_title: '',
    creative_url: '',
    activateNow: false,
  });

  const [leadForm, setLeadForm] = useState({ full_name: '', phone: '+998 ', platform: 'meta' });

  const [cfgForm, setCfgForm] = useState({
    metaAccessToken: '',
    metaAdAccountId: '',
    metaPageId: '',
    metaPixelId: '',
    googleDeveloperToken: '',
    googleClientId: '',
    googleClientSecret: '',
    googleRefreshToken: '',
    googleCustomerId: '',
    googleLoginCustomerId: '',
    telegramChatId: '',
    maxCplAlertUzs: '45000',
  });

  const [adminForm, setAdminForm] = useState({
    metaAppId: '',
    metaAppSecret: '',
    googleClientId: '',
    googleClientSecret: '',
    googleDeveloperToken: '',
    telegramBotToken: '',
    telegramReportCron: '0 9,21 * * *',
    publicBaseUrl: 'http://localhost:5000',
  });
  const [adminMeta, setAdminMeta] = useState<any>(null);

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 6000);
  };

  const loadAll = async () => {
    try {
      const [dash, cfg] = await Promise.all([apiFetch('/api/dashboard'), apiFetch('/api/settings')]);
      setData(dash);
      setSettings(cfg);
      setCfgForm((prev) => ({
        ...prev,
        metaAdAccountId: cfg.metaAdAccountId || '',
        metaPageId: cfg.metaPageId || '',
        metaPixelId: cfg.metaPixelId || '',
        googleCustomerId: cfg.googleCustomerId || '',
        googleLoginCustomerId: cfg.googleLoginCustomerId || '',
        googleClientId: cfg.googleClientId || '',
        telegramChatId: cfg.telegramChatId || '',
        maxCplAlertUzs: String(cfg.maxCplAlertUzs || 45000),
      }));

      if (user?.role === 'admin') {
        const [adm, usrList] = await Promise.all([
          apiFetch('/api/admin/settings').catch(() => null),
          apiFetch<{ users: any[] }>('/api/admin/users').catch(() => null),
        ]);
        if (adm) {
          setAdminMeta(adm);
          setAdminForm((p) => ({
            ...p,
            metaAppId: adm.metaAppId || '',
            googleClientId: adm.googleClientId || '',
            telegramReportCron: adm.telegramReportCron || '0 9,21 * * *',
            publicBaseUrl: adm.publicBaseUrl || window.location.origin,
          }));
        }
        if (usrList?.users) {
          setAdminUsers(usrList.users);
        }
      }
    } catch (err: any) {
      notify('err', err.message);
    }
  };

  useEffect(() => {
    const connected = searchParams.get('connected');
    const oauthErr = searchParams.get('oauth_error');
    if (connected === 'meta') {
      notify('ok', 'Facebook (Meta) reklama kabinetingiz muvaffaqiyatli ulandi!');
      setSearchParams({ tab: 'settings' }, { replace: true });
    } else if (connected === 'google') {
      notify('ok', 'Google Ads akkauntingiz muvaffaqiyatli ulandi!');
      setSearchParams({ tab: 'settings' }, { replace: true });
    } else if (oauthErr) {
      notify('err', `OAuth xatosi: ${oauthErr}`);
      setSearchParams({ tab: 'settings' }, { replace: true });
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [user?.role]);

  const startOAuth = async (provider: 'meta' | 'google') => {
    setBusy(true);
    try {
      const res = await apiFetch<{ url: string }>(`/api/oauth/${provider}/url`);
      window.location.href = res.url;
    } catch (err: any) {
      notify('err', err.message);
      setBusy(false);
    }
  };

  const disconnectProvider = async (provider: 'meta' | 'google') => {
    await apiFetch(`/api/settings/disconnect/${provider}`, { method: 'POST' });
    notify('ok', `${provider === 'meta' ? 'Meta' : 'Google'} akkaunt uzildi`);
    await loadAll();
  };

  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch('/api/campaigns', {
        method: 'POST',
        body: JSON.stringify(launchForm),
      });
      notify(
        'ok',
        res.mode === 'live'
          ? `Kampaniya sizning REAL kabinetingizda yaratildi!${res.warning ? ` (${res.warning})` : ''}`
          : 'Kampaniya Demo rejimida yaratildi (real kabinetga ulash uchun Sozlamalarda Facebook/Google ni ulang).'
      );
      setLaunchForm({ ...launchForm, name: '', creative_title: '', creative_url: '' });
      await loadAll();
      setTab('campaigns');
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (id: number, current: string) => {
    const next = current === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await apiFetch(`/api/campaigns/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      notify('ok', `Status o‘zgartirildi: ${next}`);
      await loadAll();
    } catch (err: any) {
      notify('err', err.message);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    try {
      const res = await apiFetch('/api/campaigns/sync', { method: 'POST' });
      if (res.errors?.length) {
        notify('err', res.errors.join(' | '));
      } else {
        notify('ok', `Yangilandi — Meta: ${res.meta} ta, Google: ${res.google} ta`);
      }
      await loadAll();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSendTelegram = async () => {
    setBusy(true);
    try {
      const res = await apiFetch('/api/telegram/send-report', { method: 'POST', body: JSON.stringify({}) });
      notify('ok', `Shaxsiy hisobot Telegramingizga yuborildi (${res.sentTo?.length || 1} ta chat)!`);
      await loadAll();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleOneClickTelegramConnect = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ url: string; username: string }>('/api/telegram/connect-link', {
        method: 'POST',
      });
      window.open(res.url, '_blank', 'noopener,noreferrer');
      notify('ok', `Telegramda @${res.username} ochildi — START tugmasini bosing, tizim avtomatik ulaydi!`);

      // Auto-poll up to 45s until Telegram /start completes
      let attempts = 0;
      const timer = setInterval(async () => {
        attempts += 1;
        if (attempts > 18) {
          clearInterval(timer);
          return;
        }
        try {
          const fresh = await apiFetch('/api/settings');
          if (fresh.telegramChatId && fresh.telegramChatId !== cfgForm.telegramChatId) {
            clearInterval(timer);
            await loadAll();
            notify('ok', 'Telegramingiz avtomatik ulandi! ID qo‘lda kiritish shart bo‘lmadi ✓');
          }
        } catch {
          // ignore transient poll error
        }
      }, 2500);
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(cfgForm) });
      notify('ok', 'Shaxsiy sozlamalaringiz saqlandi!');
      setCfgForm((p) => ({
        ...p,
        metaAccessToken: '',
        googleDeveloperToken: '',
        googleClientSecret: '',
        googleRefreshToken: '',
      }));
      await loadAll();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAdminSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify(adminForm) });
      notify('ok', 'Platforma (OAuth & Umumiy Telegram Bot) sozlamalari saqlandi!');
      setAdminForm((p) => ({
        ...p,
        metaAppSecret: '',
        googleClientSecret: '',
        googleDeveloperToken: '',
        telegramBotToken: '',
      }));
      await loadAll();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const testApi = async (which: 'meta' | 'google' | 'telegram') => {
    setBusy(true);
    try {
      const res = await apiFetch(`/api/integrations/test/${which}`, { method: 'POST' });
      notify(res.connected ? 'ok' : 'err', res.message);
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const testAdminMetaApp = async () => {
    setBusy(true);
    try {
      const res = await apiFetch('/api/admin/test/meta-app', { method: 'POST' });
      notify(res.connected ? 'ok' : 'err', res.message);
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setBusy(false);
    }
  };

  const exportLeadsCsv = () => {
    if (!data?.leads?.length) return;
    const header = ['ID', 'Ism', 'Telefon', 'Platforma', 'Kampaniya', 'Manba', 'Status', 'Sana'];
    const rows = data.leads.map((l: any) =>
      [l.id, l.full_name, l.phone, l.platform, l.campaign_name, l.source, l.status, l.created_at]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `targetologchi-aka-lidlar-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/leads', { method: 'POST', body: JSON.stringify(leadForm) });
      setLeadForm({ full_name: '', phone: '+998 ', platform: 'meta' });
      notify('ok', 'Yangi lid qo‘shildi');
      await loadAll();
    } catch (err: any) {
      notify('err', err.message);
    }
  };

  const handleClearDemo = async () => {
    await apiFetch('/api/demo-data', { method: 'DELETE' });
    notify('ok', 'Demo ma’lumotlar tozalandi');
    await loadAll();
  };

  const stats = data?.stats || {
    totalSpendUzs: 0,
    totalImpressions: 0,
    totalClicks: 0,
    totalLeads: 0,
    avgCtr: 0,
    avgCplUzs: 0,
    activeCount: 0,
  };

  return (
    <div className="ld-backdrop dash-shell">
      <aside className="dash-sidebar">
        <div>
          <div style={{ marginBottom: 26, paddingLeft: 6 }}>
            <BrandLogo />
          </div>

          <button className={`dash-nav-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            <LayoutDashboard size={18} /> Umumiy ko‘rinish
          </button>
          <button className={`dash-nav-btn ${tab === 'launch' ? 'active' : ''}`} onClick={() => setTab('launch')}>
            <Rocket size={18} /> 2 daqiqada reklama
          </button>
          <button className={`dash-nav-btn ${tab === 'campaigns' ? 'active' : ''}`} onClick={() => setTab('campaigns')}>
            <Megaphone size={18} /> Kampaniyalar
          </button>
          <button className={`dash-nav-btn ${tab === 'leads' ? 'active' : ''}`} onClick={() => setTab('leads')}>
            <Users size={18} /> Lidlar (Arizalar)
          </button>
          <button className={`dash-nav-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
            <Settings size={18} /> Kabinetlarni ulash
          </button>
          {user?.role === 'admin' && (
            <button className={`dash-nav-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
              <Shield size={18} /> Foydalanuvchilar ({adminUsers.length})
            </button>
          )}
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 2 }}>
            {user?.name}{' '}
            {user?.role === 'admin' && (
              <span
                style={{
                  fontSize: 10,
                  padding: '2px 6px',
                  borderRadius: 999,
                  background: 'rgba(10,100,224,0.16)',
                  color: 'var(--accent)',
                }}
              >
                ADMIN
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 12 }}>{user?.email}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ld-icon-btn" onClick={toggleTheme} title="Tema">
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              className="ld-btn-ghost"
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={async () => {
                await logout();
                navigate('/');
              }}
            >
              <LogOut size={15} /> Chiqish
            </button>
          </div>
        </div>
      </aside>

      <main className="dash-main">
        {toast && (
          <div
            style={{
              marginBottom: 18,
              padding: '12px 16px',
              borderRadius: 14,
              border: `1px solid ${toast.type === 'ok' ? '#10b981' : '#ef4444'}`,
              background: toast.type === 'ok' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
              color: toast.type === 'ok' ? '#10b981' : '#ef4444',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            {toast.text}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            marginBottom: 26,
          }}
        >
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, margin: '0 0 4px' }}>
              Salom, {user?.name || 'Do‘stim'} 👋
            </h1>
            <div style={{ fontSize: 13.5, color: 'var(--ink-muted)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span>
                Sizning Meta kabinetingiz:{' '}
                <strong style={{ color: data?.integrations?.metaConfigured ? '#10b981' : '#f59e0b' }}>
                  {data?.integrations?.metaConfigured ? 'Ulangan (LIVE)' : 'Ulanmagan'}
                </strong>
              </span>
              <span>
                Sizning Google Ads:{' '}
                <strong style={{ color: data?.integrations?.googleConfigured ? '#10b981' : '#f59e0b' }}>
                  {data?.integrations?.googleConfigured ? 'Ulangan (LIVE)' : 'Ulanmagan'}
                </strong>
              </span>
              <span>
                Shaxsiy Telegram:{' '}
                <strong style={{ color: data?.integrations?.telegram?.userChatConfigured ? '#10b981' : '#f59e0b' }}>
                  {data?.integrations?.telegram?.userChatConfigured ? 'Ulangan' : 'Chat ID kiritilmagan'}
                </strong>
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="ld-btn-ghost" onClick={handleSync} disabled={busy}>
              <RefreshCw size={15} /> API dan yangilash
            </button>
            <button type="button" className="ld-btn-primary ld-btn-sm" onClick={handleSendTelegram} disabled={busy}>
              <Send size={15} /> Telegramga hisobot yuborish
            </button>
          </div>
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div className="ld-grid-4">
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Jami xarajat</div>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{fmt(stats.totalSpendUzs)} so‘m</div>
                <div style={{ fontSize: 12, color: 'var(--accent)', marginTop: 6 }}>
                  {stats.activeCount} ta faol kampaniya
                </div>
              </div>
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Ko‘rishlar</div>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{fmt(stats.totalImpressions)}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 6 }}>Faqat sizning kabinetingiz</div>
              </div>
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Kliklar &amp; CTR</div>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{fmt(stats.totalClicks)}</div>
                <div style={{ fontSize: 12, color: '#10b981', marginTop: 6 }}>O‘rtacha CTR: {stats.avgCtr}%</div>
              </div>
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Lidlar &amp; CPL</div>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{stats.totalLeads} ta</div>
                <div style={{ fontSize: 12, color: 'var(--cyan)', marginTop: 6 }}>
                  O‘rtacha CPL: {stats.avgCplUzs ? `${fmt(stats.avgCplUzs)} so‘m` : '—'}
                </div>
              </div>
            </div>

            {data?.alerts?.length > 0 && (
              <div className="ld-card" style={{ borderColor: 'rgba(245, 158, 11, 0.5)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, color: '#f59e0b', marginBottom: 10 }}>
                  <AlertTriangle size={18} /> Kunlik Monitor ogohlantirishlari ({data.alerts.length} ta)
                </div>
                {data.alerts.map((a: any) => (
                  <div key={a.campaignId} style={{ fontSize: 14, padding: '6px 0', color: 'var(--ink-muted)' }}>
                    <strong style={{ color: 'var(--ink)' }}>{a.campaignName}</strong> ({a.platform.toUpperCase()}) — {a.reason}
                  </div>
                ))}
              </div>
            )}

            <div className="ld-grid-2">
              <div className="ld-card">
                <h3 style={{ margin: '0 0 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <BarChart3 size={18} color="var(--accent)" /> Shaxsiy kabinetingiz tayyor
                </h3>
                <p style={{ fontSize: 14, color: 'var(--ink-muted)', lineHeight: 1.6 }}>
                  Bu yerda ko‘rinayotgan barcha kampaniya va arizalar faqat <strong>sizga</strong> tegishli. Boshqa foydalanuvchilar sizning ma’lumotlaringizni ko‘ra olmaydi.
                </p>
                <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                  <button className="ld-btn-primary ld-btn-sm" onClick={() => setTab('settings')}>
                    <Settings size={15} /> Facebook / Google ulash
                  </button>
                  <button className="ld-btn-ghost" onClick={() => setTab('launch')}>
                    <Rocket size={15} /> Reklama yoqish
                  </button>
                </div>
              </div>

              <div className="ld-card">
                <h3 style={{ margin: '0 0 14px' }}>Telegram hisobot tarixi</h3>
                {data?.reportLogs?.length ? (
                  data.reportLogs.slice(0, 5).map((r: any) => (
                    <div
                      key={r.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 13,
                        padding: '8px 0',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <span>{r.summary}</span>
                      <span style={{ color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                        {r.sent_at}
                      </span>
                    </div>
                  ))
                ) : (
                  <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                    Hali shaxsiy hisobot yuborilmagan. Kabinetlarni ulash bo‘limidan Telegram Chat ID ingizni kiriting.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* LAUNCHER */}
        {tab === 'launch' && (
          <div className="ld-card" style={{ maxWidth: 740 }}>
            <h2 style={{ margin: '0 0 6px', fontFamily: 'var(--font-display)', fontSize: 21 }}>
              2 daqiqada target kampaniya yoqish
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: 14, margin: '0 0 22px' }}>
              Siz ulagan Meta (Facebook/Instagram) yoki Google Ads kabinetiga to‘g‘ridan-to‘g‘ri kampaniya yaratadi.
            </p>

            <form onSubmit={handleLaunchCampaign} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="ld-grid-2">
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Reklama platformasi</span>
                  <select
                    className="dash-input"
                    value={launchForm.platform}
                    onChange={(e) => setLaunchForm({ ...launchForm, platform: e.target.value })}
                  >
                    <option value="meta">Meta Ads (Facebook / Instagram)</option>
                    <option value="google">Google Ads (Search / Display)</option>
                  </select>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Kampaniya maqsadi</span>
                  <select
                    className="dash-input"
                    value={launchForm.objective}
                    onChange={(e) => setLaunchForm({ ...launchForm, objective: e.target.value })}
                  >
                    <option value="LEADS">Lidlar / Arizalar (Leads)</option>
                    <option value="TRAFFIC">Saytga trafik (Traffic)</option>
                    <option value="AWARENESS">Qamrov / Brend (Awareness)</option>
                    <option value="SALES">Sotuv (Sales)</option>
                  </select>
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                <span>Kampaniya nomi</span>
                <input
                  className="dash-input"
                  placeholder="Masalan: Toshkent Mebel — Instagram Lidlar"
                  value={launchForm.name}
                  onChange={(e) => setLaunchForm({ ...launchForm, name: e.target.value })}
                  required
                />
              </label>

              <div className="ld-grid-3">
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Kunlik byudjet (so‘m)</span>
                  <input
                    type="number"
                    min={20000}
                    step={10000}
                    className="dash-input"
                    value={launchForm.daily_budget_uzs}
                    onChange={(e) => setLaunchForm({ ...launchForm, daily_budget_uzs: Number(e.target.value) })}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Hudud (Geo)</span>
                  <input
                    className="dash-input"
                    value={launchForm.target_geo}
                    onChange={(e) => setLaunchForm({ ...launchForm, target_geo: e.target.value })}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Yosh oralig‘i</span>
                  <input
                    className="dash-input"
                    value={launchForm.target_age}
                    onChange={(e) => setLaunchForm({ ...launchForm, target_age: e.target.value })}
                  />
                </label>
              </div>

              <div className="ld-grid-2">
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Kreativ sarlavhasi (ixtiyoriy)</span>
                  <input
                    className="dash-input"
                    placeholder="Chegirma 20% — bugun buyurtma bering"
                    value={launchForm.creative_title}
                    onChange={(e) => setLaunchForm({ ...launchForm, creative_title: e.target.value })}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Havola / Video URL (ixtiyoriy)</span>
                  <input
                    className="dash-input"
                    placeholder="https://..."
                    value={launchForm.creative_url}
                    onChange={(e) => setLaunchForm({ ...launchForm, creative_url: e.target.value })}
                  />
                </label>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={launchForm.activateNow}
                  onChange={(e) => setLaunchForm({ ...launchForm, activateNow: e.target.checked })}
                />
                <span>
                  Darhol <strong>ACTIVE</strong> holatda yoqish (belgilanmasa xavfsiz <strong>PAUSED</strong> yaratiladi)
                </span>
              </label>

              <div>
                <button type="submit" disabled={busy} className="ld-btn-primary ld-btn-lg">
                  <Rocket size={18} /> {busy ? 'Yuborilmoqda...' : 'Kampaniyani yaratish'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* CAMPAIGNS */}
        {tab === 'campaigns' && (
          <div className="ld-card" style={{ overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Sizning kampaniyalaringiz ({data?.campaigns?.length || 0})</h2>
              <button type="button" className="ld-btn-ghost" onClick={handleClearDemo}>
                <Trash2 size={15} /> Demo namunalarni o‘chirish
              </button>
            </div>

            <table className="dash-table">
              <thead>
                <tr>
                  <th>Kampaniya</th>
                  <th>Tarmoq</th>
                  <th>Holat</th>
                  <th>Kunlik byudjet</th>
                  <th>Xarajat</th>
                  <th>CTR</th>
                  <th>Lidlar</th>
                  <th>CPL</th>
                  <th>Amal</th>
                </tr>
              </thead>
              <tbody>
                {(data?.campaigns || []).map((c: any) => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{c.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {c.is_demo ? 'DEMO' : `LIVE #${c.external_id}`}
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: c.platform === 'meta' ? '#0a64e0' : '#10b981',
                        }}
                      >
                        {c.platform.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: c.status === 'ACTIVE' ? 'rgba(16,185,129,0.14)' : 'rgba(148,163,184,0.18)',
                          color: c.status === 'ACTIVE' ? '#10b981' : 'var(--ink-muted)',
                        }}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td>{fmt(c.daily_budget_uzs)} so‘m</td>
                    <td>{fmt(c.spend_uzs)} so‘m</td>
                    <td>{c.ctr}%</td>
                    <td>{c.leads}</td>
                    <td>{c.cpl_uzs ? `${fmt(c.cpl_uzs)} so‘m` : '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="ld-btn-ghost"
                        style={{ padding: '6px 12px', fontSize: 12.5 }}
                        onClick={() => toggleStatus(c.id, c.status)}
                      >
                        {c.status === 'ACTIVE' ? (
                          <>
                            <Pause size={13} /> Pauza
                          </>
                        ) : (
                          <>
                            <Play size={13} /> Yoqish
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* LEADS */}
        {tab === 'leads' && (
          <div className="ld-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Sizning lidlaringiz (Arizalar)</h2>
              <button type="button" className="ld-btn-primary ld-btn-sm" onClick={exportLeadsCsv}>
                <Download size={15} /> Excel (CSV) yuklab olish
              </button>
            </div>

            <form onSubmit={handleAddLead} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 18 }}>
              <input
                className="dash-input"
                style={{ flex: '1 1 180px' }}
                placeholder="Mijoz ismi"
                value={leadForm.full_name}
                onChange={(e) => setLeadForm({ ...leadForm, full_name: e.target.value })}
                required
              />
              <input
                className="dash-input"
                style={{ flex: '1 1 160px' }}
                placeholder="+998 90 ..."
                value={leadForm.phone}
                onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                required
              />
              <select
                className="dash-input"
                style={{ width: 140 }}
                value={leadForm.platform}
                onChange={(e) => setLeadForm({ ...leadForm, platform: e.target.value })}
              >
                <option value="meta">Meta</option>
                <option value="google">Google</option>
              </select>
              <button type="submit" className="ld-btn-ghost">
                <Plus size={15} /> Qo‘shish
              </button>
            </form>

            <div style={{ overflowX: 'auto' }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Ism</th>
                    <th>Telefon</th>
                    <th>Kampaniya</th>
                    <th>Manba</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.leads || []).map((l: any) => (
                    <tr key={l.id}>
                      <td style={{ fontWeight: 600 }}>{l.full_name}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{l.phone}</td>
                      <td>{l.campaign_name}</td>
                      <td>{l.source}</td>
                      <td>
                        <select
                          className="dash-input"
                          style={{ padding: '6px 10px', width: 140 }}
                          value={l.status}
                          onChange={async (e) => {
                            await apiFetch(`/api/leads/${l.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            await loadAll();
                          }}
                        >
                          <option value="new">Yangi</option>
                          <option value="contacted">Bog‘lanildi</option>
                          <option value="qualified">Sifatli lid</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SETTINGS & OAUTH CONNECT */}
        {tab === 'settings' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {/* 1-CLICK OAUTH CARDS */}
            <div className="ld-grid-2">
              <div className="ld-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div>
                    <h3 style={{ margin: '0 0 6px' }}>1. Facebook / Meta Ads</h3>
                    <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                      {settings?.metaAccessTokenSet
                        ? `Ulangan${settings.metaUserName ? `: ${settings.metaUserName}` : ''}`
                        : 'Shaxsiy Facebook Ad Account ni ulang'}
                    </div>
                  </div>
                  {settings?.metaAccessTokenSet && (
                    <button type="button" className="ld-btn-ghost" onClick={() => disconnectProvider('meta')}>
                      <Unlink size={14} /> Uzish
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ld-btn-primary ld-btn-sm"
                    onClick={() => startOAuth('meta')}
                    disabled={busy || !settings?.metaOAuthReady}
                    title={settings?.metaOAuthReady ? 'Facebook orqali ulash' : 'Admin Meta App ID kiritishi kerak'}
                  >
                    <ExternalLink size={15} /> Facebook bilan ulash (1 bosish)
                  </button>
                  <button type="button" className="ld-btn-ghost" onClick={() => testApi('meta')} disabled={busy}>
                    <CheckCircle2 size={15} /> Tekshirish
                  </button>
                </div>

                {!settings?.metaOAuthReady && (
                  <p style={{ fontSize: 12.5, color: '#f59e0b', marginTop: 10, marginBottom: 0 }}>
                    {user?.role === 'admin'
                      ? '1-bosish tugmasi ishlashi uchun pastdagi "Admin: Platforma OAuth sozlamalari" ga Meta App ID va Secret kiriting (yoki pastda qo‘lda Token kiriting).'
                      : 'Hozircha 1-bosish OAuth sozlanmagan — pastdagi "Qo‘lda API token kiritish" orqali o‘z tokeningizni ulashingiz mumkin.'}
                  </p>
                )}

                {settings?.metaAdAccounts?.length > 0 && (
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginTop: 14 }}>
                    Sizning Facebook Reklama Kabinetingiz (Ad Account):
                    <select
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      value={cfgForm.metaAdAccountId}
                      onChange={(e) => setCfgForm({ ...cfgForm, metaAdAccountId: e.target.value })}
                    >
                      {settings.metaAdAccounts.map((acc: any) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name || acc.id} ({acc.id} · {acc.currency || 'USD'})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="ld-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div>
                    <h3 style={{ margin: '0 0 6px' }}>2. Google Ads</h3>
                    <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                      {settings?.googleRefreshTokenSet
                        ? `Ulangan (ID: ${settings.googleCustomerId || 'tanlanmagan'})`
                        : 'Shaxsiy Google Ads kabinetingizni ulang'}
                    </div>
                  </div>
                  {settings?.googleRefreshTokenSet && (
                    <button type="button" className="ld-btn-ghost" onClick={() => disconnectProvider('google')}>
                      <Unlink size={14} /> Uzish
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ld-btn-primary ld-btn-sm"
                    onClick={() => startOAuth('google')}
                    disabled={busy || !settings?.googleOAuthReady}
                  >
                    <ExternalLink size={15} /> Google bilan ulash (1 bosish)
                  </button>
                  <button type="button" className="ld-btn-ghost" onClick={() => testApi('google')} disabled={busy}>
                    <CheckCircle2 size={15} /> Tekshirish
                  </button>
                </div>

                {settings?.googleCustomers?.length > 0 && (
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginTop: 14 }}>
                    Google Ads Customer ID tanlang:
                    <select
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      value={cfgForm.googleCustomerId}
                      onChange={(e) => setCfgForm({ ...cfgForm, googleCustomerId: e.target.value })}
                    >
                      {settings.googleCustomers.map((cid: string) => (
                        <option key={cid} value={cid}>
                          {cid}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>

            {/* PERSONAL TELEGRAM & MANUAL TOKENS FORM */}
            <form onSubmit={handleSaveSettings} className="ld-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 style={{ margin: 0 }}>3. Shaxsiy Telegram Hisobot &amp; Qo‘shimcha sozlamalar</h3>
                  <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 4 }}>
                    Tugmani bosing va Telegramda <strong>START</strong> ni bosing — tizim sizni avtomatik taniydi va hisobot yuboradi!
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="ld-btn-primary ld-btn-sm"
                    onClick={handleOneClickTelegramConnect}
                    disabled={busy || !settings?.telegramBotConfigured}
                    title={settings?.telegramBotConfigured ? 'Telegramda Start bosib avtomatik ulash' : 'Admin avval Bot Token kiritishi kerak'}
                  >
                    <ExternalLink size={15} /> Telegram botni 1 bosishda ulash
                  </button>
                  <button type="button" className="ld-btn-ghost" onClick={handleSendTelegram} disabled={busy}>
                    <Send size={15} /> Test hisobot yuborish
                  </button>
                </div>
              </div>

              <div className="ld-grid-2">
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Ulangan Telegram Chat ID (avtomatik to‘ldiriladi)
                  <input
                    className="dash-input"
                    style={{ marginTop: 6 }}
                    placeholder="Yuqoridagi tugmani bossangiz avtomatik tushadi"
                    value={cfgForm.telegramChatId}
                    onChange={(e) => setCfgForm({ ...cfgForm, telegramChatId: e.target.value })}
                  />
                </label>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  CPL ogohlantirish chegarasi (so‘m)
                  <input
                    type="number"
                    className="dash-input"
                    style={{ marginTop: 6 }}
                    value={cfgForm.maxCplAlertUzs}
                    onChange={(e) => setCfgForm({ ...cfgForm, maxCplAlertUzs: e.target.value })}
                  />
                </label>
              </div>

              <div>
                <button
                  type="button"
                  className="ld-btn-ghost"
                  onClick={() => setShowManualTokens((v) => !v)}
                >
                  {showManualTokens ? 'Qo‘lda token kiritishni yashirish' : 'Qo‘lda API token kiritish (Meta / Google)'}
                </button>
              </div>

              {showManualTokens && (
                <div className="ld-grid-2" style={{ paddingTop: 6 }}>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Shaxsiy Meta Access Token
                    <input
                      type="password"
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder={settings?.metaAccessTokenSet ? 'Saqlangan' : 'EAAB...'}
                      value={cfgForm.metaAccessToken}
                      onChange={(e) => setCfgForm({ ...cfgForm, metaAccessToken: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Shaxsiy Meta Ad Account ID (act_...)
                    <input
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder="act_123456789"
                      value={cfgForm.metaAdAccountId}
                      onChange={(e) => setCfgForm({ ...cfgForm, metaAdAccountId: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Shaxsiy Google Ads Customer ID
                    <input
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder="123-456-7890"
                      value={cfgForm.googleCustomerId}
                      onChange={(e) => setCfgForm({ ...cfgForm, googleCustomerId: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Shaxsiy Google Refresh Token
                    <input
                      type="password"
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder={settings?.googleRefreshTokenSet ? 'Saqlangan' : '1//0g...'}
                      value={cfgForm.googleRefreshToken}
                      onChange={(e) => setCfgForm({ ...cfgForm, googleRefreshToken: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Shaxsiy Google Developer Token (ixtiyoriy)
                    <input
                      type="password"
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      value={cfgForm.googleDeveloperToken}
                      onChange={(e) => setCfgForm({ ...cfgForm, googleDeveloperToken: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Shaxsiy Google Client ID / Secret (ixtiyoriy)
                    <input
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder="Client ID"
                      value={cfgForm.googleClientId}
                      onChange={(e) => setCfgForm({ ...cfgForm, googleClientId: e.target.value })}
                    />
                  </label>
                </div>
              )}

              <div>
                <button type="submit" disabled={busy} className="ld-btn-primary ld-btn-lg">
                  Shaxsiy sozlamalarni saqlash
                </button>
              </div>
            </form>

            {/* ADMIN-ONLY PLATFORM OAUTH & SHARED BOT CONFIG */}
            {user?.role === 'admin' && (
              <form
                onSubmit={handleSaveAdminSettings}
                className="ld-card"
                style={{ borderColor: 'color-mix(in srgb, var(--accent) 45%, var(--border))' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Shield size={20} color="var(--accent)" />
                    <div>
                      <h3 style={{ margin: 0 }}>Admin: Platforma OAuth &amp; Umumiy Telegram Bot</h3>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        Bu bo‘lim faqat Admin (siz) uchun ko‘rinadi. Bu yerga Meta App ID/Secret va Bot Token kiritsangiz, saytdagi barcha foydalanuvchilar 1-bosishda ulana oladi.
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="ld-btn-ghost" onClick={testAdminMetaApp} disabled={busy}>
                      <CheckCircle2 size={15} /> Meta App ni tekshirish
                    </button>
                    <button type="button" className="ld-btn-ghost" onClick={() => testApi('telegram')} disabled={busy}>
                      <CheckCircle2 size={15} /> Botni tekshirish
                    </button>
                  </div>
                </div>

                <div className="ld-grid-2">
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Meta App ID (developers.facebook.com dan)
                    <input
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder="123456789012345"
                      value={adminForm.metaAppId}
                      onChange={(e) => setAdminForm({ ...adminForm, metaAppId: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Meta App Secret
                    <input
                      type="password"
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder={adminMeta?.metaAppSecretSet ? 'Saqlangan' : 'App Secret'}
                      value={adminForm.metaAppSecret}
                      onChange={(e) => setAdminForm({ ...adminForm, metaAppSecret: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Google OAuth Client ID
                    <input
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      value={adminForm.googleClientId}
                      onChange={(e) => setAdminForm({ ...adminForm, googleClientId: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Google OAuth Client Secret
                    <input
                      type="password"
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder={adminMeta?.googleClientSecretSet ? 'Saqlangan' : 'Client Secret'}
                      value={adminForm.googleClientSecret}
                      onChange={(e) => setAdminForm({ ...adminForm, googleClientSecret: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Google Ads Developer Token (umumiy)
                    <input
                      type="password"
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder={adminMeta?.googleDeveloperTokenSet ? 'Saqlangan' : 'Developer Token'}
                      value={adminForm.googleDeveloperToken}
                      onChange={(e) => setAdminForm({ ...adminForm, googleDeveloperToken: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Umumiy Telegram Bot Token (@BotFather)
                    <input
                      type="password"
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      placeholder={adminMeta?.telegramBotTokenSet ? `Saqlangan (${adminMeta.telegramBotTokenPreview})` : '7123456:AAH...'}
                      value={adminForm.telegramBotToken}
                      onChange={(e) => setAdminForm({ ...adminForm, telegramBotToken: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Sayt manzili (OAuth Callback uchun)
                    <input
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      value={adminForm.publicBaseUrl}
                      onChange={(e) => setAdminForm({ ...adminForm, publicBaseUrl: e.target.value })}
                    />
                  </label>
                  <label style={{ fontSize: 13, fontWeight: 600 }}>
                    Kunlik hisobot jadvali (Cron)
                    <input
                      className="dash-input"
                      style={{ marginTop: 6 }}
                      value={adminForm.telegramReportCron}
                      onChange={(e) => setAdminForm({ ...adminForm, telegramReportCron: e.target.value })}
                    />
                  </label>
                </div>

                <div
                  style={{
                    marginTop: 14,
                    padding: 12,
                    borderRadius: 12,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    fontSize: 12.5,
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  <div>Meta Redirect URI: {adminForm.publicBaseUrl.replace(/\/+$/, '')}/api/oauth/meta/callback</div>
                  <div>Google Redirect URI: {adminForm.publicBaseUrl.replace(/\/+$/, '')}/api/oauth/google/callback</div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <button type="submit" disabled={busy} className="ld-btn-primary ld-btn-sm" style={{ padding: '12px 22px' }}>
                    Platforma sozlamalarini saqlash
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ADMIN USERS TRACKING TAB */}
        {tab === 'users' && user?.role === 'admin' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="ld-grid-4">
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Jami foydalanuvchilar</div>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{adminUsers.length} ta</div>
              </div>
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Meta ulanganlar</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#0a64e0' }}>
                  {adminUsers.filter((u) => u.meta_connected).length} ta
                </div>
              </div>
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Telegram ulanganlar</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#1fc2f2' }}>
                  {adminUsers.filter((u) => u.telegram_connected).length} ta
                </div>
              </div>
              <div className="ld-card">
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 8 }}>Jami kampaniyalar</div>
                <div style={{ fontSize: 24, fontWeight: 800, color: '#10b981' }}>
                  {adminUsers.reduce((s, u) => s + Number(u.campaigns_count || 0), 0)} ta
                </div>
              </div>
            </div>

            <div className="ld-card" style={{ overflowX: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h2 style={{ margin: 0, fontSize: 20 }}>Sayt foydalanuvchilari va tashriflar tarixi</h2>
                <button type="button" className="ld-btn-ghost" onClick={loadAll}>
                  <RefreshCw size={15} /> Yangilash
                </button>
              </div>

              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Foydalanuvchi</th>
                    <th>Aloqa</th>
                    <th>Ro‘yxatdan o‘tgan</th>
                    <th>Oxirgi tashrif</th>
                    <th>Kirishlar</th>
                    <th>Ulanishlar</th>
                    <th>Kampaniya</th>
                  </tr>
                </thead>
                <tbody>
                  {adminUsers.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 700 }}>
                          {u.name}{' '}
                          {u.role === 'admin' && (
                            <span style={{ fontSize: 10, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                              [ADMIN]
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{u.role}</div>
                      </td>
                      <td>
                        <div>{u.email}</div>
                        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{u.phone || '—'}</div>
                      </td>
                      <td style={{ fontSize: 12.5 }}>{fmtDate(u.created_at)}</td>
                      <td style={{ fontSize: 12.5, fontWeight: 600 }}>{fmtDate(u.last_seen_at || u.last_login_at)}</td>
                      <td style={{ fontFamily: 'var(--font-mono)' }}>{u.login_count}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: 11,
                              padding: '3px 8px',
                              borderRadius: 999,
                              background: u.meta_connected ? 'rgba(10,100,224,0.16)' : 'rgba(148,163,184,0.14)',
                              color: u.meta_connected ? '#3d95ff' : 'var(--ink-muted)',
                            }}
                          >
                            Meta {u.meta_connected ? '✓' : '—'}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              padding: '3px 8px',
                              borderRadius: 999,
                              background: u.telegram_connected ? 'rgba(31,194,242,0.16)' : 'rgba(148,163,184,0.14)',
                              color: u.telegram_connected ? '#1fc2f2' : 'var(--ink-muted)',
                            }}
                          >
                            TG {u.telegram_connected ? '✓' : '—'}
                          </span>
                        </div>
                        {u.meta_user_name && (
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 4 }}>
                            FB: {u.meta_user_name}
                          </div>
                        )}
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{u.campaigns_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
