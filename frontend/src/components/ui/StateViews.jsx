import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn.js';
import { Button } from './Button.jsx';

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-cream/35 px-6 py-10 text-center',
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-light text-primary mb-3">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      {title && <h4 className="text-sm font-semibold text-ink">{title}</h4>}
      {description && <p className="mt-1 max-w-sm text-xs text-ink-secondary">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = 'Loading...', className }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex flex-col items-center justify-center gap-3 py-10 text-ink-secondary', className)}
    >
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}

export function ErrorState({ title, description, onRetry, retryLabel = 'Retry', className }) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-danger/25 bg-danger-light/60 px-6 py-8 text-center',
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-light text-danger mb-3">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      {title && <h4 className="text-sm font-semibold text-ink">{title}</h4>}
      {description && <p className="mt-1 max-w-sm text-xs text-ink-secondary">{description}</p>}
      {onRetry && (
        <div className="mt-4">
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
