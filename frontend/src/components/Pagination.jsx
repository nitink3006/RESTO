import React from 'react';
import { HiOutlineChevronLeft, HiOutlineChevronRight } from 'react-icons/hi';

export default function Pagination({ currentPage, totalItems, itemsPerPage, onPageChange }) {
  const totalPages = Math.ceil(totalItems / itemsPerPage);

  if (totalPages <= 1) return null;

  const start = ((currentPage - 1) * itemsPerPage) + 1;
  const end = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    const left = Math.max(2, currentPage - 1);
    const right = Math.min(totalPages - 1, currentPage + 1);
    if (left > 2) pages.push('...');
    for (let i = left; i <= right; i++) pages.push(i);
    if (right < totalPages - 1) pages.push('...');
    pages.push(totalPages);
    return pages;
  };

  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      flexWrap: 'wrap', gap: 10, padding: '12px 16px',
      borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-tertiary)'
    }}>
      <div className="tabular" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
        Showing <strong style={{ color: 'var(--text-primary)' }}>{start}–{end}</strong> of{' '}
        <strong style={{ color: 'var(--text-primary)' }}>{totalItems}</strong> results
      </div>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="btn-icon sm"
          style={{
            border: '1px solid var(--border-default)',
            background: 'var(--bg-secondary)',
            opacity: currentPage === 1 ? 0.45 : 1,
            cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
          }}
          aria-label="Previous page"
        >
          <HiOutlineChevronLeft size={15} />
        </button>

        {getPageNumbers().map((page, idx) => {
          if (page === '...') {
            return (
              <span key={`dots-${idx}`} style={{ padding: '0 4px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                …
              </span>
            );
          }
          const active = currentPage === page;
          return (
            <button
              key={page}
              onClick={() => onPageChange(page)}
              className="tabular"
              style={{
                minWidth: 30, height: 30, padding: '0 6px',
                borderRadius: 'var(--radius-xs)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: active ? 'var(--accent)' : 'var(--bg-secondary)',
                color: active ? '#ffffff' : 'var(--text-secondary)',
                fontSize: '0.8rem', fontWeight: active ? 700 : 500,
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border-default)'}`,
                cursor: 'pointer', transition: 'all var(--transition-fast)'
              }}
            >
              {page}
            </button>
          );
        })}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="btn-icon sm"
          style={{
            border: '1px solid var(--border-default)',
            background: 'var(--bg-secondary)',
            opacity: currentPage === totalPages ? 0.45 : 1,
            cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
          }}
          aria-label="Next page"
        >
          <HiOutlineChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
