import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  BookPlus,
  CheckCircle2,
  Eye,
  PackageCheck,
  PackageX,
  Pencil,
  Power,
  Trash2,
} from 'lucide-react';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  ConfirmDialog,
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
import { getCategoryTreeApi } from '../../services/categoriesService.js';
import {
  deleteProductApi,
  listProductsApi,
  updateProductStatusApi,
} from '../../services/productsService.js';
import { formatCurrency, formatNumber } from '../../utils/formatters.js';
import { ProductDetailsModal } from './ProductDetailsModal.jsx';
import { ProductFormModal } from './ProductFormModal.jsx';

export default function ProductsPage() {
  const { language, t } = useLanguage();
  const { hasPermission } = useAuth();

  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    activeProducts: 0,
    inactiveProducts: 0,
    lowStockProducts: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [categoryTree, setCategoryTree] = useState([]);
  const [activeCategoryTree, setActiveCategoryTree] = useState([]);

  const [search, setSearch] = useState('');
  const [mainCategoryId, setMainCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [lowStockFilter, setLowStockFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formState, setFormState] = useState({ open: false, product: null });
  const [detailsId, setDetailsId] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listProductsApi({
        page,
        limit: 10,
        search: search.trim(),
        mainCategoryId,
        subCategoryId,
        isActive: statusFilter,
        lowStock: lowStockFilter,
      });
      setProducts(data.items || []);
      setSummary(
        data.summary || {
          totalProducts: 0,
          activeProducts: 0,
          inactiveProducts: 0,
          lowStockProducts: 0,
        }
      );
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, mainCategoryId, subCategoryId, statusFilter, lowStockFilter, t]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (hasPermission('categories.view')) {
      Promise.all([getCategoryTreeApi(), getCategoryTreeApi({ activeOnly: true })])
        .then(([fullTree, activeTree]) => {
          setCategoryTree(fullTree || []);
          setActiveCategoryTree(activeTree || []);
        })
        .catch(() => {});
    }
  }, [hasPermission]);

  const filterSubCategories = useMemo(() => {
    if (!mainCategoryId) {
      return categoryTree.flatMap((m) => m.subcategories || []);
    }
    const found = categoryTree.find((m) => m.id === mainCategoryId);
    return found?.subcategories || [];
  }, [categoryTree, mainCategoryId]);

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    setActionLoading(true);
    setActionError('');
    try {
      await updateProductStatusApi(statusTarget.id, !statusTarget.isActive);
      setStatusTarget(null);
      setFeedback(t('products.updatedSuccess'));
      await loadProducts();
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setStatusTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    setActionError('');
    try {
      await deleteProductApi(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback(t('products.deletedSuccess'));
      await loadProducts();
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setDeleteTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const stockVariant = (status) =>
    status === 'IN_STOCK' ? 'success' : status === 'LOW_STOCK' ? 'warning' : 'danger';

  const columns = [
    {
      key: 'name',
      header: t('products.columns.name'),
      render: (row) => <span className="font-semibold text-ink">{row.name}</span>,
    },
    {
      key: 'sku',
      header: t('products.columns.sku'),
      render: (row) => (
        <span className="font-mono text-xs text-primary">{row.sku || '—'}</span>
      ),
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
      key: 'purchasePrice',
      header: t('products.columns.purchasePrice'),
      align: 'end',
      render: (row) => (
        <span className="tabular-nums text-ink-secondary">
          {formatCurrency(Number(row.purchasePrice), language, t('common.currency'))}
        </span>
      ),
    },
    {
      key: 'sellingPrice',
      header: t('products.columns.sellingPrice'),
      align: 'end',
      render: (row) => (
        <span className="font-semibold tabular-nums text-ink">
          {formatCurrency(Number(row.sellingPrice), language, t('common.currency'))}
        </span>
      ),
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
        <StatusBadge status={stockVariant(row.stockStatus)}>
          {t(`products.stockStatuses.${row.stockStatus}`)}
        </StatusBadge>
      ),
    },
    {
      key: 'isActive',
      header: t('products.columns.status'),
      render: (row) => (
        <StatusBadge status={row.isActive ? 'success' : 'danger'}>
          {row.isActive ? t('users.active') : t('users.inactive')}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: t('products.columns.actions'),
      align: 'end',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Tooltip content={t('products.productDetails')}>
            <button
              type="button"
              onClick={() => setDetailsId(row.id)}
              aria-label={t('products.productDetails')}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>

          <PermissionGuard permission="products.update">
            <Tooltip content={t('products.editProduct')}>
              <button
                type="button"
                onClick={() => setFormState({ open: true, product: row })}
                aria-label={t('products.editProduct')}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>

            <Tooltip content={row.isActive ? t('users.deactivate') : t('users.activate')}>
              <button
                type="button"
                onClick={() => setStatusTarget(row)}
                aria-label={row.isActive ? t('users.deactivate') : t('users.activate')}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-cream hover:text-ink transition-colors"
              >
                <Power className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </PermissionGuard>

          <PermissionGuard permission="products.delete">
            <Tooltip content={t('products.confirmDeleteTitle')}>
              <button
                type="button"
                onClick={() => setDeleteTarget(row)}
                aria-label={t('products.confirmDeleteTitle')}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-danger-light hover:text-danger transition-colors"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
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
          <h2 className="text-xl font-bold text-ink">{t('products.title')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('products.subtitle')}</p>
        </div>

        <PermissionGuard permission="products.create">
          <Button
            variant="primary"
            leftIcon={BookPlus}
            onClick={() => setFormState({ open: true, product: null })}
          >
            {t('products.addProduct')}
          </Button>
        </PermissionGuard>
      </div>

      {/* Real DB Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t('products.summary.total')}
          value={formatNumber(summary.totalProducts, language)}
          icon={BookOpen}
        />
        <StatCard
          title={t('products.summary.active')}
          value={formatNumber(summary.activeProducts, language)}
          icon={PackageCheck}
        />
        <StatCard
          title={t('products.summary.inactive')}
          value={formatNumber(summary.inactiveProducts, language)}
          icon={PackageX}
        />
        <StatCard
          title={t('products.summary.lowStock')}
          value={formatNumber(summary.lowStockProducts, language)}
          icon={AlertTriangle}
        />
      </section>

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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 w-full">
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
              aria-label={t('products.searchPlaceholder')}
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
              aria-label={t('products.allMainCategories')}
            />

            <Select
              value={subCategoryId}
              onChange={(e) => {
                setSubCategoryId(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('products.allSubCategories') },
                ...filterSubCategories.map((c) => ({ value: c.id, label: c.name })),
              ]}
              aria-label={t('products.allSubCategories')}
            />

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('users.allStatuses') },
                { value: 'true', label: t('users.active') },
                { value: 'false', label: t('users.inactive') },
              ]}
              aria-label={t('users.allStatuses')}
            />

            <Select
              value={lowStockFilter}
              onChange={(e) => {
                setLowStockFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('products.allStockLevels') },
                { value: 'true', label: t('products.lowStockOnly') },
              ]}
              aria-label={t('products.allStockLevels')}
            />
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <ErrorState
              title={t('products.title')}
              description={error}
              onRetry={loadProducts}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={products} emptyMessage={t('common.noData')} />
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

      <ProductFormModal
        open={formState.open}
        product={formState.product}
        activeCategoryTree={activeCategoryTree}
        onClose={() => setFormState({ open: false, product: null })}
        onSaved={(kind) => {
          setFeedback(
            kind === 'created' ? t('products.createdSuccess') : t('products.updatedSuccess')
          );
          loadProducts();
        }}
      />

      <ProductDetailsModal
        open={Boolean(detailsId)}
        productId={detailsId}
        onClose={() => setDetailsId(null)}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatus}
        loading={actionLoading}
        confirmVariant={statusTarget?.isActive ? 'danger' : 'primary'}
        title={
          statusTarget?.isActive
            ? t('products.confirmDeactivateTitle')
            : t('products.confirmActivateTitle')
        }
        message={
          statusTarget
            ? t(
                statusTarget.isActive
                  ? 'products.confirmDeactivateMsg'
                  : 'products.confirmActivateMsg',
                { name: statusTarget.name }
              )
            : ''
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={actionLoading}
        confirmVariant="danger"
        title={t('products.confirmDeleteTitle')}
        message={
          deleteTarget ? t('products.confirmDeleteMsg', { name: deleteTarget.name }) : ''
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
