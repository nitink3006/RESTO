const esc = (val) => String(val ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

export const generateBillHTML = (order, restaurant) => {
  const isDineIn = order.orderType === 'dine-in' || !!order.tableId;
  const tokenNo = order.orderNumber || order._id?.slice(-5) || '000';
  const billNo = order.orderNumber || order._id?.slice(-5) || '000';
  
  const items = order.items?.map(i => {
    const price = Number(i.price) || 0;
    const qty = Number(i.quantity) || 1;
    const totalAmount = (price * qty).toFixed(2);
    return `
      <tr>
        <td style="padding: 3px 0; max-width: 110px; word-wrap: break-word;">${esc(i.name)}</td>
        <td style="padding: 3px 0; text-align: right;">${qty}</td>
        <td style="padding: 3px 0; text-align: right;">${price.toFixed(2)}</td>
        <td style="padding: 3px 0; text-align: right;">${totalAmount}</td>
      </tr>
    `;
  }).join('') || '';

  // Tax breakdown (assuming 5% total tax = 2.5% CGST + 2.5% SGST)
  const taxRate = Number(restaurant?.settings?.taxRate) || 5;
  const halfTaxRate = (taxRate / 2).toFixed(1);
  const taxAmount = Number(order.taxAmount) || 0;
  const halfTaxAmount = (taxAmount / 2).toFixed(2);
  const subTotal = Number(order.subtotal) || 0;
  const serviceCharge = Number(order.serviceCharge) || 0;
  const grandTotal = Number(order.total) || 0;

  const dateStr = new Date(order.createdAt || Date.now()).toLocaleString('en-IN', {
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  });

  return `
<!DOCTYPE html>
<html>
<head>
  <title>Receipt - ${order.orderNumber}</title>
  <style>
    @media print {
      @page { margin: 0; size: 80mm auto; }
      body { margin: 0; padding: 5mm; }
    }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 12px;
      line-height: 1.4;
      color: #000;
      background: #fff;
      max-width: 80mm;
      margin: 20px auto;
      padding: 15px;
    }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .bold { font-weight: bold; }
    .header h2 { margin: 0 0 5px 0; font-size: 16px; font-weight: bold; }
    .header p { margin: 0; font-size: 11px; }
    hr { border: none; border-top: 1px solid #000; margin: 5px 0; }
    table { width: 100%; border-collapse: collapse; margin: 5px 0; }
    th { text-align: left; font-weight: normal; padding: 3px 0; }
    th.right { text-align: right; }
    td { vertical-align: top; }
    .flex-row { display: flex; justify-content: space-between; }
    .totals { margin-top: 5px; text-align: right; }
    .totals div { display: flex; justify-content: flex-end; gap: 15px; padding: 2px 0; }
    .grand-total { font-weight: bold; font-size: 14px; border-top: 1px solid #000; border-bottom: 1px solid #000; padding: 5px 0; margin-top: 5px; }
    .footer { text-align: center; margin-top: 15px; font-size: 11px; }
  </style>
</head>
<body onload="window.print()">
  <div class="header text-center">
    <h2>${esc(restaurant?.name || 'Restaurant')}</h2>
    <p>${esc(restaurant?.address?.street || '')}</p>
    <p>${esc(restaurant?.address?.city || '')}</p>
    <p>Contact Number : ${esc(restaurant?.contact?.phone || '')}</p>
    ${restaurant?.gstNumber ? `<p>GSTIN : ${esc(restaurant.gstNumber)}</p>` : ''}
  </div>

  <hr />
  <div class="bold">
    Name: ${esc(order.customerInfo?.name || order.customerId?.name || 'Walk-in')} (M: ${esc(order.customerInfo?.phone || order.customerId?.phone || '0000000000')})
  </div>
  <hr />

  <div style="display: flex; justify-content: space-between;">
    <div>
      <div>Date: ${dateStr.split(',')[0]}</div>
      <div>${dateStr.split(',')[1]?.trim()}</div>
      <div>Cashier: ${esc(order.createdBy?.name || 'Admin')}</div>
      <div class="bold">Token No.: ${esc(tokenNo)}</div>
    </div>
    <div style="text-align: right;">
      <div class="bold">${isDineIn ? 'Dine In' : 'Takeaway'}: ${esc(order.tableId?.tableNumber || order.tableId || '1')}</div>
      <br/>
      <div>Bill No.: ${esc(billNo)}</div>
    </div>
  </div>

  <hr />
  <table>
    <thead>
      <tr style="border-bottom: 1px solid #000;">
        <th>Item</th>
        <th class="right" style="width: 30px;">Qty.</th>
        <th class="right" style="width: 40px;">Price</th>
        <th class="right" style="width: 50px;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${items}
    </tbody>
  </table>
  <hr />

  <div class="totals">
    <div>
      <span>Total Qty: ${order.items?.reduce((s, i) => s + (Number(i.quantity) || 1), 0)}</span>
      <span style="margin-left: 20px;">Sub Total</span>
      <span style="width: 50px;">${subTotal.toFixed(2)}</span>
    </div>
    <div>
      <span>CGST@${halfTaxRate}%</span>
      <span>${halfTaxRate}%</span>
      <span style="width: 50px;">${halfTaxAmount}</span>
    </div>
    <div>
      <span>SGST@${halfTaxRate}%</span>
      <span>${halfTaxRate}%</span>
      <span style="width: 50px;">${halfTaxAmount}</span>
    </div>
    ${serviceCharge > 0 ? `
      <div>
        <span>Service Charge</span>
        <span style="width: 50px;">${serviceCharge.toFixed(2)}</span>
      </div>
    ` : ''}
    ${Number(order.discount || 0) > 0 ? `
      <div>
        <span>Discount</span>
        <span style="width: 50px;">-₹${Number(order.discount).toFixed(2)}</span>
      </div>
    ` : ''}
    <div class="grand-total flex-row">
      <span>Grand Total</span>
      <span>₹ ${grandTotal.toFixed(2)}</span>
    </div>
    
    ${order.paymentMethod === 'split' && order.splitPayments?.length > 0 ? `
      <div style="margin-top: 10px; border-top: 1px dashed #000; padding-top: 5px;">
        <div style="font-weight: bold; width: 100%; text-align: right; margin-bottom: 5px;">SPLIT PAYMENTS (${order.paymentStatus === 'paid' ? 'PAID' : 'PENDING'})</div>
        ${order.splitPayments.map(sp => `
          <div>
            <span style="text-transform: uppercase;">${esc(sp.method)}</span>
            <span style="width: 50px;">₹ ${Number(sp.amount).toFixed(2)}</span>
          </div>
        `).join('')}
      </div>
    ` : order.paymentStatus === 'paid' ? `
      <div style="margin-top: 10px;">
        <span>PAID via ${esc((order.paymentMethod || 'CASH').toUpperCase())}</span>
      </div>
      ${order.paymentProviderPaymentId ? `<div style="font-size: 10px;">Txn ID: ${esc(order.paymentProviderPaymentId)}</div>` : ''}
    ` : `
      <div style="margin-top: 10px;">
        <span>PAYMENT PENDING${order.paymentMethod ? ` (${esc(order.paymentMethod.toUpperCase())} requested)` : ''}</span>
      </div>
    `}
  </div>

  <div class="footer">
    <p>Thanks</p>
  </div>
</body>
</html>
  `;
};

export const generateZReportHTML = (orders = [], restaurant = {}, periodLabel = 'Today') => {
  const completedOrders = orders.filter(o => o.status === 'completed');
  const cancelledOrders = orders.filter(o => o.status === 'cancelled');
  const paidOrders = orders.filter(o => o.paymentStatus === 'paid' && o.status !== 'cancelled');

  const grossSales = completedOrders.reduce((s, o) => s + Number(o.subtotal || 0), 0);
  const taxCollected = completedOrders.reduce((s, o) => s + Number(o.taxAmount || 0), 0);
  const serviceCharge = completedOrders.reduce((s, o) => s + Number(o.serviceCharge || 0), 0);
  const discounts = completedOrders.reduce((s, o) => s + Number(o.discount || 0), 0);
  const netRevenue = completedOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const avgOrder = completedOrders.length ? netRevenue / completedOrders.length : 0;

  const tenders = { cash: 0, upi: 0, card: 0, online: 0, other: 0 };
  paidOrders.forEach(o => {
    if (o.paymentMethod === 'split' && Array.isArray(o.splitPayments) && o.splitPayments.length > 0) {
      o.splitPayments.forEach(sp => {
        const key = ['cash', 'upi', 'card', 'online'].includes(sp.method) ? sp.method : 'other';
        tenders[key] += Number(sp.amount || 0);
      });
    } else {
      const key = ['cash', 'upi', 'card', 'online'].includes(o.paymentMethod) ? o.paymentMethod : 'other';
      tenders[key] += Number(o.total || 0);
    }
  });

  const channels = { 'dine-in': 0, takeaway: 0, delivery: 0 };
  completedOrders.forEach(o => {
    const ch = channels[o.orderType] !== undefined ? o.orderType : 'dine-in';
    channels[ch] += 1;
  });

  const printedAt = new Date().toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });

  const money = (n) => `₹${Number(n || 0).toFixed(2)}`;

  return `<!DOCTYPE html>
<html>
<head>
  <title>Z-Report - ${restaurant?.name || 'RestoOS'} (${periodLabel})</title>
  <style>
    @media print {
      @page { margin: 6mm; size: 80mm auto; }
      body { margin: 0; padding: 2mm; }
    }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 12px;
      line-height: 1.45;
      color: #000;
      background: #fff;
      max-width: 82mm;
      margin: 20px auto;
      padding: 14px;
    }
    .center { text-align: center; }
    .row { display: flex; justify-content: space-between; padding: 2px 0; }
    .bold { font-weight: bold; }
    hr { border: none; border-top: 1px dashed #000; margin: 8px 0; }
    hr.solid { border-top: 1px solid #000; }
    h2 { margin: 0 0 2px; font-size: 16px; }
    .section { font-weight: bold; text-transform: uppercase; font-size: 11px; margin: 6px 0 3px; letter-spacing: 0.05em; }
    .sig { margin-top: 26px; display: flex; justify-content: space-between; font-size: 11px; }
    .sig span { border-top: 1px solid #000; padding-top: 4px; width: 44%; text-align: center; }
  </style>
</head>
<body onload="window.print()">
  <div class="center">
    <h2>${esc(restaurant?.name || 'Restaurant')}</h2>
    ${restaurant?.gstNumber ? `<div>GSTIN: ${esc(restaurant.gstNumber)}</div>` : ''}
    <div class="bold" style="margin-top:6px;font-size:13px;">DAY-END Z-REPORT</div>
    <div>Period: ${esc(periodLabel)}</div>
    <div style="font-size:10px;">Printed: ${esc(printedAt)}</div>
  </div>
  <hr class="solid" />
  <div class="section">Order Summary</div>
  <div class="row"><span>Total Orders</span><span>${orders.length}</span></div>
  <div class="row"><span>Completed</span><span>${completedOrders.length}</span></div>
  <div class="row"><span>Cancelled</span><span>${cancelledOrders.length}</span></div>
  <div class="row"><span>Avg. Order Value</span><span>${money(avgOrder)}</span></div>
  <hr />
  <div class="section">Revenue Breakdown</div>
  <div class="row"><span>Gross Subtotal</span><span>${money(grossSales)}</span></div>
  <div class="row"><span>Discounts</span><span>-${money(discounts)}</span></div>
  <div class="row"><span>CGST</span><span>${money(taxCollected / 2)}</span></div>
  <div class="row"><span>SGST</span><span>${money(taxCollected / 2)}</span></div>
  <div class="row"><span>Service Charge</span><span>${money(serviceCharge)}</span></div>
  <hr class="solid" />
  <div class="row bold" style="font-size:14px;"><span>NET SALES</span><span>${money(netRevenue)}</span></div>
  <hr class="solid" />
  <div class="section">Payment Reconciliation</div>
  <div class="row"><span>Cash</span><span>${money(tenders.cash)}</span></div>
  <div class="row"><span>UPI</span><span>${money(tenders.upi)}</span></div>
  <div class="row"><span>Card</span><span>${money(tenders.card)}</span></div>
  <div class="row"><span>Online</span><span>${money(tenders.online)}</span></div>
  ${tenders.other > 0 ? `<div class="row"><span>Other</span><span>${money(tenders.other)}</span></div>` : ''}
  <hr />
  <div class="section">Channels (Completed)</div>
  <div class="row"><span>Dine-in</span><span>${channels['dine-in']}</span></div>
  <div class="row"><span>Takeaway</span><span>${channels.takeaway}</span></div>
  <div class="row"><span>Delivery</span><span>${channels.delivery}</span></div>
  <div class="sig">
    <span>Cashier</span>
    <span>Manager</span>
  </div>
  <div class="center" style="margin-top:16px;font-size:10px;">Generated by RestoOS</div>
</body>
</html>`;
};
