import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import { formatCurrency, formatNumber } from '../../utils/formatters.js';

export function SalesAnalyticsSection({ salesTrend, topProducts, salesByCategory, onRetry }) {
  const { language, t } = useLanguage();
  const currency = t('common.currency');
  const [trendMode, setTrendMode] = useState('revenue');

  const trendSeries = salesTrend.data?.series || [];
  const topItems = topProducts.data?.items || [];
  const categoryItems = salesByCategory.data?.categories || [];

  return (
    <section className="space-y-6">
      {/* Sales Trend Chart (Full Width) */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t('dashboardLive.salesTrend.title')}</CardTitle>
            <CardDescription>
              {t('dashboardLive.salesTrend.subtitle')}
              {salesTrend.data?.period && (
                <span className="ms-1 font-medium text-text-secondary">
                  ({salesTrend.data.period.startDate} → {salesTrend.data.period.endDate})
                </span>
              )}
            </CardDescription>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-surface-subtle p-1">
            <button
              type="button"
              onClick={() => setTrendMode('revenue')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                trendMode === 'revenue'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {t('dashboardLive.salesTrend.revenueTab')}
            </button>
            <button
              type="button"
              onClick={() => setTrendMode('count')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                trendMode === 'count'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {t('dashboardLive.salesTrend.countTab')}
            </button>
          </div>
        </CardHeader>
        <CardContent>
          {salesTrend.loading ? (
            <div className="py-8">
              <LoadingState />
            </div>
          ) : salesTrend.error ? (
            <ErrorState message={salesTrend.error} onRetry={onRetry} />
          ) : trendSeries.length === 0 ? (
            <EmptyState title={t('dashboardLive.salesTrend.empty')} />
          ) : (
            <div className="h-72 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                {trendMode === 'revenue' ? (
                  <AreaChart data={trendSeries} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val) => [
                        formatCurrency(Number(val), language, currency),
                        t('dashboardLive.salesTrend.revenueTab'),
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="netSalesRevenue"
                      stroke="#183F35"
                      fill="#183F35"
                      fillOpacity={0.16}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                ) : (
                  <BarChart data={trendSeries} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val) => [
                        formatNumber(Number(val), language),
                        t('dashboardLive.salesTrend.countTab'),
                      ]}
                    />
                    <Bar dataKey="salesCount" fill="#285B4B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top-Selling Products + Sales by Category */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Top Products */}
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle>{t('dashboardLive.topProducts.title')}</CardTitle>
            <CardDescription>{t('dashboardLive.topProducts.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {topProducts.loading ? (
              <div className="p-6">
                <LoadingState />
              </div>
            ) : topProducts.error ? (
              <div className="p-6">
                <ErrorState message={topProducts.error} onRetry={onRetry} />
              </div>
            ) : topItems.length === 0 ? (
              <div className="p-6">
                <EmptyState title={t('dashboardLive.topProducts.empty')} />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                      <th className="px-4 py-3 text-start">{t('dashboardLive.topProducts.product')}</th>
                      <th className="px-4 py-3 text-start">{t('dashboardLive.topProducts.category')}</th>
                      <th className="px-4 py-3 text-end">{t('dashboardLive.topProducts.qty')}</th>
                      <th className="px-4 py-3 text-end">{t('dashboardLive.topProducts.revenue')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {topItems.map((item, idx) => (
                      <tr key={`${item.productId || item.productName}-${idx}`} className="hover:bg-surface-subtle/40">
                        <td className="px-4 py-3 font-medium text-text-primary">
                          <div>{item.productName}</div>
                          {item.sku && (
                            <div className="font-mono text-xs text-text-muted">{item.sku}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-text-secondary">
                          {item.categoryName || '—'}
                        </td>
                        <td className="px-4 py-3 text-end font-semibold text-text-primary">
                          {formatNumber(item.quantitySold, language)}
                        </td>
                        <td className="px-4 py-3 text-end font-semibold text-primary">
                          {formatCurrency(Number(item.netRevenue || 0), language, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sales by Category */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>{t('dashboardLive.salesByCategory.title')}</CardTitle>
            <CardDescription>{t('dashboardLive.salesByCategory.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent>
            {salesByCategory.loading ? (
              <LoadingState />
            ) : salesByCategory.error ? (
              <ErrorState message={salesByCategory.error} onRetry={onRetry} />
            ) : categoryItems.length === 0 ? (
              <EmptyState title={t('dashboardLive.salesByCategory.empty')} />
            ) : (
              <div className="space-y-4">
                <div className="h-52 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryItems}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                      <XAxis type="number" tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="categoryName"
                        width={90}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val) => [
                          formatCurrency(Number(val), language, currency),
                          t('dashboardLive.topProducts.revenue'),
                        ]}
                      />
                      <Bar dataKey="netRevenueValue" fill="#183F35" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <p className="text-[11px] leading-relaxed text-text-muted">
                  {t('dashboardLive.salesByCategory.attributionNote')}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
