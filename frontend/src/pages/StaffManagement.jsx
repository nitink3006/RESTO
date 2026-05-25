import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineX, HiOutlineCheck } from 'react-icons/hi';

export default function StaffManagement() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [staff, setStaff] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (activeBranch?._id) loadStaff(); }, [activeBranch]);

  const loadStaff = async () => {
    const res = await api.getStaff(activeBranch._id);
    if (res.success) setStaff(res.data);
    setLoading(false);
  };

  const handleAdd = async (data) => {
    const res = await api.addStaff(activeBranch._id, data);
    if (res.success) { toast.success('Staff member added!'); loadStaff(); setShowModal(false); }
    else toast.error(res.message);
  };

  const handleDelete = async (id) => {
    if (!confirm('Deactivate this staff member?')) return;
    const res = await api.deleteStaff(id);
    if (res.success) { toast.success('Staff deactivated'); loadStaff(); }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="animate-spin" style={{ width: 40, height: 40, border: '3px solid var(--glass-border)', borderTop: '3px solid var(--accent)', borderRadius: '50%' }} /></div>;

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 32 }}>
        <div>
          <h1 className="page-title">Staff Management</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{staff.length} team members</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><HiOutlinePlus /> Add Staff</button>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {staff.map(s => (
              <tr key={s._id}>
                <td style={{ fontWeight: 600 }}>{s.name}</td>
                <td style={{ color: 'var(--text-secondary)' }}>{s.email}</td>
                <td>{s.phone}</td>
                <td><span className={`badge ${s.role === 'kitchen' ? 'badge-warning' : s.role === 'staff' ? 'badge-info' : 'badge-accent'}`}>{s.role === 'kitchen' ? '👨‍🍳 kitchen' : s.role}</span></td>
                <td><span className={`badge ${s.isActive ? 'badge-success' : 'badge-danger'}`}>{s.isActive ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(s._id)} style={{ color: 'var(--danger)' }}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {staff.length === 0 && (
          <div className="empty-state" style={{ padding: 40 }}>
            <div className="empty-state-icon">👤</div>
            <div className="empty-state-title">No staff members yet</div>
            <div className="empty-state-text">Add waiters and kitchen staff to your team</div>
          </div>
        )}
      </div>

      {showModal && <StaffModal onSave={handleAdd} onClose={() => setShowModal(false)} />}
    </div>
  );
}

function StaffModal({ onSave, onClose }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'waiter' });
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Add Staff Member</h3>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="input-group"><label>Name *</label><input className="input" placeholder="Full Name" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group"><label>Email *</label><input className="input" type="email" placeholder="staff@email.com" value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></div>
            <div className="input-group"><label>Phone *</label><input className="input" placeholder="+91..." value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} /></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="input-group"><label>Password *</label><input className="input" type="password" placeholder="Min 6 chars" value={form.password} onChange={e => setForm({...form, password: e.target.value})} /></div>
            <div className="input-group">
              <label>Role *</label>
              <select className="input select" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
                <option value="waiter">Waiter</option>
                <option value="kitchen">Kitchen Staff</option>
                <option value="staff">General Staff</option>
              </select>
            </div>
          </div>
          <button className="btn btn-primary" onClick={() => onSave(form)} style={{ width: '100%' }}>Add Staff</button>
        </div>
      </div>
    </div>
  );
}
