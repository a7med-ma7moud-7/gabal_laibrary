import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function Pagination({
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  summary,
  previousLabel = 'Previous',
  nextLabel = 'Next',
  className,
}) {
  const pages = Array.from({ length: totalPages }, (_, idx) => idx + 1);

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 pt-3 text-xs text-ink-secondary',
        className
      )}
    >
      <div>{summary}</div>

      <nav aria-label="Pagination" className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange?.(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          aria-label={previousLabel}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:bg-cream disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="h-3.5 w-3.5 ltr:rotate-180" aria-hidden="true" />
          <span className="hidden sm:inline">{previousLabel}</span>
        </button>

        {pages.map((page) => {
          const isActive = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange?.(page)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors',
                isActive
                  ? 'bg-primary text-white'
                  : 'border border-border bg-surface text-ink hover:bg-cream'
              )}
            >
              {page}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange?.(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          aria-label={nextLabel}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 font-medium text-ink hover:bg-cream disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <span className="hidden sm:inline">{nextLabel}</span>
          <ChevronLeft className="h-3.5 w-3.5 ltr:rotate-180" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
