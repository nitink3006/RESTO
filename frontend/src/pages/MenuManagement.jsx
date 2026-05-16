import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineEyeOff, HiOutlineX } from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';

export default function MenuManagement() {
  const { restaurant } = useAuth();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [activeTab, setActiveTab] = useState('items');
  const [showModal, setShowModal] = useState(null);
  const [editData, setEditData] = useState(null);
  const [loading, setLoading] = useState(true);

  const { socket } = useSocket();

  useEffect(() => { if (restaurant?._id) loadData(); }, [restaurant]);

  useEffect(() => {
    if (socket) {
      const handleUpdate = () => loadData();
      socket.on('menuUpdate', handleUpdate);
      return () => {
        socket.off('menuUpdate', handleUpdate);
      };
    }
  }, [socket]);

  const loadData = async () => {
    const [catRes, itemRes] = await Promise.all([
      api.getCategories(restaurant._id),
      api.getMenuItems(restaurant._id)
    ]);
    if (catRes.success) setCategories(catRes.data);
    if (itemRes.success) setItems(itemRes.data);
    setLoading(false);
  };

  const handleSaveCategory = async (data) => {
    const res = editData
      ? await api.updateCategory(editData._id, data)
      : await api.createCategory(restaurant._id, data);
    if (res.success) { toast.success(editData ? 'Category updated!' : 'Category created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleSaveItem = async (data) => {
    const res = editData
      ? await api.updateMenuItem(editData._id, data)
      : await api.createMenuItem(restaurant._id, data);
    if (res.success) { toast.success(editData ? 'Item updated!' : 'Item created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleToggle = async (id) => {
    const res = await api.toggleAvailability(id);
    if (res.success) { toast.success('Availability toggled'); loadData(); }
  };

  const handleDeleteItem = async (id) => {
    if (!confirm('Delete this item?')) return;
    const res = await api.deleteMenuItem(id);
    if (res.success) { toast.success('Item deleted'); loadData(); }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 32 }}>
        <div>
          <h1 className="page-title">Menu Management</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{categories.length} categories • {items.length} items</p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary" onClick={() => { setEditData(null); setShowModal('category'); }}>
            <HiOutlinePlus /> Category
          </button>
          <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('item'); }}>
            <HiOutlinePlus /> Add Item
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1" style={{ marginBottom: 24 }}>
        {['items', 'categories'].map(tab => (
          <button key={tab} className={`btn ${activeTab === tab ? 'btn-primary' : 'btn-ghost'} btn-sm`}
            onClick={() => setActiveTab(tab)} style={{ textTransform: 'capitalize' }}>
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'items' && (
        <div>
          {categories.map(cat => {
            const catItems = items.filter(i => i.categoryId?._id === cat._id || i.categoryId === cat._id);
            if (catItems.length === 0) return null;
            return (
              <div key={cat._id} style={{ marginBottom: 32 }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 16, color: 'var(--accent)' }}>{cat.name}</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
                  {catItems.map(item => (
                    <div key={item._id} className="glass-card" style={{ opacity: item.isAvailable ? 1 : 0.6, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                      {/* Image always at top */}
                      <div style={{ width: '100%', height: 160, overflow: 'hidden', background: 'var(--bg-tertiary)', position: 'relative', flexShrink: 0 }}>
                        <img
                          src={item.image
                            ? (item.image.startsWith('http') ? item.image : `${import.meta.env.VITE_BACKEND_URL}${item.image}`)
                            : (item.isVeg
                                ? 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80'
                                : 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80')}
                          alt={item.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          onError={e => {
                            e.target.src = item.isVeg
                              ? 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80'
                              : 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80';
                          }}
                        />
                        {!item.isAvailable && (
                          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.8rem', background: 'rgba(0,0,0,0.6)', padding: '4px 12px', borderRadius: 20 }}>UNAVAILABLE</span>
                          </div>
                        )}
                      </div>
                      <div style={{ padding: 16, flex: 1 }}>
                        <div className="flex-between" style={{ marginBottom: 8 }}>
                          <div className="flex gap-2" style={{ alignItems: 'center' }}>
                            <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} />
                            <h4 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{item.name}</h4>
                          </div>
                          <div className="flex gap-1">
                            <button className="btn-icon btn-ghost sm" onClick={() => handleToggle(item._id)} title={item.isAvailable ? 'Hide' : 'Show'}>
                              {item.isAvailable ? <HiOutlineEye size={16} /> : <HiOutlineEyeOff size={16} />}
                            </button>
                            <button className="btn-icon btn-ghost sm" onClick={() => { setEditData(item); setShowModal('item'); }}>
                              <HiOutlinePencil size={16} />
                            </button>
                            <button className="btn-icon btn-ghost sm" onClick={() => handleDeleteItem(item._id)} style={{ color: 'var(--danger)' }}>
                              <HiOutlineTrash size={16} />
                            </button>
                          </div>
                        </div>
                        {item.description && <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10, lineHeight: 1.4 }}>{item.description}</p>}
                        <div className="flex-between" style={{ marginTop: 'auto' }}>
                          <div>
                            <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent)' }}>₹{item.price}</span>
                            {item.discountPrice > 0 && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textDecoration: 'line-through', marginLeft: 8 }}>₹{item.discountPrice}</span>}
                          </div>
                          <div className="flex gap-1">
                            {item.tags?.map(t => <span key={t} className="badge badge-accent">{t}</span>)}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {items.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">🍕</div>
              <div className="empty-state-title">No menu items yet</div>
              <div className="empty-state-text">Create a category first, then add your delicious dishes!</div>
              <button className="btn btn-primary" onClick={() => setShowModal('category')}><HiOutlinePlus /> Create Category</button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'categories' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
          {categories.map(cat => (
            <div key={cat._id} className="glass-card" style={{ padding: 20 }}>
              <div className="flex-between">
                <h4 style={{ fontWeight: 600 }}>{cat.name}</h4>
                <button className="btn-icon btn-ghost sm" onClick={() => { setEditData(cat); setShowModal('category'); }}>
                  <HiOutlinePencil size={16} />
                </button>
              </div>
              {cat.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 6 }}>{cat.description}</p>}
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>
                {items.filter(i => (i.categoryId?._id || i.categoryId) === cat._id).length} items
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      {showModal === 'category' && <CategoryModal data={editData} onSave={handleSaveCategory} onClose={() => { setShowModal(null); setEditData(null); }} />}
      
      {/* Item Modal */}
      {showModal === 'item' && <ItemModal data={editData} categories={categories} onSave={handleSaveItem} onClose={() => { setShowModal(null); setEditData(null); }} />}
    </div>
  );
}

function CategoryModal({ data, onSave, onClose }) {
  const [form, setForm] = useState({ name: data?.name || '', description: data?.description || '' });
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Category</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="input-group">
            <label>Name</label>
            <input className="input" placeholder="e.g. Starters" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
          </div>
          <div className="input-group">
            <label>Description</label>
            <input className="input" placeholder="Optional description" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
          </div>
          <button className="btn btn-primary" onClick={() => onSave(form)} style={{ width: '100%' }}>Save Category</button>
        </div>
      </div>
    </div>
  );
}

function ItemModal({ data, categories, onSave, onClose }) {
  const [form, setForm] = useState({
    name: data?.name || '', description: data?.description || '',
    price: data?.price || '', discountPrice: data?.discountPrice || '',
    categoryId: data?.categoryId?._id || data?.categoryId || categories[0]?._id || '',
    isVeg: data?.isVeg ?? true, preparationTime: data?.preparationTime || 15,
    tags: data?.tags?.join(', ') || '', image: data?.image || ''
  });
  const [uploading, setUploading] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    const res = await api.uploadImage(file);
    if (res.success) setForm({ ...form, image: res.data.url });
    else toast.error(res.message || 'Image upload failed');
    setUploading(false);
  };

  const handleSubmit = () => {
    if (!form.name || !form.price || !form.categoryId) { toast.error('Name, price, and category are required'); return; }
    onSave({
      ...form, price: Number(form.price),
      discountPrice: form.discountPrice ? Number(form.discountPrice) : 0,
      preparationTime: Number(form.preparationTime),
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean)
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Menu Item</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          
          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <div style={{ width: 100, height: 100, background: 'var(--bg-tertiary)', borderRadius: '12px', border: '1px dashed var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
              {form.image ? (
                <img src={form.image.startsWith('http') ? form.image : `${import.meta.env.VITE_BACKEND_URL}${form.image}`} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No Image</span>
              )}
              {uploading && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>...</div>}
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Item Image</label>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="input" style={{ padding: '8px' }} />
            </div>
          </div>

          <div className="input-group">
            <label>Item Name *</label>
            <input className="input" placeholder="Butter Chicken" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
          </div>
          <div className="input-group">
            <label>Description</label>
            <textarea className="input textarea" placeholder="Creamy tomato-based curry..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} style={{ minHeight: 60 }} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Price (₹) *</label>
              <input className="input" type="number" placeholder="350" value={form.price} onChange={e => setForm({...form, price: e.target.value})} />
            </div>
            <div className="input-group">
              <label>Discount Price (₹)</label>
              <input className="input" type="number" placeholder="Optional" value={form.discountPrice} onChange={e => setForm({...form, discountPrice: e.target.value})} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Category *</label>
              <select className="input select" value={form.categoryId} onChange={e => setForm({...form, categoryId: e.target.value})}>
                {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div className="input-group">
              <label>Prep Time (min)</label>
              <input className="input" type="number" value={form.preparationTime} onChange={e => setForm({...form, preparationTime: e.target.value})} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'end' }}>
            <div className="input-group">
              <label>Tags (comma separated)</label>
              <input className="input" placeholder="bestseller, spicy, new" value={form.tags} onChange={e => setForm({...form, tags: e.target.value})} />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className={`btn ${form.isVeg ? 'btn-success' : 'btn-ghost'} btn-sm`} style={{ flex: 1 }} onClick={() => setForm({...form, isVeg: true})}>🟢 Veg</button>
              <button className={`btn ${!form.isVeg ? 'btn-danger' : 'btn-ghost'} btn-sm`} style={{ flex: 1 }} onClick={() => setForm({...form, isVeg: false})}>🔴 Non-Veg</button>
            </div>
          </div>
          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%', color: '#fff' }}>
            {data ? 'Update Item' : 'Add Item'}
          </button>
        </div>
      </div>
    </div>
  );
}

