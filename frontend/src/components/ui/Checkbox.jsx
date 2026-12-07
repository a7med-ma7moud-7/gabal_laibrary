import { forwardRef, useId } from 'react';
import { cn } from '../../utils/cn.js';

export const Checkbox = forwardRef(function Checkbox(
  { id, label, description, error, required = false, disabled = false, className, ...props },
  ref
) {
  const generatedId = useId();
  const checkboxId = id || generatedId;

  return (
    <div className="space-y-1">
      <label
        htmlFor={checkboxId}
        className={cn(
          'inline-flex items-start gap-2.5 select-none',
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer',
          className
        )}
      >
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          className="mt-0.5 h-4 w-4 rounded border-border accent-primary focus:ring-2 focus:ring-primary/20"
          {...props}
        />
        {(label || description) && (
          <span className="space-y-0.5">
            {label && (
              <span className="block text-sm font-medium text-ink">
                {label}
                {required && (
                  <span className="text-danger ms-1" aria-hidden="true">
                    *
                  </span>
                )}
              </span>
            )}
            {description && <span className="block text-xs text-ink-secondary">{description}</span>}
          </span>
        )}
      </label>

      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
});
