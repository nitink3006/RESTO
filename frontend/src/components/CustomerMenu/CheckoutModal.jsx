import React from 'react';
import { motion } from 'framer-motion';
import { X, Tag, Star, ArrowRight } from 'lucide-react';

export default function CheckoutModal({
  showCart, setShowCart, cart, cartTotal, taxRate,
  updateQty, appliedPromo, setAppliedPromo, promoCodeInput,
  setPromoCodeInput, handleApplyPromo, coupons, customer,
  useLoyaltyPoints, setUseLoyaltyPoints, handlePlaceOrder, placing
}) {
  if (!showCart) return null;

  const subWithTax = cartTotal * (1 + taxRate / 100);
  const discount = appliedPromo ? appliedPromo.discount : 0;
  const ptsDiscount = useLoyaltyPoints ? Math.min(customer?.loyaltyPoints || 0, cartTotal) : 0;
  const finalTotal = Math.max(0, subWithTax - discount - ptsDiscount);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.5)',
        backdropFilter: 'blur(4px)', zIndex: 200,
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
      }}
      onClick={() => setShowCart(false)}
    >
      <motion.div
        initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}
        style={{
          width: '100%', maxWidth: 520, maxHeight: '90dvh', overflowY: 'auto',
          background: 'var(--bg-secondary)', borderRadius: '20px 20px 0 0',
          padding: '22px 18px calc(24px + var(--safe-bottom))', boxShadow: '0 -12px 40px rgba(0,0,0,0.18)',
          border: '1px solid var(--border-subtle)', borderBottom: 'none'
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>Your Order</h2>
            <p className="tabular" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {cart.reduce((s, c) => s + c.quantity, 0)} item{cart.length > 1 ? 's' : ''}
            </p>
          </div>
          <button className="btn-icon sm" onClick={() => setShowCart(false)}><X size={18} /></button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          {cart.map((it, idx) => (
            <div
              key={`${it.menuItemId}_${idx}`}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                padding: '10px 12px', background: 'var(--bg-tertiary)',
                borderRadius: 10, border: '1px solid var(--border-subtle)'
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  <span className={`veg-indicator ${it.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 12, height: 12 }} />
                  <span className="truncate">{it.name}</span>
                </div>
                <div className="tabular" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>₹{it.price} each</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--accent)', borderRadius: 8, overflow: 'hidden', background: 'var(--bg-secondary)' }}>
                <button style={{ width: 28, height: 28, border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)' }} onClick={() => updateQty(idx, -1)}>−</button>
                <span className="tabular" style={{ width: 22, textAlign: 'center', fontWeight: 700, color: 'var(--accent)', fontSize: '0.84rem' }}>{it.quantity}</span>
                <button style={{ width: 28, height: 28, border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: 700, color: 'var(--accent)' }} onClick={() => updateQty(idx, 1)}>+</button>
              </div>
              <span className="tabular" style={{ fontWeight: 700, minWidth: 52, textAlign: 'right', color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                ₹{(it.price * it.quantity).toFixed(0)}
              </span>
            </div>
          ))}
        </div>

        {/* Promo & Loyalty */}
        <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--border-subtle)', marginBottom: 14 }}>
          {!appliedPromo ? (
            <>
              <div style={{ display: 'flex', gap: 8, marginBottom: coupons?.length ? 10 : 0 }}>
                <input
                  className="input mono"
                  type="text"
                  placeholder="Enter promo code"
                  value={promoCodeInput}
                  onChange={e => setPromoCodeInput(e.target.value.toUpperCase())}
                  style={{ flex: 1, minWidth: 0, textTransform: 'uppercase', minHeight: 36 }}
                />
                <button className="btn btn-secondary" style={{ height: 36 }} onClick={handleApplyPromo}>Apply</button>
              </div>
              {coupons && coupons.length > 0 && (
                <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2, scrollbarWidth: 'none' }}>
                  {coupons.map(c => (
                    <button
                      key={`cp_mod_${c._id}`}
                      type="button"
                      onClick={() => setPromoCodeInput(c.code)}
                      className="badge badge-info mono"
                      style={{ cursor: 'pointer', padding: '4px 9px' }}
                    >
                      <Tag size={11} /> {c.code}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'var(--success-bg)', border: '1px solid var(--success-border)', borderRadius: 8 }}>
              <div>
                <div className="mono" style={{ color: 'var(--success)', fontWeight: 700, fontSize: '0.84rem' }}>{appliedPromo.code} Applied</div>
                <div className="tabular" style={{ color: 'var(--text-secondary)', fontSize: '0.74rem' }}>Saving ₹{appliedPromo.discount}</div>
              </div>
              <button onClick={() => setAppliedPromo(null)} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontWeight: 600, fontSize: '0.78rem', cursor: 'pointer' }}>Remove</button>
            </div>
          )}

          {customer?.loyaltyPoints > 0 && (
            <label style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              marginTop: 12, padding: '9px 12px', background: 'var(--warning-bg)',
              border: '1px solid var(--warning-border)', borderRadius: 8, cursor: 'pointer'
            }}>
              <div>
                <div style={{ color: 'var(--warning)', fontWeight: 700, fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Star size={13} /> Use {customer.loyaltyPoints} Loyalty Points
                </div>
                <div className="tabular" style={{ color: 'var(--text-secondary)', fontSize: '0.72rem' }}>Save ₹{Math.min(customer.loyaltyPoints, cartTotal)} on this bill</div>
              </div>
              <input type="checkbox" checked={useLoyaltyPoints} onChange={e => setUseLoyaltyPoints(e.target.checked)} style={{ width: 17, height: 17, accentColor: 'var(--warning)' }} />
            </label>
          )}
        </div>

        {/* Summary */}
        <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span className="tabular">₹{cartTotal.toFixed(0)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>Est. Prep Time</span><span className="tabular" style={{ color: 'var(--accent)', fontWeight: 600 }}>~{cart.length > 0 ? Math.max(...cart.map(c => c.preparationTime || 15), 15) : 0} mins</span></div>
          {appliedPromo && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, color: 'var(--success)' }}><span>Promo Discount</span><span className="tabular">-₹{appliedPromo.discount.toFixed(0)}</span></div>}
          {useLoyaltyPoints && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, color: 'var(--warning)' }}><span>Points Redeemed</span><span className="tabular">-₹{ptsDiscount.toFixed(0)}</span></div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>CGST ({taxRate / 2}%)</span><span className="tabular">₹{(cartTotal * taxRate / 200).toFixed(2)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><span style={{ color: 'var(--text-secondary)' }}>SGST ({taxRate / 2}%)</span><span className="tabular">₹{(cartTotal * taxRate / 200).toFixed(2)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem', borderTop: '1px solid var(--border-default)', paddingTop: 10, marginTop: 4 }}>
            <span>Total</span><span className="tabular" style={{ color: 'var(--accent)' }}>₹{finalTotal.toFixed(0)}</span>
          </div>
        </div>

        <button
          className="btn btn-primary btn-lg"
          style={{ width: '100%', marginTop: 16 }}
          onClick={handlePlaceOrder}
          disabled={placing}
        >
          {placing ? <span className="resto-loader-sm" /> : <>Place Order · ₹{finalTotal.toFixed(0)} <ArrowRight size={16} /></>}
        </button>
      </motion.div>
    </motion.div>
  );
}
