import { TrendingDown, TrendingUp } from 'lucide-react';
import { cn } from '../../utils/cn.js';
import { Badge } from './Badge.jsx';
import { Card } from './Card.jsx';

export function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  trendDirection = 'up',
  trendLabel,
  description,
  demoTag,
  className,
}) {
  const isPositive = trendDirection === 'up';

  return (
    <Card className={cn('p-5 flex flex-col justify-between gap-4', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs font-medium text-ink-secondary">{title}</p>
            {demoTag && (
              <Badge variant="neutral" className="text-[10px] px-2 py-0">
                {demoTag}
              </Badge>
            )}
          </div>
          <p className="text-2xl font-bold text-ink tabular-nums tracking-tight">{value}</p>
        </div>

        {Icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/70 text-xs">
        {trend ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 font-medium tabular-nums',
              isPositive ? 'text-success' : 'text-danger'
            )}
          >
            {isPositive ? (
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{trend}</span>
            {trendLabel && <span className="text-ink-secondary font-normal">{trendLabel}</span>}
          </span>
        ) : (
          <span className="text-ink-secondary truncate">{description}</span>
        )}
      </div>
    </Card>
  );
}
