import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  PackageCheck,
  Pencil,
  Plus,
  XCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  ConfirmDialog,
  DateInput,
  ErrorState,
  LoadingState,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  Table,
  Tooltip,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cancelPurchaseApi, listPurchasesApi } from '../../services/purchasesService.js';
import { listSuppliersApi } from '../../services/suppliersService.js';
import { formatCurrency } from '../../utils/formatters.js';

export default function PurchasesListPage() {
  const { language, t } = useLanguage();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadPurchases = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listPurchasesApi({
        page,
        limit: 10,
        search: search.trim(),
        supplierId,
        status,
        fromDate,
        toDate,
      });
      setPurchases(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, supplierId, status, fromDate, toDate, t]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  useEffect(() => {
    if (hasPermission('suppliers.view')) {
      listSuppliersApi({ limit: 100 })
        .then((res) => setSuppliers(res.items || []))
        .catch(() => {});
    }
  }, [hasPermission]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setActionError('');
    try {
      await cancelPurchaseApi(cancelTarget.id);
      setCancelTarget(null);
      setFeedback(t('purchases.details.cancelledSuccess'));
      await loadPurchases();
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const formatDate = (iso) =>
    iso
      ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(new Date(iso))
      : '—';

  const statusVariant = (st) =>
    st === 'RECEIVED' ? 'success' : st === 'DRAFT' ? 'warning' : 'danger';

  const columns = [
    {
      key: 'purchaseNumber',
      header: t('purchases.columns.purchaseNumber'),
      render: (row) => (
        <button
          type="button"
          onClick={() => navigate(`/purchases/${row.id}`)}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {row.purchaseNumber}
        </button>
      ),
    },
    {
      key: 'supplier',
      header: t('purchases.columns.supplier'),
      render: (row) => <span className="font-medium text-ink">{row.supplier?.name || '—'}</span>,
    },
    {
      key: 'supplierInvoiceNumber',
      header: t('purchases.columns.supplierInvoice'),
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">
          {row.supplierInvoiceNumber || '—'}
        </span>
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
        <span className="font-semibold tabular-nums text-ink">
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
      key: 'createdBy',
      header: t('purchases.columns.createdBy'),
      render: (row) => <span className="text-xs text-ink-secondary">{row.createdBy?.fullName || '—'}</span>,
    },
    {
      key: 'actions',
      header: t('purchases.columns.actions'),
      align: 'end',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Tooltip content={t('purchases.purchaseDetails')}>
            <button
              type="button"
              onClick={() => navigate(`/purchases/${row.id}`)}
              aria-label={t('purchases.purchaseDetails')}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>

          {row.status === 'DRAFT' && (
            <>
              <PermissionGuard permission="purchases.update">
                <Tooltip content={t('purchases.editPurchase')}>
                  <button
                    type="button"
                    onClick={() => navigate(`/purchases/${row.id}/edit`)}
                    aria-label={t('purchases.editPurchase')}
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Tooltip>
              </PermissionGuard>

              <PermissionGuard permission="purchases.receive">
                <Tooltip content={t('purchases.details.receiveGoods')}>
                  <button
                    type="button"
                    onClick={() => navigate(`/purchases/${row.id}`)}
                    aria-label={t('purchases.details.receiveGoods')}
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-success-light hover:text-success transition-colors"
                  >
                    <PackageCheck className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Tooltip>
              </PermissionGuard>

              <PermissionGuard permission="purchases.cancel">
                <Tooltip content={t('purchases.details.cancelInvoice')}>
                  <button
                    type="button"
                    onClick={() => setCancelTarget(row)}
                    aria-label={t('purchases.details.cancelInvoice')}
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-danger-light hover:text-danger transition-colors"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Tooltip>
              </PermissionGuard>
            </>
          )}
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
          <h2 className="text-xl font-bold text-ink">{t('purchases.title')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('purchases.subtitle')}</p>
        </div>

        <PermissionGuard permission="purchases.create">
          <Button
            variant="primary"
            leftIcon={Plus}
            onClick={() => navigate('/purchases/create')}
          >
            {t('purchases.newPurchase')}
          </Button>
        </PermissionGuard>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-success/25 bg-success-light px-4 py-3 text-xs text-success">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback('')} className="underline">
            {t('common.close')}
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-danger/25 bg-danger-light px-4 py-3 text-xs text-danger"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {actionError}
          </span>
          <button type="button" onClick={() => setActionError('')} className="underline">
            {t('common.close')}
          </button>
        </div>
      )}

      <Card>
        <CardHeader className="gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 w-full">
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
              placeholder={t('purchases.searchPlaceholder')}
            />
            <Select
              value={supplierId}
              onChange={(e) => {
                setSupplierId(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('purchases.allSuppliers') },
                ...suppliers.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('purchases.allStatuses') },
                { value: 'DRAFT', label: t('purchases.statuses.DRAFT') },
                { value: 'RECEIVED', label: t('purchases.statuses.RECEIVED') },
                { value: 'CANCELLED', label: t('purchases.statuses.CANCELLED') },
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
              title={t('purchases.title')}
              description={error}
              onRetry={loadPurchases}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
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
            </>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
        confirmVariant="danger"
        title={t('purchases.cancelModal.title')}
        message={
          cancelTarget
            ? t('purchases.cancelModal.message', { number: cancelTarget.purchaseNumber })
            : ''
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
