import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useBranch } from '../context/BranchContext';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlinePlus, HiOutlineTrash, HiOutlineX } from 'react-icons/hi';
import { Wallet } from 'lucide-react';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';
import PageLoader from '../components/PageLoader';
import { useConfirm } from '../components/ConfirmModal';

export default function Expenses() {
  const { activeBranch } = useBranch();
  const confirmDialog = useConfirm();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ amount: '', category: 'Utility', description: '' });

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  let filteredExpenses = expenses.filter(exp =>
    exp.category.toLowerCase().includes(search.toLowerCase()) ||
    exp.description.toLowerCase().includes(search.toLowerCase())
  );

  const now = new Date();
  if (dateFilter === 'today') {
    const todayStr = now.toDateString();
    filteredExpenses = filteredExpenses.filter(e => new Date(e.date).toDateString() === todayStr);
  } else if (dateFilter === 'week') {
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    filteredExpenses = filteredExpenses.filter(e => new Date(e.date) >= weekAgo);
  } else if (dateFilter === 'month') {
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    filteredExpenses = filteredExpenses.filter(e => new Date(e.date) >= monthAgo);
  } else if (dateFilter === 'year') {
    const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    filteredExpenses = filteredExpenses.filter(e => new Date(e.date) >= yearAgo);
  } else if (dateFilter === 'custom' && customDateRange.start && customDateRange.end) {
    const start = new Date(customDateRange.start); start.setHours(0, 0, 0, 0);
    const end = new Date(customDateRange.end); end.setHours(23, 59, 59, 999);
    filteredExpenses = filteredExpenses.filter(e => {
      const expDate = new Date(e.date);
      return expDate >= start && expDate <= end;
    });
  }

  const paginatedExpenses = filteredExpenses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const totalOutflow = filteredExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  useEffect(() => {
    if (activeBranch?._id) loadExpenses();
  }, [activeBranch]);

  const loadExpenses = async () => {
    try {
      const res = await api.getExpenses(activeBranch._id);
      if (res.success) {
        setExpenses(res.data || []);
      }
    } catch {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.amount || !formData.description) return toast.error('Amount and description required');
    try {
      const res = await api.createExpense(activeBranch._id, formData);
      if (res.success) {
        toast.success('Expense recorded!');
        setExpenses([res.data, ...expenses]);
        setShowModal(false);
        setFormData({ amount: '', category: 'Utility', description: '' });
      } else toast.error(res.message);
    } catch {
      toast.error('Failed to add expense');
    }
  };

  const handleDelete = async (id) => {
    const ok = await confirmDialog({
      title: 'Delete Expense',
      message: 'This expense record will be permanently removed from your ledger.',
      confirmText: 'Delete Expense',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.deleteExpense(id);
      if (res.success) { toast.success('Deleted'); setExpenses(expenses.filter(e => e._id !== id)); }
    } catch {
      toast.error('Failed to delete expense');
    }
  };

  if (loading) return <PageLoader sublabel="Loading expense ledger..." />;

  return (
    <div className="animate-fadeIn">
      <div className="page-header">
        <div>
          <h1 className="page-title">Expenses (P&L)</h1>
          <p className="page-subtitle">Track daily outflows, utilities, payroll, and restock costs.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <HiOutlinePlus size={16} /> Add Expense
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="stat-card" style={{ padding: '16px 20px', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--danger)' }} /><span className="stat-label">Total Outflow (Filtered)</span></div>
          <div className="stat-value" style={{ fontSize: '1.55rem' }}>₹{totalOutflow.toLocaleString('en-IN')}</div>
        </div>
        <div className="stat-card" style={{ padding: '16px 20px', gap: 6 }}>
          <div className="stat-label">Entries Recorded</div>
          <div className="stat-value" style={{ fontSize: '1.55rem' }}>{filteredExpenses.length}</div>
        </div>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <div className="card-header">
          <h3 className="section-title"><Wallet size={17} color="var(--text-muted)" /> Expense Ledger</h3>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="search-wrap" style={{ minWidth: 200 }}>
              <span className="search-icon"><HiOutlineSearch size={16} /></span>
              <input
                className="input"
                placeholder="Search category, note..."
                value={search}
                onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
              />
            </div>
            <Dropdown
              value={dateFilter}
              onChange={setDateFilter}
              options={[
                { value: 'today', label: 'Today' },
                { value: 'week', label: 'This Week' },
                { value: 'month', label: 'This Month' },
                { value: 'year', label: 'This Year' },
                { value: 'all', label: 'All Time' },
                { value: 'custom', label: 'Custom Range' }
              ]}
              style={{ width: 140 }}
            />
            {dateFilter === 'custom' && (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input type="date" className="input" style={{ width: 138 }} value={customDateRange.start} onChange={e => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))} />
                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>to</span>
                <input type="date" className="input" style={{ width: 138 }} value={customDateRange.end} onChange={e => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))} />
              </div>
            )}
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Recorded By</th>
                <th>Amount</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedExpenses.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>No expenses match your filters.</td></tr>
              ) : paginatedExpenses.map(exp => (
                <tr key={exp._id}>
                  <td className="tabular" style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                    {new Date(exp.date).toLocaleDateString()} · {new Date(exp.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td><span className="badge badge-neutral">{exp.category}</span></td>
                  <td>{exp.description}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{exp.recordedBy?.name || 'Unknown'}</td>
                  <td className="tabular" style={{ color: 'var(--danger)', fontWeight: 700 }}>-₹{exp.amount}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn-icon sm text-danger" onClick={() => handleDelete(exp._id)} title="Delete expense">
                      <HiOutlineTrash size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalItems={filteredExpenses.length} itemsPerPage={itemsPerPage} onPageChange={setCurrentPage} />
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 className="modal-title">Add New Expense</h3>
              <button className="btn-icon sm" onClick={() => setShowModal(false)}><HiOutlineX size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="input-group">
                <label>Amount (₹) *</label>
                <input type="number" className="input tabular" min="1" value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })} autoFocus />
              </div>
              <div className="input-group">
                <label>Category</label>
                <Dropdown
                  value={formData.category}
                  onChange={val => setFormData({ ...formData, category: val })}
                  options={[
                    { label: 'Inventory (Raw Materials)', value: 'Inventory' },
                    { label: 'Salary / Wages', value: 'Salary' },
                    { label: 'Utility (Electricity, Water)', value: 'Utility' },
                    { label: 'Marketing', value: 'Marketing' },
                    { label: 'Maintenance', value: 'Maintenance' },
                    { label: 'Other', value: 'Other' }
                  ]}
                />
              </div>
              <div className="input-group">
                <label>Description *</label>
                <input type="text" className="input" placeholder="e.g. Bought tomatoes and onions" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }}>Save Expense</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
