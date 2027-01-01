import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Sun, Moon, ArrowRight } from 'lucide-react';
import LanguageSwitcher from '../components/LanguageSwitcher';

const SHOW_DEMO_ACCOUNTS =
  import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(null);
  const [isDark, setIsDark] = useState(
    () => document.documentElement.getAttribute('data-theme') === 'dark'
  );
  const { login } = useAuth();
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

  const handleSubmit = async (e, directEmail, directPassword) => {
    e.preventDefault();
    setLoading(true);
    if (directEmail) setLoadingDemo(directEmail);
    const loginEmail = directEmail || email;
    const loginPassword = directPassword || password;
    const result = await login(loginEmail, loginPassword);
    setLoading(false);
    setLoadingDemo(null);
    if (result.success) {
      toast.success('Welcome back!', { id: 'welcome-back' });
      const role = result.user?.role;
      if (role === 'superadmin') navigate('/admin');
      else if (role === 'staff' || role === 'kitchen') navigate('/kitchen');
      else if (role === 'waiter') navigate('/tables');
      else navigate(result.restaurant ? '/dashboard' : '/setup');
    } else {
      toast.error(result.message || 'Login failed');
    }
  };

  const demoAccounts = [
    { role: 'Owner', email: 'owner@demo.com' },
    { role: 'Kitchen', email: 'kitchen@demo.com' },
    { role: 'Waiter', email: 'waiter@demo.com' },
    { role: 'Admin', email: 'admin@restoos.com' },
  ];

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
          <h1 className="auth-serif" style={{ fontSize: 'clamp(2.2rem, 3.4vw, 3rem)', marginBottom: 14 }}>
            Hospitality,<br />
            <em style={{ color: '#e9c874', fontStyle: 'italic' }}>without the friction.</em>
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'rgba(241, 244, 240, 0.82)', lineHeight: 1.6, maxWidth: 380, marginBottom: 20 }}>
            Tables, kitchen tickets, billing, inventory, and guest loyalty — in one quiet workspace.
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
            <span>RestoOS Hospitality Suite</span>
            <span>POS · KDS · QR Menu · CRM</span>
          </div>
        </div>
      </div>

      {/* Right: Calm, Frameless Sign-In Form (fits comfortably inside 100vh) */}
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

          <div style={{ marginBottom: 26 }}>
            <h2 style={{ fontSize: '1.65rem', fontWeight: 700, letterSpacing: '-0.03em', marginBottom: 6 }}>
              Welcome back
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Sign in to continue to your restaurant dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="input-group">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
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

            <div className="input-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label htmlFor="login-password">Password</label>
                <Link to="/forgot-password" style={{ fontSize: '0.76rem', color: 'var(--accent)', fontWeight: 500 }}>
                  Forgot password?
                </Link>
              </div>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  id="login-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  style={{ height: 42, paddingRight: 42, background: 'var(--bg-primary)' }}
                  required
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

            <button
              className="btn btn-primary btn-lg"
              type="submit"
              disabled={loading}
              style={{ width: '100%', height: 44, marginTop: 4 }}
            >
              {loading && !loadingDemo ? <span className="resto-loader-sm" /> : <>Sign in <ArrowRight size={15} /></>}
            </button>
          </form>

          {SHOW_DEMO_ACCOUNTS && (
            <>
              <div className="auth-divider">Try a demo account</div>
              <div className="demo-chip-row">
                {demoAccounts.map(acc => (
                  <button
                    key={acc.email}
                    type="button"
                    className="demo-chip-btn"
                    disabled={loading}
                    title={`Sign in as ${acc.email}`}
                    onClick={(e) => {
                      setEmail(acc.email);
                      setPassword('123456');
                      handleSubmit(e, acc.email, '123456');
                    }}
                  >
                    {loadingDemo === acc.email ? <span className="resto-loader-sm" style={{ borderTopColor: 'var(--accent)', width: 13, height: 13 }} /> : acc.role}
                  </button>
                ))}
              </div>
            </>
          )}

          <p style={{ textAlign: 'center', marginTop: 24, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            New to RestoOS?{' '}
            <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Create an account
            </Link>
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, marginTop: 14, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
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
