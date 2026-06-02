import { useState, useRef, useEffect } from 'react';
import { HiChevronDown } from 'react-icons/hi';

export default function Dropdown({ value, onChange, options, placeholder = 'Select...', style, className = '' }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div ref={dropdownRef} style={{ position: 'relative', zIndex: isOpen ? 50 : 1, width: style?.width || '100%', ...style }} className={className}>
      <div 
        className="input dropdown-trigger" 
        onClick={() => setIsOpen(!isOpen)}
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          cursor: 'pointer',
          padding: '8px 14px',
          height: style?.height || 38,
          background: 'var(--bg-tertiary)',
          border: isOpen ? '1px solid var(--accent)' : '1px solid var(--glass-border)',
          borderRadius: 8,
          boxShadow: isOpen ? '0 0 0 3px var(--accent-glow)' : 'inset 0 2px 4px rgba(0,0,0,0.02)',
          userSelect: 'none'
        }}
      >
        <span style={{ color: selectedOption ? 'var(--text-primary)' : 'var(--text-muted)', fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <HiChevronDown style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s ease', color: 'var(--text-muted)' }} />
      </div>

      {isOpen && (
        <div style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          left: 0,
          right: 0,
          background: 'var(--bg-elevated)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid var(--glass-border-dark)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-lg), 0 20px 40px rgba(0,0,0,0.1)',
          zIndex: 1000,
          maxHeight: 250,
          overflowY: 'auto',
          padding: 6,
          animation: 'slideDown 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          {options.map((opt) => (
            <div 
              key={opt.value}
              className="dropdown-item"
              onClick={() => { onChange(opt.value); setIsOpen(false); }}
              style={{
                padding: '10px 14px',
                cursor: 'pointer',
                borderRadius: 8,
                fontSize: '0.85rem',
                fontWeight: value === opt.value ? 600 : 500,
                color: value === opt.value ? 'var(--accent)' : 'var(--text-primary)',
                background: value === opt.value ? 'var(--accent-glow)' : 'transparent',
                display: 'flex',
                alignItems: 'center',
                transition: 'background 0.15s ease'
              }}
              onMouseEnter={(e) => { if (value !== opt.value) e.currentTarget.style.background = 'var(--bg-hover)'; }}
              onMouseLeave={(e) => { if (value !== opt.value) e.currentTarget.style.background = 'transparent'; }}
            >
              {opt.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
