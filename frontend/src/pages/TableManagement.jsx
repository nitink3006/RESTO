import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { generateBillHTML } from '../utils/printUtils';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';
import { HiOutlinePlus, HiOutlineX, HiOutlineCash, HiOutlineReceiptTax, HiOutlineQrcode, HiOutlineDownload, HiOutlineSearch } from 'react-icons/hi';
import SplitBillModal from '../components/SplitBillModal';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';

const statusColors = {
  available: { bg: 'var(--bg-secondary)', border: 'var(--glass-border-dark)', text: 'var(--success)', dot: 'var(--success)', badgeBg: 'var(--success-bg)' },
  occupied: { bg: 'var(--bg-secondary)', border: 'var(--glass-border-dark)', text: 'var(--accent)', dot: 'var(--accent)', badgeBg: 'var(--accent-glow)' },
  reserved: { bg: 'var(--bg-secondary)', border: 'var(--glass-border-dark)', text: 'var(--warning)', dot: 'var(--warning)', badgeBg: 'var(--warning-bg)' },
  maintenance: { bg: 'var(--bg-secondary)', border: 'var(--glass-border-dark)', text: 'var(--danger)', dot: 'var(--danger)', badgeBg: 'var(--danger-bg)' },
};

export default function TableManagement() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [menu, setMenu] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showTableModal, setShowTableModal] = useState(false);
  const [selectedTable, setSelectedTable] = useState(null);
  const [loading, setLoading] = useState(true);
  const [splitBillOrder, setSplitBillOrder] = useState(null);
  
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const { socket } = useSocket();

  useEffect(() => {
    if (activeBranch?._id) {
      loadData();
    }
  }, [activeBranch]);

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => loadData();
      socket.on('newOrder', handleUpdate);
      socket.on('orderUpdate', handleUpdate);
      socket.on('tableUpdate', handleUpdate);
      return () => {
        socket.off('newOrder', handleUpdate);
        socket.off('orderUpdate', handleUpdate);
        socket.off('tableUpdate', handleUpdate);
      };
    }
  }, [socket, activeBranch]);

  const [waiters, setWaiters] = useState([]);

  // Sync selectedTable when tables update (e.g. from handleAssignWaiter or sockets)
  useEffect(() => {
    if (selectedTable) {
      const updatedTable = tables.find(t => t._id === selectedTable._id);
      // Update selectedTable reference so UI components like Waiter Dropdown reflect new state
      if (updatedTable && JSON.stringify(updatedTable) !== JSON.stringify(selectedTable)) {
        setSelectedTable(updatedTable);
      }
    }
  }, [tables]);

  const loadData = async () => {
    const [tRes, oRes, mRes, sRes] = await Promise.all([
      api.getTables(activeBranch._id),
      api.getOrders(activeBranch._id),
      api.getFullMenu(activeBranch._id),
      api.getStaff(activeBranch._id)
    ]);
    if (tRes.success) setTables(tRes.data);
    if (oRes.success) setOrders(oRes.data.filter(o => !['completed','cancelled'].includes(o.status)));
    if (mRes.success) setMenu(mRes.data);
    if (sRes.success) {
      setWaiters(sRes.data.filter(s => ['waiter', 'staff'].includes(s.role)));
    }
    setLoading(false);
  };

  const handleCreate = async (data) => {
    const res = await api.createTable(activeBranch._id, data);
    if (res.success) { toast.success('Table added!'); loadData(); setShowModal(false); }
    else toast.error(res.message);
  };

  const getTableOrder = (table) => {
    return orders.find(o => {
      const tId = o.tableId?._id || o.tableId;
      return tId === table._id && !['completed','cancelled'].includes(o.status);
    });
  };

  const handlePayment = async (orderId, method) => {
    const res = await api.updatePayment(orderId, { paymentStatus: 'paid', paymentMethod: method });
    if (res.success) { toast.success('✅ Payment recorded! Table cleared.'); setSelectedTable(null); loadData(); }
  };

  const handleSplitPaymentSave = async (splits) => {
    const res = await api.updatePayment(splitBillOrder._id, { 
      paymentStatus: 'paid', 
      paymentMethod: 'split',
      splitPayments: splits 
    });
    if (res.success) { 
      toast.success('Split payment recorded!'); 
      loadData(); 
      setSplitBillOrder(null); 
      setSelectedTable(null); 
    }
  };

  const handleMarkServed = async (orderId) => {
    const res = await api.updateOrderStatus(orderId, { status: 'served' });
    if (res.success) { toast.success('Marked as served'); loadData(); }
  };

  const handleStatusChange = async (tableId, tableNumber, status, extraData = {}) => {
    const res = await api.updateTableStatus(tableId, { status, ...extraData });
    if (res.success) {
      toast.success(`Table ${tableNumber} → ${status}`);
      loadData();
    } else {
      toast.error(res.message || 'Failed to update status');
    }
  };

  const handleAssignWaiter = async (tableId, waiterId) => {
    const res = await api.updateTable(tableId, { assignedWaiter: waiterId || null });
    if (res.success) {
      toast.success('Waiter assignment updated!');
      loadData();
      setSelectedTable(prev => prev?._id === tableId ? { ...prev, assignedWaiter: waiters.find(w => w._id === waiterId) || null } : prev);
    } else {
      toast.error(res.message || 'Failed to assign waiter');
    }
  };
  
  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  const counts = { available: 0, occupied: 0, reserved: 0, maintenance: 0 };
  tables.forEach(t => { if (counts[t.status] !== undefined) counts[t.status]++; });

  const filteredTables = tables.filter(t => 
    t.tableNumber?.toString().includes(search) || 
    t.floor?.toLowerCase().includes(search.toLowerCase()) || 
    t.section?.toLowerCase().includes(search.toLowerCase())
  );
  
  const paginatedTables = filteredTables.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 32, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 className="page-title">Table Management</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            <span style={{ color: '#00e676' }}>●</span> {counts.available} Available &nbsp;
            <span style={{ color: '#ff6b35' }}>●</span> {counts.occupied} Occupied &nbsp;
            <span style={{ color: '#ffc107' }}>●</span> {counts.reserved} Reserved &nbsp;
            <span style={{ color: '#ff1744' }}>●</span> {counts.maintenance} Maintenance
          </p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 200 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              className="input" 
              placeholder="Search table, floor..." 
              value={search} 
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
              style={{ paddingLeft: 36 }} 
            />
          </div>
          {user?.role !== 'waiter' && (
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <HiOutlinePlus /> Add Table
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>
        {paginatedTables.map(table => {
          const sc = statusColors[table.status] || statusColors.available;
          const order = getTableOrder(table);
          return (
            <div key={table._id} className="glass-card" style={{ background: sc.bg, border: `1px solid ${sc.border}`, borderRadius: 20, padding: 24, cursor: 'pointer', transition: 'all 0.3s ease', position: 'relative' }}
              onClick={() => setSelectedTable(table)}>
              
              {/* Status dot */}
              <div style={{ position: 'absolute', top: 16, right: 16, width: 12, height: 12, borderRadius: '50%', background: sc.dot, boxShadow: `0 0 12px ${sc.dot}` }} />
              
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2.2rem', marginBottom: 8 }}>
                  {table.shape === 'round' ? '⭕' : table.shape === 'rectangle' ? '▬' : '⬜'}
                </div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, fontFamily: 'var(--font-heading)', marginBottom: 2 }}>T-{table.tableNumber}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 12 }}>{table.capacity} seats • {table.floor}</div>
                
                <span style={{ padding: '4px 12px', borderRadius: 20, fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', background: sc.badgeBg, color: sc.text }}>
                  {table.status}
                </span>
                
                {/* Maintenance Action */}
                {table.status === 'maintenance' && (
                  <button className="btn btn-primary btn-sm" style={{ width: '100%', marginTop: 12, padding: '6px 0', fontSize: '0.75rem', borderRadius: 8, background: '#ff1744' }}
                    onClick={(e) => { e.stopPropagation(); handleStatusChange(table._id, table.tableNumber, 'available'); }}>
                    ✅ Mark Available
                  </button>
                )}

                {/* Show order info if occupied */}
                {(order || table.customerName) && (
                  <div style={{ marginTop: 12, padding: '10px 12px', background: 'var(--bg-primary)', border: '1px solid var(--glass-border-dark)', borderRadius: 12, textAlign: 'left', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ background: 'var(--accent-glow)', color: 'var(--accent)', padding: '2px 6px', borderRadius: 6, fontSize: '0.6rem', fontWeight: 800 }}>GUEST</span> {order?.customerInfo?.name || order?.customerId?.name || table.customerName || 'Walk-in'}
                    </div>
                    {order ? (
                      <>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
                          🍽️ {order.items?.length} item{order.items?.length !== 1 ? 's' : ''}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed var(--glass-border-dark)', paddingTop: 8 }}>
                          <div style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                            ₹{order.total?.toFixed(0)}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: '0.75rem', color: 'var(--warning)', fontWeight: 600, marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 6, height: 6, background: 'var(--warning)', borderRadius: '50%', display: 'inline-block', boxShadow: '0 0 8px var(--warning)' }} /> Browsing menu...
                      </div>
                    )}
                  </div>
                )}
                
                {/* Always show assigned staff at the bottom of the card */}
                {(order?.assignedTo || order?.createdBy || table.assignedWaiter) && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginTop: 12 }}>
                    {order?.assignedTo && (
                      <div style={{ fontSize: '0.65rem', color: 'var(--info)', fontWeight: 700, background: 'var(--info-bg)', padding: '3px 8px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                        👨‍🍳 {order.assignedTo.name?.split(' ')[0]}
                      </div>
                    )}
                    {(order?.createdBy || table.assignedWaiter) && (
                      <div style={{ fontSize: '0.65rem', color: 'var(--accent)', fontWeight: 700, background: 'var(--accent-glow)', padding: '3px 8px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 4 }}>
                        💁‍♂️ {(order?.createdBy?.name || table.assignedWaiter?.name || order?.createdBy || table.assignedWaiter)?.split(' ')[0]}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {paginatedTables.length === 0 && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            No tables match your search.
          </div>
        )}
      </div>
      
      {filteredTables.length > 0 && (
        <Pagination 
          currentPage={currentPage}
          totalItems={filteredTables.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      )}

      {tables.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">🪑</div>
          <div className="empty-state-title">No tables yet</div>
          <div className="empty-state-text">Add your restaurant tables to start managing them</div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}><HiOutlinePlus /> Add First Table</button>
        </div>
      )}

      {/* Add Table Modal */}
      {showModal && <TableModal onSave={handleCreate} onClose={() => setShowModal(false)} />}

      {selectedTable && (
        <TableDetailModal
          user={user}
          table={selectedTable}
          order={getTableOrder(selectedTable)}
          restaurant={activeBranch}
          waiters={waiters}
          onAssignWaiter={handleAssignWaiter}
          onClose={() => setSelectedTable(null)}
          onPayment={handlePayment}
          onSplitBill={setSplitBillOrder}
          onMarkServed={handleMarkServed}
          onStatusChange={(status, extra) => handleStatusChange(selectedTable._id, selectedTable.tableNumber, status, extra)}
        />
      )}
      
      {/* Split Bill Modal */}
      {splitBillOrder && (
        <SplitBillModal 
          order={splitBillOrder} 
          onSave={handleSplitPaymentSave} 
          onClose={() => setSplitBillOrder(null)} 
        />
      )}
    </div>
  );
}

function TableDetailModal({ user, table, order, restaurant, waiters, onAssignWaiter, onClose, onPayment, onSplitBill, onMarkServed, onStatusChange }) {
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [assignForStatus, setAssignForStatus] = useState('occupied'); // 'occupied' or 'reserved'

  const handleStatusClick = (s) => {
    if ((s === 'occupied' || s === 'reserved') && !order) {
      setAssignForStatus(s);
      setShowAssignForm(true);
    } else {
      setShowAssignForm(false);
      onStatusChange(s);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 580 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '1.5rem' }}>{table.shape === 'round' ? '⭕' : '⬜'}</span>
              Table {table.tableNumber}
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{table.capacity} seats • {table.floor} Floor • {table.section}</p>
          </div>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>

        {/* Status Controls */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {['available', 'occupied', 'reserved', 'maintenance'].filter(s => {
            // Remove 'reserved' option if the table is already occupied
            if (s === 'reserved' && (table.status === 'occupied' || order)) return false;
            return true;
          }).map(s => {
            const activeStatus = showAssignForm ? assignForStatus : table.status;
            const isActive = activeStatus === s;
            return (
              <button key={s} className={`btn btn-sm ${isActive ? 'btn-primary' : 'btn-ghost'}`}
                style={{ 
                  textTransform: 'capitalize', 
                  flex: 1,
                  background: isActive ? statusColors[s].dot : 'transparent',
                  color: isActive ? '#000' : 'var(--text-secondary)',
                  border: `1px solid ${statusColors[s].dot}40`,
                  fontSize: '0.75rem'
                }}
                onClick={() => handleStatusClick(s)}>
                {s}
              </button>
            );
          })}
        </div>

        {/* Assigned Waiter */}
        <div style={{ background: 'var(--bg-tertiary)', padding: '12px 16px', borderRadius: 12, marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>💁‍♂️ Assigned Waiter:</span>
            <Dropdown 
              style={{ minWidth: 180 }}
              value={table.assignedWaiter?._id || table.assignedWaiter || ''}
              onChange={(val) => onAssignWaiter(table._id, val)}
              options={[
                { label: 'No Waiter', value: '' },
                ...waiters.map(w => ({ label: w.name, value: w._id }))
              ]}
            />
          </div>
        </div>

        {/* Assign Customer Form - shows when "Occupied" or "Reserved" is clicked on an empty table */}
        {showAssignForm && !order && (
          <div style={{ background: 'var(--bg-tertiary)', padding: 16, borderRadius: 12, marginBottom: 16 }}>
            <h4 style={{ marginBottom: 12, fontSize: '0.9rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              {assignForStatus === 'reserved' ? '📋 Reserve Table - Enter Customer Details' : '👤 Occupy Table - Enter Customer Details'}
            </h4>
            <AssignCustomerForm 
              restaurantId={restaurant?._id} 
              tableId={table._id}
              skipOrder={assignForStatus === 'reserved'}
              onSuccess={(customerInfo) => {
                toast.success(assignForStatus === 'reserved' ? 'Table reserved!' : 'Customer assigned & table occupied!');
                onStatusChange(assignForStatus, { customerName: customerInfo.name, customerPhone: customerInfo.phone });
                setShowAssignForm(false);
              }} 
            />
          </div>
        )}

        {/* Current Order */}
        {order ? (
          <div>
            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, marginBottom: 16 }}>
              <div className="flex-between" style={{ marginBottom: 12 }}>
                <div>
                  <span style={{ fontWeight: 700, fontSize: '1rem' }}>
                    {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `Order #${order.orderNumber}`}
                  </span>
                  <span className="badge badge-accent" style={{ marginLeft: 8, textTransform: 'capitalize' }}>{order.status}</span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 20, marginBottom: 12, padding: '10px 14px', background: 'var(--bg-elevated)', borderRadius: 10 }}>
                <div><span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Customer</span><br/><span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{order.customerInfo?.name || order.customerId?.name || 'Walk-in'}</span></div>
                {(order.customerInfo?.phone || order.customerId?.phone) && <div><span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Phone</span><br/><span style={{ fontSize: '0.9rem' }}>{order.customerInfo?.phone || order.customerId?.phone}</span></div>}
                {order.assignedTo && <div><span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Kitchen</span><br/><span style={{ fontSize: '0.9rem', color: 'var(--accent)', fontWeight: 600 }}>👨‍🍳 {order.assignedTo.name}</span></div>}
              </div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Order Items</div>
                {order.items?.map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: i < order.items.length - 1 ? '1px solid var(--glass-border)' : 'none' }}>
                    <div className="flex gap-2" style={{ alignItems: 'center' }}>
                      <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 14, height: 14 }} />
                      <div>
                        <span style={{ fontWeight: 500, fontSize: '0.88rem' }}>{item.name} ×{item.quantity}</span>
                        {item.notes && <div style={{ fontSize: '0.7rem', color: 'var(--accent)' }}>📝 {item.notes}</div>}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>₹{(item.price * item.quantity).toFixed(0)}</span>
                      <div style={{ fontSize: '0.65rem', color: item.status === 'ready' ? 'var(--success)' : item.status === 'preparing' ? 'var(--warning)' : 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{item.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ padding: 16, background: 'var(--bg-tertiary)', borderRadius: 12, marginBottom: 16 }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}><HiOutlineReceiptTax /> Bill Summary</div>
              <div className="flex-between" style={{ marginBottom: 6, fontSize: '0.88rem' }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span>₹{order.subtotal?.toFixed(0)}</span></div>
              <div className="flex-between" style={{ marginBottom: 6, fontSize: '0.88rem' }}><span style={{ color: 'var(--text-secondary)' }}>CGST ({(restaurant?.settings?.taxRate || 5) / 2}%)</span><span>₹{(order.taxAmount / 2).toFixed(2)}</span></div>
              <div className="flex-between" style={{ marginBottom: 6, fontSize: '0.88rem' }}><span style={{ color: 'var(--text-secondary)' }}>SGST ({(restaurant?.settings?.taxRate || 5) / 2}%)</span><span>₹{(order.taxAmount / 2).toFixed(2)}</span></div>
              {order.serviceCharge > 0 && (<div className="flex-between" style={{ marginBottom: 6, fontSize: '0.88rem' }}><span style={{ color: 'var(--text-secondary)' }}>Service Charge</span><span>₹{order.serviceCharge?.toFixed(0)}</span></div>)}
              {order.discount > 0 && (<div className="flex-between" style={{ marginBottom: 6, fontSize: '0.88rem' }}><span style={{ color: 'var(--success)' }}>Discount</span><span style={{ color: 'var(--success)' }}>-₹{order.discount?.toFixed(0)}</span></div>)}
              <div className="flex-between" style={{ paddingTop: 10, borderTop: '1px solid var(--glass-border)', fontWeight: 800, fontSize: '1.2rem' }}><span>Total</span><span style={{ color: 'var(--accent)' }}>₹{order.total?.toFixed(0)}</span></div>
              <div className="flex-between" style={{ marginTop: 6 }}><span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Payment Status</span><span className={`badge ${order.paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'}`}>{order.paymentStatus === 'paid' ? '✓ PAID' : 'UNPAID'}</span></div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {order.status === 'ready' && (<button className="btn btn-secondary btn-sm" onClick={() => onMarkServed(order._id)}>🍽️ Mark Served</button>)}
              {order.paymentStatus !== 'paid' && user?.role !== 'waiter' && (
                <>
                  <button className="btn btn-sm" style={{ background: '#00c853', color: '#000', fontWeight: 700, flex: 1 }} onClick={() => onPayment(order._id, 'cash')}><HiOutlineCash /> Cash</button>
                  <button className="btn btn-sm" style={{ background: '#6c5ce7', color: '#fff', fontWeight: 700, flex: 1 }} onClick={() => onPayment(order._id, 'upi')}>📱 UPI</button>
                  <button className="btn btn-sm" style={{ background: '#00b0ff', color: '#fff', fontWeight: 700, flex: 1 }} onClick={() => onPayment(order._id, 'card')}>💳 Card</button>
                  <button className="btn btn-sm" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontWeight: 700, flex: 1 }} onClick={() => onSplitBill(order)}>🔀 Split Bill</button>
                </>
              )}
              <button className="btn btn-ghost btn-sm" style={{ width: '100%' }} onClick={() => { 
                try {
                  const html = generateBillHTML(order, restaurant);
                  const billWindow = window.open('', '_blank', 'width=400,height=600'); 
                  if (billWindow) {
                    billWindow.document.write(html); 
                    billWindow.document.close(); 
                  } else { alert('Popup blocked!'); }
                } catch(e) { alert('Print Error: ' + e.message); }
              }}>🖨️ Print Bill</button>
            </div>
          </div>
        ) : !showAssignForm && (
          <div style={{ padding: 20 }}>
            {table.status === 'maintenance' ? (
              <div style={{ textAlign: 'center', padding: 20, background: 'rgba(255,23,68,0.1)', borderRadius: 12, border: '1px solid rgba(255,23,68,0.3)' }}>
                <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🧹</div>
                <h4 style={{ color: '#ff1744', marginBottom: 8 }}>Table needs cleaning</h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 16 }}>Please clean the table before assigning new guests.</p>
                <button className="btn btn-primary" style={{ width: '100%', background: '#00e676', border: 'none', color: '#000' }} onClick={() => onStatusChange('available')}>✨ Mark as Cleaned & Available</button>
              </div>
            ) : table.customerName ? (
              <div style={{ textAlign: 'center', padding: 20 }}>
                <div style={{ fontSize: '3rem', marginBottom: 12 }}>👤</div>
                <h4 style={{ marginBottom: 4, fontWeight: 800, color: 'var(--text-primary)' }}>{table.customerName}</h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 16 }}>{table.customerPhone}</p>
                <div style={{ display: 'inline-block', padding: '6px 14px', background: 'var(--warning-bg)', color: 'var(--warning)', borderRadius: 20, fontSize: '0.85rem', fontWeight: 700, border: '1px solid rgba(245, 124, 0, 0.2)' }}>
                  👀 Customer is browsing the menu...
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '3rem', marginBottom: 12 }}>🪑</div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 4 }}>No active order on this table</p>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Click <b style={{ color: '#ff6b35' }}>"Occupied"</b> or <b style={{ color: '#ffc107' }}>"Reserved"</b> to assign a customer</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function AssignCustomerForm({ restaurantId, tableId, onSuccess, skipOrder }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (phone.length === 10 && restaurantId) {
      api.getCustomerByPhone(restaurantId, phone).then(res => {
        if (res.success && res.data) {
          setName(res.data.name);
          toast.success(`Customer ${res.data.name} found!`, { icon: '👋' });
        }
      }).catch(() => {});
    }
  }, [phone, restaurantId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !phone) {
      toast.error('Name and Phone are required');
      return;
    }
    setLoading(true);
    
    if (skipOrder) {
      // For reservations — just mark the table, no order created
      setLoading(false);
      onSuccess({ name, phone });
      return;
    }

    const data = {
      restaurantId,
      tableId,
      items: [],
      orderType: 'dine-in',
      source: 'pos',
      customerInfo: { name, phone }
    };
    
    const res = await api.createOrder(data);
    setLoading(false);
    
    if (res.success) {
      onSuccess({ name, phone });
    } else {
      toast.error(res.message || 'Failed to assign customer');
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="input-group">
        <input 
          className="input" 
          placeholder="Customer Name" 
          value={name} 
          onChange={e => setName(e.target.value)} 
          required
        />
      </div>
      <div className="input-group">
        <input 
          className="input" 
          type="tel"
          placeholder="Phone Number" 
          value={phone} 
          onChange={e => setPhone(e.target.value)} 
          required
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={loading} style={{ background: skipOrder ? '#ffc107' : undefined, color: skipOrder ? '#000' : undefined }}>
        {loading ? 'Processing...' : skipOrder ? '📋 Reserve Table' : '👤 Assign Customer'}
      </button>
    </form>
  );
}

