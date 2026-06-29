import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineX, HiOutlineCheck, HiOutlineSearch } from 'react-icons/hi';
import Dropdown from '../components/Dropdown';

export default function StaffManagement() {
  const { user } = useAuth();
  const { activeBranch } = useBranch();
  const [staff, setStaff] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tables, setTables] = useState([]);
  const [assignModalData, setAssignModalData] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => { if (activeBranch?._id) loadData(); }, [activeBranch]);

  const loadData = async () => {
    const [sRes, tRes] = await Promise.all([
      api.getStaff(activeBranch._id),
      api.getTables(activeBranch._id)
    ]);
    if (sRes.success) setStaff(sRes.data);
    if (tRes.success) setTables(tRes.data);
    setLoading(false);
  };

  const handleAdd = async (data) => {
    const res = await api.addStaff(activeBranch._id, data);
    if (res.success) { toast.success('Staff member added!'); loadData(); setShowModal(false); }
    else toast.error(res.message);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to permanently delete this staff member?')) return;
    const res = await api.deleteStaff(id);
    if (res.success) { toast.success('Staff permanently removed'); loadData(); }
  };

  const handleToggleStatus = async (staffMember) => {
    const res = await api.updateStaff(staffMember._id, { isActive: !staffMember.isActive });
    if (res.success) {
      toast.success(staffMember.isActive ? 'Staff deactivated' : 'Staff activated');
      loadData();
    } else {
      toast.error('Failed to update status');
    }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  const filteredStaff = staff.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.email.toLowerCase().includes(search.toLowerCase()) || 
    (s.phone && s.phone.includes(search))
  );

  const frontOfHouse = filteredStaff.filter(s => s.role !== 'kitchen');
  const kitchenTeam = filteredStaff.filter(s => s.role === 'kitchen');

  const renderTable = (staffList, title, isKitchen) => (
    <div className="glass-card" style={{ overflow: 'hidden', marginBottom: 32 }}>
      <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)', background: 'var(--bg-tertiary)' }}>
        <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
          {isKitchen ? '👨‍🍳' : '💁‍♂️'} {title} <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>({staffList.length})</span>
        </h3>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th>{!isKitchen && <th>Assigned Tables</th>}<th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {staffList.map(s => (
              <tr key={s._id} style={{ opacity: s.isActive ? 1 : 0.6 }}>
                <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{s.name}</td>
                <td style={{ color: 'var(--text-secondary)' }}>{s.email}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{s.phone}</td>
                <td><span className={`badge ${s.role === 'kitchen' ? 'badge-warning' : s.role === 'staff' ? 'badge-info' : 'badge-accent'}`}>{s.role === 'kitchen' ? 'Kitchen' : s.role}</span></td>
                {!isKitchen && (
                  <td>
                    {(s.role === 'waiter' || s.role === 'staff') ? (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', minWidth: 120 }}>
                        {tables.filter(t => t.assignedWaiter?._id === s._id || t.assignedWaiter === s._id).length > 0 ? (
                          tables.filter(t => t.assignedWaiter?._id === s._id || t.assignedWaiter === s._id).map(t => (
                            <span key={t._id} className="badge" style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--glass-border)', fontSize: '0.65rem', padding: '2px 6px' }}>
                              T-{t.tableNumber}
                            </span>
                          ))
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>None</span>
                        )}
                      </div>
                    ) : <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>-</span>}
                  </td>
                )}
                <td><span className={`badge ${s.isActive ? 'badge-success' : 'badge-danger'}`}>{s.isActive ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', whiteSpace: 'nowrap' }}>
                    {!isKitchen && s.isActive && (
                      <button className="btn btn-ghost btn-sm" onClick={() => setAssignModalData(s)} style={{ color: 'var(--accent)', padding: '0 8px' }}>Assign Tables</button>
                    )}
                    <button className="btn btn-ghost btn-sm" onClick={() => handleToggleStatus(s)} style={{ color: s.isActive ? 'var(--warning)' : 'var(--success)', padding: '0 8px' }}>
                      {s.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(s._id)} style={{ color: 'var(--danger)', padding: '0 8px' }}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {staffList.length === 0 && (
        <div className="empty-state" style={{ padding: 40 }}>
          <div className="empty-state-icon">{isKitchen ? '👨‍🍳' : '💁‍♂️'}</div>
          <div className="empty-state-title">No {title.toLowerCase()} found</div>
        </div>
      )}
    </div>
  );

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 className="page-title">Staff Management</h1>
          <p className="page-subtitle">Manage your team and their access</p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 250 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              className="input" 
              placeholder="Search by name, email, phone..." 
              value={search} 
              onChange={e => setSearch(e.target.value)} 
              style={{ paddingLeft: 36 }} 
            />
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <HiOutlinePlus /> Add Staff Member
          </button>
        </div>
      </div>

      {renderTable(frontOfHouse, 'Waiters & Service Staff', false)}
      {renderTable(kitchenTeam, 'Kitchen & Cooking Staff', true)}

      {showModal && <StaffModal onSave={handleAdd} onClose={() => setShowModal(false)} />}
      
      {assignModalData && (
        <AssignTablesModal 
          staffMember={assignModalData} 
          tables={tables} 
          onSave={() => { toast.success('Table assignments updated'); setAssignModalData(null); loadData(); }} 
          onClose={() => setAssignModalData(null)} 
        />
      )}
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
              <Dropdown 
                value={form.role} 
                onChange={val => setForm({...form, role: val})}
                options={[
                  { label: 'Waiter', value: 'waiter' },
                  { label: 'Kitchen Staff', value: 'kitchen' },
                  { label: 'General Staff', value: 'staff' }
                ]}
              />
            </div>
          </div>
          <button className="btn btn-primary" onClick={() => onSave(form)} style={{ width: '100%' }}>Add Staff</button>
        </div>
      </div>
    </div>
  );
}

