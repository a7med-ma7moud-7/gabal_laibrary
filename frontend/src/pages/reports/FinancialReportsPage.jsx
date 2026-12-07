import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Download,
  Info,
  Percent,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DateInput,
  EmptyState,
  ErrorState,
  LoadingState,
  StatCard,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  exportFinancialSummaryCsvApi,
  getExpensesByCategoryApi,
  getFinancialSummaryApi,
  getFinancialTrendsApi,
  getSalesVsExpensesApi,
} from '../../services/reportsService.js';

const CHART_COLORS = [
  '#183F35',
  '#285B4B',
  '#3B82F6',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0D9488',
  '#EA580C',
  '#4F46E5',
  '#059669',
  '#64748B',
];

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getPresetRange(preset) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (preset) {
    case 'today':
      return { startDate: toIsoDate(today), endDate: toIsoDate(today) };
    case 'yesterday': {
      const yest = new Date(today);
      yest.setDate(today.getDate() - 1);
      return { startDate: toIsoDate(yest), endDate: toIsoDate(yest) };
    }
    case 'thisWeek': {
      const start = new Date(today);
      start.setDate(today.getDate() - 6);
      return { startDate: toIsoDate(start), endDate: toIsoDate(today) };
    }
    case 'previousMonth': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return { startDate: toIsoDate(start), endDate: toIsoDate(end) };
    }
    case 'thisMonth':
    default: {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { startDate: toIsoDate(start), endDate: toIsoDate(today) };
    }
  }
}

