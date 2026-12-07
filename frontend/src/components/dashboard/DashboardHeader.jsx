import { Link } from 'react-router-dom';
import {
  BarChart3,
  BookPlus,
  Boxes,
  CalendarDays,
  Clock,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '../ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatLongDate } from '../../utils/formatters.js';

export function DashboardHeader({ lastUpdated, loading, onRefresh }) {
  const { user, hasPermission } = useAuth();
  const { language, t } = useLanguage();

  const formattedToday = formatLongDate(new Date(), language);
  const welcomeHeading = user?.fullName
    ? t('dashboardLive.welcomeUser', { name: user.fullName })
    : t('dashboardLive.welcomeDefault');

  const quickActions = [
    {
      id: 'newSale',
      to: '/pos',
      label: t('dashboardLive.quickActions.newSale'),
      icon: ShoppingCart,
      variant: 'primary',
      allowed: hasPermission('pos.access'),
    },
    {
      id: 'addProduct',
      to: '/products',
      label: t('dashboardLive.quickActions.addProduct'),
      icon: BookPlus,
      variant: 'secondary',
      allowed: hasPermission('products.create'),
    },
    {
      id: 'createPurchase',
      to: '/purchases/create',
      label: t('dashboardLive.quickActions.createPurchase'),
      icon: ShoppingBag,
      variant: 'secondary',
      allowed: hasPermission('purchases.create'),
    },
    {
      id: 'addExpense',
      to: '/expenses/create',
      label: t('dashboardLive.quickActions.addExpense'),
      icon: Receipt,
      variant: 'secondary',
      allowed: hasPermission('expenses.create'),
    },
    {
      id: 'adjustStock',
      to: '/inventory/adjustments',
      label: t('dashboardLive.quickActions.adjustStock'),
      icon: SlidersHorizontal,
      variant: 'secondary',
      allowed: hasPermission('inventory.adjustments.create'),
    },
    {
      id: 'viewInventory',
      to: '/stock',
      label: t('dashboardLive.quickActions.viewInventory'),
      icon: Boxes,
      variant: 'secondary',
      allowed: hasPermission('inventory.view'),
    },
    {
      id: 'viewReports',
      to: '/reports/financial',
      label: t('dashboardLive.quickActions.viewReports'),
      icon: BarChart3,
      variant: 'secondary',
      allowed: hasPermission('reports.financial.view'),
    },
  ].filter((a) => a.allowed);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {formattedToday}
            </span>
            {lastUpdated && (
              <span className="inline-flex items-center gap-1 text-text-muted">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {t('dashboardLive.lastUpdated')}:{' '}
                {lastUpdated.toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {welcomeHeading}
          </h1>
          <p className="max-w-2xl text-sm text-ink-secondary">
            {t('dashboardLive.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={loading}
            onClick={onRefresh}
          >
            {t('dashboardLive.refresh')}
          </Button>
        </div>
      </div>

      {quickActions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {quickActions.map((action) => (
            <Link key={action.id} to={action.to}>
              <Button size="sm" variant={action.variant} icon={action.icon}>
                {action.label}
              </Button>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
