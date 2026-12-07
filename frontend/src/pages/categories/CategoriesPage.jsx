import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FolderPlus,
  FolderTree,
  List,
  Pencil,
  Power,
  Trash2,
} from 'lucide-react';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  Table,
  Tabs,
  Tooltip,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  deleteCategoryApi,
  getCategoryTreeApi,
  listCategoriesApi,
  updateCategoryStatusApi,
} from '../../services/categoriesService.js';
import { CategoryDetailsModal } from './CategoryDetailsModal.jsx';
import { CategoryFormModal } from './CategoryFormModal.jsx';

export default function CategoriesPage() {
  const { language, t } = useLanguage();

  const [viewMode, setViewMode] = useState('table'); // 'table' | 'tree'
  const [categories, setCategories] = useState([]);
  const [treeData, setTreeData] = useState([]);
  const [activeMainCategories, setActiveMainCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formState, setFormState] = useState({ open: false, mode: 'main', category: null });
  const [detailsId, setDetailsId] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listResult, treeResult, activeMains] = await Promise.all([
        listCategoriesApi({
          page,
          limit: 15,
          search: search.trim(),
          type: typeFilter,
          isActive: statusFilter,
        }),
        getCategoryTreeApi(),
        getCategoryTreeApi({ activeOnly: true }),
      ]);

      setCategories(listResult.items || []);
      setPagination(listResult.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
      setTreeData(treeResult || []);
      setActiveMainCategories(activeMains || []);
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, typeFilter, statusFilter, t]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    setActionLoading(true);
    setActionError('');
    try {
      await updateCategoryStatusApi(statusTarget.id, !statusTarget.isActive);
      setStatusTarget(null);
      setFeedback(t('categories.updatedSuccess'));
      await loadCategories();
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
      await deleteCategoryApi(deleteTarget.id);
      setDeleteTarget(null);
      setFeedback(t('categories.deletedSuccess'));
      await loadCategories();
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setDeleteTarget(null);
    } finally {
      setActionLoading(false);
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

  const columns = [
    {
      key: 'name',
      header: t('categories.columns.name'),
      render: (row) => <span className="font-semibold text-ink">{row.name}</span>,
    },
    {
      key: 'type',
      header: t('categories.columns.type'),
      render: (row) => (
        <Badge variant={row.type === 'MAIN' ? 'primary' : 'info'}>
          {row.type === 'MAIN' ? t('categories.mainCategory') : t('categories.subCategory')}
        </Badge>
      ),
    },
    {
      key: 'parentName',
      header: t('categories.columns.parent'),
      render: (row) => <span className="text-ink-secondary">{row.parentName || '—'}</span>,
    },
    {
      key: 'subcategoriesCount',
      header: t('categories.columns.subcategories'),
      align: 'center',
      render: (row) => (
        <span className="tabular-nums text-ink-secondary">
          {row.type === 'MAIN' ? row.subcategoriesCount : '—'}
        </span>
      ),
    },
    {
      key: 'productsCount',
      header: t('categories.columns.products'),
      align: 'center',
      render: (row) => <span className="font-semibold tabular-nums">{row.productsCount}</span>,
    },
    {
      key: 'isActive',
      header: t('categories.columns.status'),
      render: (row) => (
        <StatusBadge status={row.isActive ? 'success' : 'danger'}>
          {row.isActive ? t('users.active') : t('users.inactive')}
        </StatusBadge>
      ),
    },
    {
      key: 'createdAt',
      header: t('categories.columns.createdAt'),
      render: (row) => (
        <span className="text-xs text-ink-secondary tabular-nums">{formatDate(row.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      header: t('categories.columns.actions'),
      align: 'end',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Tooltip content={t('categories.categoryDetails')}>
            <button
              type="button"
              onClick={() => setDetailsId(row.id)}
              aria-label={t('categories.categoryDetails')}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>

          <PermissionGuard permission="categories.update">
            <Tooltip content={t('categories.editCategory')}>
              <button
                type="button"
                onClick={() =>
                  setFormState({
                    open: true,
                    mode: row.type === 'MAIN' ? 'main' : 'sub',
                    category: row,
                  })
                }
                aria-label={t('categories.editCategory')}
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

          <PermissionGuard permission="categories.delete">
            <Tooltip content={t('categories.confirmDeleteTitle')}>
              <button
                type="button"
                onClick={() => setDeleteTarget(row)}
                aria-label={t('categories.confirmDeleteTitle')}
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
          <h2 className="text-xl font-bold text-ink">{t('categories.title')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('categories.subtitle')}</p>
        </div>

        <PermissionGuard permission="categories.create">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              leftIcon={FolderTree}
              disabled={activeMainCategories.length === 0}
              onClick={() => setFormState({ open: true, mode: 'sub', category: null })}
            >
              {t('categories.addSub')}
            </Button>
            <Button
              variant="primary"
              leftIcon={FolderPlus}
              onClick={() => setFormState({ open: true, mode: 'main', category: null })}
            >
              {t('categories.addMain')}
            </Button>
          </div>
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
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <Tabs
              tabs={[
                { id: 'table', label: t('categories.tableView'), icon: List },
                { id: 'tree', label: t('categories.treeView'), icon: FolderTree },
              ]}
              activeTab={viewMode}
              onChange={setViewMode}
            />

            {viewMode === 'table' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full lg:w-auto lg:min-w-[540px]">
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
                  placeholder={t('categories.searchPlaceholder')}
                  aria-label={t('categories.searchPlaceholder')}
                />
                <Select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  options={[
                    { value: '', label: t('categories.allTypes') },
                    { value: 'main', label: t('categories.mainCategory') },
                    { value: 'sub', label: t('categories.subCategory') },
                  ]}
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
                />
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <ErrorState
              title={t('categories.title')}
              description={error}
              onRetry={loadCategories}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : viewMode === 'table' ? (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={categories} emptyMessage={t('common.noData')} />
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
          ) : treeData.length === 0 ? (
            <EmptyState title={t('common.noData')} />
          ) : (
            <div className="space-y-4">
              {treeData.map((main) => (
                <div
                  key={main.id}
                  className="rounded-xl border border-border bg-cream/30 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <Badge variant="primary">{t('categories.mainCategory')}</Badge>
                      <h3 className="text-sm font-bold text-ink">{main.name}</h3>
                      <StatusBadge status={main.isActive ? 'success' : 'danger'}>
                        {main.isActive ? t('users.active') : t('users.inactive')}
                      </StatusBadge>
                    </div>
                    <span className="text-xs text-ink-secondary tabular-nums">
                      {main.subcategoriesCount} {t('categories.columns.subcategories')} •{' '}
                      {main.productsCount} {t('categories.columns.products')}
                    </span>
                  </div>

                  {main.subcategories?.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 ps-4 border-s-2 border-primary/25">
                      {main.subcategories.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-ink truncate">{sub.name}</p>
                            <p className="text-[11px] text-ink-secondary tabular-nums mt-0.5">
                              {sub.productsCount} {t('categories.columns.products')}
                            </p>
                          </div>
                          <StatusBadge status={sub.isActive ? 'success' : 'danger'}>
                            {sub.isActive ? t('users.active') : t('users.inactive')}
                          </StatusBadge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-ink-secondary ps-4">
                      {t('categories.noSubcategories')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <CategoryFormModal
        open={formState.open}
        mode={formState.mode}
        category={formState.category}
        activeMainCategories={activeMainCategories}
        onClose={() => setFormState({ open: false, mode: 'main', category: null })}
        onSaved={(kind) => {
          setFeedback(
            kind === 'created' ? t('categories.createdSuccess') : t('categories.updatedSuccess')
          );
          loadCategories();
        }}
      />

      <CategoryDetailsModal
        open={Boolean(detailsId)}
        categoryId={detailsId}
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
            ? t('categories.confirmDeactivateTitle')
            : t('categories.confirmActivateTitle')
        }
        message={
          statusTarget
            ? t(
                statusTarget.isActive
                  ? 'categories.confirmDeactivateMsg'
                  : 'categories.confirmActivateMsg',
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
        title={t('categories.confirmDeleteTitle')}
        message={
          deleteTarget ? t('categories.confirmDeleteMsg', { name: deleteTarget.name }) : ''
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
