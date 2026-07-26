import React from 'react';

export default function MenuCategorySidebar({ filtered, activeCategory, setActiveCategory }) {
  if (!filtered || filtered.length === 0) return null;

  return (
    <div style={{ position: 'sticky', top: 58, zIndex: 40, background: 'rgba(255, 255, 255, 0.9)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(0,0,0,0.05)', padding: '12px 16px', overflowX: 'auto', display: 'flex', gap: 10, scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch', boxShadow: '0 4px 16px rgba(0,0,0,0.04)' }}>
      {filtered.map(category => (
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
            padding: '6px 16px',
            borderRadius: '20px',
            border: 'none',
            background: activeCategory === category._id ? 'var(--accent)' : 'var(--bg-secondary)',
            color: activeCategory === category._id ? '#fff' : 'var(--text-secondary)',
            fontWeight: activeCategory === category._id ? 700 : 600,
            fontSize: '0.85rem',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            boxShadow: activeCategory === category._id ? '0 4px 10px rgba(255,107,53,0.3)' : 'none',
            transition: 'all 0.2s'
          }}
        >
          {category.name}
        </button>
      ))}
    </div>
  );
}
