import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, Phone, User as UserIcon } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const navigate = useNavigate();
  const { setUser } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [role, setRole] = useState('user');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const body =
        mode === 'signup'
          ? { name, email, phone, role, password }
          : { email, password };
      const res = await apiFetch<{ user: any; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (res.token) localStorage.setItem('tk_token', res.token);
      setUser(res.user);
      navigate('/app');
    } catch (err: any) {
      setError(err.message || 'Xatolik yuz berdi');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ld-backdrop">
      <Navbar />
      <div className="ld-container" style={{ padding: '56px 24px', maxWidth: 500 }}>
        <div className="ld-card" style={{ padding: 32 }}>
          <div className="ld-eyebrow">
            <span className="ld-eyebrow-dot" />
            Targetologchi Aka by JAVOKHIR · 100% BEPUL
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 26, margin: '0 0 8px' }}>
            {mode === 'signup' ? 'Bepul kabinet ochish' : 'Kabinetga kirish'}
          </h1>
          <p style={{ color: 'var(--ink-muted)', fontSize: 14, margin: '0 0 24px', lineHeight: 1.5 }}>
            {mode === 'signup'
              ? 'Har bir foydalanuvchi alohida shaxsiy kabinetga ega bo‘ladi. Ichkarida 1 bosishda o‘z Facebook yoki Google Ads akkauntingizni ulashingiz mumkin.'
              : 'O‘z shaxsiy target kabinetingizga kiring.'}
          </p>

          {error && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                color: '#ef4444',
                padding: '10px 14px',
                borderRadius: 12,
                fontSize: 13.5,
                marginBottom: 16,
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'signup' && (
              <>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Ismingiz</span>
                  <div style={{ position: 'relative' }}>
                    <UserIcon size={16} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--ink-muted)' }} />
                    <input
                      className="dash-input"
                      style={{ paddingLeft: 36 }}
                      placeholder="Ismingiz"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Telefon raqam</span>
                  <div style={{ position: 'relative' }}>
                    <Phone size={16} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--ink-muted)' }} />
                    <input
                      className="dash-input"
                      style={{ paddingLeft: 36 }}
                      placeholder="+998 90 123 45 67"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                  <span>Faoliyat turi</span>
                  <select className="dash-input" value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="user">Biznes egasi / Tadbirkor</option>
                    <option value="targetolog">Targetolog / SMM</option>
                    <option value="friend">Do‘st / Jamoa a’zosi</option>
                  </select>
                </label>
              </>
            )}

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
              <span>Email</span>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--ink-muted)' }} />
                <input
                  type="email"
                  className="dash-input"
                  style={{ paddingLeft: 36 }}
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
              <span>Parol (kamida 6 belgi)</span>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 12, top: 13, color: 'var(--ink-muted)' }} />
                <input
                  type="password"
                  className="dash-input"
                  style={{ paddingLeft: 36 }}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="ld-btn-primary ld-btn-lg"
              style={{ marginTop: 8, width: '100%' }}
            >
              {loading ? 'Yuklanmoqda...' : mode === 'signup' ? 'Bepul kabinet ochish' : 'Kirish'}
              <ArrowRight size={18} />
            </button>
          </form>

          <div style={{ marginTop: 20, textAlign: 'center', fontSize: 14, color: 'var(--ink-muted)' }}>
            {mode === 'signup' ? (
              <>
                Allaqachon akkaunt bormi?{' '}
                <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                  Kirish
                </Link>
              </>
            ) : (
              <>
                Yangi foydalanuvchimisiz?{' '}
                <Link to="/signup" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                  Bepul ro‘yxatdan o‘tish
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
