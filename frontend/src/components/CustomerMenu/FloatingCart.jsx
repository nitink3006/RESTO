import React from 'react';
import { ArrowRight, ShoppingBag } from 'lucide-react';

export default function FloatingCart({ cartCount, cartTotal, setShowCart }) {
  if (cartCount === 0) return null;

  return (
    <div style={{
      position: 'fixed', bottom: 'calc(16px + var(--safe-bottom))', left: 0, right: 0, padding: '0 14px',
      zIndex: 100, pointerEvents: 'none', display: 'flex', justifyContent: 'center'
    }}>
      <button
        id="floating-cart-btn"
        onClick={() => setShowCart(true)}
        style={{
          pointerEvents: 'auto', width: '100%', maxWidth: 648,
          padding: '13px 18px', border: '1px solid rgba(200, 155, 60, 0.28)', borderRadius: 14,
          background: '#0c231a', color: '#f4f7f4',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          cursor: 'pointer', boxShadow: '0 14px 32px rgba(12, 35, 26, 0.34)',
          fontFamily: 'inherit'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: 'linear-gradient(135deg, #c89b3c 0%, #e0b85c 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <ShoppingBag size={15} color="#0c231a" />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div className="tabular" style={{ fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.2 }}>
              {cartCount} item{cartCount > 1 ? 's' : ''}
            </div>
            <div className="tabular" style={{ fontSize: '0.74rem', color: '#b7c9be' }}>
              ₹{cartTotal.toFixed(0)} plus taxes
            </div>
          </div>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.88rem', color: '#ecc976' }}>
          View Cart <ArrowRight size={16} />
        </span>
      </button>
    </div>
  );
}
