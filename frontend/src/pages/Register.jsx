import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Sun, Moon, ArrowRight } from 'lucide-react';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isDark, setIsDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  );
  const { register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      setIsDark(true);
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'light');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const result = await register(form);
    setLoading(false);
    if (result.success) {
      toast.success('Account created!');
      navigate('/setup');
    } else {
      toast.error(result.message || 'Registration failed');
    }
  };

  return (
    <div className="auth-page">
      {/* Left: Full-bleed Editorial Dining Room Photography */}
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
          <h1 className="auth-serif" style={{ fontSize: 'clamp(2.15rem, 3.3vw, 2.9rem)', marginBottom: 14 }}>
            Your dining room,<br />
            <em style={{ color: '#e9c874', fontStyle: 'italic' }}>effortlessly run.</em>
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'rgba(241, 244, 240, 0.82)', lineHeight: 1.6, maxWidth: 380, marginBottom: 20 }}>
            Launch QR table ordering, live kitchen tickets, GST billing, and multi-outlet control in minutes.
          </p>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 14,
            borderTop: '1px solid rgba(255, 255, 255, 0.16)',
            fontSize: '0.73rem',
            color: 'rgba(232, 238, 233, 0.68)',
            letterSpacing: '0.02em'
          }}>
            <span>No hardware lock-in</span>
            <span>Phones · Tablets · Desktop</span>
          </div>
        </div>
      </div>

      {/* Right: Calm, Frameless Registration Form */}
      <div className="auth-form-pane">
        <div className="auth-top-controls">
          <LanguageSwitcher compact />
          <button
            type="button"
            className="auth-theme-btn"
            onClick={toggleTheme}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle color theme"
          >
            {isDark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        <div className="auth-card animate-slideUp">
          <div className="auth-mobile-brand">
            <div className="auth-brand-mark">R</div>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.04rem', color: 'var(--text-primary)' }}>
              RestoOS
            </span>
          </div>

          <div style={{ marginBottom: 22 }}>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.03em', marginBottom: 5 }}>
              Create your account
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              You’ll set up your first outlet right after signing up.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div className="input-group">
              <label htmlFor="reg-name">Full name</label>
              <input id="reg-name" className="input" autoComplete="name" placeholder="Rohan Mehta" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} style={{ height: 40, background: 'var(--bg-primary)' }} required />
            </div>
            <div className="input-group">
              <label htmlFor="reg-email">Work email</label>
              <input id="reg-email" className="input" type="email" autoComplete="email" placeholder="owner@restaurant.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} style={{ height: 40, background: 'var(--bg-primary)' }} required />
            </div>
            <div className="input-group">
              <label htmlFor="reg-phone">Phone number (10 digits)</label>
              <input id="reg-phone" className="input tabular" type="tel" autoComplete="tel" placeholder="9876543210" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} style={{ height: 40, background: 'var(--bg-primary)' }} required />
            </div>
            <div className="input-group">
              <label htmlFor="reg-password">Password</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="reg-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 6 characters"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  style={{ height: 40, paddingRight: 42, background: 'var(--bg-primary)' }}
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

            <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: '100%', height: 43, marginTop: 6 }}>
              {loading ? <span className="resto-loader-sm" /> : <>Create account <ArrowRight size={15} /></>}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Sign in
            </Link>
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 12, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            <Link to="/privacy" style={{ color: 'inherit' }}>Privacy</Link>
            <span>·</span>
            <Link to="/terms" style={{ color: 'inherit' }}>Terms</Link>
            <span>·</span>
            <Link to="/refunds" style={{ color: 'inherit' }}>Refunds</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
