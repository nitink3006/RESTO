import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import PageLoader from '../components/PageLoader';
import { useConfirm } from '../components/ConfirmModal';
import { HiOutlinePencil, HiOutlinePlus, HiOutlineTrash, HiOutlineCheck, HiOutlineX } from 'react-icons/hi';

export default function SuperAdminPlans() {
  const confirmDialog = useConfirm();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPlan, setEditingPlan] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadPlans = async () => {
    try {
      setLoading(true);
      const res = await api.getPlans();
      if (res.success) setPlans(res.data);
    } catch { toast.error('Failed to load plans'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadPlans(); }, []);

  const handleEdit = (plan) => { setEditingPlan({ ...plan, featuresText: plan.features.join('\n') }); setIsModalOpen(true); };
  const handleCreate = () => { setEditingPlan({ planId: '', label: '', price: '', featuresText: '', color: '#4f46e5', displayOrder: 0, isActive: true }); setIsModalOpen(true); };

  const handleDelete = async (id) => {
    const ok = await confirmDialog({
      title: 'Delete Subscription Plan',
      message: 'Existing brands won’t break, but this plan will no longer be selectable.',
      confirmText: 'Delete Plan',
      variant: 'danger',
    });
    if (!ok) return;
    const res = await api.deletePlan(id);
    if (res.success) { toast.success('Plan deleted'); loadPlans(); }
    else toast.error(res.message || 'Error deleting plan');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const planData = { ...editingPlan, features: editingPlan.featuresText.split('\n').map(f => f.trim()).filter(Boolean) };
    try {
      const res = editingPlan._id ? await api.updatePlan(editingPlan._id, planData) : await api.createPlan(planData);
      if (res.success) { toast.success(editingPlan._id ? 'Plan updated' : 'Plan created'); setIsModalOpen(false); loadPlans(); }
      else toast.error(res.message || 'Error saving plan');
    } catch { toast.error('Server error'); }
  };

  if (loading) return <PageLoader sublabel="Loading subscription plans..." />;

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Subscription Plans</h1>
          <p className="page-subtitle">Configure pricing tiers and feature entitlements for RestoOS clients.</p>
        </div>
        <button className="btn btn-primary" onClick={handleCreate}>
          <HiOutlinePlus size={16} /> Add Plan
        </button>
      </div>

      <div className="grid-3">
        {plans.map(plan => (
          <div key={plan._id} className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <span className="badge mono" style={{ background: `${plan.color}18`, color: plan.color, marginBottom: 8 }}>{plan.planId.toUpperCase()}</span>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>{plan.label}</h3>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button className="btn-icon sm" onClick={() => handleEdit(plan)}><HiOutlinePencil size={16} /></button>
                <button className="btn-icon sm text-danger" onClick={() => handleDelete(plan._id)}><HiOutlineTrash size={16} /></button>
              </div>
            </div>

            <div className="tabular" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 18, paddingBottom: 16, borderBottom: '1px solid var(--border-subtle)' }}>
              {plan.price}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {plan.features.map((f, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  <HiOutlineCheck size={15} color={plan.color} style={{ flexShrink: 0 }} /> {f}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editingPlan._id ? 'Edit Plan' : 'Create Plan'}</h3>
              <button className="btn-icon sm" onClick={() => setIsModalOpen(false)}><HiOutlineX size={18} /></button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="input-group"><label>Plan ID (Unique)</label><input className="input mono" required value={editingPlan.planId} onChange={e => setEditingPlan({ ...editingPlan, planId: e.target.value })} disabled={!!editingPlan._id} /></div>
                <div className="input-group"><label>Display Label</label><input className="input" required value={editingPlan.label} onChange={e => setEditingPlan({ ...editingPlan, label: e.target.value })} /></div>
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="input-group"><label>Price String</label><input className="input tabular" required value={editingPlan.price} onChange={e => setEditingPlan({ ...editingPlan, price: e.target.value })} /></div>
                <div className="input-group"><label>Accent Color</label><input type="color" className="input" style={{ padding: 3, height: 38 }} required value={editingPlan.color} onChange={e => setEditingPlan({ ...editingPlan, color: e.target.value })} /></div>
              </div>
              <div className="input-group">
                <label>Features (One per line)</label>
                <textarea className="input textarea" rows={5} required value={editingPlan.featuresText} onChange={e => setEditingPlan({ ...editingPlan, featuresText: e.target.value })} placeholder={'Table Booking\nQR Menu\nAnalytics'} />
              </div>
              <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: 4 }}>Save Plan</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
