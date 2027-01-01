import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Search, Check, ChevronDown, RotateCcw, Loader2, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function LanguageSwitcher({ compact = false, align = 'right' }) {
  const { language, currentLanguage, languages, switching, changeLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => searchRef.current?.focus());
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const { popularList, otherList, totalMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? languages.filter(
          (l) =>
            l.label.toLowerCase().includes(q) ||
            l.native.toLowerCase().includes(q) ||
            l.code.toLowerCase().includes(q)
        )
      : languages;

    if (q) {
      return { popularList: filtered, otherList: [], totalMatches: filtered.length };
    }
    const popular = filtered.filter((l) => l.popular);
    const others = filtered
      .filter((l) => !l.popular)
      .sort((a, b) => a.label.localeCompare(b.label));
    return { popularList: popular, otherList: others, totalMatches: filtered.length };
  }, [languages, query]);

  const shortCode = useMemo(() => {
    const base = (language || 'en').split('-')[0].toUpperCase();
    return base.length > 3 ? base.slice(0, 2) : base;
  }, [language]);

  const handleSelect = (code) => {
    setOpen(false);
    setQuery('');
    changeLanguage(code);
  };

  const renderItem = (lang) => {
    const active = lang.code === language;
    return (
      <button
        key={lang.code}
        type="button"
        className={`lang-option ${active ? 'active' : ''}`}
        onClick={() => handleSelect(lang.code)}
        role="option"
        aria-selected={active}
      >
        <div className="lang-option-text">
          <span className="lang-option-native">{lang.native}</span>
          {lang.native !== lang.label && (
            <span className="lang-option-label">{lang.label}</span>
          )}
        </div>
        {active && <Check size={14} className="lang-option-check" />}
      </button>
    );
  };

  return (
    <div
      ref={rootRef}
      className={`lang-switcher notranslate ${open ? 'is-open' : ''}`}
      translate="no"
    >
      <button
        type="button"
        className={`lang-trigger ${compact ? 'compact' : ''} ${language !== 'en' ? 'has-lang' : ''}`}
        onClick={() => {
          setQuery('');
          setOpen((prev) => !prev);
        }}
        title={`Language: ${currentLanguage.label} (${currentLanguage.native})`}
        aria-label="Change product language"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {switching ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <Globe size={15} />
        )}
        <span className="lang-trigger-code">{shortCode}</span>
        {!compact && <ChevronDown size={13} className="lang-trigger-caret" />}
      </button>

      {open && (
        <>
          <div className="lang-backdrop" onClick={() => setOpen(false)} />
          <div
            className={`lang-popover animate-slideDown ${align === 'left' ? 'align-left' : 'align-right'}`}
            role="dialog"
            aria-label="Select language"
          >
            <div className="lang-popover-header">
              <div className="lang-popover-title-row">
                <span className="lang-popover-title">Language</span>
                <span className="lang-popover-count tabular">{languages.length}+</span>
                <button
                  type="button"
                  className="btn-icon sm lang-close-btn"
                  onClick={() => setOpen(false)}
                  aria-label="Close language menu"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="lang-search-wrap">
                <Search size={14} className="lang-search-icon" />
                <input
                  ref={searchRef}
                  type="text"
                  className="lang-search-input"
                  placeholder="Search any language..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search languages"
                />
                {query && (
                  <button
                    type="button"
                    className="lang-search-clear"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              {language !== 'en' && (
                <button
                  type="button"
                  className="lang-reset-btn"
                  onClick={() => handleSelect('en')}
                >
                  <RotateCcw size={12} /> Reset to English
                </button>
              )}
            </div>

            <div className="lang-list" role="listbox" aria-label="World languages">
              {totalMatches === 0 ? (
                <div className="lang-empty">No language found for “{query}”</div>
              ) : query.trim() ? (
                popularList.map(renderItem)
              ) : (
                <>
                  <div className="lang-group-label">Popular</div>
                  {popularList.map(renderItem)}
                  {otherList.length > 0 && (
                    <>
                      <div className="lang-group-label">All Languages</div>
                      {otherList.map(renderItem)}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

