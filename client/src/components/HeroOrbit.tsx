import { useEffect, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { translations } from '../i18n/translations';

export function HeroOrbit() {
  const { dark, lang } = useTheme();
  const t = translations[lang];
  const lines = t.hero.liveLines;

  const [lineIdx, setLineIdx] = useState(0);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    const target = lines[lineIdx % lines.length];
    let i = 0;
    setTyped('');
    const typeTimer = setInterval(() => {
      i += 1;
      setTyped(target.slice(0, i));
      if (i >= target.length) {
        clearInterval(typeTimer);
        setTimeout(() => {
          setLineIdx((prev) => (prev + 1) % lines.length);
        }, 2000);
      }
    }, 38);

    return () => clearInterval(typeTimer);
  }, [lineIdx, lines]);

  const badges = [
    { name: 'Meta Ads', live: true, style: { top: '42%', left: '-4%' }, dotColor: '#0a64e0' },
    { name: 'Google Ads', live: true, style: { top: '6%', left: '18%' }, dotColor: '#10b981' },
    { name: 'Telegram Bot', live: true, style: { top: '34%', right: '-4%' }, dotColor: '#1fc2f2' },
    { name: 'YouTube', live: false, style: { top: '5%', right: '14%' }, dotColor: '#ef4444' },
    { name: 'Yandex', live: false, style: { bottom: '20%', right: '0%' }, dotColor: '#f59e0b' },
    { name: 'TikTok Ads', live: false, style: { bottom: '22%', left: '4%' }, dotColor: '#7c6cff' },
  ];

  return (
    <div className="ld-orbit-stage">
      <div className="ld-orbit-aura" />
      <div className="ld-orbit-ring-outer" />
      <div className="ld-orbit-ring-inner" />

      <div className="ld-robot-wrap">
        <img
          src={dark ? '/images/robot-dark.jpg' : '/images/robot-light.jpg'}
          alt="Targetologchi Aka 3D Robot"
          className="ld-robot-img"
        />
      </div>

      {badges.map((b) => (
        <div key={b.name} className="ld-orbit-badge" style={b.style}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: b.dotColor,
              display: 'inline-block',
            }}
          />
          <div>
            <div>{b.name}</div>
            <div className="ld-badge-status">
              <span className={b.live ? 'ld-dot-live' : 'ld-dot-soon'} />
              {b.live ? t.platforms.liveBadge : t.platforms.soonBadge}
            </div>
          </div>
        </div>
      ))}

      <div className="ld-live-card">
        <div className="ld-live-card-head">
          <span>
            <span className="ld-dot-live" style={{ display: 'inline-block', marginRight: 7 }} />
            Targetologchi Aka
          </span>
          <span className="ld-online-pill">ONLINE</span>
        </div>
        <div className="ld-typing-line">
          {typed}
          <span className="ld-caret" />
        </div>
      </div>
    </div>
  );
}
