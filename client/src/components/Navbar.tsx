import { Moon, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { translations, type Lang } from '../i18n/translations';

export function Navbar() {
  const { dark, toggleTheme, lang, setLang } = useTheme();
  const { user } = useAuth();
  const t = translations[lang];

  return (
    <header className="ld-header">
      <div className="ld-container ld-header-inner">
        <BrandLogo />

        <nav className="ld-nav">
          <a href="/#how">{t.nav.how}</a>
          <a href="/#features">{t.nav.features}</a>
          <a href="/#platforms">{t.nav.platforms}</a>
          <a href="/#faq">{t.nav.faq}</a>
        </nav>

        <div className="ld-header-actions">
          <div className="ld-lang-group" role="group" aria-label="Language">
            {(['uz', 'ru', 'en'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`ld-lang-btn ${lang === l ? 'active' : ''}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="ld-icon-btn"
            onClick={toggleTheme}
            title={dark ? 'Light Mode' : 'Dark Mode'}
            aria-label="Toggle theme"
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          {user ? (
            <Link to="/app" className="ld-btn-primary ld-btn-sm">
              {t.nav.dashboard}
            </Link>
          ) : (
            <>
              <Link to="/signup" className="ld-btn-primary ld-btn-sm">
                {t.nav.signup}
              </Link>
              <Link to="/login" className="ld-btn-ghost">
                {t.nav.login}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
