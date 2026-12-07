import { useMemo, useState } from 'react';
import { Banknote } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { DEMO_RECENT_SALES } from '../../data/demoDashboardData.js';
import { formatCurrency } from '../../utils/formatters.js';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Pagination,
  SearchInput,
  StatusBadge,
  Table,
} from '../ui/index.js';

const PAGE_SIZE = 4;

export function RecentSalesCard() {
  const { language, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredRows = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return DEMO_RECENT_SALES;
    return DEMO_RECENT_SALES.filter(
      (row) =>
        row.id.toLowerCase().includes(trimmed) ||
        row.date.includes(trimmed) ||
        row.status.toLowerCase().includes(trimmed)
    );
  }, [query]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filteredRows.slice(startIndex, startIndex + PAGE_SIZE);

  const columns = [
    {
      key: 'id',
      header: t('dashboard.recentSales.columns.invoice'),
      cellClassName: 'font-semibold text-primary tabular-nums',
    },
    {
      key: 'date',
      header: t('dashboard.recentSales.columns.date'),
      cellClassName: 'text-ink-secondary tabular-nums',
    },
    {
      key: 'itemsCount',
      header: t('dashboard.recentSales.columns.items'),
      render: (row) => (
        <span className="tabular-nums">
          {t('common.itemsCount', { count: row.itemsCount })}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      header: t('dashboard.recentSales.columns.total'),
      align: 'end',
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(row.totalAmount, language, t('common.currency'))}
        </span>
      ),
    },
    {
      key: 'paymentMethod',
      header: t('dashboard.recentSales.columns.payment'),
      render: () => (
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
          <Banknote className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {t('common.cash')}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('dashboard.recentSales.columns.status'),
      render: (row) => (
        <StatusBadge status={row.status === 'completed' ? 'success' : 'warning'}>
          {t(`dashboard.recentSales.statuses.${row.status}`)}
        </StatusBadge>
      ),
    },
  ];

  const from = filteredRows.length === 0 ? 0 : startIndex + 1;
  const to = Math.min(startIndex + PAGE_SIZE, filteredRows.length);

  return (
    <Card>
      <CardHeader>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <CardTitle>{t('dashboard.recentSales.title')}</CardTitle>
            <Badge variant="neutral">{t('common.demoData')}</Badge>
          </div>
          <CardDescription>{t('dashboard.recentSales.subtitle')}</CardDescription>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <div className="flex-1 sm:w-56">
            <SearchInput
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              onClear={() => {
                setQuery('');
                setCurrentPage(1);
              }}
              placeholder={t('common.searchTablePlaceholder')}
              aria-label={t('common.searchTablePlaceholder')}
              className="h-9 text-xs"
            />
          </div>
          <Link
            to="/sales/history"
            className="text-xs font-medium text-primary hover:text-primary-hover whitespace-nowrap"
          >
            {t('common.viewAll')}
          </Link>
        </div>
      </CardHeader>

      <CardContent>
        <div className="rounded-lg border border-border overflow-hidden">
          <Table
            columns={columns}
            data={paginatedRows}
            emptyMessage={t('common.noData')}
          />
        </div>

        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          previousLabel={t('common.previous')}
          nextLabel={t('common.next')}
          summary={t('common.showing', { from, to, total: filteredRows.length })}
        />
      </CardContent>
    </Card>
  );
}
