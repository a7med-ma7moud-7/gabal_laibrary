import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  primary:
    'bg-primary text-white hover:bg-primary-hover active:bg-primary/90 border border-transparent shadow-xs',
  secondary:
    'bg-primary-light text-primary hover:bg-primary-light/80 active:bg-primary-light/70 border border-transparent',
  outline:
    'bg-surface text-ink border border-border hover:bg-cream/60 hover:border-primary/30 active:bg-cream',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-primary-light/60 hover:text-primary active:bg-primary-light border border-transparent',
  danger:
    'bg-danger text-white hover:bg-danger/90 active:bg-danger/80 border border-transparent shadow-xs',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2.5 rounded-xl',
};

export const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    type = 'button',
    disabled = false,
    loading = false,
    leftIcon: LeftIcon,
    rightIcon: RightIcon,
    className,
    ...props
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors duration-150 select-none',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        LeftIcon && <LeftIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {children && <span>{children}</span>}
      {!loading && RightIcon && <RightIcon className="h-4 w-4 shrink-0" aria-hidden="true" />}
    </button>
  );
});
