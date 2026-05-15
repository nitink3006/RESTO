import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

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
    <div style={styles.wrapper}>
      <div style={styles.bgGlow1} />
      <div style={styles.bgGlow2} />
      <div style={styles.card} className="animate-slideUp">
        <div style={styles.logoWrap}>
          <div style={styles.logo}>R</div>
          <h1 style={styles.brand}>Create Account</h1>
          <p style={styles.tagline}>Start managing your restaurant with AI</p>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="input-group">
            <label>Full Name</label>
            <input className="input" placeholder="John Doe" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
          </div>
          <div className="input-group">
            <label>Email</label>
            <input className="input" type="email" placeholder="owner@restaurant.com" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
          </div>
          <div className="input-group">
            <label>Phone</label>
            <input className="input" type="tel" placeholder="+91 98765 43210" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} required />
          </div>
          <div className="input-group">
            <label>Password</label>
            <input className="input" type="password" placeholder="Min 6 characters" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required minLength={6} />
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: '100%' }}>
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>
        <p style={{ textAlign: 'center', marginTop: 24, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Already have an account? <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600 }}>Sign In</Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  wrapper: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, position: 'relative' },
  bgGlow1: { position: 'absolute', width: 400, height: 400, background: 'radial-gradient(circle, rgba(255,107,53,0.12) 0%, transparent 70%)', top: '5%', left: '10%', borderRadius: '50%' },
  bgGlow2: { position: 'absolute', width: 300, height: 300, background: 'radial-gradient(circle, rgba(108,92,231,0.1) 0%, transparent 70%)', bottom: '15%', right: '10%', borderRadius: '50%' },
  card: { width: '100%', maxWidth: 440, background: 'var(--bg-secondary)', border: '1px solid var(--glass-border)', borderRadius: 24, padding: 40, position: 'relative', zIndex: 1 },
  logoWrap: { textAlign: 'center', marginBottom: 28 },
  logo: { width: 64, height: 64, borderRadius: 16, background: 'var(--accent-gradient)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem', fontWeight: 800, color: '#fff', marginBottom: 16, boxShadow: '0 8px 32px rgba(255,107,53,0.3)' },
  brand: { fontSize: '1.6rem', fontWeight: 800, fontFamily: 'var(--font-heading)', marginBottom: 4 },
  tagline: { color: 'var(--text-secondary)', fontSize: '0.85rem' }
};
