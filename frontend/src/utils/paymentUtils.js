import toast from 'react-hot-toast';
import { api } from '../services/api';

const LEGACY_COLORS = ['#ff6b35', '#ea580c', '#c2410c'];

export const getBrandAccentColor = (restaurant) => {
  const color = restaurant?.settings?.themeColor;
  if (color && !LEGACY_COLORS.includes(color.toLowerCase())) {
    return color;
  }
  return '#0f5132';
};

/**
 * Single shared Razorpay Checkout launcher for Guest QR Menu, Live Orders, POS, and Tables.
 * Opens Razorpay with all enabled methods so the payer selects UPI, Card, NetBanking, or Wallet.
 */
export async function startRazorpayPayment({
  order,
  restaurant,
  prefill = {},
  onSuccess,
  onFailure,
  onDismiss,
}) {
  if (!order?._id) {
    toast.error('Order details missing for payment.');
    return false;
  }

  const payment = await api.createOnlinePayment(order._id);
  if (!payment.success) {
    toast.error(payment.message || 'Unable to start online payment.');
    if (onFailure) onFailure(payment.message);
    return false;
  }

  if (!window.Razorpay) {
    toast.error('Payment checkout unavailable. Please refresh the page.');
    if (onFailure) onFailure('Razorpay SDK unavailable');
    return false;
  }

  const checkout = new window.Razorpay({
    key: payment.data.keyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
    amount: payment.data.amount,
    currency: payment.data.currency,
    name: restaurant?.name || 'RestoOS',
    description: `Order #${order.orderNumber || order._id}`,
    order_id: payment.data.orderId,
    handler: async (response) => {
      const verified = await api.verifyOnlinePayment(order._id, response);
      if (verified.success) {
        if (onSuccess) onSuccess(verified.data);
      } else {
        const msg = verified.message || 'Payment verification failed.';
        toast.error(msg);
        if (onFailure) onFailure(msg);
      }
    },
    modal: {
      ondismiss: () => {
        if (onDismiss) onDismiss();
      },
    },
    prefill: {
      name: prefill.name || order.customerInfo?.name || order.customerId?.name || '',
      contact: prefill.contact || order.customerInfo?.phone || order.customerId?.phone || '',
      email: prefill.email || '',
    },
    theme: {
      color: getBrandAccentColor(restaurant),
    },
  });

  checkout.on('payment.failed', (resp) => {
    const msg = resp?.error?.description || 'Payment failed. Please try again.';
    toast.error(msg);
    if (onFailure) onFailure(msg);
  });

  checkout.open();
  return true;
}

