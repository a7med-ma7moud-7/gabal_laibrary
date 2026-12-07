import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';

const CHART_COLORS = [
  '#183F35',
  '#285B4B',
  '#3B82F6',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0D9488',
  '#EA580C',
];

export function FinancialAndExpensesSection({
  financial,
  canViewFinancial,
  canViewExpenses,
  expensesByCategory,
  onRetry,
}) {
  const { language, isRtl, t } = useLanguage();
  const currency = t('common.currency');

  if (!canViewFinancial && !canViewExpenses) return null;

  const categories = expensesByCategory.data?.categories || [];
  const netProfitNum = Number(financial?.netProfit || 0);

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Financial Overview (Phase 08 exact figures) */}
      {canViewFinancial && financial && (
        <Card className={canViewExpenses ? 'lg:col-span-7' : 'lg:col-span-12'}>
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle>{t('dashboardLive.financial.title')}</CardTitle>
              <CardDescription>{t('dashboardLive.financial.subtitle')}</CardDescription>
            </div>
            <Link
              to="/reports/financial"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              {t('dashboardLive.financial.openReports')}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/70 text-sm">
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-text-secondary">
                  {t('financialReports.kpis.grossSalesRevenue')}
                </span>
                <span className="font-semibold text-text-primary">
                  {formatCurrency(Number(financial.grossSalesRevenue || 0), language, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-text-secondary">
                  − {t('financialReports.kpis.salesDiscounts')}
                </span>
                <span className="font-medium text-danger">
                  − {formatCurrency(Number(financial.salesDiscounts || 0), language, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between bg-surface-subtle/40 px-5 py-3 font-semibold">
                <span className="text-text-primary">
                  = {t('financialReports.kpis.netSalesRevenue')}
                </span>
                <span className="text-primary">
                  {formatCurrency(Number(financial.netSalesRevenue || 0), language, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-text-secondary">− {t('financialReports.kpis.cogs')}</span>
                <span className="font-medium text-warning">
                  − {formatCurrency(Number(financial.cogs || 0), language, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between bg-surface-subtle/40 px-5 py-3 font-semibold">
                <span className="text-text-primary">
                  = {t('financialReports.kpis.grossProfit')}{' '}
                  <span className="text-xs font-normal text-text-muted">
                    ({financial.grossMarginPercent}%)
                  </span>
                </span>
                <span className="text-success">
                  {formatCurrency(Number(financial.grossProfit || 0), language, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between px-5 py-3">
                <span className="text-text-secondary">
                  − {t('financialReports.kpis.operatingExpenses')}
                </span>
                <span className="font-medium text-danger">
                  − {formatCurrency(Number(financial.operatingExpenses || 0), language, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between bg-primary/5 px-5 py-4 text-base font-bold">
                <span className="text-text-primary">
                  = {t('financialReports.kpis.netProfit')}{' '}
                  <span className="text-xs font-normal text-text-muted">
                    ({financial.netMarginPercent}%)
                  </span>
                </span>
                <span className={netProfitNum >= 0 ? 'text-success' : 'text-danger'}>
                  {formatCurrency(netProfitNum, language, currency)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Expenses by Category Donut Chart */}
      {canViewExpenses && (
        <Card className={canViewFinancial && financial ? 'lg:col-span-5' : 'lg:col-span-12'}>
          <CardHeader>
            <CardTitle>{t('financialReports.charts.expensesByCategoryTitle')}</CardTitle>
            <CardDescription>
              {t('financialReports.charts.expensesByCategorySubtitle')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {expensesByCategory.loading ? (
              <LoadingState />
            ) : expensesByCategory.error ? (
              <ErrorState message={expensesByCategory.error} onRetry={onRetry} />
            ) : categories.length === 0 ? (
              <EmptyState title={t('financialReports.charts.noExpensesInPeriod')} />
            ) : (
              <div className="space-y-4">
                <div className="h-48 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categories.map((c) => ({
                          ...c,
                          displayName: isRtl ? c.categoryNameAr || c.categoryName : c.categoryName,
                        }))}
                        dataKey="amountValue"
                        nameKey="displayName"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={76}
                        paddingAngle={2}
                      >
                        {categories.map((entry, idx) => (
                          <Cell
                            key={entry.categoryId}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatCurrency(Number(val), language, currency)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y divide-border/70 text-xs">
                  {categories.map((cat, idx) => (
                    <div
                      key={cat.categoryId}
                      className="flex items-center justify-between py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="font-medium text-text-primary">
                          {isRtl ? cat.categoryNameAr || cat.categoryName : cat.categoryName}
                        </span>
                      </div>
                      <span className="font-semibold text-text-primary">
                        {formatCurrency(Number(cat.totalAmount || 0), language, currency)}{' '}
                        <span className="font-normal text-text-muted">({cat.percentage}%)</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </section>
  );
}
