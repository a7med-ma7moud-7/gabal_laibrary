import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  PackageX,
  SlidersHorizontal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
  StatCard,
  StatusBadge,
  Table,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  getInventoryOverviewApi,
  listInventoryProductsApi,
} from '../../services/inventoryService.js';
import { formatNumber } from '../../utils/formatters.js';
import { StockAdjustmentModal } from './StockAdjustmentModal.jsx';

export default function InventoryOverviewPage() {
  const { language, t } = useLanguage();

  const [overview, setOverview] = useState({
    totalActiveProducts: 0,
    totalStockUnits: 0,
    lowStockProducts: 0,
    outOfStockProducts: 0,
  });
  const [lowStockItems, setLowStockItems] = useState([]);
  const [outOfStockItems, setOutOfStockItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [adjustModal, setAdjustModal] = useState({ open: false, product: null });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, lowRes, outRes] = await Promise.all([
        getInventoryOverviewApi(),
        listInventoryProductsApi({ stockStatus: 'LOW_STOCK', limit: 6 }),
        listInventoryProductsApi({ stockStatus: 'OUT_OF_STOCK', limit: 6 }),
      ]);
      setOverview(ov);
      setLowStockItems(lowRes.items || []);
      setOutOfStockItems(outRes.items || []);
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const alertColumns = [
    {
      key: 'name',
      header: t('products.columns.name'),
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.name}</p>
          <p className="text-[11px] font-mono text-ink-secondary">{row.sku}</p>
        </div>
      ),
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
      key: 'status',
      header: t('products.columns.stockStatus'),
      render: (row) => (
        <StatusBadge status={row.stockStatus === 'OUT_OF_STOCK' ? 'danger' : 'warning'}>
          {t(`inventory.statuses.${row.stockStatus}`)}
        </StatusBadge>
      ),
    },
    {
      key: 'action',
      header: '',
      align: 'end',
      render: (row) => (
        <PermissionGuard permission="inventory.adjustments.create">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAdjustModal({ open: true, product: row })}
          >
            {t('inventory.adjustAction')}
          </Button>
        </PermissionGuard>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink">{t('inventory.overviewTitle')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('inventory.overviewSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/inventory/movements">
            <Button variant="outline" leftIcon={ArrowLeftRight}>
              {t('nav.items.stockMovements')}
            </Button>
          </Link>
          <Link to="/inventory/products">
            <Button variant="outline" leftIcon={ClipboardList}>
              {t('nav.items.inventoryProducts')}
            </Button>
          </Link>
          <PermissionGuard permission="inventory.adjustments.create">
            <Button
              variant="primary"
              leftIcon={SlidersHorizontal}
              onClick={() => setAdjustModal({ open: true, product: null })}
            >
              {t('inventory.newAdjustment')}
            </Button>
          </PermissionGuard>
        </div>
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

      {error ? (
        <ErrorState
          title={t('inventory.overviewTitle')}
          description={error}
          onRetry={loadOverview}
          retryLabel={t('common.retry')}
        />
      ) : loading ? (
        <LoadingState label={t('common.loading')} />
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title={t('inventory.cards.totalActiveProducts')}
              value={formatNumber(overview.totalActiveProducts, language)}
              icon={PackageCheck}
              description={t('inventory.cards.totalActiveProductsDesc')}
            />
            <StatCard
              title={t('inventory.cards.totalStockUnits')}
              value={formatNumber(overview.totalStockUnits, language)}
              icon={Boxes}
              description={t('inventory.cards.totalStockUnitsDesc')}
            />
            <StatCard
              title={t('inventory.cards.lowStockProducts')}
              value={formatNumber(overview.lowStockProducts, language)}
              icon={AlertTriangle}
              description={t('inventory.cards.lowStockProductsDesc')}
            />
            <StatCard
              title={t('inventory.cards.outOfStockProducts')}
              value={formatNumber(overview.outOfStockProducts, language)}
              icon={PackageX}
              description={t('inventory.cards.outOfStockProductsDesc')}
            />
          </section>

          <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t('inventory.cards.lowStockProducts')}</CardTitle>
                  <CardDescription>{t('inventory.cards.lowStockProductsDesc')}</CardDescription>
                </div>
                <Link
                  to="/inventory/low-stock"
                  className="text-xs font-medium text-primary hover:text-primary-hover"
                >
                  {t('common.viewAll')}
                </Link>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table
                    columns={alertColumns}
                    data={lowStockItems}
                    emptyMessage={t('common.noData')}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t('inventory.cards.outOfStockProducts')}</CardTitle>
                  <CardDescription>{t('inventory.cards.outOfStockProductsDesc')}</CardDescription>
                </div>
                <Link
                  to="/inventory/low-stock"
                  className="text-xs font-medium text-primary hover:text-primary-hover"
                >
                  {t('common.viewAll')}
                </Link>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg border border-border overflow-hidden">
                  <Table
                    columns={alertColumns}
                    data={outOfStockItems}
                    emptyMessage={t('common.noData')}
                  />
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      )}

      <StockAdjustmentModal
        open={adjustModal.open}
        initialProduct={adjustModal.product}
        onClose={() => setAdjustModal({ open: false, product: null })}
        onCompleted={() => {
          setFeedback(t('inventory.adjustmentForm.successMsg'));
          loadOverview();
        }}
      />
    </div>
  );
}
