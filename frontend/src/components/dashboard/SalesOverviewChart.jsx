import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { DEMO_MONTHLY_SALES } from '../../data/demoDashboardData.js';
import { formatCurrency } from '../../utils/formatters.js';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, Tabs } from '../ui/index.js';

function ChartTooltip({ active, payload, label, language, salesLabel, purchasesLabel, currency }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 shadow-md text-xs space-y-1.5">
      <p className="font-semibold text-ink">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
              aria-hidden="true"
            />
            {entry.dataKey === 'sales' ? salesLabel : purchasesLabel}
          </span>
          <span className="font-semibold text-ink tabular-nums">
            {formatCurrency(entry.value, language, currency)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function SalesOverviewChart() {
  const { language, t } = useLanguage();
  const [range, setRange] = useState('6m');

  const chartData = useMemo(() => {
    const slice = range === '6m' ? DEMO_MONTHLY_SALES.slice(-6) : DEMO_MONTHLY_SALES;
    return slice.map((item) => ({
      name: language === 'ar' ? item.labelAr : item.labelEn,
      sales: item.sales,
      purchases: item.purchases,
    }));
  }, [range, language]);

  const tabs = [
    { id: '6m', label: t('dashboard.salesChart.tab6m') },
    { id: '12m', label: t('dashboard.salesChart.tab12m') },
  ];

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle>{t('dashboard.salesChart.title')}</CardTitle>
            <Badge variant="neutral">{t('common.demoData')}</Badge>
          </div>
          <CardDescription>{t('dashboard.salesChart.subtitle')}</CardDescription>
        </div>

        <Tabs tabs={tabs} activeTab={range} onChange={setRange} />
      </CardHeader>

      <CardContent>
        <div className="mb-4 flex items-center gap-5 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
            {t('dashboard.salesChart.salesLabel')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-warning" aria-hidden="true" />
            {t('dashboard.salesChart.purchasesLabel')}
          </span>
        </div>

        <div className="h-72 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gabalSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#183F35" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#183F35" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="gabalPurchasesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D99A32" stopOpacity={0.16} />
                  <stop offset="95%" stopColor="#D99A32" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E8E3" vertical={false} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#727C74', fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#727C74', fontSize: 12 }}
                tickFormatter={(val) => `${Math.round(val / 1000)}k`}
                width={42}
              />
              <RechartsTooltip
                content={
                  <ChartTooltip
                    language={language}
                    salesLabel={t('dashboard.salesChart.salesLabel')}
                    purchasesLabel={t('dashboard.salesChart.purchasesLabel')}
                    currency={t('common.currency')}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="sales"
                stroke="#183F35"
                strokeWidth={2.25}
                fillOpacity={1}
                fill="url(#gabalSalesFill)"
              />
              <Area
                type="monotone"
                dataKey="purchases"
                stroke="#D99A32"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gabalPurchasesFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
