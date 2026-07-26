import React from 'react';
import { Search } from 'lucide-react';

export default function MenuSearch({ searchQuery, setSearchQuery, vegOnly, setVegOnly, nonVegOnly, setNonVegOnly }) {
  return (
    <div style={{ padding: '12px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--glass-border-dark)' }}>
      <div style={{ position: 'relative' }}>
        <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: 14, top: 12 }} />
        <input 
          style={{ width: '100%', padding: '12px 14px 12px 42px', border: '1px solid var(--glass-border-dark)', borderRadius: 16, fontSize: '0.9rem', outline: 'none', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }} 
          placeholder="Search for dishes..." 
          value={searchQuery} 
          onChange={e => setSearchQuery(e.target.value)} 
        />
      </div>
      <div style={{ marginTop: 16, display: 'flex', gap: 12 }}>
        <div 
          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 24, border: `1px solid ${vegOnly ? '#2e7d32' : 'var(--glass-border-dark)'}`, background: vegOnly ? '#e8f5e9' : 'var(--bg-tertiary)', cursor: 'pointer', transition: 'all 0.2s', boxShadow: vegOnly ? '0 2px 8px rgba(46,125,50,0.15)' : '0 2px 4px rgba(0,0,0,0.02)' }} 
          onClick={() => { setVegOnly(!vegOnly); if (!vegOnly) setNonVegOnly(false); }}
        >
          <div style={{ width: 14, height: 14, border: `1.5px solid ${vegOnly ? '#2e7d32' : 'var(--text-muted)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3 }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: vegOnly ? '#2e7d32' : 'var(--text-muted)' }} /></div>
          <span style={{ fontSize: '0.85rem', fontWeight: vegOnly ? 700 : 600, color: vegOnly ? '#2e7d32' : 'var(--text-secondary)' }}>Veg</span>
        </div>
        
        <div 
          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 24, border: `1px solid ${nonVegOnly ? '#c62828' : 'var(--glass-border-dark)'}`, background: nonVegOnly ? '#ffebee' : 'var(--bg-tertiary)', cursor: 'pointer', transition: 'all 0.2s', boxShadow: nonVegOnly ? '0 2px 8px rgba(198,40,40,0.15)' : '0 2px 4px rgba(0,0,0,0.02)' }} 
          onClick={() => { setNonVegOnly(!nonVegOnly); if (!nonVegOnly) setVegOnly(false); }}
        >
          <div style={{ width: 14, height: 14, border: `1.5px solid ${nonVegOnly ? '#c62828' : 'var(--text-muted)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 3 }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: nonVegOnly ? '#c62828' : 'var(--text-muted)' }} /></div>
          <span style={{ fontSize: '0.85rem', fontWeight: nonVegOnly ? 700 : 600, color: nonVegOnly ? '#c62828' : 'var(--text-secondary)' }}>Non-Veg</span>
        </div>
      </div>
    </div>
  );
}
