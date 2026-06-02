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
        <td style="padding: 3px 0; max-width: 110px; word-wrap: break-word;">${i.name}</td>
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
    <h2>${restaurant?.name || 'Restaurant'}</h2>
    <p>${restaurant?.address?.street || ''}</p>
    <p>${restaurant?.address?.city || ''}</p>
    <p>Contact Number : ${restaurant?.contact?.phone || ''}</p>
    ${restaurant?.gstNumber ? `<p>GSTIN : ${restaurant.gstNumber}</p>` : ''}
  </div>

  <hr />
  <div class="bold">
    Name: ${order.customerInfo?.name || order.customerId?.name || 'Walk-in'} (M: ${order.customerInfo?.phone || order.customerId?.phone || '0000000000'})
  </div>
  <hr />

  <div style="display: flex; justify-content: space-between;">
    <div>
      <div>Date: ${dateStr.split(',')[0]}</div>
      <div>${dateStr.split(',')[1]?.trim()}</div>
      <div>Cashier: ${order.createdBy?.name || 'Admin'}</div>
      <div class="bold">Token No.: ${tokenNo}</div>
    </div>
    <div style="text-align: right;">
      <div class="bold">${isDineIn ? 'Dine In' : 'Takeaway'}: ${order.tableId?.tableNumber || order.tableId || '1'}</div>
      <br/>
      <div>Bill No.: ${billNo}</div>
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
    <div class="grand-total flex-row">
      <span>Grand Total</span>
      <span>₹ ${grandTotal.toFixed(2)}</span>
    </div>
    
    ${order.paymentMethod === 'split' && order.splitPayments?.length > 0 ? `
      <div style="margin-top: 10px; border-top: 1px dashed #000; padding-top: 5px;">
        <div style="font-weight: bold; width: 100%; text-align: right; margin-bottom: 5px;">SPLIT PAYMENTS</div>
        ${order.splitPayments.map(sp => `
          <div>
            <span style="text-transform: uppercase;">${sp.method}</span>
            <span style="width: 50px;">₹ ${Number(sp.amount).toFixed(2)}</span>
          </div>
        `).join('')}
      </div>
    ` : order.paymentMethod ? `
      <div style="margin-top: 10px;">
        <span>Paid via ${order.paymentMethod.toUpperCase()}</span>
      </div>
    ` : ''}
  </div>

  <div class="footer">
    <p>Thanks</p>
  </div>
</body>
</html>
  `;
};
