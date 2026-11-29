import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../i18n/translations';

export function Footer() {
  const { lang } = useTheme();
  const t = translations[lang];

  return (
    <footer
      style={{
        borderTop: '1px solid var(--border)',
        padding: '48px 0 36px',
        marginTop: 40,
        background: 'color-mix(in srgb, var(--bg-surface) 60%, transparent)',
      }}
    >
      <div className="ld-container">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 24,
            marginBottom: 26,
          }}
        >
          <div style={{ maxWidth: 420 }}>
            <BrandLogo />
            <p style={{ color: 'var(--ink-muted)', fontSize: 14, lineHeight: 1.6, marginTop: 12 }}>
              {t.footer.desc}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, fontSize: 14, color: 'var(--ink-muted)' }}>
            <a href="/#how">{t.nav.how}</a>
            <a href="/#features">{t.nav.features}</a>
            <a href="/#platforms">{t.nav.platforms}</a>
            <a href="/#faq">{t.nav.faq}</a>
            <Link to="/privacy">Maxfiylik siyosati</Link>
            <Link to="/terms">Shartlar</Link>
            <Link to="/data-deletion">Ma’lumotlarni o‘chirish</Link>
            <Link to="/app" style={{ color: 'var(--accent)', fontWeight: 700 }}>
              {t.nav.dashboard}
            </Link>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: 18,
            fontSize: 13,
            color: 'var(--ink-muted)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span>{t.footer.rights}</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
            Meta Marketing API · Google Ads API · Telegram Bot
          </span>
        </div>
      </div>
    </footer>
  );
}
