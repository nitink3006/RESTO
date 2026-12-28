import { useState } from 'react';
import toast from 'react-hot-toast';
import { Banknote, Lock, Split } from 'lucide-react';
import { api } from '../services/api';
import { startRazorpayPayment } from '../utils/paymentUtils';
import SplitBillModal from './SplitBillModal';

/**
 * Single centralized payment module for the entire RestoOS app.
 * All digital payments (UPI, Card, NetBanking, Wallet) go strictly through Razorpay.
 * Cash (and Split for staff) remain for physical counter settlement.
 */
export default function PaymentActions({
  order,
  restaurant,
  mode = 'staff', // 'staff' | 'guest'
  prefill = {},
  onComplete,
  disabled = false,
}) {
  const [payingOnline, setPayingOnline] = useState(false);
  const [busyMethod, setBusyMethod] = useState(null);
  const [showSplit, setShowSplit] = useState(false);

  if (!order || order.paymentStatus === 'paid' || disabled) return null;

  const isGuest = mode === 'guest';
  const totalLabel = Number(order.total || 0).toFixed(2);

  const handleRazorpay = async () => {
    if (payingOnline) return;
    setPayingOnline(true);
    await startRazorpayPayment({
      order,
      restaurant,
      prefill,
      onSuccess: (updated) => {
        toast.success(isGuest ? 'Payment successful!' : 'Payment verified & completed!');
        if (onComplete) onComplete(updated, 'online');
      },
    });
    setPayingOnline(false);
  };

  const handleCash = async () => {
    if (busyMethod) return;
    setBusyMethod('cash');
    try {
      if (isGuest) {
        const res = await api.requestPaymentMethod(order._id, 'cash');
        if (res.success) {
          toast.success('Cash payment requested! Staff will collect at your table.');
          if (onComplete) onComplete(res.data, 'cash');
        }
      } else {
        const res = await api.updatePayment(order._id, {
          paymentStatus: 'paid',
          paymentMethod: 'cash',
        });
        if (res.success) {
          toast.success('Payment recorded via CASH!');
          if (onComplete) onComplete(res.data, 'cash');
        }
      }
    } finally {
      setBusyMethod(null);
    }
  };

  const handleSplitSave = async (splits) => {
    setBusyMethod('split');
    try {
      const res = await api.updatePayment(order._id, {
        paymentStatus: 'paid',
        paymentMethod: 'split',
        splitPayments: splits,
      });
      if (res.success) {
        setShowSplit(false);
        toast.success('Split payment recorded!');
        if (onComplete) onComplete(res.data, 'split');
      }
    } finally {
      setBusyMethod(null);
    }
  };

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={payingOnline || Boolean(busyMethod)}
          style={{ width: '100%', height: isGuest ? 46 : 40, fontSize: isGuest ? '0.92rem' : '0.84rem' }}
          onClick={handleRazorpay}
        >
          {payingOnline ? (
            <span className="resto-loader-sm" />
          ) : (
            <>
              <Lock size={isGuest ? 16 : 14} />
              Pay ₹{totalLabel}
            </>
          )}
        </button>

        {isGuest ? (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={Boolean(busyMethod)}
            style={{ width: '100%', height: 38, borderColor: order.paymentMethod === 'cash' ? 'var(--accent)' : undefined }}
            onClick={handleCash}
          >
            <Banknote size={15} /> Pay Cash at Table
          </button>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="btn btn-success btn-sm"
              disabled={Boolean(busyMethod)}
              onClick={handleCash}
            >
              <Banknote size={14} /> Mark Cash Paid
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={Boolean(busyMethod)}
              onClick={() => setShowSplit(true)}
            >
              <Split size={14} /> Split Bill
            </button>
          </div>
        )}
      </div>

      {showSplit && (
        <SplitBillModal
          order={order}
          onSave={handleSplitSave}
          onClose={() => setShowSplit(false)}
        />
      )}
    </>
  );
}
