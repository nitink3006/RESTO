const express = require('express');
const crypto = require('crypto');
const Order = require('../models/Order');
const Notification = require('../models/Notification');

const router = express.Router();

/**
 * Razorpay Webhook Endpoint
 * Mounted with express.raw({ type: 'application/json' }) BEFORE express.json() & CSRF
 * to preserve the exact raw body required for HMAC-SHA256 signature verification.
 */
router.post('/razorpay', async (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return res.status(503).json({
      success: false,
      message: 'RAZORPAY_WEBHOOK_SECRET is not configured'
    });
  }

  const signature = req.headers['x-razorpay-signature'];
  if (!signature || !Buffer.isBuffer(req.body)) {
    return res.status(400).json({ success: false, message: 'Missing webhook signature or raw payload' });
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(req.body)
    .digest('hex');

  const isValid =
    signature.length === expectedSignature.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));

  if (!isValid) {
    return res.status(401).json({ success: false, message: 'Invalid webhook signature' });
  }

  let event;
  try {
    event = JSON.parse(req.body.toString('utf8'));
  } catch {
    return res.status(400).json({ success: false, message: 'Malformed webhook JSON payload' });
  }

  try {
    const eventType = event?.event;
    const paymentEntity = event?.payload?.payment?.entity;
    const providerOrderId = paymentEntity?.order_id || event?.payload?.order?.entity?.id;
    const paymentId = paymentEntity?.id;

    if (!providerOrderId) {
      return res.status(200).json({ success: true, ignored: true });
    }

    const order = await Order.findOne({ paymentProviderOrderId: providerOrderId });
    if (!order) {
      return res.status(200).json({ success: true, ignored: true });
    }

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (order.paymentStatus !== 'paid') {
        order.paymentStatus = 'paid';
        order.paymentMethod = 'online';
        if (paymentId) order.paymentProviderPaymentId = paymentId;
        await order.save();

        const orderLabel = order.orderNumber
          ? (String(order.orderNumber).startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`)
          : `#${order._id.toString().slice(-5)}`;

        await Notification.create({
          restaurantId: order.restaurantId,
          type: 'payment',
          message: `Online payment captured for Order ${orderLabel} (₹${Math.round(order.total || 0)})`,
          link: `/orders?id=${order._id}`,
          targetRoles: ['owner', 'manager']
        }).catch(() => {});

        if (req.io) {
          req.io.to(`restaurant_${order.restaurantId}`).emit('orderUpdate', {
            orderId: order._id,
            orderNumber: order.orderNumber,
            status: order.status,
            paymentStatus: 'paid',
            paymentMethod: 'online'
          });
        }
      }
    } else if (eventType === 'payment.failed') {
      if (order.paymentStatus !== 'paid') {
        const orderLabel = order.orderNumber
          ? (String(order.orderNumber).startsWith('ORD-') ? order.orderNumber : `#${order.orderNumber}`)
          : `#${order._id.toString().slice(-5)}`;

        await Notification.create({
          restaurantId: order.restaurantId,
          type: 'alert',
          message: `Online payment failed for Order ${orderLabel}`,
          link: `/orders?id=${order._id}`,
          targetRoles: ['owner', 'manager']
        }).catch(() => {});
      }
    }

    return res.status(200).json({ success: true, received: true });
  } catch (err) {
    console.error('Razorpay webhook error:', err.message);
    return res.status(500).json({ success: false, message: 'Webhook processing error' });
  }
});

module.exports = router;

