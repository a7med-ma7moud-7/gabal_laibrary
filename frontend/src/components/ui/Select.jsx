import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export const Select = forwardRef(function Select(
  {
    id,
    name,
    label,
    placeholder,
    options = [],
    value,
    defaultValue,
    onChange,
    error,
    helperText,
    required = false,
    disabled = false,
    searchable = true,
    className,
    containerClassName,
    'aria-label': ariaLabel,
  },
  ref
) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const errorId = `${selectId}-error`;

  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(0);

  const isArabic =
    typeof document !== 'undefined' && document.documentElement.lang === 'ar';

  const currentValue = value !== undefined ? value : defaultValue ?? '';

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(currentValue)) || null,
    [options, currentValue]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => String(opt.label ?? '').toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return undefined;
    }
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (opt) => {
    if (!opt || opt.disabled) return;
    setOpen(false);
    setQuery('');
    if (onChange) {
      onChange({
        target: {
          value: opt.value,
          name: name || '',
          type: 'select-one',
        },
        currentTarget: {
          value: opt.value,
          name: name || '',
          type: 'select-one',
        },
      });
    }
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIdx((prev) =>
        filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0
      );
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIdx((prev) =>
        filteredOptions.length > 0
          ? (prev - 1 + filteredOptions.length) % filteredOptions.length
          : 0
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = filteredOptions[highlightedIdx];
      if (target && !target.disabled) {
        handleSelect(target);
      }
    }
  };

  const displayText = selectedOption?.label || placeholder || '';
  const isPlaceholderShown = !selectedOption && Boolean(placeholder);

  return (
    <div ref={containerRef} className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label htmlFor={selectId} className="block text-xs font-medium text-ink">
          {label}
          {required && (
            <span className="text-danger ms-1" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <div className="relative">
        <button
          ref={ref}
          id={selectId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel || label || placeholder}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          onClick={() => !disabled && setOpen((prev) => !prev)}
          className={cn(
            'flex w-full h-10 items-center justify-between gap-2 rounded-lg border bg-surface px-3.5 text-start text-sm',
            'transition-colors duration-150',
            'focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15',
            'disabled:bg-cream/60 disabled:text-ink-secondary disabled:cursor-not-allowed',
            isPlaceholderShown ? 'text-ink-secondary' : 'text-ink',
            error ? 'border-danger focus:border-danger focus:ring-danger/15' : 'border-border',
            open && !error && 'border-primary ring-2 ring-primary/15',
            className
          )}
        >
          <span className="truncate">{displayText}</span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-ink-secondary transition-transform duration-150',
              open && 'rotate-180 text-primary'
            )}
            aria-hidden="true"
          />
        </button>

        {open && !disabled && (
          <div
            role="listbox"
            className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
          >
            {searchable && (
              <div className="border-b border-border p-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink-secondary"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder={isArabic ? 'ابحث في القائمة...' : 'Search options...'}
                    className="w-full h-8 rounded-lg border border-border bg-cream/40 ps-8 pe-7 text-xs text-ink placeholder:text-ink-secondary focus:border-primary focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label={isArabic ? 'مسح البحث' : 'Clear search'}
                      className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-secondary hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <ul className="max-h-56 overflow-y-auto py-1">
              {filteredOptions.length === 0 ? (
                <li className="px-3.5 py-2.5 text-center text-xs text-ink-secondary">
                  {isArabic ? 'لا توجد نتائج مطابقة' : 'No matching options'}
                </li>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = String(opt.value) === String(currentValue);
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <li key={`${opt.value}-${idx}`}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() => handleSelect(opt)}
                        className={cn(
                          'flex w-full items-center justify-between gap-2 px-3.5 py-2 text-start text-sm transition-colors',
                          opt.disabled && 'opacity-50 cursor-not-allowed',
                          isSelected
                            ? 'bg-primary-light/80 font-semibold text-primary'
                            : isHighlighted
                              ? 'bg-cream/70 text-ink'
                              : 'text-ink hover:bg-cream/60'
                        )}
                      >
                        <span className="truncate">{opt.label}</span>
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : (
        helperText && <p className="text-xs text-ink-secondary">{helperText}</p>
      )}
    </div>
  );
});
