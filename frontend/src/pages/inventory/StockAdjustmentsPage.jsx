import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  ConfirmDialog,
  DateInput,
  ErrorState,
  LoadingState,
  Modal,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  Table,
  Tooltip,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  listStockAdjustmentsApi,
  reverseStockAdjustmentApi,
} from '../../services/inventoryService.js';
import { StockAdjustmentModal } from './StockAdjustmentModal.jsx';

const REASON_KEYS = ['PHYSICAL_COUNT', 'DAMAGED', 'LOST', 'FOUND', 'DATA_CORRECTION', 'OTHER'];

export default function StockAdjustmentsPage() {
  const { language, t } = useLanguage();

  const [adjustments, setAdjustments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [adjustmentType, setAdjustmentType] = useState('');
  const [reason, setReason] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedAdj, setSelectedAdj] = useState(null);
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reversing, setReversing] = useState(false);

  const loadAdjustments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listStockAdjustmentsApi({
        page,
        limit: 15,
        search: search.trim(),
        adjustmentType,
        reason,
        fromDate,
        toDate,
      });
      setAdjustments(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, adjustmentType, reason, fromDate, toDate, t]);

  useEffect(() => {
    loadAdjustments();
  }, [loadAdjustments]);

  const handleConfirmReverse = async () => {
    if (!reverseTarget) return;
    setReversing(true);
    setActionError('');
    try {
      await reverseStockAdjustmentApi(reverseTarget.id, {});
      setReverseTarget(null);
      setFeedback(t('inventory.reverse.successMsg'));
      await loadAdjustments();
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setReverseTarget(null);
    } finally {
      setReversing(false);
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
      key: 'adjustmentNumber',
      header: t('inventory.columns.adjustmentNumber'),
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-primary">{row.adjustmentNumber}</span>
      ),
    },
    {
      key: 'createdAt',
      header: t('inventory.columns.date'),
      render: (row) => (
        <span className="text-xs tabular-nums text-ink-secondary">{formatDate(row.createdAt)}</span>
      ),
    },
    {
      key: 'product',
      header: t('products.columns.name'),
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.product?.name || '—'}</p>
          <p className="text-[11px] font-mono text-ink-secondary">{row.product?.sku}</p>
        </div>
      ),
    },
    {
      key: 'adjustmentType',
      header: t('inventory.columns.adjustmentType'),
      render: (row) => (
        <Badge variant={row.adjustmentType === 'INCREASE' ? 'success' : 'danger'}>
          {t(`inventory.adjustmentTypes.${row.adjustmentType}`)}
        </Badge>
      ),
    },
    {
      key: 'quantity',
      header: t('inventory.columns.quantity'),
      align: 'center',
      render: (row) => (
        <span
          className={`font-bold tabular-nums ${
            row.adjustmentType === 'INCREASE' ? 'text-success' : 'text-danger'
          }`}
        >
          {row.adjustmentType === 'INCREASE' ? `+${row.quantity}` : `-${row.quantity}`}
        </span>
      ),
    },
    {
      key: 'previousQuantity',
      header: t('inventory.columns.previousQty'),
      align: 'center',
      render: (row) => <span className="tabular-nums text-ink-secondary">{row.previousQuantity}</span>,
    },
    {
      key: 'newQuantity',
      header: t('inventory.columns.newQty'),
      align: 'center',
      render: (row) => <span className="font-semibold tabular-nums text-ink">{row.newQuantity}</span>,
    },
    {
      key: 'reason',
      header: t('inventory.columns.reason'),
      render: (row) => (
        <span className="text-xs text-ink-secondary">{t(`inventory.reasons.${row.reason}`)}</span>
      ),
    },
    {
      key: 'createdBy',
      header: t('inventory.columns.createdBy'),
      render: (row) => <span className="text-xs">{row.createdBy?.fullName || '—'}</span>,
    },
    {
      key: 'status',
      header: t('inventory.columns.status'),
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge status="success">{row.status}</StatusBadge>
          {row.reversedByAdjustmentId && (
            <Badge variant="neutral" className="text-[10px]">
              {t('inventory.reverse.alreadyReversed')}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Tooltip content={t('inventory.adjustmentDetailsTitle')}>
            <button
              type="button"
              onClick={() => setSelectedAdj(row)}
              aria-label={t('inventory.adjustmentDetailsTitle')}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>

          <PermissionGuard permission="inventory.adjustments.manage">
            {!row.reversedByAdjustmentId && row.status === 'COMPLETED' && (
              <Tooltip content={t('inventory.reverse.action')}>
                <button
                  type="button"
                  onClick={() => setReverseTarget(row)}
                  aria-label={t('inventory.reverse.action')}
                  className="rounded-lg p-1.5 text-ink-secondary hover:bg-warning-light hover:text-warning transition-colors"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              </Tooltip>
            )}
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
          <h2 className="text-xl font-bold text-ink">{t('inventory.adjustmentsTitle')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('inventory.adjustmentsSubtitle')}</p>
        </div>

        <PermissionGuard permission="inventory.adjustments.create">
          <Button variant="primary" leftIcon={SlidersHorizontal} onClick={() => setCreateOpen(true)}>
            {t('inventory.newAdjustment')}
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
              placeholder={t('products.searchPlaceholder')}
            />
            <Select
              value={adjustmentType}
              onChange={(e) => {
                setAdjustmentType(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('inventory.filters.allTypes') },
                { value: 'INCREASE', label: t('inventory.adjustmentTypes.INCREASE') },
                { value: 'DECREASE', label: t('inventory.adjustmentTypes.DECREASE') },
              ]}
            />
            <Select
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('inventory.filters.allReasons') },
                ...REASON_KEYS.map((k) => ({ value: k, label: t(`inventory.reasons.${k}`) })),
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
              title={t('inventory.adjustmentsTitle')}
              description={error}
              onRetry={loadAdjustments}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={adjustments} emptyMessage={t('common.noData')} />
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

      <StockAdjustmentModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCompleted={() => {
          setFeedback(t('inventory.adjustmentForm.successMsg'));
          loadAdjustments();
        }}
      />

      <Modal
        open={Boolean(selectedAdj)}
        onClose={() => setSelectedAdj(null)}
        title={t('inventory.adjustmentDetailsTitle')}
        size="md"
        closeLabel={t('common.close')}
        footer={
          <Button variant="outline" onClick={() => setSelectedAdj(null)}>
            {t('common.close')}
          </Button>
        }
      >
        {selectedAdj && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.adjustmentNumber')}</dt>
              <dd className="mt-1 font-mono font-semibold text-primary">
                {selectedAdj.adjustmentNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.status')}</dt>
              <dd className="mt-1">
                <StatusBadge status="success">{selectedAdj.status}</StatusBadge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.columns.name')}</dt>
              <dd className="mt-1 font-semibold">{selectedAdj.product?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.reason')}</dt>
              <dd className="mt-1">{t(`inventory.reasons.${selectedAdj.reason}`)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.previousQty')}</dt>
              <dd className="mt-1 tabular-nums">{selectedAdj.previousQuantity}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.newQty')}</dt>
              <dd className="mt-1 font-bold tabular-nums text-primary">{selectedAdj.newQuantity}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-ink-secondary">{t('inventory.adjustmentForm.notes')}</dt>
              <dd className="mt-1 text-ink-secondary">{selectedAdj.notes || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        onConfirm={handleConfirmReverse}
        loading={reversing}
        confirmVariant="danger"
        title={t('inventory.reverse.title')}
        message={
          reverseTarget
            ? t('inventory.reverse.message', { number: reverseTarget.adjustmentNumber })
            : ''
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