function AssignTablesModal({ staffMember, tables, onSave, onClose }) {
  const initialAssigned = tables
    .filter(t => t.assignedWaiter?._id === staffMember._id || t.assignedWaiter === staffMember._id)
    .map(t => t._id);
  
  const [selectedTableIds, setSelectedTableIds] = useState(initialAssigned);
  const [saving, setSaving] = useState(false);

  const handleToggle = (tableId) => {
    setSelectedTableIds(prev => 
      prev.includes(tableId) ? prev.filter(id => id !== tableId) : [...prev, tableId]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    const removed = initialAssigned.filter(id => !selectedTableIds.includes(id));
    const added = selectedTableIds.filter(id => !initialAssigned.includes(id));

    try {
      for (const id of removed) {
        await api.updateTable(id, { assignedWaiter: null });
      }
      for (const id of added) {
        await api.updateTable(id, { assignedWaiter: staffMember._id });
      }
      onSave();
    } catch (err) {
      toast.error('Failed to update some assignments');
    }
    setSaving(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 450 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Assign Tables</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 600 }}>💁‍♂️ {staffMember.name}</p>
          </div>
          <button className="btn-icon btn-ghost sm" onClick={onClose}><HiOutlineX /></button>
        </div>
        
        <div style={{ maxHeight: '60vh', overflowY: 'auto', padding: '10px 0' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {tables.map(table => {
              const isAssignedToThis = selectedTableIds.includes(table._id);
              const isAssignedToOther = table.assignedWaiter && table.assignedWaiter?._id !== staffMember._id && table.assignedWaiter !== staffMember._id;
              
              return (
                <div key={table._id} 
                  style={{ 
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                    padding: '12px 16px', background: 'var(--bg-secondary)', 
                    borderRadius: 12, border: isAssignedToThis ? '1px solid var(--accent)' : '1px solid var(--glass-border)',
                    cursor: 'pointer', transition: 'all 0.2s ease',
                    opacity: isAssignedToOther && !isAssignedToThis ? 0.6 : 1
                  }}
                  onClick={() => handleToggle(table._id)}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Table {table.tableNumber} <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>• {table.capacity} seats</span></div>
                    {isAssignedToOther && !isAssignedToThis && (
                      <div style={{ fontSize: '0.7rem', color: 'var(--warning)', marginTop: 4 }}>
                        Assigned to {table.assignedWaiter.name || 'another staff'}
                      </div>
                    )}
                  </div>
                  <div style={{ 
                    width: 24, height: 24, borderRadius: 6, 
                    background: isAssignedToThis ? 'var(--accent)' : 'var(--bg-tertiary)',
                    border: isAssignedToThis ? 'none' : '2px solid var(--glass-border-dark)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
                  }}>
                    {isAssignedToThis && <HiOutlineCheck size={16} />}
                  </div>
                </div>
              );
            })}
            
            {tables.length === 0 && (
              <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>No tables available in this branch.</div>
            )}
          </div>
        </div>
        
        <button className="btn btn-primary" style={{ width: '100%', marginTop: 20 }} onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Assignments'}
        </button>
      </div>
    </div>
  );
}
