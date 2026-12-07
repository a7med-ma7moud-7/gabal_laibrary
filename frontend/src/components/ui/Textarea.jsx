import { forwardRef, useId } from 'react';
import { cn } from '../../utils/cn.js';

export const Textarea = forwardRef(function Textarea(
  {
    id,
    label,
    error,
    helperText,
    required = false,
    disabled = false,
    rows = 3,
    className,
    containerClassName,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const textareaId = id || generatedId;
  const errorId = `${textareaId}-error`;

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label htmlFor={textareaId} className="block text-xs font-medium text-ink">
          {label}
          {required && (
            <span className="text-danger ms-1" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/70',
          'transition-colors duration-150 resize-y',
          'focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15',
          'disabled:bg-cream/60 disabled:text-ink-secondary disabled:cursor-not-allowed',
          error ? 'border-danger focus:border-danger focus:ring-danger/15' : 'border-border',
          className
        )}
        {...props}
      />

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
