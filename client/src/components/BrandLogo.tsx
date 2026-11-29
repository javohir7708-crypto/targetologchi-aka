import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../i18n/translations';

export function BrandLogo() {
  const { lang } = useTheme();
  const t = translations[lang];

  return (
    <Link to="/" className="ld-logo">
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <circle cx="16" cy="16" r="14" stroke="var(--accent)" strokeWidth="2.2" strokeOpacity="0.35" />
        <circle cx="16" cy="16" r="9" stroke="var(--accent)" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="3.5" fill="var(--cyan)" />
      </svg>
      <span>{t.brandName}</span>
      <span className="ld-logo-sub">{t.brandBy}</span>
    </Link>
  );
}
