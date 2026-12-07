import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  PackageCheck,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
  Pagination,
  StatCard,
  StatusBadge,
  Table,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getSupplierApi, listSupplierPurchasesApi } from '../../services/suppliersService.js';
import { formatCurrency, formatNumber } from '../../utils/formatters.js';

export default function SupplierDetailsPage() {
  const { id } = useParams();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [supplier, setSupplier] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sup, pur] = await Promise.all([
        getSupplierApi(id),
        listSupplierPurchasesApi(id, { page, limit: 10 }),
      ]);
      setSupplier(sup);
      setPurchases(pur.items || []);
      setPagination(pur.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [id, page, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatDate = (iso) =>
    iso
      ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(new Date(iso))
      : '—';

  const statusVariant = (status) =>
    status === 'RECEIVED' ? 'success' : status === 'DRAFT' ? 'warning' : 'danger';

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error || !supplier) {
    return (
      <ErrorState
        title={t('suppliers.supplierDetails')}
        description={error}
        onRetry={loadData}
        retryLabel={t('common.retry')}
      />
    );
  }

  const columns = [
    {
      key: 'purchaseNumber',
      header: t('purchases.columns.purchaseNumber'),
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-primary">{row.purchaseNumber}</span>
      ),
    },
    {
      key: 'supplierInvoiceNumber',
      header: t('purchases.columns.supplierInvoice'),
      render: (row) => (
        <span className="text-xs text-ink-secondary">{row.supplierInvoiceNumber || '—'}</span>
      ),
    },
    {
      key: 'purchaseDate',
      header: t('purchases.columns.purchaseDate'),
      render: (row) => (
        <span className="text-xs tabular-nums text-ink-secondary">
          {formatDate(row.purchaseDate)}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      header: t('purchases.columns.totalAmount'),
      align: 'end',
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(Number(row.totalAmount), language, t('common.currency'))}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('purchases.columns.status'),
      render: (row) => (
        <StatusBadge status={statusVariant(row.status)}>
          {t(`purchases.statuses.${row.status}`)}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          leftIcon={Eye}
          onClick={() => navigate(`/purchases/${row.id}`)}
        >
          {t('purchases.purchaseDetails')}
        </Button>
      ),
    },
  ];

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            leftIcon={ArrowRight}
            className="[&_svg]:ltr:rotate-180"
            onClick={() => navigate('/suppliers')}
          >
            {t('nav.items.suppliers')}
          </Button>
          <div>
            <h2 className="text-xl font-bold text-ink">{supplier.name}</h2>
            <p className="text-xs font-mono text-ink-secondary">{supplier.supplierCode}</p>
          </div>
        </div>

        <StatusBadge status={supplier.isActive ? 'success' : 'danger'}>
          {supplier.isActive ? t('users.active') : t('users.inactive')}
        </StatusBadge>
      </div>

      {/* Purchase Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t('suppliers.summary.totalPurchases')}
          value={formatNumber(supplier.summary?.totalPurchases ?? 0, language)}
          icon={ShoppingBag}
        />
        <StatCard
          title={t('suppliers.summary.receivedPurchases')}
          value={formatNumber(supplier.summary?.receivedPurchases ?? 0, language)}
          icon={PackageCheck}
        />
        <StatCard
          title={t('suppliers.summary.draftPurchases')}
          value={formatNumber(supplier.summary?.draftPurchases ?? 0, language)}
          icon={FileText}
        />
        <StatCard
          title={t('suppliers.summary.totalReceivedValue')}
          value={formatCurrency(
            Number(supplier.summary?.totalReceivedValue ?? 0),
            language,
            t('common.currency')
          )}
          icon={Wallet}
        />
      </section>

      {/* Supplier Information */}
      <Card>
        <CardHeader>
          <CardTitle>{t('suppliers.supplierDetails')}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-secondary">{t('suppliers.columns.contactPerson')}</dt>
              <dd className="mt-1 font-medium text-ink">{supplier.contactPerson || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('suppliers.columns.phone')}</dt>
              <dd className="mt-1 tabular-nums text-ink">{supplier.phone || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('suppliers.columns.email')}</dt>
              <dd className="mt-1 text-ink">{supplier.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('suppliers.form.address')}</dt>
              <dd className="mt-1 text-ink">{supplier.address || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('suppliers.form.taxNumber')}</dt>
              <dd className="mt-1 font-mono text-ink">{supplier.taxNumber || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('suppliers.form.notes')}</dt>
              <dd className="mt-1 text-ink-secondary">{supplier.notes || '—'}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Purchase History */}
      <Card>
        <CardHeader>
          <CardTitle>{t('suppliers.purchaseHistory')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border overflow-hidden">
            <Table columns={columns} data={purchases} emptyMessage={t('common.noData')} />
          </div>
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
            previousLabel={t('common.previous')}
            nextLabel={t('common.next')}
            summary={t('common.showing', { from, to, total: pagination.total })}
          />
        </CardContent>
      </Card>
    </div>
  );
}
