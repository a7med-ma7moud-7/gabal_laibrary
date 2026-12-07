import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { DEMO_LOW_STOCK_ITEMS } from '../../data/demoDashboardData.js';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusBadge,
  Table,
} from '../ui/index.js';

export function LowStockCard() {
  const { language, t } = useLanguage();

  const columns = [
    {
      key: 'name',
      header: t('dashboard.lowStock.columns.product'),
      render: (row) => (
        <span className="font-medium text-ink">
          {language === 'ar' ? row.nameAr : row.nameEn}
        </span>
      ),
    },
    {
      key: 'category',
      header: t('dashboard.lowStock.columns.category'),
      render: (row) => (
        <span className="text-ink-secondary">
          {language === 'ar' ? row.categoryAr : row.categoryEn}
        </span>
      ),
    },
    {
      key: 'currentQty',
      header: t('dashboard.lowStock.columns.currentQty'),
      align: 'center',
      render: (row) => (
        <span className="font-semibold tabular-nums text-danger">
          {row.currentQty} {t('common.units')}
        </span>
      ),
    },
    {
      key: 'minQty',
      header: t('dashboard.lowStock.columns.minQty'),
      align: 'center',
      render: (row) => (
        <span className="tabular-nums text-ink-secondary">
          {row.minQty} {t('common.units')}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('dashboard.lowStock.columns.status'),
      render: (row) => (
        <StatusBadge status={row.status === 'critical' ? 'danger' : 'warning'}>
          {t(`dashboard.lowStock.statuses.${row.status}`)}
        </StatusBadge>
      ),
    },
  ];

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle>{t('dashboard.lowStock.title')}</CardTitle>
            <Badge variant="warning">{t('common.demoData')}</Badge>
          </div>
          <CardDescription>{t('dashboard.lowStock.subtitle')}</CardDescription>
        </div>

        <Link
          to="/stock"
          className="text-xs font-medium text-primary hover:text-primary-hover whitespace-nowrap"
        >
          {t('common.viewAll')}
        </Link>
      </CardHeader>

      <CardContent className="flex-1">
        <div className="rounded-lg border border-border overflow-hidden">
          <Table columns={columns} data={DEMO_LOW_STOCK_ITEMS} emptyMessage={t('common.noData')} />
        </div>
      </CardContent>
    </Card>
  );
}
