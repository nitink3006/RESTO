import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, CheckCircle2, Mail } from 'lucide-react';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await api.forgotPassword(email);
    setLoading(false);
    if (res.success) {
      setSubmitted(true);
      if (res.devResetUrl) setDevResetUrl(res.devResetUrl);
      toast.success('Check your email for reset instructions.');
    } else {
      toast.error(res.message || 'Unable to process request');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <img
          src="/login-hero.jpg"
          alt="Warm emerald fine dining room interior"
          className="auth-hero-img"
        />
        <div className="auth-hero-scrim" />

        <div className="auth-hero-inner" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="auth-brand-mark">R</div>
          <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.04rem', letterSpacing: '-0.02em', color: '#f9f7f2' }}>
            RestoOS
          </span>
        </div>

        <div className="auth-hero-inner" style={{ maxWidth: 440, marginTop: 'auto' }}>
          <h1 className="auth-serif" style={{ fontSize: 'clamp(2.1rem, 3.2vw, 2.8rem)', marginBottom: 14 }}>
            Back to service,<br />
            <em style={{ color: '#e9c874', fontStyle: 'italic' }}>in seconds.</em>
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'rgba(241, 244, 240, 0.82)', lineHeight: 1.6, maxWidth: 370 }}>
            Secure, single-use reset links expire automatically after 30 minutes to keep your outlet safe.
          </p>
        </div>
      </div>

      <div className="auth-form-pane">
        <div className="auth-card animate-slideUp">
          <div className="auth-mobile-brand">
            <div className="auth-brand-mark">R</div>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.04rem', color: 'var(--text-primary)' }}>
              RestoOS
            </span>
          </div>

          {!submitted ? (
            <>
              <div style={{ marginBottom: 24 }}>
                <h2 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.03em', marginBottom: 6 }}>
                  Reset your password
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  Enter your account email and we’ll send a reset link.
                </p>
              </div>

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="input-group">
                  <label htmlFor="forgot-email">Email</label>
                  <input
                    id="forgot-email"
                    className="input"
                    type="email"
                    autoComplete="email"
                    placeholder="name@restaurant.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    style={{ height: 42, background: 'var(--bg-primary)' }}
                    required
                  />
                </div>
                <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: '100%', height: 44 }}>
                  {loading ? <span className="resto-loader-sm" /> : <>Send reset link <ArrowRight size={15} /></>}
                </button>
              </form>
            </>
          ) : (
            <div style={{ textAlign: 'left' }}>
              <div style={{
                width: 46, height: 46, borderRadius: 12, marginBottom: 16,
                background: 'var(--success-bg)', color: 'var(--success)',
                border: '1px solid var(--success-border)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
              }}>
                <CheckCircle2 size={22} />
              </div>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, marginBottom: 8 }}>Check your inbox</h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55, marginBottom: 18 }}>
                If an account exists for <strong>{email}</strong>, a password reset link has been generated. It expires in 30 minutes.
              </p>

              {devResetUrl && (
                <div style={{
                  padding: '12px 14px', borderRadius: 'var(--radius-sm)', marginBottom: 18,
                  background: 'var(--gold-bg)', border: '1px solid var(--gold-border)',
                  fontSize: '0.78rem', color: 'var(--text-primary)'
                }}>
                  <div style={{ fontWeight: 700, color: 'var(--gold-text)', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Mail size={13} /> Development Preview Link
                  </div>
                  <a href={devResetUrl} style={{ wordBreak: 'break-all', fontWeight: 600 }}>
                    {devResetUrl}
                  </a>
                </div>
              )}

              <button type="button" className="btn btn-secondary" onClick={() => { setSubmitted(false); setDevResetUrl(''); }}>
                Try another email
              </button>
            </div>
          )}

          <p style={{ textAlign: 'center', marginTop: 26, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <ArrowLeft size={14} /> Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

