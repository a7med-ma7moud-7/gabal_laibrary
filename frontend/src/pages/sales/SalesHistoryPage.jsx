import { useCallback, useEffect, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Eye,
  Printer,
  Receipt,
  ShoppingCart,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  DateInput,
  ErrorState,
  LoadingState,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  StatusBadge,
  Table,
  Tooltip,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  getSaleReceiptApi,
  getSalesSummaryApi,
  listSalesApi,
} from '../../services/salesService.js';
import { formatCurrency, formatNumber } from '../../utils/formatters.js';
import { ReceiptModal } from './ReceiptModal.jsx';

export default function SalesHistoryPage() {
  const { language, t } = useLanguage();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();

  const [sales, setSales] = useState([]);
  const [summary, setSummary] = useState({
    completedSalesCount: 0,
    completedSalesRevenue: '0.00',
    averageSaleValue: '0.00',
    cancelledSalesCount: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receiptSale, setReceiptSale] = useState(null);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const promises = [
        listSalesApi({ page, limit: 10, search: search.trim(), status, fromDate, toDate }),
      ];
      if (hasPermission('sales.summary.view')) {
        promises.push(getSalesSummaryApi({ fromDate, toDate }));
      }
      const [listRes, summaryRes] = await Promise.all(promises);
      setSales(listRes.items || []);
      setPagination(listRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
      if (summaryRes) setSummary(summaryRes);
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, status, fromDate, toDate, hasPermission, t]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  const handleOpenReceipt = async (saleId) => {
    try {
      const receipt = await getSaleReceiptApi(saleId);
      setReceiptSale(receipt);
    } catch {
      // Ignore
    }
  };

  const formatDate = (iso) =>
    iso
      ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(iso))
      : '—';

  const columns = [
    {
      key: 'saleNumber',
      header: t('sales.columns.saleNumber'),
      render: (row) => (
        <button
          type="button"
          onClick={() => navigate(`/sales/${row.id}`)}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.saleNumber}
        </button>
      ),
    },
    {
      key: 'saleDate',
      header: t('sales.columns.date'),
      render: (row) => (
        <span className="text-xs tabular-nums text-ink-secondary">{formatDate(row.saleDate)}</span>
      ),
    },
    {
      key: 'cashier',
      header: t('sales.columns.cashier'),
      render: (row) => <span className="text-sm text-ink">{row.cashier?.fullName || '—'}</span>,
    },
    {
      key: 'totalAmount',
      header: t('sales.columns.totalAmount'),
      align: 'end',
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(Number(row.totalAmount), language, t('common.currency'))}
        </span>
      ),
    },
    {
      key: 'paymentMethod',
      header: t('sales.columns.paymentMethod'),
      render: () => (
        <span className="inline-flex items-center gap-1 text-xs text-ink-secondary">
          <Banknote className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {t('common.cash')}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('sales.columns.status'),
      render: (row) => (
        <StatusBadge status={row.status === 'COMPLETED' ? 'success' : 'danger'}>
          {t(`sales.statuses.${row.status}`)}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: t('sales.columns.actions'),
      align: 'end',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Tooltip content={t('sales.saleDetails')}>
            <button
              type="button"
              onClick={() => navigate(`/sales/${row.id}`)}
              aria-label={t('sales.saleDetails')}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>

          <PermissionGuard permission="sales.receipt.print">
            <Tooltip content={t('pos.reprintReceipt')}>
              <button
                type="button"
                onClick={() => handleOpenReceipt(row.id)}
                aria-label={t('pos.reprintReceipt')}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-cream hover:text-ink transition-colors"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </PermissionGuard>
        </div>
      ),
    },
  ];

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink">{t('sales.title')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('sales.subtitle')}</p>
        </div>

        <PermissionGuard permission="pos.access">
          <Button variant="primary" leftIcon={ShoppingCart} onClick={() => navigate('/pos')}>
            {t('nav.items.pos')}
          </Button>
        </PermissionGuard>
      </div>

      {/* Basic Sales Summary Cards (Revenue only — NOT profit) */}
      <PermissionGuard permission="sales.summary.view">
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t('sales.summary.completedCount')}
            value={formatNumber(summary.completedSalesCount, language)}
            icon={CheckCircle2}
          />
          <StatCard
            title={t('sales.summary.totalRevenue')}
            value={formatCurrency(
              Number(summary.completedSalesRevenue),
              language,
              t('common.currency')
            )}
            icon={TrendingUp}
          />
          <StatCard
            title={t('sales.summary.averageSale')}
            value={formatCurrency(Number(summary.averageSaleValue), language, t('common.currency'))}
            icon={Receipt}
          />
          <StatCard
            title={t('sales.summary.cancelledCount')}
            value={formatNumber(summary.cancelledSalesCount, language)}
            icon={XCircle}
          />
        </section>
      </PermissionGuard>

      <Card>
        <CardHeader className="gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 w-full">
            <SearchInput
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              onClear={() => {
                setSearch('');
                setPage(1);
              }}
              placeholder={t('sales.searchPlaceholder')}
            />
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('purchases.allStatuses') },
                { value: 'COMPLETED', label: t('sales.statuses.COMPLETED') },
                { value: 'CANCELLED', label: t('sales.statuses.CANCELLED') },
              ]}
            />
            <DateInput
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              aria-label={t('inventory.filters.fromDate')}
            />
            <DateInput
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label={t('inventory.filters.toDate')}
            />
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <ErrorState
              title={t('sales.title')}
              description={error}
              onRetry={loadSales}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={sales} emptyMessage={t('common.noData')} />
              </div>
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={setPage}
                previousLabel={t('common.previous')}
                nextLabel={t('common.next')}
                summary={t('common.showing', { from, to, total: pagination.total })}
              />
            </>
          )}
        </CardContent>
      </Card>

      <ReceiptModal
        open={Boolean(receiptSale)}
        sale={receiptSale}
        onClose={() => setReceiptSale(null)}
      />
    </div>
  );
}
