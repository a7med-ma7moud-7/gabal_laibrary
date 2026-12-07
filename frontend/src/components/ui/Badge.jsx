import { cn } from '../../utils/cn.js';

const VARIANT_CLASSES = {
  primary: 'bg-primary-light text-primary border-primary/15',
  neutral: 'bg-cream text-ink-secondary border-border',
  success: 'bg-success-light text-success border-success/20',
  warning: 'bg-warning-light text-warning border-warning/25',
  danger: 'bg-danger-light text-danger border-danger/20',
  info: 'bg-info-light text-info border-info/20',
};

const DOT_CLASSES = {
  primary: 'bg-primary',
  neutral: 'bg-ink-secondary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
};

export function Badge({ children, variant = 'neutral', className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ children, status = 'neutral', className }) {
  const mappedVariant = VARIANT_CLASSES[status] ? status : 'neutral';

  return (
    <Badge variant={mappedVariant} className={className}>
      <span
        className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_CLASSES[mappedVariant])}
        aria-hidden="true"
      />
      <span>{children}</span>
    </Badge>
  );
}