export default function FinancialReportsPage() {
  const { t, isRtl } = useLanguage();
  const { hasPermission } = useAuth();
  const canExport = hasPermission('reports.financial.export');

  const initialRange = getPresetRange('thisMonth');
  const [preset, setPreset] = useState('thisMonth');
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [activeRange, setActiveRange] = useState(initialRange);
  const [rangeError, setRangeError] = useState('');

  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [byCategory, setByCategory] = useState([]);
  const [salesVsExpenses, setSalesVsExpenses] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { startDate: activeRange.startDate, endDate: activeRange.endDate };
      const [sumData, trendData, catData, vsData] = await Promise.all([
        getFinancialSummaryApi(params),
        getFinancialTrendsApi(params),
        getExpensesByCategoryApi(params),
        getSalesVsExpensesApi(params),
      ]);
      setSummary(sumData);
      setTrends(trendData.series || []);
      setByCategory(catData.categories || []);
      setSalesVsExpenses(vsData.series || []);
    } catch (err) {
      setError(err?.response?.data?.message || t('common.noData'));
    } finally {
      setLoading(false);
    }
  }, [activeRange, t]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  function selectPreset(nextPreset) {
    setPreset(nextPreset);
    setRangeError('');
    if (nextPreset !== 'custom') {
      const r = getPresetRange(nextPreset);
      setStartDate(r.startDate);
      setEndDate(r.endDate);
      setActiveRange(r);
    }
  }

  function applyCustomRange(e) {
    e.preventDefault();
    if (!startDate || !endDate || startDate > endDate) {
      setRangeError(t('financialReports.invalidRange'));
      return;
    }
    setRangeError('');
    setPreset('custom');
    setActiveRange({ startDate, endDate });
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const blob = await exportFinancialSummaryCsvApi(activeRange);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `financial-report-${activeRange.startDate}-to-${activeRange.endDate}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  function formatMoney(val) {
    const num = Number(val || 0);
    return `${num.toLocaleString(isRtl ? 'ar-EG' : 'en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${t('common.currency')}`;
  }

  const metrics = summary?.metrics;
  const counts = summary?.counts;
  const netProfitNum = Number(metrics?.netProfit || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('financialReports.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('financialReports.subtitle')}</p>
        </div>
        {canExport && (
          <Button variant="primary" icon={Download} onClick={handleExportCsv} loading={exporting}>
            {t('financialReports.exportCsv')}
          </Button>
        )}
      </div>

      {/* Period Selector */}
      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
              <Calendar className="h-4 w-4" />
              {t('financialReports.periodLabel')}:
            </span>
            {['today', 'yesterday', 'thisWeek', 'thisMonth', 'previousMonth'].map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectPreset(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  preset === key
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-surface-subtle text-text-secondary hover:bg-border/60'
                }`}
              >
                {t(`financialReports.presets.${key}`)}
              </button>
            ))}
          </div>

          <form onSubmit={applyCustomRange} className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <DateInput
                label={t('financialReports.startDate')}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPreset('custom');
                }}
              />
            </div>
            <div className="w-44">
              <DateInput
                label={t('financialReports.endDate')}
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPreset('custom');
                }}
              />
            </div>
            <Button type="submit" variant="secondary">
              {t('financialReports.applyRange')}
            </Button>
          </form>

          {rangeError && <p className="text-xs font-medium text-danger">{rangeError}</p>}
        </CardContent>
      </Card>

      {/* Accounting Integrity Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-primary">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t('financialReports.accountingNote')}</span>
      </div>

      {loading ? (
        <div className="p-10">
          <LoadingState />
        </div>
      ) : error ? (
        <div className="p-10">
          <ErrorState message={error} onRetry={loadReports} />
        </div>
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title={t('financialReports.kpis.grossSalesRevenue')}
              value={formatMoney(metrics?.grossSalesRevenue)}
              subtitle={`${counts?.completedSalesCount || 0} ${t('financialReports.kpis.completedSales')}`}
              icon={Wallet}
              tone="primary"
            />
            <StatCard
              title={t('financialReports.kpis.netSalesRevenue')}
              value={formatMoney(metrics?.netSalesRevenue)}
              subtitle={`${t('financialReports.kpis.salesDiscounts')}: ${formatMoney(metrics?.salesDiscounts)}`}
              icon={BarChart3}
              tone="info"
            />
            <StatCard
              title={t('financialReports.kpis.cogs')}
              value={formatMoney(metrics?.cogs)}
              subtitle={`${counts?.totalItemsSold || 0} ${t('common.units')}`}
              icon={TrendingDown}
              tone="warning"
            />
            <StatCard
              title={t('financialReports.kpis.grossProfit')}
              value={formatMoney(metrics?.grossProfit)}
              subtitle={`${t('financialReports.kpis.grossMargin')}: ${metrics?.grossMarginPercent || '0.00'}%`}
              icon={Percent}
              tone="success"
            />
            <StatCard
              title={t('financialReports.kpis.operatingExpenses')}
              value={formatMoney(metrics?.operatingExpenses)}
              subtitle={`${counts?.recordedExpensesCount || 0} ${t('financialReports.kpis.recordedExpenses')}`}
              icon={Receipt}
              tone="danger"
            />
            <StatCard
              title={t('financialReports.kpis.netProfit')}
              value={formatMoney(metrics?.netProfit)}
              subtitle={`${t('financialReports.kpis.netMargin')}: ${metrics?.netMarginPercent || '0.00'}%`}
              icon={TrendingUp}
              tone={netProfitNum >= 0 ? 'success' : 'danger'}
            />
          </div>

          {/* Profit & Loss Statement Breakdown Table */}
          <Card>
            <CardHeader>
              <CardTitle>{t('financialReports.breakdown.title')}</CardTitle>
              <CardDescription>
                {activeRange.startDate} → {activeRange.endDate} ({summary?.period?.timezone})
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold uppercase tracking-wide text-text-muted">
                      <th className="px-5 py-3 text-start">{t('financialReports.breakdown.lineItem')}</th>
                      <th className="px-5 py-3 text-start">{t('financialReports.breakdown.formula')}</th>
                      <th className="px-5 py-3 text-end">{t('financialReports.breakdown.amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    <tr>
                      <td className="px-5 py-3.5 font-medium text-text-primary">
                        {t('financialReports.kpis.grossSalesRevenue')}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-text-muted">
                        Completed Sales Subtotal ({counts?.completedSalesCount || 0})
                      </td>
                      <td className="px-5 py-3.5 text-end font-semibold text-text-primary">
                        {formatMoney(metrics?.grossSalesRevenue)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 text-text-secondary">
                        − {t('financialReports.kpis.salesDiscounts')}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-text-muted">
                        {t('financialReports.breakdown.itemDiscounts')}: {formatMoney(metrics?.itemDiscounts)} +{' '}
                        {t('financialReports.breakdown.invoiceDiscounts')}: {formatMoney(metrics?.invoiceDiscounts)}
                      </td>
                      <td className="px-5 py-3.5 text-end font-medium text-danger">
                        − {formatMoney(metrics?.salesDiscounts)}
                      </td>
                    </tr>
                    <tr className="bg-surface-subtle/40 font-semibold">
                      <td className="px-5 py-3.5 text-text-primary">
                        = {t('financialReports.kpis.netSalesRevenue')}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-normal text-text-muted">
                        Gross Sales − Sales Discounts
                      </td>
                      <td className="px-5 py-3.5 text-end text-primary">
                        {formatMoney(metrics?.netSalesRevenue)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 text-text-secondary">
                        − {t('financialReports.kpis.cogs')}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-text-muted">
                        Historical SaleItem.lineCostTotal Snapshot
                      </td>
                      <td className="px-5 py-3.5 text-end font-medium text-warning">
                        − {formatMoney(metrics?.cogs)}
                      </td>
                    </tr>
                    <tr className="bg-surface-subtle/40 font-semibold">
                      <td className="px-5 py-3.5 text-text-primary">
                        = {t('financialReports.kpis.grossProfit')}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-normal text-text-muted">
                        Net Sales − COGS ({metrics?.grossMarginPercent}%)
                      </td>
                      <td className="px-5 py-3.5 text-end text-success">
                        {formatMoney(metrics?.grossProfit)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-3.5 text-text-secondary">
                        − {t('financialReports.kpis.operatingExpenses')}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-text-muted">
                        Recorded Operating Expenses ({counts?.recordedExpensesCount || 0})
                      </td>
                      <td className="px-5 py-3.5 text-end font-medium text-danger">
                        − {formatMoney(metrics?.operatingExpenses)}
                      </td>
                    </tr>
                    <tr className="bg-primary/5 text-base font-bold">
                      <td className="px-5 py-4 text-text-primary">
                        = {t('financialReports.kpis.netProfit')}
                      </td>
                      <td className="px-5 py-4 text-xs font-normal text-text-muted">
                        Gross Profit − Operating Expenses ({metrics?.netMarginPercent}%)
                      </td>
                      <td
                        className={`px-5 py-4 text-end ${
                          netProfitNum >= 0 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {formatMoney(metrics?.netProfit)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Chart 1: Revenue & Profit Trend */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{t('financialReports.charts.trendTitle')}</CardTitle>
                <CardDescription>{t('financialReports.charts.trendSubtitle')}</CardDescription>
              </CardHeader>
              <CardContent>
                {trends.length === 0 ? (
                  <EmptyState title={t('financialReports.charts.noChartData')} />
                ) : (
                  <div className="h-72 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trends} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                        <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Area
                          type="monotone"
                          dataKey="netSalesRevenue"
                          name={t('financialReports.kpis.netSalesRevenue')}
                          stroke="#183F35"
                          fill="#183F35"
                          fillOpacity={0.14}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="grossProfit"
                          name={t('financialReports.kpis.grossProfit')}
                          stroke="#285B4B"
                          fill="#285B4B"
                          fillOpacity={0.1}
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="netProfit"
                          name={t('financialReports.kpis.netProfit')}
                          stroke="#059669"
                          fill="#059669"
                          fillOpacity={0.12}
                          strokeWidth={2.5}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Chart 2: Expenses by Category */}
            <Card>
              <CardHeader>
                <CardTitle>{t('financialReports.charts.expensesByCategoryTitle')}</CardTitle>
                <CardDescription>
                  {t('financialReports.charts.expensesByCategorySubtitle')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {byCategory.length === 0 ? (
                  <EmptyState title={t('financialReports.charts.noExpensesInPeriod')} />
                ) : (
                  <div className="space-y-4">
                    <div className="h-60 w-full" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={byCategory.map((c) => ({
                              ...c,
                              displayName: isRtl ? c.categoryNameAr || c.categoryName : c.categoryName,
                            }))}
                            dataKey="amountValue"
                            nameKey="displayName"
                            cx="50%"
                            cy="50%"
                            innerRadius={52}
                            outerRadius={88}
                            paddingAngle={2}
                          >
                            {byCategory.map((entry, idx) => (
                              <Cell
                                key={entry.categoryId}
                                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="divide-y divide-border/70 text-xs">
                      {byCategory.map((cat, idx) => (
                        <div
                          key={cat.categoryId}
                          className="flex items-center justify-between py-2"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                            />
                            <span className="font-medium text-text-primary">
                              {isRtl ? cat.categoryNameAr || cat.categoryName : cat.categoryName}
                            </span>
                            <span className="text-text-muted">({cat.count})</span>
                          </div>
                          <div className="font-semibold text-text-primary">
                            {formatMoney(cat.totalAmount)}{' '}
                            <span className="font-normal text-text-muted">
                              ({cat.percentage}%)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Chart 3: Sales vs Expenses */}
            <Card>
              <CardHeader>
                <CardTitle>{t('financialReports.charts.salesVsExpensesTitle')}</CardTitle>
                <CardDescription>
                  {t('financialReports.charts.salesVsExpensesSubtitle')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {salesVsExpenses.length === 0 ? (
                  <EmptyState title={t('financialReports.charts.noChartData')} />
                ) : (
                  <div className="h-72 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={salesVsExpenses}
                        margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                        <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar
                          dataKey="netSalesRevenue"
                          name={t('financialReports.kpis.netSalesRevenue')}
                          fill="#183F35"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="operatingExpenses"
                          name={t('financialReports.kpis.operatingExpenses')}
                          fill="#DC2626"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
