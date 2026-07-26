import React from 'react';
import { motion } from 'framer-motion';
import { CircleDot } from 'lucide-react';

export default function CheckoutModal({ 
  showCart, setShowCart, cart, cartTotal, taxRate, 
  updateQty, appliedPromo, setAppliedPromo, promoCodeInput, 
  setPromoCodeInput, handleApplyPromo, coupons, customer, 
  useLoyaltyPoints, setUseLoyaltyPoints, handlePlaceOrder, placing 
}) {
  if (!showCart) return null;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ position: "fixed", inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 200, display: 'flex', alignItems: 'flex-end' }} onClick={() => setShowCart(false)}>
      <div style={{ width: '100%', maxWidth: 480, margin: '0 auto', maxHeight: '85vh', overflowY: 'auto', background: '#fff', borderRadius: '22px 22px 0 0', padding: '24px 20px' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1a1a2e' }}>Your Order</h2>
          <button style={{ background: 'none', border: 'none', fontSize: '1.4rem', color: '#888', cursor: 'pointer' }} onClick={() => setShowCart(false)}>×</button>
        </div>
        {cart.map((it, idx) => (
          <div key={`${it.menuItemId}_${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f0f0f0' }}>
            <div style={{ flex: 1 }}><span style={{ fontWeight: 600, fontSize: '0.88rem', color: '#1a1a2e', display: 'flex', alignItems: 'center', gap: '6px' }}>{it.isVeg ? <CircleDot size={12} color="#10b981" /> : <CircleDot size={12} color="#ef4444" />} {it.name}</span><div style={{ fontSize: '0.78rem', color: '#888' }}>₹{it.price} each</div></div>
            <div style={{ display: 'flex', alignItems: 'center', border: '1.5px solid #ff6b35', borderRadius: 8, overflow: 'hidden' }}>
              <button style={{ width: 28, height: 28, border: 'none', background: '#fff3e0', cursor: 'pointer', fontWeight: 700, color: '#ff6b35' }} onClick={() => updateQty(it.menuItemId, -1, it.customizations)}>−</button>
              <span style={{ width: 22, textAlign: 'center', fontWeight: 700, color: '#ff6b35' }}>{it.quantity}</span>
              <button style={{ width: 28, height: 28, border: 'none', background: '#fff3e0', cursor: 'pointer', fontWeight: 700, color: '#ff6b35' }} onClick={() => updateQty(it.menuItemId, 1, it.customizations)}>+</button>
            </div>
            <span style={{ fontWeight: 700, minWidth: 55, textAlign: 'right', color: '#1a1a2e' }}>₹{(it.price * it.quantity).toFixed(0)}</span>
          </div>
        ))}
        <div style={{ marginTop: 16, padding: 14, background: '#f8f8fa', borderRadius: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>Subtotal</span><span>₹{cartTotal.toFixed(0)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>Estimated Prep Time</span><span style={{ fontWeight: 600, color: 'var(--accent)' }}>~{cart.length > 0 ? Math.max(...cart.map(c => c.preparationTime || 15), 15) : 0} mins</span></div>
          
          {!appliedPromo ? (
            <>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, marginBottom: 8 }}>
                <input type="text" placeholder="Promo Code" value={promoCodeInput} onChange={e => setPromoCodeInput(e.target.value.toUpperCase())} style={{ flex: 1, padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', fontSize: '0.85rem', textTransform: 'uppercase' }} />
                <button onClick={handleApplyPromo} style={{ padding: '0 16px', background: '#1a1a2e', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.85rem' }}>Apply</button>
              </div>
              {coupons && coupons.length > 0 && (
                <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 12, scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
                  {coupons.map(c => {
                    const isSelected = promoCodeInput === c.code;
                    const isActive = !isSelected;
                    return (
                      <div 
                        key={`cp_mod_${c._id}`} 
                        onClick={() => { if (isActive) setPromoCodeInput(c.code); }} 
                        style={{ 
                          border: `1px dashed ${isActive ? '#1976d2' : '#999'}`, 
                          background: isActive ? '#e3f2fd' : '#f5f5f5', 
                          color: isActive ? '#1565c0' : '#888', 
                          padding: '4px 8px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 800, 
                          cursor: isActive ? 'pointer' : 'default', 
                          whiteSpace: 'nowrap',
                          opacity: isActive ? 1 : 0.6,
                          transition: 'all 0.2s'
                        }}
                      >
                        {c.code}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 12, padding: '8px 12px', background: '#e8f5e9', border: '1px dashed #4caf50', borderRadius: 8 }}>
              <div>
                <div style={{ color: '#2e7d32', fontWeight: 800, fontSize: '0.85rem' }}>{appliedPromo.code} APPLIED</div>
                <div style={{ color: '#666', fontSize: '0.75rem' }}>Saving ₹{appliedPromo.discount}</div>
              </div>
              <button onClick={() => setAppliedPromo(null)} style={{ background: 'transparent', border: 'none', color: '#d32f2f', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}>Remove</button>
            </div>
          )}
          
          {appliedPromo && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#2e7d32' }}>Discount</span><span style={{ color: '#2e7d32' }}>-₹{appliedPromo.discount.toFixed(0)}</span></div>}
          
          {customer?.loyaltyPoints > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 12, padding: '8px 12px', background: 'var(--warning-bg, #fff3e0)', border: '1px dashed var(--warning, #ffb300)', borderRadius: 8 }}>
              <div>
                <div style={{ color: 'var(--warning, #f57c00)', fontWeight: 800, fontSize: '0.85rem' }}>⭐ Loyalty Points ({customer.loyaltyPoints})</div>
                <div style={{ color: '#666', fontSize: '0.75rem' }}>Save ₹{Math.min(customer.loyaltyPoints, cartTotal)} on this order</div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                <input type="checkbox" checked={useLoyaltyPoints} onChange={e => setUseLoyaltyPoints(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#ffb300' }} />
              </label>
            </div>
          )}
          {useLoyaltyPoints && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#f57c00' }}>Points Redeemed</span><span style={{ color: '#f57c00' }}>-₹{Math.min(customer.loyaltyPoints, cartTotal)}</span></div>}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>CGST ({taxRate / 2}%)</span><span>₹{(cartTotal * taxRate / 200).toFixed(2)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}><span style={{ color: '#666' }}>SGST ({taxRate / 2}%)</span><span>₹{(cartTotal * taxRate / 200).toFixed(2)}</span></div>
          
          {(() => {
            const subT = cartTotal * (1 + taxRate / 100);
            const discount = appliedPromo ? appliedPromo.discount : 0;
            const ptsDiscount = useLoyaltyPoints ? Math.min(customer.loyaltyPoints, cartTotal) : 0;
            const finalTotal = Math.max(0, subT - discount - ptsDiscount);
            return (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem', borderTop: '1px solid #ddd', paddingTop: 8, marginTop: 4 }}>
                <span>Total</span><span style={{ color: '#ff6b35' }}>₹{finalTotal.toFixed(0)}</span>
              </div>
            );
          })()}
        </div>
        <button style={{ width: '100%', padding: 16, background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 14, fontSize: '1rem', fontWeight: 700, cursor: 'pointer', marginTop: 16, opacity: placing ? 0.7 : 1 }} onClick={handlePlaceOrder} disabled={placing}>
          {placing ? '⏳ Placing...' : `🚀 Place Order • ₹${Math.max(0, (cartTotal * (1 + taxRate / 100)) - (appliedPromo ? appliedPromo.discount : 0) - (useLoyaltyPoints ? Math.min(customer?.loyaltyPoints || 0, cartTotal) : 0)).toFixed(0)}`}
        </button>
      </div>
    </motion.div>
  );
}
