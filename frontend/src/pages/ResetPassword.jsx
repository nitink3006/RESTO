import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) return toast.error('Password must be at least 6 characters.');
    if (password !== confirm) return toast.error('Passwords do not match.');
    setLoading(true);
    const res = await api.resetPassword(token, password);
    setLoading(false);
    if (res.success) {
      toast.success('Password updated! Please sign in.');
      navigate('/login');
    } else {
      toast.error(res.message || 'Reset link is invalid or expired.');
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
            Choose a fresh,<br />
            <em style={{ color: '#e9c874', fontStyle: 'italic' }}>strong password.</em>
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'rgba(241, 244, 240, 0.82)', lineHeight: 1.6, maxWidth: 370 }}>
            Once updated, you can sign back in across your dashboard, POS, and mobile devices.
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

          <div style={{ marginBottom: 24 }}>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.03em', marginBottom: 6 }}>
              Set new password
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Enter a new password for your RestoOS account.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <div className="input-group">
              <label htmlFor="reset-password">New password</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="reset-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{ height: 42, paddingRight: 42, background: 'var(--bg-primary)' }}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="reset-confirm">Confirm new password</label>
              <input
                id="reset-confirm"
                className="input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                style={{ height: 42, background: 'var(--bg-primary)' }}
                required
                minLength={6}
              />
            </div>

            <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: '100%', height: 44, marginTop: 4 }}>
              {loading ? <span className="resto-loader-sm" /> : <>Update password <ArrowRight size={15} /></>}
            </button>
          </form>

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

