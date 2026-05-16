import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';
import { HiOutlinePlus, HiOutlineTrash, HiOutlinePrinter, HiOutlineSave } from 'react-icons/hi';

export default function ManualInvoice() {
  const { restaurant } = useAuth();
  const [menu, setMenu] = useState([]);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [items, setItems] = useState([]);
  const [customer, setCustomer] = useState({ name: '', phone: '' });
  const [loading, setLoading] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [activeCategory, setActiveCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [orderType, setOrderType] = useState('takeaway');

  const { socket } = useSocket();

  useEffect(() => {
    if (restaurant?._id) {
      loadMenu();
    }
  }, [restaurant]);

  useEffect(() => {
    if (socket && restaurant?._id) {
      const handleTableUpdate = () => {
        api.getTables(restaurant._id).then(res => {
          if (res.success) setTables(res.data.filter(t => t.status === 'available'));
        });
      };
      socket.on('tableUpdate', handleTableUpdate);
      return () => {
        socket.off('tableUpdate', handleTableUpdate);
      };
    }
  }, [socket, restaurant]);

  const loadMenu = async () => {
    const [mRes, tRes] = await Promise.all([
      api.getFullMenu(restaurant._id),
      api.getTables(restaurant._id)
    ]);
    if (mRes.success) {
      setMenu(mRes.data);
      if (mRes.data.length > 0) setActiveCategory(mRes.data[0]._id);
    }
    if (tRes.success) {
      // Filter only available tables
      setTables(tRes.data.filter(t => t.status === 'available'));
    }
  };

  const filteredMenu = menu.map(cat => ({
    ...cat,
    items: cat.items.filter(i => 
      (vegOnly ? i.isVeg : true) && 
      (i.name.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  })).filter(cat => cat.items.length > 0);

  const addItem = (menuItem) => {
    const ex = items.find(i => i.menuItemId === menuItem._id);
    if (ex) setItems(items.map(i => i.menuItemId === menuItem._id ? { ...i, quantity: i.quantity + 1 } : i));
    else setItems([...items, { menuItemId: menuItem._id, name: menuItem.name, price: menuItem.discountPrice > 0 ? menuItem.discountPrice : menuItem.price, quantity: 1, isVeg: menuItem.isVeg }]);
    toast.success(`${menuItem.name} added!`, { duration: 1000 });
  };
  
  const updateQty = (id, q) => setItems(items.map(i => i.menuItemId === id ? { ...i, quantity: Math.max(1, i.quantity + q) } : i));
  const removeItem = (id) => setItems(items.filter(i => i.menuItemId !== id));

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const taxRate = restaurant?.settings?.taxRate || 5;
  const taxAmount = subtotal * (taxRate / 100);
  const total = subtotal + taxAmount;

  const handleGenerate = async () => {
    if (items.length === 0) return toast.error('Add at least one item');
    setLoading(true);
    const orderData = {
      restaurantId: restaurant._id,
      tableId: selectedTable || null,
      items: items.map(i => ({ ...i, status: 'served' })),
      orderType,
      source: 'pos',
      customerInfo: customer,
      status: 'completed',
      paymentStatus: 'paid',
      paymentMethod: 'cash',
      subtotal,
      taxAmount,
      total
    };
    const res = await api.createOrder(orderData);
    setLoading(false);
    if (res.success) {
      toast.success('Invoice Generated!');
      const billWindow = window.open('', '_blank', 'width=500,height=700');
      billWindow.document.write(generateBillHTML(res.data, restaurant));
      setItems([]);
      setCustomer({ name: '', phone: '' });
    } else {
      toast.error(res.message || 'Failed to generate invoice');
    }
  };

  return (
    <div className="animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="flex-between">
        <div>
          <h1 className="page-title" style={{ fontSize: '1.25rem', marginBottom: 2 }}>Direct Billing</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Quick invoice generation</p>
        </div>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: '1fr 310px', alignItems: 'start', gap: 16 }}>
        {/* Left: Compact Menu Selection */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Search & Filter */}
          <div className="glass-card" style={{ padding: '10px 14px', display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <input className="input" placeholder="Search..." style={{ paddingLeft: 32, paddingRight: 8, height: 34, fontSize: '0.85rem', width: '100%' }} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
              <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.9rem', opacity: 0.5 }}>🔍</span>
            </div>
            <button className={`btn ${vegOnly ? 'btn-success' : 'btn-ghost'} btn-sm`} onClick={() => setVegOnly(!vegOnly)} style={{ borderRadius: 8, height: 34, padding: '0 10px', fontSize: '0.75rem' }}>
              {vegOnly ? '🟢 Veg' : '🥬 All'}
            </button>
          </div>

          {/* Categories */}
          <div className="flex gap-1" style={{ overflowX: 'auto', paddingBottom: 2, scrollbarWidth: 'none' }}>
            {menu.map(cat => (
              <button key={cat._id} className={`btn ${activeCategory === cat._id ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => setActiveCategory(cat._id)} style={{ whiteSpace: 'nowrap', fontSize: '0.75rem', padding: '4px 10px', height: 30 }}>{cat.name}</button>
            ))}
          </div>

          {/* Compact Grid */}
          <div style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 12, paddingRight: 4 }}>
            {filteredMenu.filter(c => !activeCategory || c._id === activeCategory).map(cat => (
              cat.items.map(item => (
                <div key={item._id} className="glass-card menu-item-card" onClick={() => addItem(item)}
                  style={{ overflow: 'hidden', border: '1px solid var(--glass-border)', cursor: 'pointer', borderRadius: 10 }}>
                  <div style={{ height: 85, position: 'relative' }}>
                    <img src={item.image ? (item.image.startsWith('http') ? item.image : `${import.meta.env.VITE_BACKEND_URL}${item.image}`) : 'https://placehold.co/400x300?text=Food'} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div style={{ position: 'absolute', top: 4, right: 4 }}><div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ background: '#fff', padding: 1, borderRadius: 3, width: 10, height: 10 }} /></div>
                  </div>
                  <div style={{ padding: '8px 10px' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                    <div className="flex-between">
                      <span style={{ fontWeight: 700, color: 'var(--accent)', fontSize: '0.85rem' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                      <button className="btn btn-primary btn-icon sm" style={{ width: 24, height: 24, borderRadius: 6 }} onClick={(e) => { e.stopPropagation(); addItem(item); }}><HiOutlinePlus style={{ fontSize: '0.8rem' }} /></button>
                    </div>
                  </div>
                </div>
              ))
            ))}
          </div>
        </div>

        {/* Right: Compact Summary Sidebar */}
        <div className="glass-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', height: 'calc(100vh - 140px)', position: 'sticky', top: 10, gap: 14 }}>
          <div>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 800, marginBottom: 12 }}>Summary</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="input-group"><label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Name</label><input className="input" placeholder="Guest Name" style={{ height: 32, fontSize: '0.8rem' }} value={customer.name} onChange={e => setCustomer({ ...customer, name: e.target.value })} /></div>
              <div className="input-group"><label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Phone</label><input className="input" placeholder="Phone" style={{ height: 32, fontSize: '0.8rem' }} value={customer.phone} onChange={e => setCustomer({ ...customer, phone: e.target.value })} /></div>
              <div className="input-group">
                <label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Table Selection</label>
                <button 
                  className="input" 
                  style={{ height: 36, fontSize: '0.8rem', padding: '0 12px', textAlign: 'left', cursor: 'pointer', background: 'var(--bg-tertiary)', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', borderRadius: 8 }}
                  onClick={() => setShowTableModal(true)}
                >
                  <span>{selectedTable ? `Table ${tables.find(t => t._id === selectedTable)?.tableNumber}` : 'No Table (Takeaway)'}</span>
                  <span style={{ opacity: 0.5 }}>🪑</span>
                </button>
              </div>
              <div className="input-group">
                <label style={{ fontSize: '0.65rem', marginBottom: 2 }}>Type</label>
                <select className="input" style={{ height: 32, fontSize: '0.8rem', padding: '0 8px' }} value={orderType} onChange={e => setOrderType(e.target.value)}>
                  <option value="takeaway">Takeaway</option>
                  <option value="dine-in">Dine-in</option>
                  <option value="delivery">Delivery</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
            <div className="flex-between" style={{ marginBottom: 8 }}><h4 style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Items ({items.length})</h4>{items.length > 0 && <button onClick={() => setItems([])} style={{ background: 'none', border: 'none', color: 'var(--danger)', fontSize: '0.7rem', cursor: 'pointer' }}>Clear</button>}</div>
            {items.map(i => (
              <div key={i.menuItemId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid var(--glass-border)' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{i.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>₹{i.price} × {i.quantity}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', background: 'var(--bg-tertiary)', borderRadius: 4 }}>
                    <button className="btn-icon sm" style={{ width: 20, height: 20 }} onClick={() => updateQty(i.menuItemId, -1)}>−</button>
                    <span style={{ padding: '0 4px', fontSize: '0.75rem', fontWeight: 700 }}>{i.quantity}</span>
                    <button className="btn-icon sm" style={{ width: 20, height: 20 }} onClick={() => updateQty(i.menuItemId, 1)}>+</button>
                  </div>
                  <button className="btn-icon btn-ghost sm text-danger" style={{ width: 24, height: 24 }} onClick={() => removeItem(i.menuItemId)}><HiOutlineTrash style={{ fontSize: '0.8rem' }} /></button>
                </div>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: 10 }}>
            <div className="flex-between" style={{ marginBottom: 2, fontSize: '0.8rem' }}><span>Subtotal</span><span>₹{subtotal.toFixed(0)}</span></div>
            <div className="flex-between" style={{ marginBottom: 6, fontSize: '0.8rem' }}><span>Tax ({taxRate}%)</span><span>₹{taxAmount.toFixed(0)}</span></div>
            <div className="flex-between" style={{ fontWeight: 800, fontSize: '1rem', marginBottom: 12 }}><span>Total</span><span style={{ color: 'var(--accent)' }}>₹{total.toFixed(0)}</span></div>
            <button className="btn btn-primary" style={{ width: '100%', padding: '10px 0', fontSize: '0.85rem', borderRadius: 10 }} onClick={handleGenerate} disabled={loading || items.length === 0}>
              {loading ? 'Wait...' : <><HiOutlinePrinter style={{ fontSize: '0.9rem' }} /> Generate & Print</>}
            </button>
          </div>
        </div>
      </div>
      {/* Table Selection Modal */}
      {showTableModal && (
        <div className="modal-overlay" onClick={() => setShowTableModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h3 className="modal-title">Select Table</h3>
              <button className="btn-icon btn-ghost sm" onClick={() => setShowTableModal(false)}>✕</button>
            </div>
            <div style={{ padding: '0 0 20px' }}>
              <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                <button className={`btn btn-sm ${!selectedTable ? 'btn-primary' : 'btn-ghost'}`} style={{ flex: 1 }} onClick={() => { setSelectedTable(''); setShowTableModal(false); }}>Takeaway / No Table</button>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 10 }}>
                {tables.map(t => {
                  const isAvailable = t.status === 'available';
                  return (
                    <button 
                      key={t._id} 
                      disabled={!isAvailable}
                      className="table-card-mini"
                      style={{ 
                        padding: '12px 8px', borderRadius: 10, border: '1px solid var(--glass-border)', background: selectedTable === t._id ? 'var(--accent-gradient)' : (isAvailable ? 'var(--bg-tertiary)' : 'rgba(0,0,0,0.05)'),
                        opacity: isAvailable || selectedTable === t._id ? 1 : 0.4, cursor: isAvailable ? 'pointer' : 'not-allowed', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, transition: 'all 0.2s'
                      }}
                      onClick={() => { setSelectedTable(t._id); setShowTableModal(false); }}
                    >
                      <span style={{ fontSize: '1.1rem', fontWeight: 800, color: selectedTable === t._id ? '#fff' : 'var(--text-main)' }}>{t.tableNumber}</span>
                      <span style={{ fontSize: '0.6rem', opacity: 0.7, color: selectedTable === t._id ? '#fff' : 'inherit' }}>{t.capacity} seats</span>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: t.status === 'available' ? '#00e676' : (t.status === 'maintenance' ? '#ff1744' : '#ff6b35') }} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function generateBillHTML(order, restaurant) {
  const items = order.items?.map(i => `
    <tr style="border-bottom:1px solid #eee">
      <td style="padding:10px 0;font-weight:500">${i.isVeg ? '🟢' : '🔴'} ${i.name}</td>
      <td style="text-align:center;padding:10px 0">${i.quantity}</td>
      <td style="text-align:right;padding:10px 0">₹${(i.price * i.quantity).toFixed(0)}</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html><html><head><title>Invoice - ${order.orderNumber}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;800&display=swap');
      body{font-family:'Inter',sans-serif;max-width:500px;margin:20px auto;padding:40px;color:#1a1a2e;background:#fff;border:1px solid #eee;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,0.05)}
      h1{font-size:24px;font-weight:800;margin:0;color:#ff6b35}
      .header{display:flex;justify-content:space-between;border-bottom:2px solid #ff6b35;padding-bottom:20px;margin-bottom:30px}
      .section{display:flex;justify-content:space-between;margin-bottom:30px;font-size:13px}
      .section div{flex:1}
      table{width:100%;border-collapse:collapse;margin:20px 0}
      th{text-align:left;font-size:11px;color:#888;text-transform:uppercase;border-bottom:2px solid #eee;padding-bottom:10px}
      .total-row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px}
      .grand-total{display:flex;justify-content:space-between;margin-top:15px;padding-top:15px;border-top:2px solid #ff6b35;font-size:20px;font-weight:800}
      .footer{margin-top:50px;text-align:center;font-size:11px;color:#888;border-top:1px dashed #eee;padding-top:20px}
      @media print{body{box-shadow:none;border:none;max-width:100%;margin:0;padding:20px} button{display:none}}
    </style></head>
    <body>
    <div class="header">
      <div><h1>TAX INVOICE</h1><p style="margin:5px 0;font-size:12px;color:#888">Generated via RestoOS</p></div>
      <div style="text-align:right">
        <h2 style="margin:0;font-size:16px">${restaurant?.name || 'Restaurant'}</h2>
        <p style="margin:2px 0;font-size:12px;color:#666">${restaurant?.address?.city || ''}</p>
      </div>
    </div>
    
    <div class="section">
      <div>
        <p style="color:#888;margin-bottom:5px">FROM</p>
        <p style="font-weight:700;margin:0">${restaurant?.name}</p>
        <p style="margin:2px 0">${restaurant?.address?.street}</p>
        <p style="margin:2px 0">Phone: ${restaurant?.contact?.phone}</p>
        ${restaurant?.gstNumber ? `<p style="margin:2px 0;color:#ff6b35;font-weight:700">GSTIN: ${restaurant.gstNumber}</p>` : ''}
      </div>
      <div style="text-align:right">
        <p style="color:#888;margin-bottom:5px">TO</p>
        <p style="font-weight:700;margin:0">${order.customerInfo?.name || order.customerId?.name || 'Walk-in'}</p>
        <p style="margin:2px 0">${order.customerInfo?.phone || order.customerId?.phone || ''}</p>
        <p style="margin:10px 0 0;font-weight:700;color:#888">INVOICE: ${order.orderNumber}</p>
        <p style="margin:2px 0;font-size:12px">${new Date(order.createdAt).toLocaleString('en-IN')}</p>
      </div>
    </div>

    <table>
      <thead><tr><th>Item Description</th><th style="text-align:center">Qty</th><th style="text-align:right">Amount</th></tr></thead>
      <tbody>${items}</tbody>
    </table>

    <div style="margin-top:20px;display:flex;justify-content:flex-end">
      <div style="width:200px">
        <div class="total-row"><span>Subtotal</span><span>₹${order.subtotal?.toFixed(2)}</span></div>
        <div class="total-row"><span>Tax (${restaurant?.settings?.taxRate || 5}%)</span><span>₹${order.taxAmount?.toFixed(2)}</span></div>
        ${order.serviceCharge > 0 ? `<div class="total-row"><span>Service Charge</span><span>₹${order.serviceCharge?.toFixed(2)}</span></div>` : ''}
        <div class="grand-total"><span>TOTAL</span><span style="color:#ff6b35">₹${order.total?.toFixed(2)}</span></div>
      </div>
    </div>

    <div class="footer">
      <p style="font-weight:700;color:#1a1a2e">Thank you for dining with us! 🙏</p>
      <p>Visit us again at ${restaurant?.contact?.website || ''}</p>
      <div style="margin-top:20px"><button onclick="window.print()" style="padding:12px 35px;font-size:14px;cursor:pointer;border:none;background:#ff6b35;color:#fff;border-radius:10px;font-weight:700;box-shadow:0 4px 15px rgba(255,107,53,0.3)">🖨️ Print Invoice</button></div>
    </div>
    </body></html>`;
}

