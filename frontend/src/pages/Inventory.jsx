import React, { useState, useEffect } from 'react';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineExclamationCircle, HiOutlineSearch, HiOutlineX } from 'react-icons/hi';
import { Package } from 'lucide-react';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useBranch } from '../context/BranchContext';
import PageLoader from '../components/PageLoader';
import { useConfirm } from '../components/ConfirmModal';

export default function Inventory() {
  const { activeBranch } = useBranch();
  const confirmDialog = useConfirm();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [restockingItem, setRestockingItem] = useState(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const filteredItems = items.filter(item =>
    item.name.toLowerCase().includes(search.toLowerCase()) ||
    item.category.toLowerCase().includes(search.toLowerCase())
  );
  const paginatedItems = filteredItems.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const lowStockCount = items.filter(i => i.currentStock <= i.lowStockAlert).length;

  const loadInventory = async () => {
    if (!activeBranch) return;
    setLoading(true);
    try {
      const res = await api.getInventory(activeBranch._id);
      if (res.success) setItems(res.data);
    } catch {
      toast.error('Failed to load inventory');
    }
    setLoading(false);
  };

  useEffect(() => { loadInventory(); }, [activeBranch]);

  const handleDelete = async (id) => {
    const ok = await confirmDialog({
      title: 'Delete Inventory Item',
      message: 'This stock item will be removed. Linked recipes may need updating.',
      confirmText: 'Delete Item',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteInventoryItem(id);
      if (res.success) { toast.success('Item deleted'); loadInventory(); }
    } catch {
      toast.error('Error deleting item');
    }
  };

  if (!activeBranch) {
    return (
      <div className="glass-card">
        <div className="empty-state">
          <div className="empty-state-icon"><Package size={24} /></div>
          <div className="empty-state-title">Select a branch first</div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory & Stock</h1>
          <p className="page-subtitle">Track raw materials and stock thresholds for {activeBranch.name}.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap">
            <span className="search-icon"><HiOutlineSearch size={16} /></span>
            <input
              className="input"
              placeholder="Search name, category..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          <button className="btn btn-primary" onClick={() => { setEditingItem(null); setShowModal(true); }}>
            <HiOutlinePlus size={16} /> Add Item
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid-3" style={{ marginBottom: 18 }}>
        <div className="stat-card" style={{ padding: '16px 18px', gap: 6 }}>
          <div className="stat-label">Total SKUs</div>
          <div className="stat-value" style={{ fontSize: '1.45rem' }}>{items.length}</div>
        </div>
        <div className="stat-card" style={{ padding: '16px 18px', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)' }} /><span className="stat-label">Healthy Stock</span></div>
          <div className="stat-value" style={{ fontSize: '1.45rem' }}>{items.length - lowStockCount}</div>
        </div>
        <div className="stat-card" style={{ padding: '16px 18px', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--danger)' }} /><span className="stat-label">Low Stock Alerts</span></div>
          <div className="stat-value" style={{ fontSize: '1.45rem', color: lowStockCount > 0 ? 'var(--danger)' : 'var(--text-primary)' }}>{lowStockCount}</div>
        </div>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <PageLoader compact sublabel="Loading inventory stock..." />
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Package size={24} /></div>
            <div className="empty-state-title">No inventory items</div>
            <div className="empty-state-text">Add raw materials to monitor stock levels and map them to menu recipes.</div>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}><HiOutlinePlus size={16} /> Add Item</button>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item Name</th>
                    <th>Category</th>
                    <th>Current Stock</th>
                    <th>Unit Cost</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedItems.length === 0 ? (
                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>No items match your search.</td></tr>
                  ) : paginatedItems.map(item => {
                    const isLow = item.currentStock <= item.lowStockAlert;
                    return (
                      <tr key={item._id}>
                        <td style={{ fontWeight: 600 }}>{item.name}</td>
                        <td><span className="badge badge-neutral" style={{ textTransform: 'capitalize' }}>{item.category.replace('_', ' ')}</span></td>
                        <td className="tabular">
                          <span style={{ fontWeight: 700, color: isLow ? 'var(--danger)' : 'var(--text-primary)' }}>{item.currentStock}</span>{' '}
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{item.unit}</span>
                        </td>
                        <td className="tabular">₹{item.costPerUnit} / {item.unit}</td>
                        <td>
                          {isLow ? (
                            <span className="badge badge-danger"><HiOutlineExclamationCircle size={13} /> Low Stock</span>
                          ) : (
                            <span className="badge badge-success">In Stock</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4 }}>
                            <button className="btn btn-secondary btn-sm" onClick={() => setRestockingItem(item)}>
                              <HiOutlinePlus size={13} /> Restock
                            </button>
                            <button className="btn-icon sm" onClick={() => { setEditingItem(item); setShowModal(true); }} title="Edit">
                              <HiOutlinePencil size={15} />
                            </button>
                            <button className="btn-icon sm text-danger" onClick={() => handleDelete(item._id)} title="Delete">
                              <HiOutlineTrash size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination currentPage={currentPage} totalItems={filteredItems.length} itemsPerPage={itemsPerPage} onPageChange={setCurrentPage} />
          </>
        )}
      </div>

      {showModal && (
        <InventoryModal
          restaurantId={activeBranch._id}
          item={editingItem}
          onSave={() => { setShowModal(false); loadInventory(); }}
          onClose={() => setShowModal(false)}
        />
      )}

      {restockingItem && (
        <RestockModal
          item={restockingItem}
          onSave={() => { setRestockingItem(null); loadInventory(); }}
          onClose={() => setRestockingItem(null)}
        />
      )}
    </div>
  );
}

function RestockModal({ item, onSave, onClose }) {
  const [quantity, setQuantity] = useState('');
  const [totalCost, setTotalCost] = useState('');
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (quantity && item.costPerUnit) setTotalCost((Number(quantity) * item.costPerUnit).toFixed(2));
    else setTotalCost('');
  }, [quantity, item.costPerUnit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!quantity || !totalCost) return toast.error('Please enter quantity and cost');
    setLoading(true);
    try {
      const res = await api.restockInventoryItem(item._id, {
        quantityAdded: Number(quantity), totalCost: Number(totalCost), remarks
      });
      if (res.success) { toast.success(`Restocked ${quantity} ${item.unit} of ${item.name}`); onSave(); }
      else toast.error(res.message || 'Failed to restock');
    } catch {
      toast.error('Error connecting to server');
    }
    setLoading(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Restock {item.name}</h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>Automatically recorded in Expenses</p>
          </div>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label>Quantity Added ({item.unit}) *</label>
            <input type="number" step="0.01" className="input tabular" value={quantity} onChange={e => setQuantity(e.target.value)} required placeholder="e.g. 5" />
          </div>
          <div className="input-group">
            <label>Total Cost Paid (₹) *</label>
            <input type="number" step="0.01" className="input tabular" value={totalCost} onChange={e => setTotalCost(e.target.value)} required placeholder="Amount spent" />
            <span className="tabular" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Rate: ₹{item.costPerUnit} / {item.unit}</span>
          </div>
          <div className="input-group">
            <label>Remarks (Optional)</label>
            <input type="text" className="input" value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Vendor name or invoice note" />
          </div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ marginTop: 4 }}>
            {loading ? 'Processing...' : `Confirm Restock (₹${totalCost || 0})`}
          </button>
        </form>
      </div>
    </div>
  );
}

function InventoryModal({ restaurantId, item, onSave, onClose }) {
  const [form, setForm] = useState(item || {
    name: '', category: 'vegetables', unit: 'kg', currentStock: 0, lowStockAlert: 5, costPerUnit: 0
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = item ? await api.updateInventoryItem(item._id, form) : await api.addInventoryItem(restaurantId, form);
      if (res.success) { toast.success(item ? 'Item updated' : 'Item added'); onSave(); }
      else toast.error(res.message || 'Failed to save');
    } catch {
      toast.error('An error occurred');
    }
    setLoading(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h3 className="modal-title">{item ? 'Edit Item' : 'Add Inventory Item'}</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label>Item Name *</label>
            <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required placeholder="e.g. Paneer" />
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group">
              <label>Category</label>
              <Dropdown
                value={form.category}
                onChange={val => setForm({ ...form, category: val })}
                options={[
                  { label: 'Dairy', value: 'dairy' },
                  { label: 'Vegetables', value: 'vegetables' },
                  { label: 'Meat', value: 'meat' },
                  { label: 'Spices', value: 'spices' },
                  { label: 'Dry Goods', value: 'dry_goods' },
                  { label: 'Beverages', value: 'beverages' },
                  { label: 'Packaging', value: 'packaging' },
                  { label: 'Other', value: 'other' }
                ]}
              />
            </div>
            <div className="input-group">
              <label>Unit</label>
              <Dropdown
                value={form.unit}
                onChange={val => setForm({ ...form, unit: val })}
                options={[
                  { label: 'Kilograms (kg)', value: 'kg' },
                  { label: 'Grams (g)', value: 'g' },
                  { label: 'Liters (l)', value: 'l' },
                  { label: 'Milliliters (ml)', value: 'ml' },
                  { label: 'Pieces (pcs)', value: 'pcs' },
                  { label: 'Packets', value: 'packets' }
                ]}
              />
            </div>
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group"><label>Current Stock</label><input type="number" step="0.01" className="input tabular" value={form.currentStock} onChange={e => setForm({ ...form, currentStock: Number(e.target.value) })} required /></div>
            <div className="input-group"><label>Low Stock Alert</label><input type="number" step="0.01" className="input tabular" value={form.lowStockAlert} onChange={e => setForm({ ...form, lowStockAlert: Number(e.target.value) })} required /></div>
          </div>
          <div className="input-group"><label>Cost Per Unit (₹)</label><input type="number" step="0.01" className="input tabular" value={form.costPerUnit} onChange={e => setForm({ ...form, costPerUnit: Number(e.target.value) })} placeholder="e.g. 250" /></div>
          <button type="submit" className="btn btn-primary btn-lg" disabled={loading} style={{ marginTop: 4 }}>
            {loading ? 'Saving...' : (item ? 'Update Item' : 'Add Item')}
          </button>
        </form>
      </div>
    </div>
  );
}
