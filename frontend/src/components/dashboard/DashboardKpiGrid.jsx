import {
  AlertTriangle,
  BookOpen,
  Boxes,
  Calculator,
  PackageX,
  Percent,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Badge, ErrorState, StatCard } from '../ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatCurrency, formatNumber } from '../../utils/formatters.js';

function formatTrend(pct) {
  if (pct === null || pct === undefined) return { trend: undefined, direction: undefined };
  const sign = pct > 0 ? '+' : '';
  return {
    trend: `${sign}${pct}%`,
    direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'neutral',
  };
}

function KpiSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="h-32 animate-pulse rounded-2xl border border-border bg-surface p-5"
        >
          <div className="h-3 w-24 rounded bg-surface-subtle" />
          <div className="mt-4 h-7 w-32 rounded bg-surface-subtle" />
          <div className="mt-3 h-3 w-40 rounded bg-surface-subtle" />
        </div>
      ))}
    </div>
  );
}

export function DashboardKpiGrid({ overview, onRetry }) {
  const { language, t } = useLanguage();
  const currency = t('common.currency');
  const vsPrev = t('dashboardLive.vsPrevPeriod');

  if (overview.loading && !overview.data) {
    return <KpiSkeletonGrid />;
  }

  if (overview.error && !overview.data) {
    return <ErrorState message={overview.error} onRetry={onRetry} />;
  }

  const data = overview.data;
  if (!data) return null;

  const { sales, inventory, purchases, expenses, financial } = data;

  const salesRevTrend = formatTrend(sales?.comparison?.netRevenueChangePercent);
  const salesCountTrend = formatTrend(sales?.comparison?.completedSalesChangePercent);
  const grossProfitTrend = formatTrend(financial?.comparison?.grossProfitChangePercent);
  const netProfitTrend = formatTrend(financial?.comparison?.netProfitChangePercent);
  const purchasesTrend = formatTrend(purchases?.comparison?.receivedPurchaseValueChangePercent);
  const expensesTrend = formatTrend(expenses?.comparison?.operatingExpensesChangePercent);

  return (
    <div className="space-y-5">
      {/* Period-based KPIs */}
      {(sales || purchases || expenses || financial) && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-text-primary">
              {t('dashboardLive.sections.salesInventoryKpis')}
            </h2>
            <Badge variant="neutral">{t('dashboardLive.periodBadge')}</Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {sales && (
              <>
                <StatCard
                  title={t('dashboardLive.kpis.netSalesRevenue')}
                  value={formatCurrency(Number(sales.netRevenue || 0), language, currency)}
                  icon={TrendingUp}
                  trend={salesRevTrend.trend}
                  trendDirection={salesRevTrend.direction}
                  trendLabel={salesRevTrend.trend ? vsPrev : undefined}
                  description={t('dashboardLive.kpis.netSalesDesc')}
                  tone="primary"
                />
                <StatCard
                  title={t('dashboardLive.kpis.completedSales')}
                  value={formatNumber(sales.completedSalesCount || 0, language)}
                  icon={ShoppingCart}
                  trend={salesCountTrend.trend}
                  trendDirection={salesCountTrend.direction}
                  trendLabel={salesCountTrend.trend ? vsPrev : undefined}
                  description={t('dashboardLive.kpis.completedSalesDesc')}
                  tone="info"
                />
                <StatCard
                  title={t('dashboardLive.kpis.averageSaleValue')}
                  value={formatCurrency(Number(sales.averageSaleValue || 0), language, currency)}
                  icon={Calculator}
                  description={t('dashboardLive.kpis.averageSaleDesc')}
                  tone="primary"
                />
              </>
            )}

            {financial && (
              <StatCard
                title={t('dashboardLive.kpis.grossProfit')}
                value={formatCurrency(Number(financial.grossProfit || 0), language, currency)}
                icon={Percent}
                trend={grossProfitTrend.trend}
                trendDirection={grossProfitTrend.direction}
                trendLabel={grossProfitTrend.trend ? vsPrev : undefined}
                description={`${t('dashboardLive.kpis.grossProfitDesc')} (${financial.grossMarginPercent}%)`}
                tone="success"
              />
            )}

            {purchases && (
              <StatCard
                title={t('dashboardLive.kpis.receivedPurchases')}
                value={formatCurrency(Number(purchases.receivedPurchaseValue || 0), language, currency)}
                icon={ShoppingBag}
                trend={purchasesTrend.trend}
                trendDirection={purchasesTrend.direction}
                trendLabel={purchasesTrend.trend ? vsPrev : undefined}
                description={`${purchases.receivedInvoicesCount} • ${t('dashboardLive.kpis.receivedPurchasesDesc')}`}
                tone="info"
              />
            )}

            {expenses && (
              <StatCard
                title={t('dashboardLive.kpis.operatingExpenses')}
                value={formatCurrency(Number(expenses.totalRecordedExpenses || 0), language, currency)}
                icon={Receipt}
                trend={expensesTrend.trend}
                trendDirection={expensesTrend.direction}
                trendLabel={expensesTrend.trend ? vsPrev : undefined}
                description={`${expenses.recordedExpensesCount} • ${t('dashboardLive.kpis.operatingExpensesDesc')}`}
                tone="danger"
              />
            )}

            {financial && (
              <StatCard
                title={t('dashboardLive.kpis.netProfit')}
                value={formatCurrency(Number(financial.netProfit || 0), language, currency)}
                icon={Wallet}
                trend={netProfitTrend.trend}
                trendDirection={netProfitTrend.direction}
                trendLabel={netProfitTrend.trend ? vsPrev : undefined}
                description={`${t('dashboardLive.kpis.netProfitDesc')} (${financial.netMarginPercent}%)`}
                tone={Number(financial.netProfit || 0) >= 0 ? 'success' : 'danger'}
              />
            )}
          </div>
        </div>
      )}

      {/* Point-in-time Inventory KPIs */}
      {inventory && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-text-primary">
              {t('dashboardLive.sections.inventoryAlerts')}
            </h2>
            <Badge variant="info">{t('dashboardLive.pointInTimeBadge')}</Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title={t('dashboardLive.kpis.activeProducts')}
              value={formatNumber(inventory.activeProductsCount || 0, language)}
              icon={BookOpen}
              tone="primary"
            />
            <StatCard
              title={t('dashboardLive.kpis.totalStockUnits')}
              value={formatNumber(inventory.totalStockUnits || 0, language)}
              icon={Boxes}
              tone="success"
            />
            <StatCard
              title={t('dashboardLive.kpis.lowStockProducts')}
              value={formatNumber(inventory.lowStockProductsCount || 0, language)}
              icon={AlertTriangle}
              tone={inventory.lowStockProductsCount > 0 ? 'warning' : 'success'}
            />
            <StatCard
              title={t('dashboardLive.kpis.outOfStockProducts')}
              value={formatNumber(inventory.outOfStockProductsCount || 0, language)}
              icon={PackageX}
              tone={inventory.outOfStockProductsCount > 0 ? 'danger' : 'success'}
            />
          </div>
        </div>
      )}
    </div>
  );
}
