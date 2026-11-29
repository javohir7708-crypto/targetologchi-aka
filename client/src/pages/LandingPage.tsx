import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Layers,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { HeroOrbit } from '../components/HeroOrbit';
import { Footer } from '../components/Footer';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { translations } from '../i18n/translations';

export function LandingPage() {
  const { lang } = useTheme();
  const { user } = useAuth();
  const t = translations[lang];
  const [openFaq, setOpenFaq] = useState<number>(0);

  const featureIcons = [Layers, Zap, Send, FileSpreadsheet, Activity, Users];

  const platformList = [
    { name: 'Meta Ads', sub: 'Facebook & Instagram', live: true, color: '#0a64e0' },
    { name: 'Google Ads', sub: 'Search, Display & YouTube', live: true, color: '#10b981' },
    { name: 'Telegram Bot', sub: 'Kunlik hisobot va ogohlantirish', live: true, color: '#1fc2f2' },
    { name: 'YouTube Ads', sub: 'Video kampaniyalar', live: false, color: '#ef4444' },
    { name: 'Yandex Direct', sub: 'Qidiruv va RSYa', live: false, color: '#f59e0b' },
    { name: 'TikTok Ads', sub: 'Qisqa video reklamalar', live: false, color: '#7c6cff' },
  ];

  return (
    <div className="ld-backdrop">
      <Navbar />

      <main>
        {/* HERO */}
        <section className="ld-hero">
          <div className="ld-container ld-hero-grid">
            <div>
              <div className="ld-eyebrow">
                <span className="ld-eyebrow-dot" />
                {t.hero.eyebrow}
              </div>
              <h1 className="ld-hero-h1">
                {t.hero.titleStart}
                <span className="ld-gradient-text">{t.hero.titleHighlight}</span>
                {t.hero.titleEnd}
              </h1>
              <p className="ld-hero-sub">{t.hero.sub}</p>

              <div className="ld-hero-cta-row">
                <Link to={user ? '/app' : '/signup'} className="ld-btn-primary ld-btn-lg">
                  {t.hero.ctaPrimary}
                  <ArrowRight size={19} />
                </Link>
                <a href="#how" className="ld-btn-ghost" style={{ padding: '15px 24px', fontSize: 15 }}>
                  {t.hero.ctaSecondary}
                </a>
              </div>
            </div>

            <HeroOrbit />
          </div>
        </section>

        {/* PROBLEM */}
        <section id="problem" className="ld-section">
          <div className="ld-container">
            <div className="ld-section-head">
              <div className="ld-eyebrow">
                <span className="ld-eyebrow-dot" />
                {t.problem.eyebrow}
              </div>
              <h2 className="ld-h2">{t.problem.title}</h2>
            </div>

            <div className="ld-grid-3">
              {t.problem.cards.map((c, idx) => (
                <article key={idx} className="ld-card">
                  <div className="ld-icon-box">
                    {idx === 0 ? <Layers size={22} /> : idx === 1 ? <BarChart3 size={22} /> : <Users size={22} />}
                  </div>
                  <h3 style={{ margin: '0 0 10px', fontSize: 19, fontWeight: 700 }}>{c.title}</h3>
                  <p style={{ margin: 0, color: 'var(--ink-muted)', lineHeight: 1.6, fontSize: 14.5 }}>{c.desc}</p>
                </article>
              ))}
            </div>

            <div className="ld-compare-bar">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
                <span style={{ color: 'var(--ink-muted)', fontSize: 14.5 }}>{t.problem.compareLeft}</span>
                <span style={{ color: 'var(--border-strong)' }}>·</span>
                <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--accent)' }}>{t.problem.compareRight}</span>
              </div>
              <Link to={user ? '/app' : '/signup'} className="ld-btn-primary ld-btn-sm">
                {t.problem.compareBtn}
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="ld-section">
          <div className="ld-container">
            <div className="ld-section-head">
              <div className="ld-eyebrow">
                <span className="ld-eyebrow-dot" />
                {t.how.eyebrow}
              </div>
              <h2 className="ld-h2">{t.how.title}</h2>
            </div>

            <div className="ld-grid-4">
              {t.how.steps.map((s) => (
                <article key={s.num} className="ld-card">
                  <span className="ld-step-num">{s.num}</span>
                  <h3 style={{ margin: '0 0 10px', fontSize: 18, fontWeight: 700 }}>{s.title}</h3>
                  <p style={{ margin: 0, color: 'var(--ink-muted)', lineHeight: 1.6, fontSize: 14 }}>{s.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="ld-section">
          <div className="ld-container">
            <div className="ld-section-head">
              <div className="ld-eyebrow">
                <span className="ld-eyebrow-dot" />
                {t.features.eyebrow}
              </div>
              <h2 className="ld-h2">{t.features.title}</h2>
            </div>

            <div className="ld-grid-3">
              {t.features.items.map((item, idx) => {
                const Icon = featureIcons[idx % featureIcons.length];
                return (
                  <article key={idx} className="ld-card">
                    <div className="ld-icon-box">
                      <Icon size={22} />
                    </div>
                    <h3 style={{ margin: '0 0 10px', fontSize: 18.5, fontWeight: 700 }}>{item.title}</h3>
                    <p style={{ margin: 0, color: 'var(--ink-muted)', lineHeight: 1.6, fontSize: 14.5 }}>
                      {item.desc}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* PLATFORMS */}
        <section id="platforms" className="ld-section">
          <div className="ld-container">
            <div className="ld-section-head">
              <div className="ld-eyebrow">
                <span className="ld-eyebrow-dot" />
                {t.platforms.eyebrow}
              </div>
              <h2 className="ld-h2">{t.platforms.title}</h2>
            </div>

            <div className="ld-grid-3">
              {platformList.map((p) => (
                <div
                  key={p.name}
                  className="ld-card"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        background: p.color,
                        boxShadow: `0 0 14px ${p.color}`,
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{p.name}</div>
                      <div style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 2 }}>{p.sub}</div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: p.live
                        ? 'rgba(16, 185, 129, 0.14)'
                        : 'color-mix(in srgb, var(--ink-muted) 14%, transparent)',
                      color: p.live ? '#10b981' : 'var(--ink-muted)',
                    }}
                  >
                    {p.live ? t.platforms.liveBadge : t.platforms.soonBadge}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* DAILY MONITORING */}
        <section className="ld-section">
          <div className="ld-container">
            <div
              className="ld-card"
              style={{
                padding: '38px 34px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: 32,
                alignItems: 'center',
              }}
            >
              <div>
                <div className="ld-eyebrow">
                  <span className="ld-eyebrow-dot" />
                  {t.monitor.eyebrow}
                </div>
                <h2 className="ld-h2">{t.monitor.title}</h2>
                <p style={{ color: 'var(--ink-muted)', lineHeight: 1.65, fontSize: 15.5, marginBottom: 24 }}>
                  {t.monitor.desc}
                </p>
                <Link to={user ? '/app' : '/signup'} className="ld-btn-primary ld-btn-sm" style={{ padding: '12px 22px' }}>
                  <BellRing size={16} />
                  {t.monitor.cta}
                </Link>
              </div>

              <div
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 18,
                  padding: 20,
                  fontFamily: 'var(--font-mono)',
                  fontSize: 13,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <span style={{ fontWeight: 700, color: 'var(--accent)' }}>@TargetologchiAkaBot</span>
                  <span style={{ fontSize: 11, color: '#10b981' }}>● 09:00 & 21:00</span>
                </div>
                <div style={{ lineHeight: 1.75, color: 'var(--ink-muted)' }}>
                  <div>📊 <strong style={{ color: 'var(--ink)' }}>Kunlik Reklama Hisoboti</strong></div>
                  <div>💰 Xarajat: 4 680 000 so‘m</div>
                  <div>📩 Lidlar: 180 ta · O‘rtacha CPL: 26 000 so‘m</div>
                  <div>🔵 Meta: 3 faol · 🟢 Google: 2 faol</div>
                  <div style={{ marginTop: 8, color: '#f59e0b' }}>
                    ⚠️ IT Kurslar kampaniyasida CPL 51 579 so‘m — tekshiring!
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="ld-section">
          <div className="ld-container" style={{ maxWidth: 860 }}>
            <div className="ld-section-head">
              <div className="ld-eyebrow">
                <span className="ld-eyebrow-dot" />
                {t.faq.eyebrow}
              </div>
              <h2 className="ld-h2">{t.faq.title}</h2>
            </div>

            {t.faq.items.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className={`ld-faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="ld-faq-btn"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                        flexShrink: 0,
                      }}
                    />
                  </button>
                  {isOpen && <div className="ld-faq-body">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="ld-section" style={{ paddingTop: 24 }}>
          <div className="ld-container">
            <div
              className="ld-card"
              style={{
                textAlign: 'center',
                padding: '52px 24px',
                background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 12%, var(--ld-card)), color-mix(in srgb, var(--cyan) 10%, var(--ld-card)))',
              }}
            >
              <div className="ld-eyebrow" style={{ justifyContent: 'center' }}>
                <Sparkles size={14} />
                Targetologchi Aka by JAVOKHIR
              </div>
              <h2 className="ld-h2" style={{ marginBottom: 24 }}>
                {t.hero.ctaPrimary} &amp; Meta / Google API
              </h2>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap' }}>
                <Link to={user ? '/app' : '/signup'} className="ld-btn-primary ld-btn-lg">
                  <Rocket size={18} />
                  {t.hero.ctaPrimary}
                </Link>
                <Link to="/login" className="ld-btn-ghost" style={{ padding: '15px 24px', fontSize: 15 }}>
                  <ShieldCheck size={18} />
                  {t.nav.login}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
