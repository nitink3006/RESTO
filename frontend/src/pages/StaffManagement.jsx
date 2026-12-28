import { useState, useEffect } from 'react';
import { useBranch } from '../context/BranchContext';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineX, HiOutlineCheck, HiOutlineSearch } from 'react-icons/hi';
import { ChefHat, Users } from 'lucide-react';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';
import { useConfirm } from '../components/ConfirmModal';

export default function StaffManagement() {
  const { activeBranch } = useBranch();
  const confirmDialog = useConfirm();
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
    const ok = await confirmDialog({
      title: 'Remove Staff Member',
      message: 'This team member will permanently lose access to the workspace.',
      confirmText: 'Remove Permanently',
      variant: 'danger',
    });
    if (!ok) return;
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

  if (loading) return <PageLoader sublabel="Loading staff roster..." />;

  const filteredStaff = staff.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.email.toLowerCase().includes(search.toLowerCase()) ||
    (s.phone && s.phone.includes(search))
  );

  const frontOfHouse = filteredStaff.filter(s => s.role !== 'kitchen');
  const kitchenTeam = filteredStaff.filter(s => s.role === 'kitchen');

  const renderTable = (staffList, title, isKitchen) => (
    <div className="glass-card" style={{ overflow: 'hidden', marginBottom: 20 }}>
      <div className="card-header">
        <h3 className="section-title">
          {isKitchen ? <ChefHat size={17} color="var(--accent)" /> : <Users size={17} color="var(--info)" />}
          {title}
          <span className="badge badge-neutral tabular">{staffList.length}</span>
        </h3>
      </div>
      {staffList.length === 0 ? (
        <div className="empty-state" style={{ padding: 36 }}>
          <div className="empty-state-title">No {title.toLowerCase()} found</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                {!isKitchen && <th>Assigned Tables</th>}
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map(s => {
                const assignedTables = tables.filter(t => t.assignedWaiter?._id === s._id || t.assignedWaiter === s._id);
                return (
                  <tr key={s._id} style={{ opacity: s.isActive ? 1 : 0.6 }}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="sidebar-avatar" style={{ width: 30, height: 30, fontSize: '0.74rem' }}>
                          {s.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{s.name}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{s.email}</td>
                    <td className="tabular" style={{ whiteSpace: 'nowrap' }}>{s.phone}</td>
                    <td>
                      <span className={`badge ${s.role === 'kitchen' ? 'badge-warning' : s.role === 'staff' ? 'badge-info' : 'badge-accent'}`} style={{ textTransform: 'capitalize' }}>
                        {s.role}
                      </span>
                    </td>
                    {!isKitchen && (
                      <td>
                        {(s.role === 'waiter' || s.role === 'staff') ? (
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', minWidth: 110 }}>
                            {assignedTables.length > 0 ? assignedTables.map(t => (
                              <span key={t._id} className="badge badge-neutral tabular">T-{t.tableNumber}</span>
                            )) : <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>None</span>}
                          </div>
                        ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                      </td>
                    )}
                    <td><span className={`badge ${s.isActive ? 'badge-success' : 'badge-danger'}`}>{s.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', alignItems: 'center', whiteSpace: 'nowrap' }}>
                        {!isKitchen && s.isActive && (
                          <button className="btn btn-secondary btn-sm" onClick={() => setAssignModalData(s)}>Assign Tables</button>
                        )}
                        <button className="btn btn-ghost btn-sm" onClick={() => handleToggleStatus(s)} style={{ color: s.isActive ? 'var(--warning)' : 'var(--success)' }}>
                          {s.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="btn btn-ghost btn-sm text-danger" onClick={() => handleDelete(s._id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff Management</h1>
          <p className="page-subtitle">Manage front-of-house waiters, kitchen chefs, and table assignments.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="search-wrap" style={{ minWidth: 230 }}>
            <span className="search-icon"><HiOutlineSearch size={16} /></span>
            <input
              className="input"
              placeholder="Search name, email, phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <HiOutlinePlus size={16} /> Add Staff
          </button>
        </div>
      </div>

      {renderTable(frontOfHouse, 'Service & Floor Team', false)}
      {renderTable(kitchenTeam, 'Kitchen Team', true)}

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
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h3 className="modal-title">Add Staff Member</h3>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group"><label>Full Name *</label><input className="input" placeholder="Full Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group"><label>Email *</label><input className="input" type="email" placeholder="staff@email.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            <div className="input-group"><label>Phone *</label><input className="input tabular" placeholder="+91..." value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
          </div>
          <div className="grid-2" style={{ gap: 12 }}>
            <div className="input-group"><label>Password *</label><input className="input" type="password" placeholder="Min 6 chars" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></div>
            <div className="input-group">
              <label>Role *</label>
              <Dropdown
                value={form.role}
                onChange={val => setForm({ ...form, role: val })}
                options={[
                  { label: 'Waiter', value: 'waiter' },
                  { label: 'Kitchen Staff', value: 'kitchen' },
                  { label: 'General Staff', value: 'staff' }
                ]}
              />
            </div>
          </div>
          <button className="btn btn-primary btn-lg" onClick={() => onSave(form)} style={{ width: '100%', marginTop: 4 }}>Add Staff Member</button>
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
    setSelectedTableIds(prev => prev.includes(tableId) ? prev.filter(id => id !== tableId) : [...prev, tableId]);
  };

  const handleSave = async () => {
    setSaving(true);
    const removed = initialAssigned.filter(id => !selectedTableIds.includes(id));
    const added = selectedTableIds.filter(id => !initialAssigned.includes(id));
    try {
      for (const id of removed) await api.updateTable(id, { assignedWaiter: null });
      for (const id of added) await api.updateTable(id, { assignedWaiter: staffMember._id });
      onSave();
    } catch {
      toast.error('Failed to update some assignments');
    }
    setSaving(false);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Assign Tables</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--accent)', fontWeight: 600, marginTop: 2 }}>{staffMember.name}</p>
          </div>
          <button className="btn-icon sm" onClick={onClose}><HiOutlineX size={18} /></button>
        </div>

        <div style={{ maxHeight: '55vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tables.map(table => {
            const isAssignedToThis = selectedTableIds.includes(table._id);
            const isAssignedToOther = table.assignedWaiter && table.assignedWaiter?._id !== staffMember._id && table.assignedWaiter !== staffMember._id;
            return (
              <div
                key={table._id}
                onClick={() => handleToggle(table._id)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '11px 14px', borderRadius: 'var(--radius-sm)',
                  background: isAssignedToThis ? 'var(--accent-glow)' : 'var(--bg-tertiary)',
                  border: `1px solid ${isAssignedToThis ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  cursor: 'pointer', transition: 'all var(--transition-fast)',
                  opacity: isAssignedToOther && !isAssignedToThis ? 0.65 : 1
                }}
              >
                <div>
                  <div className="tabular" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    Table {table.tableNumber} <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 400 }}>· {table.capacity} seats</span>
                  </div>
                  {isAssignedToOther && !isAssignedToThis && (
                    <div style={{ fontSize: '0.72rem', color: 'var(--warning)', marginTop: 2 }}>
                      Assigned to {table.assignedWaiter.name || 'another staff'}
                    </div>
                  )}
                </div>
                <div style={{
                  width: 22, height: 22, borderRadius: 6,
                  background: isAssignedToThis ? 'var(--accent)' : 'var(--bg-secondary)',
                  border: isAssignedToThis ? 'none' : '1.5px solid var(--border-strong)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
                }}>
                  {isAssignedToThis && <HiOutlineCheck size={14} />}
                </div>
              </div>
            );
          })}
          {tables.length === 0 && (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              No tables available in this branch.
            </div>
          )}
        </div>

        <button className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: 18 }} onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Assignments'}
        </button>
      </div>
    </div>
  );
}
