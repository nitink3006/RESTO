import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, CornerDownLeft, Sun, Moon, ExternalLink,
  LogOut, Building2, MapPin, ArrowRight, FileText, Sparkles, Compass
} from 'lucide-react';

export default function CommandPalette({
  open,
  onClose,
  navItems = [],
  branches = [],
  activeBranch,
  onNavigate,
  onSwitchBranch,
  isDarkMode,
  onToggleTheme,
  onLogout,
  onStartTour,
  userRole,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const commands = useMemo(() => {
    const items = [];

    // 1. Quick Actions
    if (userRole === 'owner' || userRole === 'manager') {
      items.push({
        id: 'action-direct-bill',
        group: 'Quick Actions',
        label: 'New Direct Bill / Invoice',
        hint: 'POS Billing',
        icon: <FileText size={15} />,
        run: () => onNavigate('/invoices'),
      });
    }

    if (activeBranch?.slug && userRole !== 'superadmin') {
      items.push({
        id: 'action-qr-menu',
        group: 'Quick Actions',
        label: 'Open Live Customer QR Menu',
        hint: `/menu/${activeBranch.slug}`,
        icon: <ExternalLink size={15} />,
        run: () => window.open(`/menu/${activeBranch.slug}`, '_blank', 'noopener,noreferrer'),
      });
    }

    items.push({
      id: 'action-theme',
      group: 'Quick Actions',
      label: isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      hint: 'Appearance',
      icon: isDarkMode ? <Sun size={15} /> : <Moon size={15} />,
      run: () => onToggleTheme(),
    });

    if (onStartTour) {
      items.push({
        id: 'action-tour',
        group: 'Quick Actions',
        label: 'Start Product Tour',
        hint: 'Walkthrough',
        icon: <Compass size={15} />,
        run: () => onStartTour(),
      });
    }

    // 2. Navigation (role & plan aware from DashboardLayout)
    navItems.forEach((section) => {
      section.items.forEach((item) => {
        items.push({
          id: `nav-${item.path}`,
          group: 'Navigation',
          label: item.label,
          hint: section.section,
          icon: item.icon,
          run: () => onNavigate(item.path),
        });
      });
    });

    // 3. Branch switching (for owners with multiple branches)
    if (userRole === 'owner' && branches?.length > 1) {
      branches.forEach((b) => {
        const isCurrent = activeBranch?._id === b._id;
        items.push({
          id: `branch-${b._id}`,
          group: 'Switch Outlet',
          label: `${b.isHQ ? 'HQ · ' : ''}${b.name}`,
          hint: isCurrent ? 'Current' : 'Branch',
          icon: b.isHQ ? <Building2 size={15} /> : <MapPin size={15} />,
          disabled: isCurrent,
          run: () => {
            if (!isCurrent) onSwitchBranch(b._id);
          },
        });
      });
    }

    // 4. Account
    items.push({
      id: 'action-logout',
      group: 'Account',
      label: 'Sign out',
      hint: 'End session',
      icon: <LogOut size={15} />,
      danger: true,
      run: () => onLogout(),
    });

    return items;
  }, [navItems, branches, activeBranch, isDarkMode, userRole, onNavigate, onSwitchBranch, onToggleTheme, onLogout, onStartTour]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        (c.hint && c.hint.toLowerCase().includes(q)) ||
        c.group.toLowerCase().includes(q)
    );
  }, [commands, query]);

  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach((item, idx) => {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group).push({ ...item, flatIndex: idx });
    });
    return Array.from(map.entries());
  }, [filtered]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        const target = filtered[activeIndex];
        if (!target.disabled) {
          target.run();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, filtered, activeIndex, onClose]);

  useEffect(() => {
    if (!listRef.current) return;
    const el = listRef.current.querySelector(`[data-cmd-idx="${activeIndex}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!open) return null;

  return (
    <div className="cmd-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="cmd-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-row">
          <Search size={17} className="cmd-search-icon" />
          <input
            ref={inputRef}
            className="cmd-input"
            placeholder="Jump to a page, action, or outlet..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search commands"
          />
          <kbd className="cmd-kbd">ESC</kbd>
        </div>

        <div className="cmd-list" ref={listRef}>
          {grouped.length === 0 ? (
            <div className="cmd-empty">
              <Sparkles size={18} style={{ opacity: 0.45, marginBottom: 6 }} />
              <div>No matching commands for “{query}”</div>
            </div>
          ) : (
            grouped.map(([group, groupItems]) => (
              <div key={group} className="cmd-group">
                <div className="cmd-group-title">{group}</div>
                {groupItems.map((item) => {
                  const isActive = item.flatIndex === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cmd-idx={item.flatIndex}
                      className={`cmd-item ${isActive ? 'active' : ''} ${item.danger ? 'danger' : ''}`}
                      disabled={item.disabled}
                      onMouseEnter={() => setActiveIndex(item.flatIndex)}
                      onClick={() => {
                        if (!item.disabled) {
                          item.run();
                          onClose();
                        }
                      }}
                    >
                      <span className="cmd-item-icon">{item.icon}</span>
                      <span className="cmd-item-label">{item.label}</span>
                      {item.hint && <span className="cmd-item-hint">{item.hint}</span>}
                      {isActive && !item.disabled && (
                        <ArrowRight size={13} className="cmd-item-arrow" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="cmd-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span><kbd className="cmd-kbd sm">↑</kbd> <kbd className="cmd-kbd sm">↓</kbd> Navigate</span>
            <span><kbd className="cmd-kbd sm"><CornerDownLeft size={10} /></kbd> Open</span>
          </div>
          <span style={{ color: 'var(--gold-text)', fontWeight: 600, fontSize: '0.7rem' }}>RestoOS Quick Jump</span>
        </div>
      </div>
    </div>
  );
}

