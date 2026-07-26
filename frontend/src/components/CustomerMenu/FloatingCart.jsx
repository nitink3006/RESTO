import React from 'react';

export default function FloatingCart({ cartCount, cartTotal, setShowCart }) {
  if (cartCount === 0) return null;

  return (
    <div id="floating-cart-btn" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, padding: '14px 20px', background: 'linear-gradient(135deg,#1a1a2e,#2d2d44)', color: '#fff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', zIndex: 100, borderRadius: '18px 18px 0 0', boxShadow: '0 -4px 20px rgba(0,0,0,0.15)' }} onClick={() => setShowCart(true)}>
      <span style={{ fontWeight: 700 }}>{cartCount} item{cartCount > 1 ? 's' : ''} <span style={{ opacity: 0.7, marginLeft: 6 }}>₹{cartTotal.toFixed(0)}</span></span>
      <span style={{ fontWeight: 700 }}>View Cart →</span>
    </div>
  );
}
