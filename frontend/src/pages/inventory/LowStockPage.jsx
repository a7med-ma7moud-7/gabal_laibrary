import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageX, SlidersHorizontal } from 'lucide-react';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  ErrorState,
  LoadingState,
  Pagination,
  StatusBadge,
  Table,
  Tabs,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { listInventoryProductsApi } from '../../services/inventoryService.js';
import { StockAdjustmentModal } from './StockAdjustmentModal.jsx';

export default function LowStockPage() {
  const { t } = useLanguage();

  const [tab, setTab] = useState('LOW_STOCK');
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [adjustTarget, setAdjustTarget] = useState(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listInventoryProductsApi({
        stockStatus: tab,
        page,
        limit: 15,
        sortBy: 'quantity',
        sortOrder: 'asc',
      });
      setItems(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [tab, page, t]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const columns = [
    {
      key: 'name',
      header: t('products.columns.name'),
      render: (row) => <span className="font-semibold text-ink">{row.name}</span>,
    },
    {
      key: 'sku',
      header: t('products.columns.sku'),
      render: (row) => <span className="font-mono text-xs text-primary">{row.sku}</span>,
    },
    {
      key: 'mainCategory',
      header: t('products.columns.mainCategory'),
      render: (row) => <span className="text-ink-secondary">{row.mainCategory?.name || '—'}</span>,
    },
    {
      key: 'subCategory',
      header: t('products.columns.subCategory'),
      render: (row) => <span className="text-ink">{row.subCategory?.name || '—'}</span>,
    },
    {
      key: 'quantity',
      header: t('products.columns.quantity'),
      align: 'center',
      render: (row) => (
        <span
          className={`font-bold tabular-nums ${
            row.quantity === 0 ? 'text-danger' : 'text-warning'
          }`}
        >
          {row.quantity}
        </span>
      ),
    },
    {
      key: 'minStockLevel',
      header: t('products.columns.minStock'),
      align: 'center',
      render: (row) => <span className="tabular-nums text-ink-secondary">{row.minStockLevel}</span>,
    },
    {
      key: 'stockStatus',
      header: t('products.columns.stockStatus'),
      render: (row) => (
        <StatusBadge status={row.stockStatus === 'OUT_OF_STOCK' ? 'danger' : 'warning'}>
          {t(`inventory.statuses.${row.stockStatus}`)}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      render: (row) => (
        <PermissionGuard permission="inventory.adjustments.create">
          <Button
            size="sm"
            variant="outline"
            leftIcon={SlidersHorizontal}
            onClick={() => setAdjustTarget(row)}
          >
            {t('inventory.adjustAction')}
          </Button>
        </PermissionGuard>
      ),
    },
  ];

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">{t('inventory.lowStockTitle')}</h2>
        <p className="text-sm text-ink-secondary mt-1">{t('inventory.lowStockSubtitle')}</p>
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

      <Card>
        <CardHeader>
          <Tabs
            tabs={[
              {
                id: 'LOW_STOCK',
                label: t('inventory.cards.lowStockProducts'),
                icon: AlertTriangle,
              },
              {
                id: 'OUT_OF_STOCK',
                label: t('inventory.cards.outOfStockProducts'),
                icon: PackageX,
              },
            ]}
            activeTab={tab}
            onChange={(next) => {
              setTab(next);
              setPage(1);
            }}
          />
        </CardHeader>

        <CardContent>
          {error ? (
            <ErrorState
              title={t('inventory.lowStockTitle')}
              description={error}
              onRetry={loadAlerts}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={items} emptyMessage={t('common.noData')} />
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
        open={Boolean(adjustTarget)}
        initialProduct={adjustTarget}
        onClose={() => setAdjustTarget(null)}
        onCompleted={() => {
          setFeedback(t('inventory.adjustmentForm.successMsg'));
          loadAlerts();
        }}
      />
    </div>
  );
}
