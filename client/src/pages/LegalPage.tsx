import { useState } from 'react';
import { CheckCircle2, ShieldCheck, Trash2, FileText } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { apiFetch } from '../lib/api';

type LegalType = 'privacy' | 'terms' | 'data-deletion';

export function LegalPage({ type }: { type: LegalType }) {
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [doneMsg, setDoneMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const handleDeletionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setDoneMsg('');
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string; confirmationCode: string }>('/api/public/data-deletion', {
        method: 'POST',
        body: JSON.stringify({ email, note }),
      });
      setDoneMsg(`${res.message} (Tasdiqlash kodi: ${res.confirmationCode})`);
      setEmail('');
      setNote('');
    } catch (err: any) {
      setErrMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ld-backdrop">
      <Navbar />
      <main className="ld-container" style={{ maxWidth: 880, padding: '48px 24px 72px' }}>
        <div className="ld-card" style={{ padding: '36px 34px' }}>
          {type === 'privacy' && (
            <>
              <div className="ld-eyebrow">
                <ShieldCheck size={15} /> Targetologchi Aka by JAVOKHIR
              </div>
              <h1 className="ld-h2" style={{ marginBottom: 8 }}>Maxfiylik siyosati (Privacy Policy)</h1>
              <p style={{ color: 'var(--ink-muted)', fontSize: 13.5, marginBottom: 26 }}>
                Oxirgi yangilanish: 29.11.2026 · Operator: Targetologchi Aka by JAVOKHIR (javohir7708@gmail.com)
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 18, lineHeight: 1.7, color: 'var(--ink-muted)' }}>
                <section>
                  <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>1. Qaysi ma’lumotlarni yig‘amiz?</h3>
                  <p style={{ margin: 0 }}>
                    Saytda ro‘yxatdan o‘tganingizda ismingiz, emailingiz va telefon raqamingiz saqlanadi.
                    Agar siz <strong>Facebook (Meta)</strong> yoki <strong>Google Ads</strong> kabinetingizni ulasangiz,
                    faqat sizning ruxsatingiz bilan quyidagi ma’lumotlarga kiramiz: Meta profil nomi, reklama kabinetlari
                    ro‘yxati (<code>ads_read</code>, <code>business_management</code>) hamda kampaniya yaratish va
                    boshqarish huquqi (<code>ads_management</code>).
                  </p>
                </section>

                <section>
                  <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>2. Ma’lumotlar qanday ishlatiladi?</h3>
                  <p style={{ margin: 0 }}>
                    Olingan API tokenlar va statistika faqat sizning shaxsiy kabinetingizda reklama kampaniyalarini
                    yaratish, ko‘rsatish va o‘zingiz ulagan Telegram botingizga hisobot yuborish uchun ishlatiladi.
                    Biz sizning Facebook parolingizni hech qachon ko‘rmaymiz va saqlamaymiz.
                  </p>
                </section>

                <section>
                  <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>3. Uchinchi shaxslarga bermaslik</h3>
                  <p style={{ margin: 0 }}>
                    Sizning reklama kabinetingiz, tokenlaringiz, lidlaringiz va xarajatlaringiz boshqa foydalanuvchilarga
                    yoki uchinchi tomonlarga sotilmaydi va uzatilmaydi. Har bir foydalanuvchi bazada qat’iy ajratilgan
                    (<code>user_id</code> bo‘yicha izolyatsiya qilingan).
                  </p>
                </section>

                <section>
                  <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>4. Huquqlaringiz va bog‘lanish</h3>
                  <p style={{ margin: 0 }}>
                    Siz istalgan vaqtda kabinetingizdan <strong>Uzish</strong> tugmasini bosib tokenni o‘chirishingiz
                    yoki <a href="/data-deletion" style={{ color: 'var(--accent)', fontWeight: 600 }}>Ma’lumotlarni o‘chirish</a>{' '}
                    sahifasi orqali akkauntingizni to‘liq o‘chirishni so‘rashingiz mumkin. Murojaat: <code>javohir7708@gmail.com</code>.
                  </p>
                </section>
              </div>
            </>
          )}

          {type === 'terms' && (
            <>
              <div className="ld-eyebrow">
                <FileText size={15} /> Targetologchi Aka by JAVOKHIR
              </div>
              <h1 className="ld-h2" style={{ marginBottom: 8 }}>Foydalanish shartlari (Terms of Service)</h1>
              <p style={{ color: 'var(--ink-muted)', fontSize: 13.5, marginBottom: 26 }}>
                Oxirgi yangilanish: 29.11.2026
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 18, lineHeight: 1.7, color: 'var(--ink-muted)' }}>
                <section>
                  <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>1. Xizmat tavsifi</h3>
                  <p style={{ margin: 0 }}>
                    <strong>Targetologchi Aka by JAVOKHIR</strong> — Meta Ads va Google Ads kampaniyalarini boshqarish
                    hamda Telegram orqali hisobot olish uchun mo‘ljallangan 100% bepul veb-platforma.
                  </p>
                </section>

                <section>
                  <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>2. Reklama byudjeti</h3>
                  <p style={{ margin: 0 }}>
                    Saytning o‘zi bepul. Reklama xarajatlari foydalanuvchi tomonidan to‘g‘ridan-to‘g‘ri Meta (Facebook)
                    yoki Google Ads kabinetidagi o‘z to‘lov kartasi orqali amalga oshiriladi.
                  </p>
                </section>

                <section>
                  <h3 style={{ color: 'var(--ink)', marginBottom: 6 }}>3. Foydalanuvchi mas’uliyati</h3>
                  <p style={{ margin: 0 }}>
                    Foydalanuvchi ishga tushirayotgan reklama matnlari, video/rasmlari va maqsadlari Meta va Google
                    reklama qoidalariga hamda amaldagi qonunchilikka mos bo‘lishi uchun o‘zi javobgar hisoblanadi.
                  </p>
                </section>
              </div>
            </>
          )}

          {type === 'data-deletion' && (
            <>
              <div className="ld-eyebrow">
                <Trash2 size={15} /> Targetologchi Aka by JAVOKHIR
              </div>
              <h1 className="ld-h2" style={{ marginBottom: 8 }}>Ma’lumotlarni o‘chirish (Data Deletion)</h1>
              <p style={{ color: 'var(--ink-muted)', fontSize: 14, lineHeight: 1.65, marginBottom: 22 }}>
                Siz o‘zingizga tegishli Meta API tokenlari, kampaniyalar va akkaunt ma’lumotlarini quyidagi usullardan
                biri bilan istalgan vaqtda o‘chirishingiz mumkin:
              </p>

              <ol style={{ color: 'var(--ink-muted)', lineHeight: 1.8, paddingLeft: 20, marginBottom: 26 }}>
                <li>
                  <strong>Kabinet ichidan:</strong> <em>Kabinetlarni ulash</em> bo‘limiga kiring va Facebook/Google yonidagi{' '}
                  <strong>Uzish</strong> tugmasini bosing — tokeningiz darhol bazadan o‘chiriladi.
                </li>
                <li>
                  <strong>Facebook sozlamalaridan:</strong> Facebook → <em>Settings &amp; Privacy → Settings → Apps and Websites</em>{' '}
                  bo‘limidan <strong>Targetologchi aka</strong> ilovasini o‘chiring (Remove).
                </li>
                <li>
                  <strong>To‘liq akkaunt o‘chirish so‘rovi:</strong> Quyidagi formani to‘ldiring — barcha ma’lumotlaringiz
                  48 soat ichida bazadan to‘liq o‘chiriladi.
                </li>
              </ol>

              {doneMsg && (
                <div
                  style={{
                    marginBottom: 16,
                    padding: '12px 16px',
                    borderRadius: 12,
                    border: '1px solid #10b981',
                    background: 'rgba(16,185,129,0.12)',
                    color: '#10b981',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <CheckCircle2 size={18} /> {doneMsg}
                </div>
              )}

              {errMsg && (
                <div
                  style={{
                    marginBottom: 16,
                    padding: '12px 16px',
                    borderRadius: 12,
                    border: '1px solid #ef4444',
                    background: 'rgba(239,68,68,0.12)',
                    color: '#ef4444',
                    fontWeight: 600,
                  }}
                >
                  {errMsg}
                </div>
              )}

              <form onSubmit={handleDeletionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 460 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Ro‘yxatdan o‘tgan emailingiz
                  <input
                    type="email"
                    required
                    className="dash-input"
                    style={{ marginTop: 6 }}
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label style={{ fontSize: 13, fontWeight: 600 }}>
                  Izoh (ixtiyoriy)
                  <input
                    className="dash-input"
                    style={{ marginTop: 6 }}
                    placeholder="Barcha ma’lumotlarimni o‘chirishni so‘rayman"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <div>
                  <button type="submit" disabled={busy} className="ld-btn-primary ld-btn-sm" style={{ padding: '12px 22px' }}>
                    {busy ? 'Yuborilmoqda...' : 'O‘chirish so‘rovini yuborish'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
