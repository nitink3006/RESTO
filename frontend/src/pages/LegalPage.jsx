import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield, FileText, RotateCcw } from 'lucide-react';
import LanguageSwitcher from '../components/LanguageSwitcher';

const DOCS = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'December 2026',
    icon: <Shield size={20} />,
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'RestoOS collects account details (name, email, phone), restaurant outlet profiles, menu catalogs, order records, and guest contact data submitted voluntarily through QR ordering flows.'
      },
      {
        heading: '2. How We Use Information',
        body: 'Information is used solely to operate point-of-sale billing, kitchen ticket routing, tax invoicing, loyalty rewards, analytics reporting, and essential account security notifications.'
      },
      {
        heading: '3. Security & Data Isolation',
        body: 'All passwords are stored using bcrypt hashing, reset tokens are SHA-256 hashed with 30-minute expiry, and multi-tenant authorization isolates each restaurant’s operational data.'
      },
      {
        heading: '4. Payment Information',
        body: 'Online payments are processed through Razorpay. RestoOS does not store full credit/debit card numbers, CVVs, or UPI PINs on its servers.'
      },
      {
        heading: '5. Contact & Data Requests',
        body: 'Restaurant owners may request data exports or account deletion by contacting their RestoOS account representative or support desk.'
      }
    ]
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'December 2026',
    icon: <FileText size={20} />,
    sections: [
      {
        heading: '1. Service Scope',
        body: 'RestoOS provides cloud software for restaurant order management, QR digital menus, kitchen displays, inventory tracking, GST invoice generation, and reporting.'
      },
      {
        heading: '2. Account Responsibility',
        body: 'Outlet owners are responsible for maintaining accurate tax settings (GSTIN, CGST/SGST rates), staff role permissions, menu pricing, and safeguarding account credentials.'
      },
      {
        heading: '3. Acceptable Use',
        body: 'You agree not to abuse public ordering endpoints, attempt unauthorized cross-tenant access, or upload unlawful content through menu or branding uploads.'
      },
      {
        heading: '4. Availability & Updates',
        body: 'We strive for continuous uptime during dining hours and may release maintenance updates or security patches as needed to improve reliability.'
      },
      {
        heading: '5. Limitation of Liability',
        body: 'RestoOS is not liable for indirect losses arising from local internet outages, thermal printer hardware issues, or inaccurate tax/menu configurations entered by users.'
      }
    ]
  },
  refunds: {
    title: 'Refund & Cancellation Policy',
    updated: 'December 2026',
    icon: <RotateCcw size={20} />,
    sections: [
      {
        heading: '1. Restaurant Guest Order Payments',
        body: 'Payments made via the QR menu go directly toward food and beverage orders fulfilled by the respective restaurant. Order cancellations or refunds are handled directly by that outlet.'
      },
      {
        heading: '2. Duplicate or Failed Online Transactions',
        body: 'If an online payment is debited but not reflected on the order, Razorpay reconciles settled payments automatically via webhook. Failed transactions are typically reversed by the issuing bank within 5–7 business days.'
      },
      {
        heading: '3. SaaS Subscription Cancellations',
        body: 'Restaurant owners may cancel or downgrade a subscription plan before the next billing cycle. Paid plan fees for the active billing period are generally non-refundable except where required by law.'
      },
      {
        heading: '4. Support Resolution',
        body: 'For billing disputes or duplicate subscription charges, share your transaction ID and registered email with our support team within 7 days of the charge.'
      }
    ]
  }
};

export default function LegalPage({ type = 'privacy' }) {
  const navigate = useNavigate();
  const doc = DOCS[type] || DOCS.privacy;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: 780, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, textDecoration: 'none' }}>
            <div className="auth-brand-mark">R</div>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
              RestoOS
            </span>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LanguageSwitcher compact />
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={14} /> Back
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          {[
            { key: 'privacy', path: '/privacy', label: 'Privacy Policy' },
            { key: 'terms', path: '/terms', label: 'Terms & Conditions' },
            { key: 'refunds', path: '/refunds', label: 'Refund Policy' },
          ].map(tab => (
            <Link
              key={tab.key}
              to={tab.path}
              className={`btn btn-sm ${type === tab.key ? 'btn-primary' : 'btn-secondary'}`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        <div className="surface-card animate-slideUp legal-card-pad" style={{ borderTop: '3px solid var(--gold)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: 'var(--accent-glow)', color: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              {doc.icon}
            </div>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.025em' }}>{doc.title}</h1>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Last updated: {doc.updated}</p>
            </div>
          </div>

          <div className="divider" style={{ margin: '20px 0 24px' }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {doc.sections.map(sec => (
              <section key={sec.heading}>
                <h2 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                  {sec.heading}
                </h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  {sec.body}
                </p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

