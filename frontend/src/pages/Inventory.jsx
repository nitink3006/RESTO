import React, { useState, useEffect } from 'react';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineExclamationCircle, HiOutlineSearch } from 'react-icons/hi';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';
import { api } from '../services/api';
import toast, { Toaster } from 'react-hot-toast';
import { useBranch } from '../context/BranchContext';

export default function Inventory() {
  const { activeBranch } = useBranch();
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

  const loadInventory = async () => {
    if (!activeBranch) return;
    setLoading(true);
    try {
      const res = await api.getInventory(activeBranch._id);
      if (res.success) {
        setItems(res.data);
      }
    } catch (err) {
      toast.error('Failed to load inventory');
    }
    setLoading(false);
  };

  useEffect(() => {
    loadInventory();
  }, [activeBranch]);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this inventory item?')) return;
    try {
      const res = await api.deleteInventoryItem(id);
      if (res.success) {
        toast.success('Item deleted');
        loadInventory();
      }
    } catch (err) {
      toast.error('Error deleting item');
    }
  };

  if (!activeBranch) {
    return <div className="page-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}><h2>Please select a branch first</h2></div>;
  }

  return (
    <div className="animate-fadeIn">
      <Toaster />
      <div className="flex-between" style={{ marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>Inventory & Stock</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage raw materials and track stock levels for {activeBranch.name}</p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 250 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              className="input" 
              placeholder="Search by name, category..." 
              value={search} 
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
              style={{ paddingLeft: 36 }} 
            />
          </div>
          <button className="btn btn-primary" onClick={() => { setEditingItem(null); setShowModal(true); }}>
            <HiOutlinePlus size={20} /> Add Item
          </button>
        </div>
      </div>

      <div className="glass-card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><div className="resto-loader"></div></div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📦</div>
            <div className="empty-state-title">No Inventory Items</div>
            <div className="empty-state-text">Add your first raw material to start tracking stock.</div>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}><HiOutlinePlus /> Add Item</button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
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
                  <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>No items match your search.</td></tr>
                ) : paginatedItems.map(item => {
                  const isLow = item.currentStock <= item.lowStockAlert;
                  return (
                    <tr key={item._id}>
                      <td style={{ fontWeight: 600 }}>{item.name}</td>
                      <td>
                        <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 700, background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                          {item.category}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: '1.1rem', fontWeight: 800, color: isLow ? 'var(--danger)' : 'var(--text-primary)' }}>{item.currentStock}</span>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{item.unit}</span>
                        </div>
                      </td>
                      <td>₹{item.costPerUnit} / {item.unit}</td>
                      <td>
                        {isLow ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 700, background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                            <HiOutlineExclamationCircle /> LOW STOCK
                          </span>
                        ) : (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 700, background: 'var(--success-bg)', color: 'var(--success)' }}>
                            IN STOCK
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                          <button className="btn-icon btn-ghost sm text-success" title="Restock Items" onClick={() => setRestockingItem(item)}>
                            <HiOutlinePlus />
                          </button>
                          <button className="btn-icon btn-ghost sm" onClick={() => { setEditingItem(item); setShowModal(true); }}>
                            <HiOutlinePencil />
                          </button>
                          <button className="btn-icon btn-ghost sm text-danger" onClick={() => handleDelete(item._id)}>
                            <HiOutlineTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination 
              currentPage={currentPage}
              totalItems={filteredItems.length}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
            />
          </div>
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

  // Auto-calculate cost when quantity changes
  useEffect(() => {
    if (quantity && item.costPerUnit) {
      setTotalCost((Number(quantity) * item.costPerUnit).toFixed(2));
    } else {
      setTotalCost('');
    }
  }, [quantity, item.costPerUnit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!quantity || !totalCost) return toast.error('Please enter quantity and cost');
    
    setLoading(true);
    try {
      const res = await api.restockInventoryItem(item._id, {
        quantityAdded: Number(quantity),
        totalCost: Number(totalCost),
        remarks
      });
      if (res.success) {
        toast.success(`Restocked ${quantity} ${item.unit} of ${item.name}`);
        onSave();
      } else {
        toast.error(res.message || 'Failed to restock');
      }
    } catch (err) {
      toast.error('Error connecting to server');
    }
    setLoading(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <h3 className="modal-title">📦 Restock {item.name}</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Restocking will automatically increase current stock and add a new entry to Expenses (P&L).
          </p>
          
          <div className="input-group">
            <label>Quantity Bought ({item.unit}) *</label>
            <input type="number" step="0.01" className="input" value={quantity} onChange={e => setQuantity(e.target.value)} required placeholder="e.g. 5" />
          </div>
          
          <div className="input-group">
            <label>Total Cost Paid (₹) *</label>
            <input type="number" step="0.01" className="input" value={totalCost} onChange={e => setTotalCost(e.target.value)} required placeholder="Amount spent" />
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 4 }}>
              At ₹{item.costPerUnit} / {item.unit}
            </div>
          </div>

          <div className="input-group">
            <label>Remarks (Optional)</label>
            <input type="text" className="input" value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="e.g. Bought from XYZ vendor" />
          </div>
          
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 8 }}>
            {loading ? 'Restocking...' : `Confirm Restock & Add ₹${totalCost || 0} to Expense`}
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
      let res;
      if (item) {
        res = await api.updateInventoryItem(item._id, form);
      } else {
        res = await api.addInventoryItem(restaurantId, form);
      }
      
      if (res.success) {
        toast.success(item ? 'Item updated' : 'Item added');
        onSave();
      } else {
        toast.error(res.message || 'Failed to save');
      }
    } catch (err) {
      toast.error('An error occurred');
    }
    setLoading(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
        <div className="modal-header">
          <h3 className="modal-title">{item ? 'Edit Item' : 'Add Inventory Item'}</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit} style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="input-group">
            <label>Item Name</label>
            <input className="input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required placeholder="e.g. Paneer" />
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Category</label>
              <Dropdown 
                value={form.category} 
                onChange={val => setForm({...form, category: val})}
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
              <label>Measurement Unit</label>
              <Dropdown 
                value={form.unit} 
                onChange={val => setForm({...form, unit: val})}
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
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Current Stock</label>
              <input type="number" step="0.01" className="input" value={form.currentStock} onChange={e => setForm({...form, currentStock: Number(e.target.value)})} required />
            </div>
            <div className="input-group">
              <label>Low Stock Alert Level</label>
              <input type="number" step="0.01" className="input" value={form.lowStockAlert} onChange={e => setForm({...form, lowStockAlert: Number(e.target.value)})} required />
            </div>
          </div>
          
          <div className="input-group">
            <label>Cost Per Unit (₹)</label>
            <input type="number" step="0.01" className="input" value={form.costPerUnit} onChange={e => setForm({...form, costPerUnit: Number(e.target.value)})} placeholder="e.g. 250" />
          </div>
          
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: 8 }}>
            {loading ? 'Saving...' : (item ? 'Update Item' : 'Add Item')}
          </button>
        </form>
      </div>
    </div>
  );
}
