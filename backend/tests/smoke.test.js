const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const http = require('node:http');

const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema
} = require('../validations/auth.validation');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { createRestaurantSchema } = require('../validations/restaurant.validation');
const { createOrderSchema } = require('../validations/order.validation');
const webhookRoutes = require('../routes/webhooks');

test('auth validation schemas enforce expected rules', () => {
  assert.equal(registerSchema.body.safeParse({
    name: 'Test Owner',
    email: 'owner@test.com',
    phone: '9876543210',
    password: 'password123'
  }).success, true);

  assert.equal(registerSchema.body.safeParse({
    name: 'Test Owner',
    email: 'owner@test.com',
    phone: '+91 98765 43210',
    password: 'password123'
  }).success, false);

  assert.equal(loginSchema.body.safeParse({ email: 'bad-email', password: '' }).success, false);
  assert.equal(forgotPasswordSchema.body.safeParse({ email: 'owner@test.com' }).success, true);
  assert.equal(resetPasswordSchema.body.safeParse({ password: '123' }).success, false);
  assert.equal(resetPasswordSchema.body.safeParse({ password: 'newpassword' }).success, true);
  assert.equal(changePasswordSchema.body.safeParse({ currentPassword: 'old', newPassword: 'newpassword' }).success, true);
});

test('User model hides password and reset token fields from JSON output', () => {
  const user = new User({
    name: 'Demo Owner',
    email: 'hidden@test.com',
    phone: '9876543210',
    password: 'secretpassword',
    resetPasswordToken: 'hashed-token',
    resetPasswordExpire: new Date(Date.now() + 60000)
  });

  const json = user.toJSON();
  assert.equal('password' in json, false);
  assert.equal('resetPasswordToken' in json, false);
  assert.equal('resetPasswordExpire' in json, false);
});

test('Notification model accepts payment and alert types', () => {
  const notif = new Notification({
    restaurantId: '650000000000000000000001',
    type: 'payment',
    message: 'Payment captured',
    targetRoles: ['owner', 'manager']
  });
  assert.equal(notif.validateSync(), undefined);

  const alertNotif = new Notification({
    restaurantId: '650000000000000000000001',
    type: 'alert',
    message: 'Payment failed',
    targetRoles: ['owner']
  });
  assert.equal(alertNotif.validateSync(), undefined);
});

test('createRestaurantSchema accepts SetupRestaurant payload without slug', () => {
  const parsed = createRestaurantSchema.body.safeParse({
    name: 'Cafe Emerald',
    description: 'Specialty coffee & plates',
    cuisine: ['Cafe', 'Continental'],
    address: { street: 'MG Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400001' },
    contact: { phone: '9876543210' },
    subscription: { plan: 'pro' }
  });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.address.pincode, '400001');
  assert.equal(parsed.data.subscription.plan, 'pro');
});

test('createOrderSchema accepts POS split payments and zero redeemPoints', () => {
  const parsed = createOrderSchema.body.safeParse({
    restaurantId: '650000000000000000000001',
    orderType: 'dine-in',
    source: 'pos',
    paymentStatus: 'paid',
    paymentMethod: 'split',
    redeemPoints: 0,
    splitPayments: [
      { method: 'cash', amount: 300, isPaid: true },
      { method: 'upi', amount: 250, isPaid: true }
    ],
    items: [{ menuItemId: '650000000000000000000002', quantity: 2 }]
  });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.splitPayments.length, 2);
});

test('Razorpay webhook fails closed without secret and rejects bad signatures', async () => {
  const originalSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const app = express();
  app.use('/api/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);

  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/webhooks/razorpay`;

  try {
    // 1. Missing secret -> 503
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    let res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'payment.captured' })
    });
    assert.equal(res.status, 503);

    // 2. Missing signature -> 400
    process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret';
    res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'payment.captured' })
    });
    assert.equal(res.status, 400);

    // 3. Invalid signature -> 401
    res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': '0'.repeat(64)
      },
      body: JSON.stringify({ event: 'payment.captured' })
    });
    assert.equal(res.status, 401);

    // 4. Valid signature with ignored event (no order id) -> 200
    const body = JSON.stringify({ event: 'ping' });
    const sig = crypto.createHmac('sha256', 'test_webhook_secret').update(body).digest('hex');
    res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': sig
      },
      body
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ignored, true);
  } finally {
    if (originalSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = originalSecret;
    server.close();
  }
});

