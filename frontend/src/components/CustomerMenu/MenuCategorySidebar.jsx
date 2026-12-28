import React from 'react';

export default function MenuCategorySidebar({ filtered, activeCategory, setActiveCategory }) {
  if (!filtered || filtered.length === 0) return null;

  return (
    <div style={{
      position: 'sticky', top: 62, zIndex: 40,
      background: 'var(--bg-topbar)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
      borderBottom: '1px solid var(--border-subtle)',
      padding: '10px 16px', overflowX: 'auto',
      display: 'flex', gap: 8, scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch'
    }}>
      {filtered.map(category => {
        const active = activeCategory === category._id;
        return (
          <button
            key={category._id}
            onClick={() => {
              setActiveCategory(category._id);
              const el = document.getElementById(`cat_${category._id}`);
              if (el) {
                const y = el.getBoundingClientRect().top + window.scrollY - 120;
                window.scrollTo({ top: y, behavior: 'smooth' });
              }
            }}
            style={{
              padding: '7px 14px', borderRadius: 999,
              border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
              background: active ? 'var(--accent)' : 'var(--bg-secondary)',
              color: active ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: active ? 700 : 600, fontSize: '0.8rem',
              cursor: 'pointer', whiteSpace: 'nowrap',
              transition: 'all var(--transition-fast)'
            }}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
