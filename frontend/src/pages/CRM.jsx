import { useState, useEffect } from 'react';
import { api } from '../services/api';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useBranch } from '../context/BranchContext';
import { HiOutlineSearch } from 'react-icons/hi';
import Pagination from '../components/Pagination';

export default function CRM() {
  const { activeBranch } = useBranch();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const filteredCustomers = customers.filter(c => 
    (c.name && c.name.toLowerCase().includes(search.toLowerCase())) || 
    (c.phone && c.phone.includes(search))
  );
  
  const paginatedCustomers = filteredCustomers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    if (activeBranch?._id) loadCRM();
  }, [activeBranch]);

  const loadCRM = async () => {
    try {
      const res = await api.getCustomers(activeBranch._id);
      if (res.success) {
        setCustomers(res.data.customers || []);
      }
    } catch (err) {
      toast.error('Failed to load CRM data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex-center" style={{ padding: 60 }}><div className="resto-loader"></div></div>;

  return (
    <div className="animate-fadeIn">
      <div style={{ marginBottom: 24 }}>
        <h1 className="page-title">Customer CRM & Loyalty</h1>
        <p style={{ color: 'var(--text-secondary)' }}>View your top customers and their loyalty points.</p>
      </div>

      <div className="glass-card" style={{ overflow: 'hidden', marginBottom: 32 }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--glass-border)', background: 'var(--bg-tertiary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
            👥 Top Customers <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>({filteredCustomers.length})</span>
          </h3>
          <div style={{ position: 'relative', minWidth: 250 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              className="input" 
              placeholder="Search by name or phone..." 
              value={search} 
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }} 
              style={{ paddingLeft: 36 }} 
            />
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
          <thead>
            <tr>
              <th>Customer Name</th>
              <th>Phone</th>
              <th>Total Orders</th>
              <th>Total Spent</th>
              <th>Loyalty Points</th>
            </tr>
          </thead>
          <tbody>
            {paginatedCustomers.length === 0 ? (
              <tr><td colSpan="5" style={{ textAlign: 'center', padding: '2rem' }}>No customers match your search.</td></tr>
            ) : paginatedCustomers.map(c => (
              <tr key={c._id}>
                <td style={{ fontWeight: 600 }}>{c.name || 'Unknown'}</td>
                <td>{c.phone || '-'}</td>
                <td>{c.visits || 0}</td>
                <td style={{ color: 'var(--success)', fontWeight: 700 }}>₹{c.totalSpent?.toFixed(0) || 0}</td>
                <td>
                  <span className="badge" style={{ background: 'var(--accent-glow)', color: 'var(--accent)' }}>
                    ✨ {c.loyaltyPoints || 0} pts
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <Pagination 
          currentPage={currentPage}
          totalItems={filteredCustomers.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
}
