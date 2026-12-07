import { forwardRef, useId } from 'react';
import { Calendar, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export const Input = forwardRef(function Input(
  {
    id,
    label,
    type = 'text',
    error,
    helperText,
    required = false,
    disabled = false,
    leftIcon: LeftIcon,
    rightElement,
    className,
    containerClassName,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className={cn('space-y-1.5', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-ink">
          {label}
          {required && (
            <span className="text-danger ms-1" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}

      <div className="relative flex items-center">
        {LeftIcon && (
          <LeftIcon
            className="pointer-events-none absolute start-3 h-4 w-4 text-ink-secondary"
            aria-hidden="true"
          />
        )}

        <input
          ref={ref}
          id={inputId}
          type={type}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={cn(
            'w-full h-10 rounded-lg border bg-surface text-sm text-ink placeholder:text-ink-secondary/70',
            'transition-colors duration-150',
            'focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15',
            'disabled:bg-cream/60 disabled:text-ink-secondary disabled:cursor-not-allowed',
            LeftIcon ? 'ps-9' : 'ps-3.5',
            rightElement ? 'pe-9' : 'pe-3.5',
            error ? 'border-danger focus:border-danger focus:ring-danger/15' : 'border-border',
            className
          )}
          {...props}
        />

        {rightElement && (
          <div className="absolute end-2.5 flex items-center">{rightElement}</div>
        )}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={helperId} className="text-xs text-ink-secondary">
            {helperText}
          </p>
        )
      )}
    </div>
  );
});

export const TextInput = forwardRef(function TextInput(props, ref) {
  return <Input ref={ref} type="text" {...props} />;
});

export const NumberInput = forwardRef(function NumberInput(props, ref) {
  return <Input ref={ref} type="number" className={cn('tabular-nums', props.className)} {...props} />;
});

export const DateInput = forwardRef(function DateInput(props, ref) {
  return (
    <Input
      ref={ref}
      type="date"
      leftIcon={Calendar}
      className={cn('tabular-nums', props.className)}
      {...props}
    />
  );
});

export const SearchInput = forwardRef(function SearchInput(
  { value, onChange, onClear, className, ...props },
  ref
) {
  const showClear = Boolean(value) && typeof onClear === 'function';

  return (
    <Input
      ref={ref}
      type="search"
      value={value}
      onChange={onChange}
      leftIcon={Search}
      rightElement={
        showClear ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search"
            className="rounded-md p-0.5 text-ink-secondary hover:bg-cream hover:text-ink transition-colors"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null
      }
      className={className}
      {...props}
    />
  );
});
