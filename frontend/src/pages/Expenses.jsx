import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useBranch } from '../context/BranchContext';
import toast from 'react-hot-toast';
import { HiOutlineSearch } from 'react-icons/hi';
import Pagination from '../components/Pagination';
import Dropdown from '../components/Dropdown';

export default function Expenses() {
  const { activeBranch } = useBranch();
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
    const start = new Date(customDateRange.start);
    start.setHours(0, 0, 0, 0);
    const end = new Date(customDateRange.end);
    end.setHours(23, 59, 59, 999);
    filteredExpenses = filteredExpenses.filter(e => {
      const expDate = new Date(e.date);
      return expDate >= start && expDate <= end;
    });
  }
  
  const paginatedExpenses = filteredExpenses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    if (activeBranch?._id) loadExpenses();
  }, [activeBranch]);

  const loadExpenses = async () => {
    try {
      const res = await api.getExpenses(activeBranch._id);
      if (res.success) {
        if (res.data.length === 0) {
          // Auto-inject demo data
          await api.createExpense(activeBranch._id, { amount: 2500, category: 'Inventory', description: 'Bought fresh vegetables and dairy for the week' });
          await api.createExpense(activeBranch._id, { amount: 4500, category: 'Utility', description: 'Monthly electricity and water bill' });
          await api.createExpense(activeBranch._id, { amount: 800, category: 'Marketing', description: 'Printed new promotional flyers' });
          const newRes = await api.getExpenses(activeBranch._id);
          if (newRes.success) setExpenses(newRes.data);
        } else {
          setExpenses(res.data);
        }
      }
    } catch (err) {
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
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error('Failed to add expense');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this expense?')) return;
    try {
      const res = await api.deleteExpense(id);
      if (res.success) {
        toast.success('Deleted');
        setExpenses(expenses.filter(e => e._id !== id));
      }
    } catch (err) {
      toast.error('Failed to delete expense');
    }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  return (
    <div className="animate-fadeIn">
      <div className="flex-between" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title">Expenses</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Track your daily P&L and outflows</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Add Expense</button>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden', marginBottom: 32 }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)', background: 'var(--bg-tertiary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            💸 Recent Expenses <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>({filteredExpenses.length})</span>
          </h3>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', minWidth: 200 }}>
              <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                className="input" 
                placeholder="Search category..." 
                value={search} 
                onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
                style={{ paddingLeft: 36, height: 38 }} 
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
                { value: 'custom', label: 'Custom' }
              ]}
              style={{ width: 140, height: 38 }}
            />
            {dateFilter === 'custom' && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input type="date" className="input" style={{ height: 38, width: 130 }} value={customDateRange.start} onChange={e => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))} onClick={e => { try { e.target.showPicker(); } catch(err){} }} />
                <span style={{ color: 'var(--text-muted)' }}>to</span>
                <input type="date" className="input" style={{ height: 38, width: 130 }} value={customDateRange.end} onChange={e => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))} onClick={e => { try { e.target.showPicker(); } catch(err){} }} />
              </div>
            )}
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Category</th>
              <th>Description</th>
              <th>Recorded By</th>
              <th>Amount</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {paginatedExpenses.length === 0 ? (
              <tr><td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>No expenses match your search.</td></tr>
            ) : paginatedExpenses.map(exp => (
              <tr key={exp._id}>
                <td>{new Date(exp.date).toLocaleDateString()} {new Date(exp.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                <td><span className="badge" style={{ background: 'var(--bg-tertiary)' }}>{exp.category}</span></td>
                <td>{exp.description}</td>
                <td>{exp.recordedBy?.name || 'Unknown'}</td>
                <td style={{ color: 'var(--danger)', fontWeight: '700' }}>-₹{exp.amount}</td>
                <td>
                  <button className="btn-icon btn-ghost text-danger sm" onClick={() => handleDelete(exp._id)}>🗑️</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <Pagination 
          currentPage={currentPage}
          totalItems={filteredExpenses.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3>Add New Expense</h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 20 }}>
              <div className="input-group">
                <label>Amount (₹)</label>
                <input type="number" className="input" min="1" value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })} autoFocus />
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
                <label>Description</label>
                <input type="text" className="input" placeholder="e.g. Bought tomatoes and onions" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
              </div>
              <div className="flex" style={{ justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Expense</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
