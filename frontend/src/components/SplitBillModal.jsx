import React, { useState } from 'react';
import { HiOutlineX, HiOutlinePlus, HiOutlineTrash } from 'react-icons/hi';
import Dropdown from './Dropdown';

export default function SplitBillModal({ order, onSave, onClose }) {
  const [splits, setSplits] = useState([
    { method: 'cash', amount: order.total, id: Date.now() }
  ]);

  const totalSplit = splits.reduce((sum, s) => sum + Number(s.amount || 0), 0);
  const remaining = order.total - totalSplit;

  const handleAddSplit = () => {
    if (remaining > 0) {
      setSplits([...splits, { method: 'upi', amount: remaining, id: Date.now() }]);
    } else {
      setSplits([...splits, { method: 'upi', amount: 0, id: Date.now() }]);
    }
  };

  const handleRemoveSplit = (id) => {
    if (splits.length === 1) return;
    setSplits(splits.filter(s => s.id !== id));
  };

  const handleChange = (id, field, value) => {
    setSplits(splits.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleSave = () => {
    if (Math.abs(remaining) > 0.01) {
      alert(`Split amount must exactly match total. Remaining: ₹${remaining.toFixed(2)}`);
      return;
    }
    onSave(splits);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 450 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Split Bill</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Order Total: ₹{order.total.toFixed(2)}</p>
          </div>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>

        <div style={{ padding: '16px 0' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {splits.map((s, index) => (
              <div key={s.id} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Dropdown 
                  style={{ flex: 1 }}
                  value={s.method}
                  onChange={(val) => handleChange(s.id, 'method', val)}
                  options={[
                    { label: 'Cash', value: 'cash' },
                    { label: 'UPI', value: 'upi' },
                    { label: 'Card', value: 'card' }
                  ]}
                />
                <div style={{ position: 'relative', flex: 1 }}>
                  <span style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-secondary)' }}>₹</span>
                  <input type="number" className="input" style={{ paddingLeft: 24 }} value={s.amount} onChange={(e) => handleChange(s.id, 'amount', Number(e.target.value))} min="0" />
                </div>
                <button className="btn-icon btn-ghost text-danger sm" onClick={() => handleRemoveSplit(s.id)} disabled={splits.length === 1}>
                  <HiOutlineTrash />
                </button>
              </div>
            ))}
          </div>
          
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 12, color: 'var(--accent)', width: '100%' }} onClick={handleAddSplit}>
            <HiOutlinePlus /> Add Payment Method
          </button>

          <div style={{ marginTop: 24, padding: 16, background: remaining === 0 ? 'var(--bg-tertiary)' : 'var(--warning-bg)', borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, color: remaining === 0 ? 'var(--text-primary)' : 'var(--warning)' }}>Remaining to pay:</span>
            <span style={{ fontWeight: 800, fontSize: '1.2rem', color: remaining === 0 ? 'var(--success)' : 'var(--warning)' }}>₹{remaining.toFixed(2)}</span>
          </div>
        </div>

        <button className="btn btn-primary" style={{ width: '100%', marginTop: 16 }} onClick={handleSave} disabled={Math.abs(remaining) > 0.01}>
          Complete Payment
        </button>
      </div>
    </div>
  );
}
