import { BookOpen } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cn } from '../../utils/cn.js';

export function BrandLogo({ collapsed = false, className }) {
  const { t } = useLanguage();

  return (
    <div className={cn('flex items-center gap-3 min-w-0', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-cream shadow-xs">
        <BookOpen className="h-5 w-5" aria-hidden="true" />
      </div>

      {!collapsed && (
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink truncate leading-tight">{t('app.name')}</p>
          <p className="text-[11px] text-ink-secondary truncate mt-0.5">{t('app.branchLabel')}</p>
        </div>
      )}
    </div>
  );
}
