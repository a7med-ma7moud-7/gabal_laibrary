import { useCallback, useEffect, useState } from 'react';
import { Eye, Lock } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  DateInput,
  ErrorState,
  LoadingState,
  Modal,
  Pagination,
  SearchInput,
  Select,
  Table,
  Tooltip,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { listStockMovementsApi } from '../../services/inventoryService.js';

const MOVEMENT_TYPE_KEYS = [
  'OPENING_STOCK',
  'STOCK_IN',
  'STOCK_OUT',
  'ADJUSTMENT_IN',
  'ADJUSTMENT_OUT',
  'DAMAGED',
  'LOST',
  'REVERSAL',
];

const REASON_KEYS = [
  'INITIAL_COUNT',
  'PHYSICAL_COUNT',
  'DAMAGED',
  'LOST',
  'FOUND',
  'DATA_CORRECTION',
  'OTHER',
];

export default function StockMovementsPage() {
  const { language, t } = useLanguage();

  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [movementType, setMovementType] = useState('');
  const [reason, setReason] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMovement, setSelectedMovement] = useState(null);

  const loadMovements = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listStockMovementsApi({
        page,
        limit: 15,
        search: search.trim(),
        movementType,
        reason,
        fromDate,
        toDate,
      });
      setMovements(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, movementType, reason, fromDate, toDate, t]);

  useEffect(() => {
    loadMovements();
  }, [loadMovements]);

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
      key: 'id',
      header: t('inventory.columns.movementId'),
      render: (row) => <span className="font-mono text-xs text-ink-secondary">{row.id.slice(-8)}</span>,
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
      key: 'movementType',
      header: t('inventory.columns.movementType'),
      render: (row) => (
        <Badge variant={row.direction === 'IN' ? 'success' : 'danger'}>
          {t(`inventory.movementTypes.${row.movementType}`)}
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
            row.direction === 'IN' ? 'text-success' : 'text-danger'
          }`}
        >
          {row.direction === 'IN' ? `+${row.quantity}` : `-${row.quantity}`}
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
        <span className="text-xs text-ink-secondary">
          {row.reason ? t(`inventory.reasons.${row.reason}`) : '—'}
        </span>
      ),
    },
    {
      key: 'reference',
      header: t('inventory.columns.reference'),
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary">{row.reference || '—'}</span>
      ),
    },
    {
      key: 'createdBy',
      header: t('inventory.columns.createdBy'),
      render: (row) => <span className="text-xs text-ink">{row.createdBy?.fullName || '—'}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => (
        <Tooltip content={t('inventory.movementDetailsTitle')}>
          <button
            type="button"
            onClick={() => setSelectedMovement(row)}
            aria-label={t('inventory.movementDetailsTitle')}
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
        </Tooltip>
      ),
    },
  ];

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl font-bold text-ink">{t('inventory.movementsTitle')}</h2>
            <Badge variant="neutral">
              <Lock className="h-3 w-3" aria-hidden="true" />
              {t('inventory.readOnlyBadge')}
            </Badge>
          </div>
          <p className="text-sm text-ink-secondary mt-1">{t('inventory.movementsSubtitle')}</p>
        </div>
      </div>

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
              value={movementType}
              onChange={(e) => {
                setMovementType(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('inventory.filters.allTypes') },
                ...MOVEMENT_TYPE_KEYS.map((k) => ({
                  value: k,
                  label: t(`inventory.movementTypes.${k}`),
                })),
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
              title={t('inventory.movementsTitle')}
              description={error}
              onRetry={loadMovements}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={movements} emptyMessage={t('common.noData')} />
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

      <Modal
        open={Boolean(selectedMovement)}
        onClose={() => setSelectedMovement(null)}
        title={t('inventory.movementDetailsTitle')}
        size="md"
        closeLabel={t('common.close')}
        footer={
          <Button variant="outline" onClick={() => setSelectedMovement(null)}>
            {t('common.close')}
          </Button>
        }
      >
        {selectedMovement && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.columns.name')}</dt>
              <dd className="mt-1 font-semibold text-ink">{selectedMovement.product?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.movementType')}</dt>
              <dd className="mt-1">
                <Badge variant={selectedMovement.direction === 'IN' ? 'success' : 'danger'}>
                  {t(`inventory.movementTypes.${selectedMovement.movementType}`)}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.previousQty')}</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {selectedMovement.previousQuantity}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.newQty')}</dt>
              <dd className="mt-1 font-bold tabular-nums text-primary">
                {selectedMovement.newQuantity}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.reference')}</dt>
              <dd className="mt-1 font-mono text-xs">{selectedMovement.reference || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('inventory.columns.createdBy')}</dt>
              <dd className="mt-1">{selectedMovement.createdBy?.fullName || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-ink-secondary">{t('inventory.adjustmentForm.notes')}</dt>
              <dd className="mt-1 text-ink-secondary">{selectedMovement.notes || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
