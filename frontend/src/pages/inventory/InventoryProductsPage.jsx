import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  ErrorState,
  LoadingState,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  Table,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getCategoryTreeApi } from '../../services/categoriesService.js';
import { listInventoryProductsApi } from '../../services/inventoryService.js';
import { StockAdjustmentModal } from './StockAdjustmentModal.jsx';

export default function InventoryProductsPage() {
  const { language, t } = useLanguage();
  const { hasPermission } = useAuth();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [categoryTree, setCategoryTree] = useState([]);

  const [search, setSearch] = useState('');
  const [mainCategoryId, setMainCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [isActive, setIsActive] = useState('');
  const [sortOption, setSortOption] = useState('updatedAt:desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [adjustTarget, setAdjustTarget] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sortBy, sortOrder] = sortOption.split(':');
      const data = await listInventoryProductsApi({
        page,
        limit: 10,
        search: search.trim(),
        mainCategoryId,
        subCategoryId,
        stockStatus,
        isActive,
        sortBy,
        sortOrder,
      });
      setItems(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, mainCategoryId, subCategoryId, stockStatus, isActive, sortOption, t]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (hasPermission('categories.view')) {
      getCategoryTreeApi()
        .then((tree) => setCategoryTree(tree || []))
        .catch(() => {});
    }
  }, [hasPermission]);

  const subCategories = useMemo(() => {
    if (!mainCategoryId) return categoryTree.flatMap((m) => m.subcategories || []);
    return categoryTree.find((m) => m.id === mainCategoryId)?.subcategories || [];
  }, [categoryTree, mainCategoryId]);

  const clearAllFilters = () => {
    setSearch('');
    setMainCategoryId('');
    setSubCategoryId('');
    setStockStatus('');
    setIsActive('');
    setSortOption('updatedAt:desc');
    setPage(1);
  };

  const statusVariant = (status) => {
    if (status === 'IN_STOCK') return 'success';
    if (status === 'LOW_STOCK') return 'warning';
    if (status === 'OUT_OF_STOCK') return 'danger';
    return 'neutral';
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
      render: (row) => <span className="font-bold tabular-nums">{row.quantity}</span>,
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
        <StatusBadge status={statusVariant(row.stockStatus)}>
          {t(`inventory.statuses.${row.stockStatus}`)}
        </StatusBadge>
      ),
    },
    {
      key: 'lastMovementAt',
      header: t('inventory.columns.lastMovement'),
      render: (row) => (
        <span className="text-xs tabular-nums text-ink-secondary">
          {formatDate(row.lastMovementAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('products.columns.actions'),
      align: 'end',
      render: (row) => (
        <PermissionGuard permission="inventory.adjustments.create">
          <Button
            size="sm"
            variant="outline"
            leftIcon={SlidersHorizontal}
            disabled={!row.isActive}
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink">{t('inventory.productsTitle')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('inventory.productsSubtitle')}</p>
        </div>

        <Button variant="outline" size="sm" leftIcon={RotateCcw} onClick={clearAllFilters}>
          {t('inventory.clearFilters')}
        </Button>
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
        <CardHeader className="gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 w-full">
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
              value={mainCategoryId}
              onChange={(e) => {
                setMainCategoryId(e.target.value);
                setSubCategoryId('');
                setPage(1);
              }}
              options={[
                { value: '', label: t('products.allMainCategories') },
                ...categoryTree.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              value={subCategoryId}
              onChange={(e) => {
                setSubCategoryId(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('products.allSubCategories') },
                ...subCategories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              value={stockStatus}
              onChange={(e) => {
                setStockStatus(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('products.allStockLevels') },
                { value: 'IN_STOCK', label: t('inventory.statuses.IN_STOCK') },
                { value: 'LOW_STOCK', label: t('inventory.statuses.LOW_STOCK') },
                { value: 'OUT_OF_STOCK', label: t('inventory.statuses.OUT_OF_STOCK') },
                { value: 'INACTIVE', label: t('inventory.statuses.INACTIVE') },
              ]}
            />
            <Select
              value={isActive}
              onChange={(e) => {
                setIsActive(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('users.allStatuses') },
                { value: 'true', label: t('users.active') },
                { value: 'false', label: t('users.inactive') },
              ]}
            />
            <Select
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'updatedAt:desc', label: t('inventory.filters.sortNewest') },
                { value: 'quantity:asc', label: t('inventory.filters.sortQtyAsc') },
                { value: 'quantity:desc', label: t('inventory.filters.sortQtyDesc') },
                { value: 'name:asc', label: t('inventory.filters.sortNameAsc') },
              ]}
            />
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <ErrorState
              title={t('inventory.productsTitle')}
              description={error}
              onRetry={loadProducts}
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
          loadProducts();
        }}
      />
    </div>
  );
}
