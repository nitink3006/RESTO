import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home } from 'lucide-react';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-primary)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24
    }}>
      <div className="surface-card animate-slideUp" style={{
        width: '100%',
        maxWidth: 460,
        padding: '40px 32px',
        textAlign: 'center',
        borderTop: '3px solid var(--gold)'
      }}>
        <div style={{
          width: 60, height: 60, borderRadius: 16, margin: '0 auto 18px',
          background: 'linear-gradient(135deg, #0c231a 0%, #0f5132 100%)',
          color: '#e5c168',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(12, 35, 26, 0.22)'
        }}>
          <Compass size={28} />
        </div>
        <div className="mono" style={{
          fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.12em',
          color: 'var(--gold-text)', textTransform: 'uppercase', marginBottom: 6
        }}>
          Error 404
        </div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 8 }}>
          Page not found
        </h1>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.55, marginBottom: 26 }}>
          The page you’re looking for doesn’t exist or may have been moved. Head back to your workspace to continue.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
            <ArrowLeft size={15} /> Go Back
          </button>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            <Home size={15} /> Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}

