import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e, directEmail, directPassword) => {
    e.preventDefault();
    setLoading(true);
    const loginEmail = directEmail || email;
    const loginPassword = directPassword || password;
    const result = await login(loginEmail, loginPassword);
    setLoading(false);
    if (result.success) {
      toast.success('Welcome back!');
      navigate('/dashboard');
    } else {
      toast.error(result.message || 'Login failed');
    }
  };

  return (
    <div style={styles.wrapper}>
      <div style={styles.bgGlow1} />
      <div style={styles.bgGlow2} />
      <div style={styles.card} className="animate-slideUp">
        <div style={styles.logoWrap}>
          <div style={styles.logo}>R</div>
          <h1 style={styles.brand}>RestoOS</h1>
          <p style={styles.tagline}>AI-Powered Restaurant Operating System</p>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <div className="input-group">
            <label>Email Address</label>
            <input className="input" type="email" placeholder="owner@restaurant.com" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="input-group">
            <label>Password</label>
            <input className="input" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: '100%', marginTop: 8 }}>
            {loading ? <span className="animate-spin" style={{ width: 20, height: 20, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid #fff', borderRadius: '50%', display: 'inline-block' }} /> : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 24, padding: '16px', background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px dashed var(--glass-border)' }}>
          <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 12, textAlign: 'center' }}>Demo Accounts (Click to login)</p>
          <div style={{ display: 'flex', gap: 8, flexDirection: 'column' }}>
            <button 
              className="btn btn-ghost" 
              style={{ padding: '8px', fontSize: '0.8rem', border: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              onClick={(e) => { setEmail('admin@restoos.com'); setPassword('123456'); handleSubmit(e, 'admin@restoos.com', '123456'); }}
            >
              <span>🛡️ Super Admin</span> <span style={{ color: 'var(--text-muted)' }}>admin@restoos.com</span>
            </button>
            <button 
              className="btn btn-ghost" 
              style={{ padding: '8px', fontSize: '0.8rem', border: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              onClick={(e) => { setEmail('owner@demo.com'); setPassword('123456'); handleSubmit(e, 'owner@demo.com', '123456'); }}
            >
              <span>👑 Owner</span> <span style={{ color: 'var(--text-muted)' }}>owner@demo.com</span>
            </button>
            <button 
              className="btn btn-ghost" 
              style={{ padding: '8px', fontSize: '0.8rem', border: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              onClick={(e) => { setEmail('kitchen@demo.com'); setPassword('123456'); handleSubmit(e, 'kitchen@demo.com', '123456'); }}
            >
              <span>👨‍🍳 Kitchen Staff</span> <span style={{ color: 'var(--text-muted)' }}>kitchen@demo.com</span>
            </button>
            <button 
              className="btn btn-ghost" 
              style={{ padding: '8px', fontSize: '0.8rem', border: '1px solid var(--glass-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              onClick={(e) => { setEmail('waiter@demo.com'); setPassword('123456'); handleSubmit(e, 'waiter@demo.com', '123456'); }}
            >
              <span>🧑‍🍳 Waiter</span> <span style={{ color: 'var(--text-muted)' }}>waiter@demo.com</span>
            </button>
          </div>
        </div>

        <p style={styles.footer}>
          Don't have an account? <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 600 }}>Create Account</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  wrapper: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, position: 'relative', overflow: 'hidden' },
  bgGlow1: { position: 'absolute', width: 400, height: 400, background: 'radial-gradient(circle, rgba(255,107,53,0.12) 0%, transparent 70%)', top: '10%', right: '20%', borderRadius: '50%' },
  bgGlow2: { position: 'absolute', width: 300, height: 300, background: 'radial-gradient(circle, rgba(108,92,231,0.1) 0%, transparent 70%)', bottom: '10%', left: '15%', borderRadius: '50%' },
  card: { width: '100%', maxWidth: 440, background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', borderRadius: 24, padding: 40, position: 'relative', zIndex: 1 },
  logoWrap: { textAlign: 'center', marginBottom: 32 },
  logo: { width: 64, height: 64, borderRadius: 16, background: 'var(--accent-gradient)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem', fontWeight: 800, color: '#fff', marginBottom: 16, boxShadow: '0 8px 32px rgba(255,107,53,0.3)' },
  brand: { fontSize: '1.8rem', fontWeight: 800, fontFamily: 'var(--font-heading)', marginBottom: 4 },
  tagline: { color: 'var(--text-secondary)', fontSize: '0.85rem' },
  form: { display: 'flex', flexDirection: 'column', gap: 20 },
  footer: { textAlign: 'center', marginTop: 24, fontSize: '0.85rem', color: 'var(--text-secondary)' }
};
