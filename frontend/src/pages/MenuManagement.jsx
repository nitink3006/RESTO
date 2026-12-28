import React, { useState, useEffect } from 'react';
import { useAuth, BACKEND_URL } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import {
  HiOutlinePlus, HiOutlinePencil, HiOutlineTrash, HiOutlineEye, HiOutlineEyeOff,
  HiOutlineX, HiOutlineStar, HiOutlineSparkles, HiOutlineInformationCircle,
  HiOutlineClipboardList, HiOutlineSearch
} from 'react-icons/hi';
import { UtensilsCrossed, Tag, Layers, Sparkles } from 'lucide-react';
import { useSocket } from '../context/SocketContext';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';
import { useConfirm } from '../components/ConfirmModal';

export default function MenuManagement() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const confirmDialog = useConfirm();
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
    const canManageInventory = ['owner', 'manager', 'superadmin'].includes(user?.role);
    const [catRes, itemRes, comboRes, couponRes, invRes] = await Promise.all([
      api.getCategories(activeBranch._id),
      api.getMenuItems(activeBranch._id),
      api.getCombos(activeBranch._id),
      api.getCoupons(activeBranch._id),
      canManageInventory ? api.getInventory(activeBranch._id) : Promise.resolve({ success: false, data: [] })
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
    const res = editData ? await api.updateCategory(editData._id, data) : await api.createCategory(activeBranch._id, data);
    if (res.success) { toast.success(editData ? 'Category updated!' : 'Category created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleSaveItem = async (data) => {
    const res = editData ? await api.updateMenuItem(editData._id, data) : await api.createMenuItem(activeBranch._id, data);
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
    if (res.success) { toast.success(res.data.isMealOfDay ? 'Set as Special!' : 'Removed from Specials'); loadData(); }
  };

  const handleDeleteItem = async (id) => {
    const ok = await confirmDialog({
      title: 'Delete Menu Item',
      message: 'Remove this dish from your catalog and live QR menu?',
      confirmText: 'Delete Dish',
      variant: 'danger',
    });
    if (!ok) return;
    const res = await api.deleteMenuItem(id);
    if (res.success) { toast.success('Item deleted'); loadData(); }
  };

  const handleSaveCombo = async (data) => {
    const res = editData ? await api.updateCombo(editData._id, data) : await api.createCombo(activeBranch._id, data);
    if (res.success) { toast.success(editData ? 'Combo updated!' : 'Combo created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleDeleteCombo = async (id) => {
    const ok = await confirmDialog({
      title: 'Delete Combo Offer',
      message: 'Guests will no longer see this combo meal on the QR menu.',
      confirmText: 'Delete Combo',
      variant: 'danger',
    });
    if (!ok) return;
    const res = await api.deleteCombo(id);
    if (res.success) { toast.success('Combo deleted'); loadData(); }
  };

  const handleSaveCoupon = async (data) => {
    const res = editData ? await api.updateCoupon(editData._id, data) : await api.createCoupon(activeBranch._id, data);
    if (res.success) { toast.success(editData ? 'Coupon updated!' : 'Coupon created!'); loadData(); setShowModal(null); setEditData(null); }
    else toast.error(res.message);
  };

  const handleDeleteCoupon = async (id) => {
    const ok = await confirmDialog({
      title: 'Delete Coupon Code',
      message: 'Customers will no longer be able to apply this promo code at checkout.',
      confirmText: 'Delete Coupon',
      variant: 'danger',
    });
    if (!ok) return;
    const res = await api.deleteCoupon(id);
    if (res.success) { toast.success('Coupon deleted'); loadData(); }
  };

  if (loading) return <PageLoader sublabel="Loading menu catalog..." />;

  const isBranch = !!activeBranch?.hqId;

  return (
    <div className="animate-fadeIn">
      {isBranch && (
        <div style={{
          background: 'var(--info-bg)', border: '1px solid var(--info-border)',
          padding: '12px 16px', borderRadius: 'var(--radius-md)', marginBottom: 20,
          display: 'flex', alignItems: 'center', gap: 10
        }}>
          <HiOutlineInformationCircle size={20} className="text-info" style={{ flexShrink: 0 }} />
          <div style={{ color: 'var(--text-primary)', fontSize: '0.86rem' }}>
            <strong>Branch Override Mode:</strong> Managing <b>{activeBranch.name}</b>. Override HQ pricing/availability or add branch-specific items and combos.
          </div>
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Menu Management</h1>
          <p className="page-subtitle tabular">{categories.length} categories · {items.length} dishes · {combos.length} combos</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap" style={{ minWidth: 210 }}>
            <span className="search-icon"><HiOutlineSearch size={16} /></span>
            <input
              className="input"
              placeholder="Search menu..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          {['owner', 'manager'].includes(user?.role) && (
            <>
              <button className="btn btn-secondary" onClick={() => { setEditData(null); setShowModal('category'); }}>
                <HiOutlinePlus size={15} /> Category
              </button>
              <button className="btn btn-secondary" onClick={() => { setEditData(null); setShowModal('coupon'); }}>
                <Tag size={14} /> Coupon
              </button>
              <button className="btn btn-secondary" onClick={() => { setEditData(null); setShowModal('combo'); }}>
                <HiOutlineSparkles size={15} /> Combo
              </button>
              <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('item'); }}>
                <HiOutlinePlus size={16} /> Add Item
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ marginBottom: 22 }}>
        <div className="tabs">
          {[
            { id: 'items', label: 'Dishes', count: items.length },
            { id: 'combos', label: 'Combos', count: combos.length },
            { id: 'categories', label: 'Categories', count: categories.length },
            { id: 'coupons', label: 'Coupons', count: coupons.length },
          ].map(tab => (
            <button
              key={tab.id}
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
              <span className="tabular" style={{
                fontSize: '0.7rem', padding: '1px 6px', borderRadius: 999,
                background: activeTab === tab.id ? 'var(--accent-glow)' : 'var(--bg-secondary)',
                color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-muted)'
              }}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Dishes Tab */}
      {activeTab === 'items' && (
        <div>
          {categories.map(cat => {
            const catItems = items.filter(i => (i.categoryId?._id === cat._id || i.categoryId === cat._id) && i.name.toLowerCase().includes(search.toLowerCase()));
            if (catItems.length === 0) return null;
            return (
              <div key={cat._id} style={{ marginBottom: 28 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>{cat.name}</h3>
                  <span className="badge badge-neutral tabular">{catItems.length}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
                  {catItems.map(item => (
                    <div
                      key={item._id}
                      className="glass-card menu-item-card"
                      style={{ opacity: item.isAvailable ? 1 : 0.65, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
                    >
                      <div style={{ width: '100%', height: 152, overflow: 'hidden', background: 'linear-gradient(135deg, #0c231a 0%, #154731 100%)', position: 'relative', flexShrink: 0 }}>
                        {item.image ? (
                          <img
                            src={item.image.startsWith('http') ? item.image : `${BACKEND_URL}${item.image}`}
                            alt={item.name}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                            onError={e => {
                              e.currentTarget.style.display = 'none';
                              if (e.currentTarget.nextElementSibling) e.currentTarget.nextElementSibling.style.display = 'flex';
                            }}
                          />
                        ) : null}
                        <div style={{
                          width: '100%', height: '100%',
                          display: item.image ? 'none' : 'flex',
                          flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
                          color: 'rgba(229, 193, 104, 0.85)'
                        }}>
                          <UtensilsCrossed size={26} strokeWidth={1.6} />
                          <span style={{ fontSize: '0.68rem', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'rgba(241, 244, 240, 0.7)' }}>
                            {item.isVeg ? 'Vegetarian Dish' : 'Signature Dish'}
                          </span>
                        </div>
                        {item.isMealOfDay && (
                          <span className="badge" style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(12,35,26,0.88)', color: '#ecc976', border: '1px solid rgba(200,155,60,0.32)' }}>
                            Special
                          </span>
                        )}
                        {!item.isAvailable && (
                          <div style={{ position: 'absolute', inset: 0, background: 'rgba(12,35,26,0.62)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ color: '#f9f7f2', fontWeight: 700, fontSize: '0.72rem', letterSpacing: '0.06em', background: 'rgba(12,35,26,0.9)', padding: '5px 12px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.14)' }}>
                              UNAVAILABLE
                            </span>
                          </div>
                        )}
                      </div>

                      <div style={{ padding: 14, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
                            <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} />
                            <h4 className="truncate" style={{ fontSize: '0.94rem', fontWeight: 700 }}>{item.name}</h4>
                          </div>
                          <span className="tabular" style={{ fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)', flexShrink: 0 }}>
                            ₹{item.price}
                          </span>
                        </div>

                        {item.description && (
                          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {item.description}
                          </p>
                        )}

                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {item.discountPrice > 0 && <span className="badge badge-success tabular">Offer ₹{item.discountPrice}</span>}
                          {item.tags?.map(t => <span key={t} className="badge badge-accent">{t}</span>)}
                          {item.customizations?.length > 0 && <span className="badge badge-info">Customizable</span>}
                        </div>

                        {['owner', 'manager'].includes(user?.role) && (
                          <div style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2,
                            marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-subtle)'
                          }}>
                            {!isBranch && (
                              <>
                                <button className="btn-icon sm" onClick={() => handleToggleMealOfDay(item._id)} title={item.isMealOfDay ? 'Remove Special' : 'Mark as Special'} style={{ color: item.isMealOfDay ? 'var(--warning)' : undefined }}>
                                  <HiOutlineStar size={16} />
                                </button>
                                <button className="btn-icon sm" onClick={() => handleToggle(item._id)} title={item.isAvailable ? 'Mark unavailable' : 'Mark available'}>
                                  {item.isAvailable ? <HiOutlineEye size={16} /> : <HiOutlineEyeOff size={16} />}
                                </button>
                                <button className="btn-icon sm text-success" onClick={() => { setEditData(item); setShowModal('recipe'); }} title="Manage Recipe">
                                  <HiOutlineClipboardList size={16} />
                                </button>
                              </>
                            )}
                            <button className="btn-icon sm" onClick={() => { setEditData(item); setShowModal('item'); }} title={isBranch ? 'Branch Overrides' : 'Edit Item'}>
                              <HiOutlinePencil size={15} />
                            </button>
                            {!isBranch && (
                              <button className="btn-icon sm text-danger" onClick={() => handleDeleteItem(item._id)} title="Delete Item">
                                <HiOutlineTrash size={15} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
          {items.length === 0 && (
            <div className="glass-card">
              <div className="empty-state">
                <div className="empty-state-icon"><UtensilsCrossed size={24} /></div>
                <div className="empty-state-title">No menu items yet</div>
                <div className="empty-state-text">Create a category first, then add your dishes and pricing.</div>
                <button className="btn btn-primary" onClick={() => setShowModal('category')}><HiOutlinePlus size={16} /> Create Category</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Combos Tab */}
      {activeTab === 'combos' && (
        <div>
          {combos.length === 0 ? (
            <div className="glass-card">
              <div className="empty-state">
                <div className="empty-state-icon"><Sparkles size={24} /></div>
                <div className="empty-state-title">No combos created</div>
                <div className="empty-state-text">Bundle dishes into value meals to increase average order value.</div>
                <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('combo'); }}><HiOutlinePlus size={16} /> Create Combo</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
              {combos.map(combo => (
                <div key={combo._id} className="glass-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <div className={`veg-indicator ${combo.isVeg ? 'veg' : 'nonveg'}`} />
                      <h4 style={{ fontWeight: 700, fontSize: '0.96rem' }}>{combo.name}</h4>
                    </div>
                    {['owner', 'manager'].includes(user?.role) && (
                      <div style={{ display: 'flex', gap: 2 }}>
                        <button className="btn-icon sm" onClick={() => { setEditData(combo); setShowModal('combo'); }}><HiOutlinePencil size={15} /></button>
                        <button className="btn-icon sm text-danger" onClick={() => handleDeleteCombo(combo._id)}><HiOutlineTrash size={15} /></button>
                      </div>
                    )}
                  </div>
                  {combo.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{combo.description}</p>}
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {combo.items?.map(ci => ci.menuItemId?.name || 'Item').join(' + ')}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                    <span className="tabular" style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>₹{combo.comboPrice}</span>
                    <span className="tabular" style={{ fontSize: '0.82rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>₹{combo.originalPrice}</span>
                    <span className="badge badge-success tabular" style={{ marginLeft: 'auto' }}>Save ₹{combo.originalPrice - combo.comboPrice}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Categories Tab */}
      {activeTab === 'categories' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
          {categories.filter(c => c.name.toLowerCase().includes(search.toLowerCase())).map(cat => (
            <div key={cat._id} className="glass-card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Layers size={16} color="var(--accent)" />
                  <h4 style={{ fontWeight: 700, fontSize: '0.96rem' }}>{cat.name}</h4>
                </div>
                {!isBranch && ['owner', 'manager'].includes(user?.role) && (
                  <button className="btn-icon sm" onClick={() => { setEditData(cat); setShowModal('category'); }}>
                    <HiOutlinePencil size={15} />
                  </button>
                )}
              </div>
              {cat.description && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 6 }}>{cat.description}</p>}
              <div className="tabular" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 12, fontWeight: 600 }}>
                {items.filter(i => (i.categoryId?._id || i.categoryId) === cat._id).length} dishes
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Coupons Tab */}
      {activeTab === 'coupons' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {coupons.length === 0 ? (
            <div className="glass-card" style={{ gridColumn: '1 / -1' }}>
              <div className="empty-state">
                <div className="empty-state-icon"><Tag size={24} /></div>
                <div className="empty-state-title">No promo coupons yet</div>
                <div className="empty-state-text">Create discount codes to drive repeat visits and higher basket sizes.</div>
                <button className="btn btn-primary" onClick={() => { setEditData(null); setShowModal('coupon'); }}><HiOutlinePlus size={16} /> Create Coupon</button>
              </div>
            </div>
          ) : (
            coupons.map(coupon => {
              const expired = coupon.expiryDate && new Date(coupon.expiryDate) < new Date();
              return (
                <div key={coupon._id} className="glass-card" style={{ padding: 18, borderLeft: '3px solid var(--accent)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="badge badge-accent mono" style={{ fontSize: '0.86rem', letterSpacing: '0.08em', padding: '4px 10px' }}>
                      {coupon.code}
                    </span>
                    {['owner', 'manager'].includes(user?.role) && (
                      <div style={{ display: 'flex', gap: 2 }}>
                        <button className="btn-icon sm" onClick={() => { setEditData(coupon); setShowModal('coupon'); }}><HiOutlinePencil size={15} /></button>
                        <button className="btn-icon sm text-danger" onClick={() => handleDeleteCoupon(coupon._id)}><HiOutlineTrash size={15} /></button>
                      </div>
                    )}
                  </div>
                  <div className="tabular" style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: 8 }}>
                    {coupon.discountType === 'flat' ? `₹${coupon.discountValue} OFF` : `${coupon.discountValue}% OFF`}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {coupon.minOrderValue > 0 && <div className="tabular">Min order: ₹{coupon.minOrderValue}</div>}
                    {coupon.discountType === 'percentage' && coupon.maxDiscount > 0 && <div className="tabular">Max discount: ₹{coupon.maxDiscount}</div>}
                    <div className="tabular" style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                      Used: {coupon.usedCount}{coupon.usageLimit > 0 ? ` / ${coupon.usageLimit}` : ' (unlimited)'}
                    </div>
                    {coupon.expiryDate && (
                      <div style={{ marginTop: 4 }}>
                        <span className={`badge ${expired ? 'badge-danger' : 'badge-warning'}`}>
                          {expired ? 'Expired' : `Valid till ${new Date(coupon.expiryDate).toLocaleDateString()}`}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {showModal === 'category' && <CategoryModal data={editData} onSave={handleSaveCategory} onClose={() => { setShowModal(null); setEditData(null); }} />}
      {showModal === 'item' && (
        isBranch ? (
          <BranchOverrideModal data={editData} activeBranch={activeBranch} onSave={handleSaveOverride} onClose={() => { setShowModal(null); setEditData(null); }} />
        ) : (
          <ItemModal data={editData} categories={categories} allItems={items} onSave={handleSaveItem} onClose={() => { setShowModal(null); setEditData(null); }} />
        )
      )}
      {showModal === 'combo' && <ComboModal data={editData} items={items} onSave={handleSaveCombo} onClose={() => { setShowModal(null); setEditData(null); }} />}
      {showModal === 'coupon' && <CouponModal data={editData} onSave={handleSaveCoupon} onClose={() => { setShowModal(null); setEditData(null); }} />}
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

  const handleRemove = (idx) => setRecipe(recipe.filter((_, i) => i !== idx));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 540 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Recipe Mapping</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>{data?.name}</p>
          </div>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginBottom: 16 }}>
          Link raw materials to this dish so inventory automatically deducts when sold.
        </p>

        <div className="input-group" style={{ marginBottom: 16 }}>
          <label>Add Raw Material</label>
          <Dropdown
            value=""
            onChange={val => { if (val) handleAddItem(val); }}
            placeholder="Select from inventory..."
            options={[
              { label: 'Select from inventory...', value: '' },
              ...inventory.map(inv => ({ label: `${inv.name} (${inv.unit})`, value: inv._id }))
            ]}
          />
        </div>

        <div style={{ background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', padding: 14, border: '1px solid var(--border-subtle)', minHeight: 120 }}>
          {recipe.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem', padding: 24 }}>No ingredients linked yet.</div>
          ) : (
            recipe.map((r, idx) => {
              const invItem = inventory.find(i => i._id === r.inventoryItemId) || {};
              return (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ flex: 1, fontWeight: 600, fontSize: '0.86rem' }}>{invItem.name || 'Unknown Item'}</div>
                  <input
                    type="number" step="0.01" className="input tabular"
                    style={{ width: 88, minHeight: 34 }}
                    value={r.quantityRequired}
                    onChange={e => handleUpdateQuantity(idx, Number(e.target.value))}
                  />
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', width: 32 }}>{invItem.unit}</span>
                  <button className="btn-icon sm text-danger" onClick={() => handleRemove(idx)}>
                    <HiOutlineTrash size={15} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <button className="btn btn-primary" onClick={() => onSave(data._id, recipe)} style={{ width: '100%', marginTop: 18 }}>
          Save Recipe
        </button>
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
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Category</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label>Category Name *</label>
            <input className="input" placeholder="e.g. Starters" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="input-group">
            <label>Description</label>
            <input className="input" placeholder="Optional description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group">
              <label>Available From</label>
              <input className="input" type="time" value={form.availableFrom} onChange={e => setForm({ ...form, availableFrom: e.target.value })} />
            </div>
            <div className="input-group">
              <label>Available To</label>
              <input className="input" type="time" value={form.availableTo} onChange={e => setForm({ ...form, availableTo: e.target.value })} />
            </div>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Leave times blank to display this category all day.
          </p>
          <button className="btn btn-primary" onClick={() => onSave(form)} style={{ width: '100%', marginTop: 4 }}>Save Category</button>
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
    spiceLevel: data?.spiceLevel || 0, calories: data?.calories || '',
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
    const formData = new FormData();
    formData.append('image', file);
    const res = await api.uploadImage(formData);
    if (res.success) setForm({ ...form, image: res.url || res.data?.url });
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
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Menu Item</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div style={{ width: 84, height: 84, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative', flexShrink: 0 }}>
              {form.image ? (
                <img src={form.image.startsWith('http') ? form.image : `${BACKEND_URL}${form.image}`} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>No Photo</span>
              )}
              {uploading && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span className="resto-loader-sm" /></div>}
            </div>
            <div className="input-group" style={{ flex: 1 }}>
              <label>Dish Photo</label>
              <input type="file" accept="image/*" onChange={handleImageUpload} className="input" style={{ padding: 7 }} />
            </div>
          </div>

          <div className="input-group">
            <label>Item Name *</label>
            <input className="input" placeholder="Butter Chicken" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="input-group">
            <label>Description</label>
            <textarea className="input textarea" placeholder="Creamy tomato-based curry..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} style={{ minHeight: 62 }} />
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group"><label>Price (₹) *</label><input className="input tabular" type="number" placeholder="350" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></div>
            <div className="input-group"><label>Discount Price (₹)</label><input className="input tabular" type="number" placeholder="Optional" value={form.discountPrice} onChange={e => setForm({ ...form, discountPrice: e.target.value })} /></div>
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group">
              <label>Category *</label>
              <Dropdown value={form.categoryId} onChange={val => setForm({ ...form, categoryId: val })} options={categories.map(c => ({ label: c.name, value: c._id }))} />
            </div>
            <div className="input-group"><label>Prep Time (min)</label><input className="input tabular" type="number" value={form.preparationTime} onChange={e => setForm({ ...form, preparationTime: e.target.value })} /></div>
          </div>
          <div className="grid-2" style={{ gap: 12, alignItems: 'end' }}>
            <div className="input-group"><label>Tags (comma separated)</label><input className="input" placeholder="bestseller, spicy, new" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} /></div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className={`btn ${form.isVeg ? 'btn-success' : 'btn-secondary'} btn-sm`} style={{ flex: 1, height: 38 }} onClick={() => setForm({ ...form, isVeg: true })}>Veg</button>
              <button type="button" className={`btn ${!form.isVeg ? 'btn-danger' : 'btn-secondary'} btn-sm`} style={{ flex: 1, height: 38 }} onClick={() => setForm({ ...form, isVeg: false })}>Non-Veg</button>
            </div>
          </div>

          <div className="input-group">
            <label>Spice Level</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[{ v: 0, l: 'None' }, { v: 1, l: 'Mild' }, { v: 2, l: 'Medium' }, { v: 3, l: 'Hot' }].map(s => (
                <button key={s.v} type="button" className={`btn ${form.spiceLevel == s.v ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => setForm({ ...form, spiceLevel: s.v })}>{s.l}</button>
              ))}
            </div>
          </div>

          {otherItems.length > 0 && (
            <div className="input-group">
              <label>Pairs Well With</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {otherItems.map(oi => (
                  <button
                    key={oi._id} type="button"
                    className={`btn ${form.pairsWith.includes(oi._id) ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                    onClick={() => setForm({ ...form, pairsWith: form.pairsWith.includes(oi._id) ? form.pairsWith.filter(id => id !== oi._id) : [...form.pairsWith, oi._id] })}
                  >
                    {oi.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdvanced(!showAdvanced)} style={{ alignSelf: 'flex-start' }}>
            {showAdvanced ? 'Hide' : 'Show'} Advanced (Nutrition, Allergens, Customizations)
          </button>

          {showAdvanced && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: 14, background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="input-group"><label>Calories (kcal)</label><input className="input tabular" type="number" placeholder="350" value={form.calories} onChange={e => setForm({ ...form, calories: e.target.value })} /></div>
                <div className="input-group"><label>Ingredients</label><input className="input" placeholder="tomato, cream, spices" value={form.ingredients} onChange={e => setForm({ ...form, ingredients: e.target.value })} /></div>
              </div>

              <div className="input-group">
                <label>Allergens</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {allergenOptions.map(a => (
                    <button
                      key={a} type="button"
                      className={`btn ${form.allergens.includes(a) ? 'btn-warning' : 'btn-secondary'} btn-sm`}
                      onClick={() => setForm({ ...form, allergens: form.allergens.includes(a) ? form.allergens.filter(x => x !== a) : [...form.allergens, a] })}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="input-group">
                <label>Customizations / Add-ons</label>
                {form.customizations.map((c, cIdx) => (
                  <div key={cIdx} style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)', padding: 12, marginBottom: 8, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                      <input className="input" placeholder="Group name (e.g. Size, Crust)" value={c.name} onChange={e => updateCustomization(cIdx, 'name', e.target.value)} />
                      <button type="button" className="btn-icon sm text-danger" onClick={() => removeCustomization(cIdx)}><HiOutlineTrash size={14} /></button>
                    </div>
                    <div style={{ display: 'flex', gap: 14, marginBottom: 8, fontSize: '0.78rem', color: 'var(--text-secondary)', alignItems: 'center' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input type="checkbox" checked={c.required} onChange={e => updateCustomization(cIdx, 'required', e.target.checked)} /> Required
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        Max select:
                        <input type="number" className="input tabular" value={c.maxSelect} onChange={e => updateCustomization(cIdx, 'maxSelect', Number(e.target.value))} style={{ width: 56, minHeight: 28, padding: '2px 8px' }} />
                      </label>
                    </div>
                    {c.options.map((o, oIdx) => (
                      <div key={oIdx} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                        <input className="input" placeholder="Option label" value={o.label} onChange={e => updateOption(cIdx, oIdx, 'label', e.target.value)} style={{ flex: 1 }} />
                        <input className="input tabular" type="number" placeholder="+₹" value={o.price} onChange={e => updateOption(cIdx, oIdx, 'price', Number(e.target.value))} style={{ width: 88 }} />
                      </div>
                    ))}
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => addOption(cIdx)}>+ Add Option</button>
                  </div>
                ))}
                <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomization} style={{ alignSelf: 'flex-start' }}>+ Add Group</button>
              </div>
            </div>
          )}

          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%', marginTop: 4 }}>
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
    if (exists) setForm({ ...form, items: form.items.filter(i => i.menuItemId !== itemId) });
    else setForm({ ...form, items: [...form.items, { menuItemId: itemId, quantity: 1 }] });
  };

  const selectedTotal = form.items.reduce((sum, ci) => {
    const mi = items.find(i => i._id === ci.menuItemId);
    return sum + (mi ? (mi.discountPrice > 0 ? mi.discountPrice : mi.price) * ci.quantity : 0);
  }, 0);

  const handleSubmit = () => {
    if (!form.name || !form.comboPrice || form.items.length < 2) {
      toast.error('Name, price, and at least 2 items are required'); return;
    }
    onSave({ ...form, comboPrice: Number(form.comboPrice), tags: form.tags.split(',').map(t => t.trim()).filter(Boolean) });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 540 }}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Combo Deal</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group"><label>Combo Name *</label><input className="input" placeholder="Lunch Thali Special" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div className="input-group"><label>Description</label><input className="input" placeholder="Complete meal with dal, rice, roti..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></div>
          <div className="input-group">
            <label>Select Items (min 2) *</label>
            <div style={{ maxHeight: 200, overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: 6, background: 'var(--bg-tertiary)' }}>
              {items.filter(i => i.isAvailable).map(item => {
                const selected = form.items.find(i => i.menuItemId === item._id);
                return (
                  <div
                    key={item._id}
                    onClick={() => toggleItem(item._id)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
                      borderRadius: 'var(--radius-xs)', cursor: 'pointer',
                      background: selected ? 'var(--accent-glow)' : 'transparent', marginBottom: 2
                    }}
                  >
                    <div className={`veg-indicator ${item.isVeg ? 'veg' : 'nonveg'}`} style={{ width: 13, height: 13 }} />
                    <span style={{ flex: 1, fontSize: '0.84rem', fontWeight: selected ? 600 : 400 }}>{item.name}</span>
                    <span className="tabular" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>₹{item.discountPrice > 0 ? item.discountPrice : item.price}</span>
                    {selected && <span style={{ color: 'var(--accent)', fontWeight: 700 }}>✓</span>}
                  </div>
                );
              })}
            </div>
            {form.items.length > 0 && (
              <div className="tabular" style={{ marginTop: 4, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {form.items.length} selected · Individual total: <strong>₹{selectedTotal}</strong>
              </div>
            )}
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group"><label>Combo Price (₹) *</label><input className="input tabular" type="number" placeholder="299" value={form.comboPrice} onChange={e => setForm({ ...form, comboPrice: e.target.value })} /></div>
            <div className="input-group"><label>Tags</label><input className="input" placeholder="lunch, value" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} /></div>
          </div>
          {selectedTotal > 0 && form.comboPrice > 0 && (
            <div className="badge badge-success tabular" style={{ padding: '10px 14px', borderRadius: 'var(--radius-sm)', fontSize: '0.84rem' }}>
              Customer saves ₹{(selectedTotal - Number(form.comboPrice)).toFixed(0)} ({Math.round((1 - Number(form.comboPrice) / selectedTotal) * 100)}% off)
            </div>
          )}
          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%' }}>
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
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h3 className="modal-title">{data ? 'Edit' : 'New'} Coupon</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label>Promo Code *</label>
            <input className="input mono" placeholder="WELCOME50" value={form.code} onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} style={{ textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }} />
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group">
              <label>Discount Type</label>
              <Dropdown value={form.discountType} onChange={val => setForm({ ...form, discountType: val })} options={[{ label: 'Percentage (%)', value: 'percentage' }, { label: 'Flat Amount (₹)', value: 'flat' }]} />
            </div>
            <div className="input-group">
              <label>Value * {form.discountType === 'percentage' ? '(%)' : '(₹)'}</label>
              <input className="input tabular" type="number" placeholder={form.discountType === 'percentage' ? '20' : '150'} value={form.discountValue} onChange={e => setForm({ ...form, discountValue: e.target.value })} />
            </div>
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group"><label>Min Order Value (₹)</label><input className="input tabular" type="number" placeholder="500" value={form.minOrderValue} onChange={e => setForm({ ...form, minOrderValue: e.target.value })} /></div>
            {form.discountType === 'percentage' && (
              <div className="input-group"><label>Max Discount (₹)</label><input className="input tabular" type="number" placeholder="0 = no limit" value={form.maxDiscount} onChange={e => setForm({ ...form, maxDiscount: e.target.value })} /></div>
            )}
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group"><label>Usage Limit</label><input className="input tabular" type="number" placeholder="0 = unlimited" value={form.usageLimit} onChange={e => setForm({ ...form, usageLimit: e.target.value })} /></div>
            <div className="input-group"><label>Expiry Date</label><input className="input" type="date" value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} /></div>
          </div>
          <button className="btn btn-primary btn-lg" onClick={handleSubmit} style={{ width: '100%', marginTop: 4 }}>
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

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <h3 className="modal-title">Branch Override</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 18 }}>
          Override settings for <strong>{data?.name}</strong> at <strong>{activeBranch?.name}</strong>.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label>Local Price (₹)</label>
            <input className="input tabular" type="number" placeholder="Leave empty for HQ price" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>Available at Branch</span>
            <button type="button" className={`toggle-switch ${form.isAvailable ? 'on' : ''}`} onClick={() => setForm({ ...form, isAvailable: !form.isAvailable })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', background: 'var(--bg-tertiary)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>Mark as Today's Special</span>
            <button type="button" className={`toggle-switch ${form.isMealOfDay ? 'on' : ''}`} onClick={() => setForm({ ...form, isMealOfDay: !form.isMealOfDay })} />
          </div>
          <button className="btn btn-primary btn-lg" onClick={() => onSave({ price: Number(form.price), isAvailable: form.isAvailable, isMealOfDay: form.isMealOfDay })} style={{ width: '100%', marginTop: 4 }}>
            Save Overrides
          </button>
        </div>
      </div>
    </div>
  );
}
