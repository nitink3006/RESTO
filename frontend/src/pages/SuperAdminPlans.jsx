import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlineCurrencyRupee, HiOutlinePencil, HiOutlinePlus, HiOutlineTrash, HiOutlineCheck } from 'react-icons/hi';

export default function SuperAdminPlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPlan, setEditingPlan] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const loadPlans = async () => {
    try {
      setLoading(true);
      const res = await api.getPlans();
      if (res.success) setPlans(res.data);
    } catch (e) {
      toast.error('Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPlans(); }, []);

  const handleEdit = (plan) => {
    setEditingPlan({ ...plan, featuresText: plan.features.join('\n') });
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setEditingPlan({ planId: '', label: '', price: '', featuresText: '', color: '#6c5ce7', displayOrder: 0, isActive: true });
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this plan?')) return;
    const res = await api.deletePlan(id);
    if (res.success) {
      toast.success('Plan deleted');
      loadPlans();
    } else {
      toast.error(res.message || 'Error deleting plan');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const planData = {
      ...editingPlan,
      features: editingPlan.featuresText.split('\n').map(f => f.trim()).filter(Boolean)
    };
    
    try {
      let res;
      if (editingPlan._id) {
        res = await api.updatePlan(editingPlan._id, planData);
      } else {
        res = await api.createPlan(planData);
      }
      
      if (res.success) {
        toast.success(editingPlan._id ? 'Plan updated' : 'Plan created');
        setIsModalOpen(false);
        loadPlans();
      } else {
        toast.error(res.message || 'Error saving plan');
      }
    } catch (err) {
      toast.error('Server error');
    }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 32 }}>
        <div>
          <h1 className="page-title">Subscription Plans</h1>
          <p className="page-subtitle">Manage billing tiers and feature access for all clients.</p>
        </div>
        <button className="btn btn-primary" onClick={handleCreate} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <HiOutlinePlus size={18} /> Add New Plan
        </button>
      </div>

      <div className="grid-3">
        {plans.map(plan => (
          <div key={plan._id} className="glass-card" style={{ padding: 24, position: 'relative', borderTop: `4px solid ${plan.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
              <div>
                <span className="badge" style={{ background: `${plan.color}22`, color: plan.color, marginBottom: 8 }}>{plan.planId.toUpperCase()}</span>
                <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>{plan.label}</h3>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-ghost" style={{ padding: 6 }} onClick={() => handleEdit(plan)}><HiOutlinePencil size={18} /></button>
                <button className="btn btn-ghost" style={{ padding: 6, color: 'var(--danger)' }} onClick={() => handleDelete(plan._id)}><HiOutlineTrash size={18} /></button>
              </div>
            </div>
            
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: 20 }}>
              {plan.price}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {plan.features.map((f, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  <HiOutlineCheck size={16} color={plan.color} /> {f}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-card" style={{ maxWidth: 500 }}>
            <div className="flex-between" style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>{editingPlan._id ? 'Edit Plan' : 'Create Plan'}</h2>
              <button className="btn btn-ghost" style={{ padding: 4 }} onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem' }}>Plan ID (Unique)</label>
                  <input className="input" required value={editingPlan.planId} onChange={e => setEditingPlan({ ...editingPlan, planId: e.target.value })} disabled={!!editingPlan._id} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem' }}>Display Label</label>
                  <input className="input" required value={editingPlan.label} onChange={e => setEditingPlan({ ...editingPlan, label: e.target.value })} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem' }}>Price String</label>
                  <input className="input" required value={editingPlan.price} onChange={e => setEditingPlan({ ...editingPlan, price: e.target.value })} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem' }}>Brand Color</label>
                  <input type="color" className="input" style={{ padding: 2, height: 42 }} required value={editingPlan.color} onChange={e => setEditingPlan({ ...editingPlan, color: e.target.value })} />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: 8, fontSize: '0.85rem' }}>Features (One per line)</label>
                <textarea className="input" rows={5} required value={editingPlan.featuresText} onChange={e => setEditingPlan({ ...editingPlan, featuresText: e.target.value })} placeholder="Table Booking&#10;QR Menu&#10;Analytics" />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 8 }}>Save Plan</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
