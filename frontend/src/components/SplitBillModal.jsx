import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { HiOutlineX, HiOutlinePlus, HiOutlineTrash } from 'react-icons/hi';
import Dropdown from './Dropdown';

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export default function SplitBillModal({ order, onSave, onClose }) {
  const targetTotal = round2(order?.total);
  const nextIdRef = useRef(2);
  const [splits, setSplits] = useState(() => [
    { method: 'cash', amount: targetTotal, id: 1 }
  ]);

  const totalSplit = round2(splits.reduce((sum, s) => sum + (Number(s.amount) || 0), 0));
  const remaining = round2(targetTotal - totalSplit);
  const hasInvalidAmount = splits.some(s => Number(s.amount) <= 0 || Number.isNaN(Number(s.amount)));
  const isSettled = Math.abs(remaining) <= 0.01 && !hasInvalidAmount;

  const handleAddSplit = () => {
    const id = nextIdRef.current++;
    const defaultMethod = splits.some(s => s.method === 'upi') ? 'card' : 'upi';
    setSplits(prev => [...prev, { method: defaultMethod, amount: remaining > 0 ? remaining : 0, id }]);
  };

  const handleAutoBalanceLast = () => {
    if (splits.length === 0) return;
    const lastIdx = splits.length - 1;
    const othersSum = round2(splits.slice(0, lastIdx).reduce((sum, s) => sum + (Number(s.amount) || 0), 0));
    const fill = Math.max(0, round2(targetTotal - othersSum));
    setSplits(prev => prev.map((s, idx) => idx === lastIdx ? { ...s, amount: fill } : s));
  };

  const handleEvenSplit = () => {
    if (splits.length < 2) return;
    const base = Math.floor((targetTotal / splits.length) * 100) / 100;
    const lastAmount = round2(targetTotal - base * (splits.length - 1));
    setSplits(prev => prev.map((s, idx) => ({
      ...s,
      amount: idx === prev.length - 1 ? lastAmount : base
    })));
  };

  const handleRemoveSplit = (id) => {
    if (splits.length === 1) return;
    setSplits(prev => prev.filter(s => s.id !== id));
  };

  const handleChange = (id, field, value) => {
    setSplits(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const handleSave = () => {
    if (hasInvalidAmount) {
      toast.error('Each payment row must be greater than ₹0.');
      return;
    }
    if (Math.abs(remaining) > 0.01) {
      toast.error(`Split amount must match total. Remaining: ₹${remaining.toFixed(2)}`);
      return;
    }
    const payload = splits.map(({ method, amount }) => ({
      method,
      amount: round2(amount),
      isPaid: true
    }));
    onSave(payload);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Split Payment</h3>
            <p className="tabular" style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>
              Order Total: <strong style={{ color: 'var(--text-primary)' }}>₹{targetTotal.toFixed(2)}</strong>
            </p>
          </div>
          <button className="btn-icon sm" onClick={onClose} aria-label="Close"><HiOutlineX size={18} /></button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {splits.map((s) => (
            <div key={s.id} className="split-row">
              <Dropdown
                style={{ flex: 1, minWidth: 110 }}
                value={s.method}
                onChange={(val) => handleChange(s.id, 'method', val)}
                options={[
                  { label: 'Cash', value: 'cash' },
                  { label: 'UPI', value: 'upi' },
                  { label: 'Card', value: 'card' }
                ]}
              />
              <div style={{ position: 'relative', flex: 1, minWidth: 100 }}>
                <span style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '0.86rem', fontWeight: 600 }}>₹</span>
                <input
                  type="number"
                  step="0.01"
                  className="input tabular"
                  style={{ paddingLeft: 26 }}
                  value={s.amount}
                  onChange={(e) => handleChange(s.id, 'amount', e.target.value)}
                  min="0"
                />
              </div>
              <button
                type="button"
                className="btn-icon sm text-danger"
                onClick={() => handleRemoveSplit(s.id)}
                disabled={splits.length === 1}
                style={{ opacity: splits.length === 1 ? 0.35 : 1 }}
                aria-label="Remove payment method"
              >
                <HiOutlineTrash size={16} />
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-sm" style={{ flex: '1 1 110px' }} onClick={handleAddSplit}>
            <HiOutlinePlus size={15} /> Add Method
          </button>
          {splits.length >= 2 && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleEvenSplit}>
                Split Equally
              </button>
              {Math.abs(remaining) > 0.01 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAutoBalanceLast}>
                  Auto-Balance
                </button>
              )}
            </>
          )}
        </div>

        <div style={{
          marginTop: 18, padding: '14px 16px',
          background: isSettled ? 'var(--success-bg)' : 'var(--warning-bg)',
          border: `1px solid ${isSettled ? 'var(--success-border)' : 'var(--warning-border)'}`,
          borderRadius: 'var(--radius-md)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8
        }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: isSettled ? 'var(--success)' : 'var(--warning)' }}>
            {hasInvalidAmount
              ? 'Enter amounts above ₹0'
              : (isSettled ? 'Balanced & ready to settle' : 'Remaining to allocate')}
          </span>
          <span className="tabular" style={{ fontWeight: 800, fontSize: '1.15rem', color: isSettled ? 'var(--success)' : 'var(--warning)' }}>
            ₹{remaining.toFixed(2)}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" style={{ flex: '1 1 100px' }} onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" style={{ flex: '2 1 160px' }} onClick={handleSave} disabled={!isSettled}>
            Complete Payment
          </button>
        </div>
      </div>
    </div>
  );
}
