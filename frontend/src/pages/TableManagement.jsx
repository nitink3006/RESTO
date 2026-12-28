import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { generateBillHTML } from '../utils/printUtils';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useSocket } from '../context/SocketContext';
import { HiOutlinePlus, HiOutlineX, HiOutlineReceiptTax, HiOutlineSearch } from 'react-icons/hi';
import { Armchair, ChefHat, User, Printer, Sparkles } from 'lucide-react';
import PaymentActions from '../components/PaymentActions';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';

const statusMeta = {
  available: { text: 'var(--success)', dot: 'var(--success)', badgeBg: 'var(--success-bg)', label: 'Available' },
  occupied: { text: 'var(--accent)', dot: 'var(--accent)', badgeBg: 'var(--accent-glow)', label: 'Occupied' },
  reserved: { text: 'var(--warning)', dot: 'var(--warning)', badgeBg: 'var(--warning-bg)', label: 'Reserved' },
  maintenance: { text: 'var(--danger)', dot: 'var(--danger)', badgeBg: 'var(--danger-bg)', label: 'Maintenance' },
};

export default function TableManagement() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [menu, setMenu] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedTable, setSelectedTable] = useState(null);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    if (selectedTable) {
      const updatedTable = tables.find(t => t._id === selectedTable._id);
      if (updatedTable && JSON.stringify(updatedTable) !== JSON.stringify(selectedTable)) {
        setSelectedTable(updatedTable);
      }
    }
  }, [tables]);

  const canManageTables = ['owner', 'manager', 'superadmin'].includes(user?.role);

  const loadData = async () => {
    const requests = [
      api.getTables(activeBranch._id),
      api.getOrders(activeBranch._id),
      api.getFullMenu(activeBranch._id),
      canManageTables ? api.getStaff(activeBranch._id) : Promise.resolve({ success: false, data: [] })
    ];
    const [tRes, oRes, mRes, sRes] = await Promise.all(requests);
    if (tRes.success) {
      const sorted = [...tRes.data].sort((a, b) => {
        const na = Number(a.tableNumber);
        const nb = Number(b.tableNumber);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return String(a.tableNumber).localeCompare(String(b.tableNumber));
      });
      setTables(sorted);
    }
    if (oRes.success) setOrders(oRes.data.filter(o => !['completed', 'cancelled'].includes(o.status)));
    if (mRes.success) setMenu(mRes.data);
    if (sRes?.success) {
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
      return tId === table._id && !['completed', 'cancelled'].includes(o.status);
    });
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

  if (loading) return <PageLoader sublabel="Loading floor layout..." />;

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
      <div className="page-header">
        <div>
          <h1 className="page-title">Tables</h1>
          <p className="page-subtitle">Manage floor occupancy, reservations, and waiter assignments.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap">
            <span className="search-icon"><HiOutlineSearch size={16} /></span>
            <input
              className="input"
              placeholder="Search table, floor..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          {user?.role !== 'waiter' && (
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <HiOutlinePlus size={16} /> Add Table
            </button>
          )}
        </div>
      </div>

      {/* Status Summary Row */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        {[
          { key: 'available', label: 'Available', val: counts.available, color: 'var(--success)' },
          { key: 'occupied', label: 'Occupied', val: counts.occupied, color: 'var(--accent)' },
          { key: 'reserved', label: 'Reserved', val: counts.reserved, color: 'var(--warning)' },
          { key: 'maintenance', label: 'Needs Cleaning', val: counts.maintenance, color: 'var(--danger)' },
        ].map(s => (
          <div key={s.key} className="stat-card" style={{ padding: '14px 18px', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: s.color }} />
              <span className="stat-label">{s.label}</span>
            </div>
            <div className="stat-value" style={{ fontSize: '1.45rem' }}>{s.val}</div>
          </div>
        ))}
      </div>

      {tables.length === 0 ? (
        <div className="glass-card">
          <div className="empty-state">
            <div className="empty-state-icon"><Armchair size={24} /></div>
            <div className="empty-state-title">No tables configured</div>
            <div className="empty-state-text">Add your restaurant tables to track live seating and active bills.</div>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}><HiOutlinePlus size={16} /> Add First Table</button>
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginBottom: 20 }}>
            {paginatedTables.map(table => {
              const sc = statusMeta[table.status] || statusMeta.available;
              const order = getTableOrder(table);
              const waiterName = order?.createdBy?.name || table.assignedWaiter?.name || (typeof table.assignedWaiter === 'string' ? table.assignedWaiter : null);
              return (
                <div
                  key={table._id}
                  className="glass-card interactive clickable"
                  style={{
                    padding: 16,
                    display: 'flex', flexDirection: 'column', gap: 12
                  }}
                  onClick={() => setSelectedTable(table)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div className="tabular" style={{ fontSize: '1.35rem', fontWeight: 800, fontFamily: 'var(--font-heading)', lineHeight: 1.1 }}>
                        T-{table.tableNumber}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                        {table.capacity} seats · {table.floor}
                      </div>
                    </div>
                    <span className="badge" style={{ background: sc.badgeBg, color: sc.text }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: sc.dot }} />
                      {sc.label}
                    </span>
                  </div>

                  {table.status === 'maintenance' && (
                    <button
                      className="btn btn-success btn-sm"
                      style={{ width: '100%' }}
                      onClick={(e) => { e.stopPropagation(); handleStatusChange(table._id, table.tableNumber, 'available'); }}
                    >
                      <Sparkles size={13} /> Mark Available
                    </button>
                  )}

                  {(order || table.customerName) && (
                    <div style={{
                      padding: '10px 12px', background: 'var(--bg-tertiary)',
                      borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)'
                    }}>
                      <div className="truncate" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                        {order?.customerInfo?.name || order?.customerId?.name || table.customerName || 'Walk-in Guest'}
                      </div>
                      {order ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {order.items?.length} item{order.items?.length !== 1 ? 's' : ''}
                          </span>
                          <span className="tabular" style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--accent)' }}>
                            ₹{order.total?.toFixed(0)}
                          </span>
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.74rem', color: 'var(--warning)', fontWeight: 600 }}>
                          Browsing menu...
                        </div>
                      )}
                    </div>
                  )}

                  {(order?.assignedTo || waiterName) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto' }}>
                      {order?.assignedTo && (
                        <span className="badge badge-info">
                          <ChefHat size={11} /> {order.assignedTo.name?.split(' ')[0]}
                        </span>
                      )}
                      {waiterName && (
                        <span className="badge badge-accent">
                          <User size={11} /> {waiterName.split(' ')[0]}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {paginatedTables.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
                No tables match your search.
              </div>
            )}
          </div>

          <div className="glass-card" style={{ overflow: 'hidden' }}>
            <Pagination
              currentPage={currentPage}
              totalItems={filteredTables.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
            />
          </div>
        </>
      )}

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
          onPaymentComplete={() => {
            setSelectedTable(null);
            loadData();
          }}
          onMarkServed={handleMarkServed}
          onStatusChange={(status, extra) => handleStatusChange(selectedTable._id, selectedTable.tableNumber, status, extra)}
        />
      )}

    </div>
  );
}

