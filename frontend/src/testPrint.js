import { generateBillHTML } from './utils/printUtils.js';

const dummyOrder = {
  orderNumber: 1016,
  orderType: 'dine-in',
  createdAt: new Date().toISOString(),
  items: [{ name: 'Test', price: '100', quantity: 2 }],
  taxAmount: 10,
  subtotal: 200,
  total: 210,
  tableId: { tableNumber: 6 },
  createdBy: { name: 'Admin' }
};

try {
  console.log('Testing...');
  const html = generateBillHTML(dummyOrder, { settings: { taxRate: 5 }});
  console.log('SUCCESS! HTML length:', html.length);
} catch (err) {
  console.error('ERROR CAUGHT:', err);
}
