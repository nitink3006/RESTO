import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineEyeOff, HiOutlineX, HiOutlineStar, HiOutlineSparkles, HiOutlineInformationCircle, HiOutlineClipboardList, HiOutlineSearch } from 'react-icons/hi';
import { useSocket } from '../context/SocketContext';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';

export default function MenuManagement() {
  const { user, restaurant } = useAuth();
  const { activeBranch } = useBranch();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [combos, setCombos] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [activeTab, setActiveTab] = useState('items');
  const [inventory, setInventory] = useState([]);
  const [showModal, setShowModal] = useState(null);
  const [editData, setEditData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const { socket } = useSocket();

  useEffect(() => { if (activeBranch?._id) loadData(); }, [activeBranch]);

  useEffect(() => {
    if (socket && activeBranch) {
      const handleUpdate = () => loadData();
      socket.on('menuUpdate', handleUpdate);
      return () => {
        socket.off('menuUpdate', handleUpdate);
      };
    }
  }, [socket, activeBranch]);

  const loadData = async () => {
    const [catRes, itemRes, comboRes, couponRes, invRes] = await Promise.all([
      api.getCategories(activeBranch._id),
      api.getMenuItems(activeBranch._id),
      api.getCombos(activeBranch._id),
      api.getCoupons(activeBranch._id),
      api.getInventory(activeBranch._id)
    ]);
    if (catRes.success) setCategories(catRes.data);
    if (itemRes.success) setItems(itemRes.data);
    if (comboRes.success) setCombos(comboRes.data);
    if (couponRes.success) setCoupons(couponRes.data);
    if (invRes?.success) setInventory(invRes.data);
    setLoading(false);
  };

  const handleSaveRecipe = async (menuItemId, recipe) => {
    const res = await api.updateRecipe(menuItemId, recipe);
    if (res.success) {
      toast.success('Recipe saved! Stock will deduct automatically on sale.');
      loadData();
      setShowModal(null);
      setEditData(null);
    } else {
      toast.error(res.message || 'Failed to save recipe');
    }
  };

  const handleSaveCategory = async (data) => {
    const res = editData
      ? await api.updateCategory(editData._id, data)
      : await api.createCategory(activeBranch._id, data);
    if (res.success) { toast.success(editData ? 'Category updated!' : 'Category created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleSaveItem = async (data) => {
    const res = editData
      ? await api.updateMenuItem(editData._id, data)
      : await api.createMenuItem(activeBranch._id, data);
    if (res.success) { toast.success(editData ? 'Item updated!' : 'Item created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleSaveOverride = async (data) => {
    const res = await api.updateBranchOverride(editData._id, { ...data, branchId: activeBranch._id });
    if (res.success) { toast.success('Branch override saved!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleToggle = async (id) => {
    const res = await api.toggleAvailability(id);
    if (res.success) { toast.success('Availability toggled'); loadData(); }
  };

  const handleToggleMealOfDay = async (id) => {
    const res = await api.toggleMealOfDay(id);
    if (res.success) { toast.success(res.data.isMealOfDay ? 'Set as Meal of the Day!' : 'Removed from Meal of the Day'); loadData(); }
  };

  const handleDeleteItem = async (id) => {
    if (!confirm('Delete this item?')) return;
    const res = await api.deleteMenuItem(id);
    if (res.success) { toast.success('Item deleted'); loadData(); }
  };

  const handleSaveCombo = async (data) => {
    const res = editData
      ? await api.updateCombo(editData._id, data)
      : await api.createCombo(activeBranch._id, data);
    if (res.success) { toast.success(editData ? 'Combo updated!' : 'Combo created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleDeleteCombo = async (id) => {
    if (!confirm('Delete this combo?')) return;
    const res = await api.deleteCombo(id);
    if (res.success) { toast.success('Combo deleted'); loadData(); }
  };

  const handleSaveCoupon = async (data) => {
    const res = editData
      ? await api.updateCoupon(editData._id, data)
      : await api.createCoupon(activeBranch._id, data);
    if (res.success) { toast.success(editData ? 'Coupon updated!' : 'Coupon created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleDeleteCoupon = async (id) => {
    if (!confirm('Delete this coupon?')) return;
    const res = await api.deleteCoupon(id);
    if (res.success) { toast.success('Coupon deleted'); loadData(); }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  const isBranch = !!activeBranch?.hqId;

  return (
    <div className="animate-fadeIn">
      {isBranch && (
        <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.2)', padding: '12px 16px', borderRadius: 12, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
          <HiOutlineInformationCircle size={24} className="text-accent" />
          <div style={{ color: 'var(--text-primary)', fontSize: '0.9rem' }}>
            <strong>Branch Override Mode:</strong> You are managing <b>{activeBranch.name}</b>. You can override HQ items, OR add entirely new items/combos just for this branch.
          </div>
        </div>
      )}

      <div className="flex-between" style={{ marginBottom: 32 }}>
        <div>
          <h1 className="page-title">Menu Management</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{categories.length} categories • {items.length} items</p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 250 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              className="input" 
              placeholder="Search items, combos..." 
              value={search} 
              onChange={e => setSearch(e.target.value)} 
              style={{ paddingLeft: 36 }} 
            />
          </div>
        {['owner', 'manager'].includes(user?.role) && (
          <div className="flex gap-2">
            <button className="btn btn-secondary" onClick={() => { setEditData(null); setShowModal('category'); }}>
              <HiOutlinePlus /> Category
            </button>
            <button className="btn btn-secondary" onClick={() => { setEditData(null); setShowModal('coupon'); }}>
              🎟️ Coupon
            </button>
            <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('combo'); }}>
              <HiOutlineSparkles /> Combo
            </button>
            <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('item'); }}>
              <HiOutlinePlus /> Add Item
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1" style={{ marginBottom: 24 }}>
        {['items', 'combos', 'categories', 'coupons'].map(tab => (
          <button key={tab} className={`btn ${activeTab === tab ? 'btn-primary' : 'btn-ghost'} btn-sm`}
            onClick={() => setActiveTab(tab)} style={{ textTransform: 'capitalize' }}>
            {tab === 'combos' ? `🔥 ${tab}` : tab === 'coupons' ? `🎟️ ${tab}` : tab} 
            {(tab === 'combos' && combos.length > 0) ? `(${combos.length})` : ''}
            {(tab === 'coupons' && coupons.length > 0) ? `(${coupons.length})` : ''}
          </button>
        ))}
      </div>

      {activeTab === 'items' && (
        <div>
          {categories.map(cat => {
            const catItems = items.filter(i => (i.categoryId?._id === cat._id || i.categoryId === cat._id) && i.name.toLowerCase().includes(search.toLowerCase()));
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
                            {['owner', 'manager'].includes(user?.role) && (
                              <>
                                {!isBranch && (
                                  <>
                                    <button className="btn-icon btn-ghost sm" onClick={() => handleToggleMealOfDay(item._id)} title={item.isMealOfDay ? 'Remove Special' : 'Set as Special'} style={{ color: item.isMealOfDay ? '#f59e0b' : undefined }}>
                                      <HiOutlineStar size={16} />
                                    </button>
                                    <button className="btn-icon btn-ghost sm" onClick={() => handleToggle(item._id)} title={item.isAvailable ? 'Hide' : 'Show'}>
                                      {item.isAvailable ? <HiOutlineEye size={16} /> : <HiOutlineEyeOff size={16} />}
                                    </button>
                                    <button className="btn-icon btn-ghost sm" onClick={() => { setEditData(item); setShowModal('recipe'); }} title="Manage Recipe" style={{ color: 'var(--success)' }}>
                                      <HiOutlineClipboardList size={16} />
                                    </button>
                                  </>
                                )}
                                <button className="btn-icon btn-ghost sm" onClick={() => { setEditData(item); setShowModal('item'); }} title={isBranch ? "Branch Overrides" : "Edit Item"}>
                                  <HiOutlinePencil size={16} />
                                </button>
                                {!isBranch && (
                                  <button className="btn-icon btn-ghost sm" onClick={() => handleDeleteItem(item._id)} style={{ color: 'var(--danger)' }}>
                                    <HiOutlineTrash size={16} />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        {item.description && <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10, lineHeight: 1.4 }}>{item.description}</p>}
                        {item.isMealOfDay && <span className="badge" style={{ background: 'linear-gradient(135deg,#f59e0b,#f97316)', color: '#fff', marginBottom: 8, display: 'inline-flex', gap: 4 }}>⭐ Today's Special</span>}
                        <div className="flex-between" style={{ marginTop: 'auto' }}>
                          <div>
                            <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent)' }}>₹{item.price}</span>
                            {item.discountPrice > 0 && <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textDecoration: 'line-through', marginLeft: 8 }}>₹{item.discountPrice}</span>}
                          </div>
                          <div className="flex gap-1">
                            {item.tags?.map(t => <span key={t} className="badge badge-accent">{t}</span>)}
                            {item.customizations?.length > 0 && <span className="badge" style={{ background: 'var(--info-bg)', color: 'var(--info)' }}>🧂 Customizable</span>}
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

      {/* Combos Tab */}
      {activeTab === 'combos' && (
        <div>
          {combos.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">🔥</div>
              <div className="empty-state-title">No combos yet</div>
              <div className="empty-state-text">Create combo deals to boost sales!</div>
              <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('combo'); }}><HiOutlinePlus /> Create Combo</button>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {combos.map(combo => (
              <div key={combo._id} className="glass-card" style={{ padding: 20 }}>
                <div className="flex-between" style={{ marginBottom: 8 }}>
                  <div className="flex gap-2" style={{ alignItems: 'center' }}>
                    <div className={`veg-indicator ${combo.isVeg ? 'veg' : 'nonveg'}`} />
                    <h4 style={{ fontWeight: 700 }}>{combo.name}</h4>
                  </div>
                  <div className="flex gap-1">
                    {['owner', 'manager'].includes(user?.role) && (
                      <>
                        <button className="btn-icon btn-ghost sm" onClick={() => { setEditData(combo); setShowModal('combo'); }}><HiOutlinePencil size={16} /></button>
                        <button className="btn-icon btn-ghost sm" onClick={() => handleDeleteCombo(combo._id)} style={{ color: 'var(--danger)' }}><HiOutlineTrash size={16} /></button>
                      </>
                    )}
                  </div>
                </div>
                {combo.description && <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 8 }}>{combo.description}</p>}
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                  {combo.items?.map(ci => ci.menuItemId?.name || 'Item').join(' + ')}
                </div>
                <div className="flex gap-2" style={{ alignItems: 'baseline' }}>
                  <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--accent)' }}>₹{combo.comboPrice}</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>₹{combo.originalPrice}</span>
                  <span className="badge badge-success" style={{ fontSize: '0.65rem' }}>Save ₹{combo.originalPrice - combo.comboPrice}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'categories' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
          {categories.filter(c => c.name.toLowerCase().includes(search.toLowerCase())).map(cat => (
            <div key={cat._id} className="glass-card" style={{ padding: 20 }}>
              <div className="flex-between">
                <h4 style={{ fontWeight: 600 }}>{cat.name}</h4>
                {!isBranch && ['owner', 'manager'].includes(user?.role) && (
                  <button className="btn-icon btn-ghost sm" onClick={() => { setEditData(cat); setShowModal('category'); }}>
                    <HiOutlinePencil size={16} />
                  </button>
                )}
              </div>
              {cat.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 6 }}>{cat.description}</p>}
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>
                {items.filter(i => (i.categoryId?._id || i.categoryId) === cat._id).length} items
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'coupons' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {coupons.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <div className="empty-state-icon">🎟️</div>
              <div className="empty-state-title">No coupons yet</div>
              <div className="empty-state-text">Create promo codes to attract more customers!</div>
              <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('coupon'); }}><HiOutlinePlus /> Create Coupon</button>
            </div>
          )}
          {coupons.map(coupon => (
            <div key={coupon._id} className="glass-card" style={{ padding: 20 }}>
              <div className="flex-between" style={{ marginBottom: 12 }}>
                <div className="badge badge-accent" style={{ fontSize: '1rem', letterSpacing: '2px', fontFamily: 'monospace' }}>
                  {coupon.code}
                </div>
                <div className="flex gap-1">
                  {['owner', 'manager'].includes(user?.role) && (
                    <>
                      <button className="btn-icon btn-ghost sm" onClick={() => { setEditData(coupon); setShowModal('coupon'); }}><HiOutlinePencil size={16} /></button>
                      <button className="btn-icon btn-ghost sm" onClick={() => handleDeleteCoupon(coupon._id)} style={{ color: 'var(--danger)' }}><HiOutlineTrash size={16} /></button>
                    </>
                  )}
                </div>
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>
                {coupon.discountType === 'flat' ? `₹${coupon.discountValue} OFF` : `${coupon.discountValue}% OFF`}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {coupon.minOrderValue > 0 && <div>Min Order: ₹{coupon.minOrderValue}</div>}
                {coupon.discountType === 'percentage' && coupon.maxDiscount > 0 && <div>Up to ₹{coupon.maxDiscount} max</div>}
                <div style={{ marginTop: 8, color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                  Used: {coupon.usedCount} {coupon.usageLimit > 0 ? `/ ${coupon.usageLimit}` : ''}
                </div>
                {coupon.expiryDate && (
                  <div style={{ marginTop: 4, color: new Date(coupon.expiryDate) < new Date() ? 'var(--danger)' : 'var(--warning)', fontSize: '0.75rem', fontWeight: 600 }}>
                    {new Date(coupon.expiryDate) < new Date() ? 'Expired' : `Expires: ${new Date(coupon.expiryDate).toLocaleDateString()}`}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      {showModal === 'category' && <CategoryModal data={editData} onSave={handleSaveCategory} onClose={() => { setShowModal(null); setEditData(null); }} />}
      
      {/* Item Modal */}
      {showModal === 'item' && (
        isBranch ? (
          <BranchOverrideModal data={editData} activeBranch={activeBranch} onSave={handleSaveOverride} onClose={() => { setShowModal(null); setEditData(null); }} />
        ) : (
          <ItemModal data={editData} categories={categories} allItems={items} onSave={handleSaveItem} onClose={() => { setShowModal(null); setEditData(null); }} />
        )
      )}

      {/* Combo Modal */}
      {showModal === 'combo' && <ComboModal data={editData} items={items} onSave={handleSaveCombo} onClose={() => { setShowModal(null); setEditData(null); }} />}

      {/* Coupon Modal */}
      {showModal === 'coupon' && <CouponModal data={editData} onSave={handleSaveCoupon} onClose={() => { setShowModal(null); setEditData(null); }} />}

      {/* Recipe Modal */}
      {showModal === 'recipe' && <RecipeModal data={editData} inventory={inventory} onSave={handleSaveRecipe} onClose={() => { setShowModal(null); setEditData(null); }} />}
    </div>
  );
}

function RecipeModal({ data, inventory, onSave, onClose }) {
  const [recipe, setRecipe] = useState(data?.recipe || []);

  const handleAddItem = (invId) => {
    if (recipe.find(r => r.inventoryItemId === invId)) return;
    setRecipe([...recipe, { inventoryItemId: invId, quantityRequired: 1 }]);
  };

  const handleUpdateQuantity = (idx, qty) => {
    const updated = [...recipe];
    updated[idx].quantityRequired = qty;
    setRecipe(updated);
  };

  const handleRemove = (idx) => {
    setRecipe(recipe.filter((_, i) => i !== idx));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <h3 className="modal-title">Recipe: {data?.name}</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <div style={{ padding: 20 }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 20 }}>
            Map raw materials to this item. When this item is sold, the inventory stock will automatically deduct.
          </p>
          
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Select Raw Material to Add</label>
            <Dropdown 
              value=""
              onChange={val => { if (val) handleAddItem(val); }}
              placeholder="-- Choose from Inventory --"
              options={[
                { label: '-- Choose from Inventory --', value: '' },
                ...inventory.map(inv => ({ label: `${inv.name} (${inv.unit})`, value: inv._id }))
              ]}
            />
          </div>

          <div style={{ background: 'var(--bg-secondary)', borderRadius: 12, padding: 16, border: '1px solid var(--glass-border-dark)', minHeight: 150 }}>
            {recipe.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem', padding: 20 }}>No raw materials added yet.</div>
            ) : (
              recipe.map((r, idx) => {
                const invItem = inventory.find(i => i._id === r.inventoryItemId) || {};
                return (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                    <div style={{ flex: 1, fontWeight: 600 }}>{invItem.name || 'Unknown Item'}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input 
                        type="number" 
                        step="0.01"
                        className="input" 
                        style={{ width: 80, padding: '6px 10px' }} 
                        value={r.quantityRequired} 
                        onChange={e => handleUpdateQuantity(idx, Number(e.target.value))} 
                      />
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', width: 30 }}>{invItem.unit}</span>
                    </div>
                    <button className="btn-icon btn-ghost sm" onClick={() => handleRemove(idx)} style={{ color: 'var(--danger)' }}>
                      <HiOutlineTrash size={16} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <button className="btn btn-primary" onClick={() => onSave(data._id, recipe)} style={{ width: '100%', marginTop: 24 }}>
            Save Recipe Engine
          </button>
        </div>
      </div>
    </div>
  );
}

function CategoryModal({ data, onSave, onClose }) {
  const [form, setForm] = useState({ 
    name: data?.name || '', 
    description: data?.description || '',
    availableFrom: data?.availableFrom || '',
    availableTo: data?.availableTo || ''
  });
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Available From (Optional)</label>
              <input className="input" type="time" value={form.availableFrom} onChange={e => setForm({...form, availableFrom: e.target.value})} />
            </div>
            <div className="input-group">
              <label>Available To (Optional)</label>
              <input className="input" type="time" value={form.availableTo} onChange={e => setForm({...form, availableTo: e.target.value})} />
            </div>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            * Leave times empty if available all day. E.g. set 08:00 to 11:00 for Breakfast.
          </div>
          <button className="btn btn-primary" onClick={() => onSave(form)} style={{ width: '100%' }}>Save Category</button>
        </div>
      </div>
    </div>
  );
}

function ItemModal({ data, categories, allItems, onSave, onClose }) {
  const [form, setForm] = useState({
    name: data?.name || '', description: data?.description || '',
    price: data?.price || '', discountPrice: data?.discountPrice || '',
    categoryId: data?.categoryId?._id || data?.categoryId || categories[0]?._id || '',
    isVeg: data?.isVeg ?? true, preparationTime: data?.preparationTime || 15,
    tags: data?.tags?.join(', ') || '', image: data?.image || '',
    spiceLevel: data?.spiceLevel || 0,
    calories: data?.calories || '',
    ingredients: data?.ingredients?.join(', ') || '',
    allergens: data?.allergens || [],
    pairsWith: data?.pairsWith?.map(p => p._id || p) || [],
    customizations: data?.customizations || []
  });
  const [uploading, setUploading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const allergenOptions = ['Nuts', 'Dairy', 'Gluten', 'Soy', 'Eggs', 'Shellfish', 'Peanuts'];

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    const res = await api.uploadImage(file);
    if (res.success) setForm({ ...form, image: res.data.url });
    else toast.error(res.message || 'Image upload failed');
    setUploading(false);
  };

  const addCustomization = () => {
    setForm({ ...form, customizations: [...form.customizations, { name: '', required: false, maxSelect: 1, options: [{ label: '', price: 0 }] }] });
  };

  const updateCustomization = (idx, field, value) => {
    const c = [...form.customizations];
    c[idx] = { ...c[idx], [field]: value };
    setForm({ ...form, customizations: c });
  };

  const addOption = (cIdx) => {
    const c = [...form.customizations];
    c[cIdx].options = [...c[cIdx].options, { label: '', price: 0 }];
    setForm({ ...form, customizations: c });
  };

  const updateOption = (cIdx, oIdx, field, value) => {
    const c = [...form.customizations];
    c[cIdx].options[oIdx] = { ...c[cIdx].options[oIdx], [field]: value };
    setForm({ ...form, customizations: c });
  };

  const removeCustomization = (idx) => {
    setForm({ ...form, customizations: form.customizations.filter((_, i) => i !== idx) });
  };

  const handleSubmit = () => {
    if (!form.name || !form.price || !form.categoryId) { toast.error('Name, price, and category are required'); return; }
    onSave({
      ...form, price: Number(form.price),
      discountPrice: form.discountPrice ? Number(form.discountPrice) : 0,
      preparationTime: Number(form.preparationTime),
      calories: form.calories ? Number(form.calories) : 0,
      spiceLevel: Number(form.spiceLevel),
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
      ingredients: form.ingredients.split(',').map(t => t.trim()).filter(Boolean),
      customizations: form.customizations.filter(c => c.name && c.options.some(o => o.label))
    });
  };

  const otherItems = (allItems || []).filter(i => i._id !== data?._id);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600, maxHeight: '90vh', overflowY: 'auto' }}>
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
              <Dropdown 
                value={form.categoryId} 
                onChange={val => setForm({...form, categoryId: val})}
                options={[
                  ...categories.map(c => ({ label: c.name, value: c._id }))
                ]}
              />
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

          {/* Spice Level */}
          <div className="input-group">
            <label>🌶️ Spice Level</label>
            <div className="flex gap-1">
              {[{v:0,l:'None'},{v:1,l:'Mild 🌶️'},{v:2,l:'Medium 🌶️🌶️'},{v:3,l:'Hot 🌶️🌶️🌶️'}].map(s => (
                <button key={s.v} className={`btn ${form.spiceLevel == s.v ? 'btn-primary' : 'btn-ghost'} btn-sm`} onClick={() => setForm({...form, spiceLevel: s.v})}>{s.l}</button>
              ))}
            </div>
          </div>

          {/* Pairs With */}
          {otherItems.length > 0 && (
            <div className="input-group">
              <label>🤝 Goes Well With (Recommendations)</label>
              <div className="flex gap-1" style={{ flexWrap: 'wrap' }}>
                {otherItems.map(oi => (
                  <button key={oi._id} className={`btn ${form.pairsWith.includes(oi._id) ? 'btn-primary' : 'btn-ghost'} btn-sm`}
                    onClick={() => setForm({...form, pairsWith: form.pairsWith.includes(oi._id) ? form.pairsWith.filter(id => id !== oi._id) : [...form.pairsWith, oi._id]})}>
                    {oi.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Advanced Toggle */}
          <button className="btn btn-ghost btn-sm" onClick={() => setShowAdvanced(!showAdvanced)} style={{ alignSelf: 'flex-start' }}>
            {showAdvanced ? '▼' : '▶'} Advanced (Nutrition, Allergens, Customizations)
          </button>

          {showAdvanced && (
            <>
              {/* Nutrition */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="input-group">
                  <label>🔥 Calories (kcal)</label>
                  <input className="input" type="number" placeholder="350" value={form.calories} onChange={e => setForm({...form, calories: e.target.value})} />
                </div>
                <div className="input-group">
                  <label>🥗 Ingredients</label>
                  <input className="input" placeholder="tomato, cream, spices" value={form.ingredients} onChange={e => setForm({...form, ingredients: e.target.value})} />
                </div>
              </div>

              {/* Allergens */}
              <div className="input-group">
                <label>⚠️ Allergens</label>
                <div className="flex gap-1" style={{ flexWrap: 'wrap' }}>
                  {allergenOptions.map(a => (
                    <button key={a} className={`btn ${form.allergens.includes(a) ? 'btn-warning' : 'btn-ghost'} btn-sm`}
                      onClick={() => setForm({...form, allergens: form.allergens.includes(a) ? form.allergens.filter(x => x !== a) : [...form.allergens, a]})}>
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              {/* Customizations */}
              <div className="input-group">
                <label>🧂 Customizations / Add-ons</label>
                {form.customizations.map((c, cIdx) => (
                  <div key={cIdx} style={{ background: 'var(--bg-tertiary)', borderRadius: 12, padding: 12, marginBottom: 8, border: '1px solid var(--glass-border-dark)' }}>
                    <div className="flex-between" style={{ marginBottom: 8 }}>
                      <input className="input" placeholder="Group name (e.g. Spice Level)" value={c.name} onChange={e => updateCustomization(cIdx, 'name', e.target.value)} style={{ flex: 1, marginRight: 8 }} />
                      <button className="btn-icon btn-ghost sm" onClick={() => removeCustomization(cIdx)} style={{ color: 'var(--danger)' }}><HiOutlineTrash size={14} /></button>
                    </div>
                    <div className="flex gap-2" style={{ marginBottom: 8, fontSize: '0.75rem' }}>
                      <label className="flex gap-1" style={{ alignItems: 'center' }}>
                        <input type="checkbox" checked={c.required} onChange={e => updateCustomization(cIdx, 'required', e.target.checked)} /> Required
                      </label>
                      <label className="flex gap-1" style={{ alignItems: 'center' }}>
                        Max select: <input type="number" className="input" value={c.maxSelect} onChange={e => updateCustomization(cIdx, 'maxSelect', Number(e.target.value))} style={{ width: 50, padding: '4px 6px' }} />
                      </label>
                    </div>
                    {c.options.map((o, oIdx) => (
                      <div key={oIdx} className="flex gap-1" style={{ marginBottom: 4 }}>
                        <input className="input" placeholder="Option label" value={o.label} onChange={e => updateOption(cIdx, oIdx, 'label', e.target.value)} style={{ flex: 1 }} />
                        <input className="input" type="number" placeholder="+₹" value={o.price} onChange={e => updateOption(cIdx, oIdx, 'price', Number(e.target.value))} style={{ width: 80 }} />
                      </div>
                    ))}
                    <button className="btn btn-ghost btn-sm" onClick={() => addOption(cIdx)} style={{ fontSize: '0.72rem' }}>+ Add Option</button>
                  </div>
                ))}
                <button className="btn btn-secondary btn-sm" onClick={addCustomization}>+ Add Customization Group</button>
              </div>
            </>
          )}

          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%', color: '#fff' }}>
            {data ? 'Update Item' : 'Add Item'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ComboModal({ data, items, onSave, onClose }) {
  const [form, setForm] = useState({
    name: data?.name || '', description: data?.description || '',
    comboPrice: data?.comboPrice || '',
    items: data?.items?.map(i => ({ menuItemId: i.menuItemId?._id || i.menuItemId, quantity: i.quantity || 1 })) || [],
    image: data?.image || '', tags: data?.tags?.join(', ') || '',
    validFrom: data?.validFrom || '', validTo: data?.validTo || ''
  });

  const toggleItem = (itemId) => {
    const exists = form.items.find(i => i.menuItemId === itemId);
    if (exists) {
      setForm({ ...form, items: form.items.filter(i => i.menuItemId !== itemId) });
    } else {
      setForm({ ...form, items: [...form.items, { menuItemId: itemId, quantity: 1 }] });
    }
  };

  const selectedTotal = form.items.reduce((sum, ci) => {
    const mi = items.find(i => i._id === ci.menuItemId);
    return sum + (mi ? (mi.discountPrice > 0 ? mi.discountPrice : mi.price) * ci.quantity : 0);
  }, 0);

  const handleSubmit = () => {
    if (!form.name || !form.comboPrice || form.items.length < 2) {
      toast.error('Name, price, and at least 2 items are required'); return;
    }
    onSave({
      ...form, comboPrice: Number(form.comboPrice),
      tags: form.tags.split(',').map(t => t.trim()).filter(Boolean)
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Combo Deal 🔥</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="input-group">
            <label>Combo Name *</label>
            <input className="input" placeholder="Lunch Thali Special" value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
          </div>
          <div className="input-group">
            <label>Description</label>
            <input className="input" placeholder="Complete meal with dal, rice, roti..." value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
          </div>

          {/* Item Picker */}
          <div className="input-group">
            <label>Select Items * (min 2)</label>
            <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid var(--glass-border-dark)', borderRadius: 12, padding: 8 }}>
              {items.filter(i => i.isAvailable).map(item => {
                const selected = form.items.find(i => i.menuItemId === item._id);
                return (
                  <div key={item._id} onClick={() => toggleItem(item._id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, cursor: 'pointer', background: selected ? 'var(--accent-glow)' : 'transparent', marginBottom: 2 }}>
                    <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 14, height: 14, flexShrink: 0 }} />
                    <span style={{ flex: 1, fontSize: '0.85rem', fontWeight: selected ? 700 : 400 }}>{item.name}</span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                    {selected && <span style={{ color: 'var(--accent)', fontWeight: 700 }}>✓</span>}
                  </div>
                );
              })}
            </div>
            {form.items.length > 0 && (
              <div style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {form.items.length} items selected • Individual total: <strong>₹{selectedTotal}</strong>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Combo Price (₹) *</label>
              <input className="input" type="number" placeholder="299" value={form.comboPrice} onChange={e => setForm({...form, comboPrice: e.target.value})} />
            </div>
            <div className="input-group">
              <label>Tags</label>
              <input className="input" placeholder="lunch, value" value={form.tags} onChange={e => setForm({...form, tags: e.target.value})} />
            </div>
          </div>

          {selectedTotal > 0 && form.comboPrice > 0 && (
            <div style={{ background: 'var(--success-bg)', border: '1px solid var(--success)', borderRadius: 12, padding: '10px 14px', fontSize: '0.85rem', fontWeight: 600, color: 'var(--success)' }}>
              💰 Customer saves ₹{(selectedTotal - Number(form.comboPrice)).toFixed(0)} ({Math.round((1 - Number(form.comboPrice) / selectedTotal) * 100)}% off)
            </div>
          )}

          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%', color: '#fff' }}>
            {data ? 'Update Combo' : 'Create Combo'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CouponModal({ data, onSave, onClose }) {
  const [form, setForm] = useState({
    code: data?.code || '',
    discountType: data?.discountType || 'percentage',
    discountValue: data?.discountValue || '',
    minOrderValue: data?.minOrderValue || 0,
    maxDiscount: data?.maxDiscount || 0,
    usageLimit: data?.usageLimit || 0,
    expiryDate: data?.expiryDate ? new Date(data.expiryDate).toISOString().split('T')[0] : ''
  });

  const handleSubmit = () => {
    if (!form.code || !form.discountValue) { toast.error('Code and Discount Value are required'); return; }
    onSave({
      ...form, 
      discountValue: Number(form.discountValue),
      minOrderValue: Number(form.minOrderValue),
      maxDiscount: Number(form.maxDiscount),
      usageLimit: Number(form.usageLimit),
      expiryDate: form.expiryDate ? new Date(form.expiryDate).toISOString() : null
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Coupon 🎟️</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="input-group">
            <label>Promo Code *</label>
            <input className="input" placeholder="WELCOME50" value={form.code} onChange={e => setForm({...form, code: e.target.value.toUpperCase()})} style={{ textTransform: 'uppercase', letterSpacing: '2px', fontWeight: 700 }} />
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Discount Type</label>
              <Dropdown 
                value={form.discountType} 
                onChange={val => setForm({...form, discountType: val})}
                options={[
                  { label: 'Percentage (%)', value: 'percentage' },
                  { label: 'Flat Amount (₹)', value: 'flat' }
                ]}
              />
            </div>
            <div className="input-group">
              <label>Value * {form.discountType === 'percentage' ? '(%)' : '(₹)'}</label>
              <input className="input" type="number" placeholder={form.discountType === 'percentage' ? '20' : '150'} value={form.discountValue} onChange={e => setForm({...form, discountValue: e.target.value})} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Min Order Value (₹)</label>
              <input className="input" type="number" placeholder="500" value={form.minOrderValue} onChange={e => setForm({...form, minOrderValue: e.target.value})} />
            </div>
            {form.discountType === 'percentage' && (
              <div className="input-group">
                <label>Max Discount (₹)</label>
                <input className="input" type="number" placeholder="100 (0 for no limit)" value={form.maxDiscount} onChange={e => setForm({...form, maxDiscount: e.target.value})} />
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group">
              <label>Usage Limit</label>
              <input className="input" type="number" placeholder="100 (0 for unlimited)" value={form.usageLimit} onChange={e => setForm({...form, usageLimit: e.target.value})} />
            </div>
            <div className="input-group">
              <label>Expiry Date</label>
              <input className="input" type="date" value={form.expiryDate} onChange={e => setForm({...form, expiryDate: e.target.value})} />
            </div>
          </div>

          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%', color: '#fff', marginTop: 8 }}>
            {data ? 'Update Coupon' : 'Create Coupon'}
          </button>
        </div>
      </div>
    </div>
  );
}

function BranchOverrideModal({ data, activeBranch, onSave, onClose }) {
  const [form, setForm] = useState({
    price: data?.price || '',
    isAvailable: data?.isAvailable ?? true,
    isMealOfDay: data?.isMealOfDay ?? false
  });

  const handleSubmit = () => {
    onSave({
      price: Number(form.price),
      isAvailable: form.isAvailable,
      isMealOfDay: form.isMealOfDay
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <h3 className="modal-title">Branch Overrides</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 20 }}>
          Editing overrides for <strong>{data?.name}</strong> at <strong>{activeBranch?.name}</strong>.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="input-group">
            <label>Local Price (₹)</label>
            <input className="input" type="number" placeholder="Leave empty for HQ price" value={form.price} onChange={e => setForm({...form, price: e.target.value})} />
          </div>
          
          <div className="flex-between" style={{ padding: '12px 16px', background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--glass-border-dark)' }}>
            <label style={{ margin: 0, fontWeight: 600 }}>Available at Branch?</label>
            <input type="checkbox" checked={form.isAvailable} onChange={e => setForm({...form, isAvailable: e.target.checked})} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} />
          </div>

          <div className="flex-between" style={{ padding: '12px 16px', background: 'var(--bg-tertiary)', borderRadius: 12, border: '1px solid var(--glass-border-dark)' }}>
            <label style={{ margin: 0, fontWeight: 600 }}>Mark as Meal of the Day?</label>
            <input type="checkbox" checked={form.isMealOfDay} onChange={e => setForm({...form, isMealOfDay: e.target.checked})} style={{ width: 20, height: 20, accentColor: 'var(--accent)' }} />
          </div>

          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%', color: '#fff', marginTop: 8 }}>
            Save Overrides
          </button>
        </div>
      </div>
    </div>
  );
}