function TableDetailModal({ user, table, order, restaurant, waiters, onAssignWaiter, onClose, onPaymentComplete, onMarkServed, onStatusChange }) {
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [assignForStatus, setAssignForStatus] = useState('occupied');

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
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title tabular">Table {table.tableNumber}</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
              {table.capacity} seats · {table.floor} Floor · {table.section}
            </p>
          </div>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>

        {/* Status Segmented Controls */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          {['available', 'occupied', 'reserved', 'maintenance'].filter(s => {
            if (s === 'reserved' && (table.status === 'occupied' || order)) return false;
            return true;
          }).map(s => {
            const activeStatus = showAssignForm ? assignForStatus : table.status;
            const isActive = activeStatus === s;
            const meta = statusMeta[s];
            return (
              <button
                key={s}
                className="btn btn-sm"
                style={{
                  flex: 1, textTransform: 'capitalize',
                  background: isActive ? meta.badgeBg : 'var(--bg-tertiary)',
                  color: isActive ? meta.text : 'var(--text-secondary)',
                  borderColor: isActive ? meta.dot : 'var(--border-subtle)',
                  fontWeight: isActive ? 700 : 500
                }}
                onClick={() => handleStatusClick(s)}
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        {/* Assigned Waiter */}
        <div style={{
          background: 'var(--bg-tertiary)', padding: '12px 14px', borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border-subtle)', marginBottom: 16,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12
        }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Assigned Waiter</span>
          {['owner', 'manager', 'superadmin'].includes(user?.role) ? (
            <Dropdown
              style={{ width: 190 }}
              value={table.assignedWaiter?._id || table.assignedWaiter || ''}
              onChange={(val) => onAssignWaiter(table._id, val)}
              options={[
                { label: 'Unassigned', value: '' },
                ...waiters.map(w => ({ label: w.name, value: w._id }))
              ]}
            />
          ) : (
            <span className="badge badge-accent">
              {table.assignedWaiter?.name || 'Unassigned'}
            </span>
          )}
        </div>

        {showAssignForm && !order && (
          <div style={{
            background: 'var(--bg-tertiary)', padding: 16, borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-subtle)', marginBottom: 16
          }}>
            <h4 style={{ marginBottom: 12, fontSize: '0.9rem', fontWeight: 700 }}>
              {assignForStatus === 'reserved' ? 'Reserve Table — Guest Details' : 'Occupy Table — Guest Details'}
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

        {order ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {order.orderNumber?.startsWith('ORD-') ? order.orderNumber : `Order #${order.orderNumber}`}
                  </span>
                  <span className="badge badge-accent" style={{ textTransform: 'capitalize' }}>{order.status}</span>
                </div>
                <span className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginBottom: 12, padding: '10px 12px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Guest</div>
                  <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{order.customerInfo?.name || order.customerId?.name || 'Walk-in'}</div>
                </div>
                {(order.customerInfo?.phone || order.customerId?.phone) && (
                  <div>
                    <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Phone</div>
                    <div className="tabular" style={{ fontSize: '0.86rem' }}>{order.customerInfo?.phone || order.customerId?.phone}</div>
                  </div>
                )}
                {order.assignedTo && (
                  <div>
                    <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Chef</div>
                    <div style={{ fontSize: '0.86rem', color: 'var(--info)', fontWeight: 600 }}>{order.assignedTo.name}</div>
                  </div>
                )}
              </div>
              <div>
                {order.items?.map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 0', borderBottom: i < order.items.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 13, height: 13 }} />
                      <div>
                        <span style={{ fontWeight: 500, fontSize: '0.85rem' }}>{item.name} ×{item.quantity}</span>
                        {item.notes && <div style={{ fontSize: '0.72rem', color: 'var(--accent)' }}>{item.notes}</div>}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className="tabular" style={{ fontWeight: 600, fontSize: '0.86rem' }}>₹{(item.price * item.quantity).toFixed(0)}</span>
                      <div style={{ fontSize: '0.64rem', color: item.status === 'ready' ? 'var(--success)' : item.status === 'preparing' ? 'var(--warning)' : 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>{item.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                <HiOutlineReceiptTax size={14} /> Bill Summary
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>Subtotal</span><span className="tabular">₹{order.subtotal?.toFixed(0)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>CGST ({(restaurant?.settings?.taxRate || 5) / 2}%)</span><span className="tabular">₹{(order.taxAmount / 2).toFixed(2)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>SGST ({(restaurant?.settings?.taxRate || 5) / 2}%)</span><span className="tabular">₹{(order.taxAmount / 2).toFixed(2)}</span></div>
              {order.serviceCharge > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--text-secondary)' }}>Service Charge</span><span className="tabular">₹{order.serviceCharge?.toFixed(0)}</span></div>}
              {order.discount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}><span style={{ color: 'var(--success)' }}>Discount</span><span className="tabular" style={{ color: 'var(--success)' }}>-₹{order.discount?.toFixed(0)}</span></div>}
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, marginTop: 4, borderTop: '1px solid var(--border-default)', fontWeight: 800, fontSize: '1.1rem' }}>
                <span>Total</span><span className="tabular" style={{ color: 'var(--accent)' }}>₹{Number(order.total || 0).toFixed(2)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {order.status === 'ready' && (
                <button className="btn btn-primary btn-sm" onClick={() => onMarkServed(order._id)}>Mark Served</button>
              )}
              <PaymentActions
                order={order}
                restaurant={restaurant}
                mode="staff"
                disabled={user?.role === 'waiter'}
                onComplete={onPaymentComplete}
              />
              <button
                className="btn btn-secondary btn-sm"
                style={{ width: '100%' }}
                onClick={() => {
                  try {
                    const html = generateBillHTML(order, restaurant);
                    const billWindow = window.open('', '_blank', 'width=400,height=600');
                    if (billWindow) {
                      billWindow.document.write(html);
                      billWindow.document.close();
                    } else { toast.error('Popup blocked! Allow popups to print the bill.'); }
                  } catch (e) { toast.error('Print error: ' + e.message); }
                }}
              >
                <Printer size={14} /> Print Bill
              </button>
            </div>
          </div>
        ) : !showAssignForm && (
          <div style={{ padding: '24px 16px', textAlign: 'center' }}>
            {table.status === 'maintenance' ? (
              <div style={{ padding: 20, background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--danger-border)' }}>
                <h4 style={{ color: 'var(--danger)', marginBottom: 6 }}>Table needs cleaning</h4>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 14 }}>Mark as cleaned before seating the next guests.</p>
                <button className="btn btn-success" style={{ width: '100%' }} onClick={() => onStatusChange('available')}>
                  <Sparkles size={15} /> Mark Cleaned & Available
                </button>
              </div>
            ) : table.customerName ? (
              <div>
                <h4 style={{ fontWeight: 700, marginBottom: 4 }}>{table.customerName}</h4>
                <p className="tabular" style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: 12 }}>{table.customerPhone}</p>
                <span className="badge badge-warning">Guest is browsing the menu</span>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>No active order</div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                  Select <strong>Occupied</strong> or <strong>Reserved</strong> above to assign a guest.
                </p>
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
          toast.success(`Customer ${res.data.name} found!`);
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
      setLoading(false);
      onSuccess({ name, phone });
      return;
    }

    const res = await api.createOrder({
      restaurantId, tableId, items: [], orderType: 'dine-in', source: 'pos', customerInfo: { name, phone }
    });
    setLoading(false);
    if (res.success) onSuccess({ name, phone });
    else toast.error(res.message || 'Failed to assign customer');
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <input className="input" placeholder="Customer Name" value={name} onChange={e => setName(e.target.value)} required />
      <input className="input tabular" type="tel" placeholder="Phone Number" value={phone} onChange={e => setPhone(e.target.value)} required />
      <button type="submit" className={`btn ${skipOrder ? 'btn-warning' : 'btn-primary'}`} disabled={loading}>
        {loading ? 'Processing...' : skipOrder ? 'Reserve Table' : 'Assign Customer'}
      </button>
    </form>
  );
}

function TableModal({ onSave, onClose }) {
  const [form, setForm] = useState({ tableNumber: '', capacity: 4, floor: 'Ground', section: 'Main', shape: 'square' });
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h3 className="modal-title">Add New Table</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="grid-2" style={{ gap: 14 }}>
            <div className="input-group"><label>Table Number *</label><input className="input tabular" placeholder="1" value={form.tableNumber} onChange={e => setForm({ ...form, tableNumber: e.target.value })} /></div>
            <div className="input-group"><label>Seating Capacity</label><input className="input tabular" type="number" value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} /></div>
          </div>
          <div className="grid-2" style={{ gap: 14 }}>
            <div className="input-group">
              <label>Floor</label>
              <Dropdown
                value={form.floor}
                onChange={val => setForm({ ...form, floor: val })}
                options={[
                  { label: 'Ground', value: 'Ground' },
                  { label: 'First', value: 'First' },
                  { label: 'Second', value: 'Second' },
                  { label: 'Terrace', value: 'Terrace' }
                ]}
              />
            </div>
            <div className="input-group">
              <label>Shape</label>
              <Dropdown
                value={form.shape}
                onChange={val => setForm({ ...form, shape: val })}
                options={[
                  { label: 'Square', value: 'square' },
                  { label: 'Round', value: 'round' },
                  { label: 'Rectangle', value: 'rectangle' }
                ]}
              />
            </div>
          </div>
          <div className="input-group"><label>Section</label><input className="input" placeholder="Main Hall / Terrace / Window" value={form.section} onChange={e => setForm({ ...form, section: e.target.value })} /></div>
          <button className="btn btn-primary" onClick={() => { if (!form.tableNumber) { toast.error('Table number required'); return; } onSave(form); }} style={{ width: '100%', marginTop: 4 }}>
            Add Table
          </button>
        </div>
      </div>
    </div>
  );
}