function TableModal({ onSave, onClose }) {
  const [form, setForm] = useState({ tableNumber: '', capacity: 4, floor: 'Ground', section: 'Main', shape: 'square' });
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Add New Table</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group"><label>Table Number *</label><input className="input" placeholder="1" value={form.tableNumber} onChange={e => setForm({...form, tableNumber: e.target.value})} /></div>
            <div className="input-group"><label>Capacity</label><input className="input" type="number" value={form.capacity} onChange={e => setForm({...form, capacity: e.target.value})} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group"><label>Floor</label>
              <Dropdown 
                value={form.floor} 
                onChange={val => setForm({...form, floor: val})}
                options={[
                  { label: 'Ground', value: 'Ground' },
                  { label: 'First', value: 'First' },
                  { label: 'Second', value: 'Second' },
                  { label: 'Terrace', value: 'Terrace' }
                ]}
              />
            </div>
            <div className="input-group"><label>Shape</label>
              <Dropdown 
                value={form.shape} 
                onChange={val => setForm({...form, shape: val})}
                options={[
                  { label: 'Square', value: 'square' },
                  { label: 'Round', value: 'round' },
                  { label: 'Rectangle', value: 'rectangle' }
                ]}
              />
            </div>
          </div>
          <div className="input-group"><label>Section</label><input className="input" placeholder="Main Hall / Terrace / Window" value={form.section} onChange={e => setForm({...form, section: e.target.value})} /></div>
          <button className="btn btn-primary" onClick={() => { if (!form.tableNumber) { toast.error('Table number required'); return; } onSave(form); }} style={{ width: '100%' }}>Add Table</button>
        </div>
      </div>
    </div>
  );
}
