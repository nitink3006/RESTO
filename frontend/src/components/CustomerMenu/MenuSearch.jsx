import React from 'react';
import { Search } from 'lucide-react';

export default function MenuSearch({ searchQuery, setSearchQuery, vegOnly, setVegOnly, nonVegOnly, setNonVegOnly }) {
  return (
    <div style={{ padding: '12px 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-subtle)' }}>
      <div style={{ position: 'relative' }}>
        <Search size={17} color="var(--text-muted)" style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
        <input
          className="input"
          style={{ paddingLeft: 38, borderRadius: 10 }}
          placeholder="Search dishes..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />
      </div>
      <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
        <button
          type="button"
          onClick={() => { setVegOnly(!vegOnly); if (!vegOnly) setNonVegOnly(false); }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7,
            padding: '6px 12px', borderRadius: 999,
            border: `1px solid ${vegOnly ? 'var(--success)' : 'var(--border-default)'}`,
            background: vegOnly ? 'var(--success-bg)' : 'var(--bg-tertiary)',
            color: vegOnly ? 'var(--success)' : 'var(--text-secondary)',
            fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
            transition: 'all var(--transition-fast)'
          }}
        >
          <span className="veg-indicator veg" style={{ width: 12, height: 12 }} /> Veg Only
        </button>
        <button
          type="button"
          onClick={() => { setNonVegOnly(!nonVegOnly); if (!nonVegOnly) setVegOnly(false); }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7,
            padding: '6px 12px', borderRadius: 999,
            border: `1px solid ${nonVegOnly ? 'var(--danger)' : 'var(--border-default)'}`,
            background: nonVegOnly ? 'var(--danger-bg)' : 'var(--bg-tertiary)',
            color: nonVegOnly ? 'var(--danger)' : 'var(--text-secondary)',
            fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer',
            transition: 'all var(--transition-fast)'
          }}
        >
          <span className="veg-indicator nonveg" style={{ width: 12, height: 12 }} /> Non-Veg
        </button>
      </div>
    </div>
  );
}
