import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, Pencil, Plus, Power } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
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
  StatusBadge,
  Table,
  Tooltip,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { listSuppliersApi, updateSupplierStatusApi } from '../../services/suppliersService.js';
import { SupplierFormModal } from './SupplierFormModal.jsx';

export default function SuppliersListPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formState, setFormState] = useState({ open: false, supplier: null });
  const [statusTarget, setStatusTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listSuppliersApi({
        page,
        limit: 10,
        search: debouncedSearch,
        isActive: statusFilter,
      });
      setSuppliers(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, t]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    setActionLoading(true);
    try {
      await updateSupplierStatusApi(statusTarget.id, !statusTarget.isActive);
      setStatusTarget(null);
      setFeedback(t('suppliers.updatedSuccess'));
      await loadSuppliers();
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
      setStatusTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    {
      key: 'supplierCode',
      header: t('suppliers.columns.code'),
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-primary">{row.supplierCode}</span>
      ),
    },
    {
      key: 'name',
      header: t('suppliers.columns.name'),
      render: (row) => <span className="font-semibold text-ink">{row.name}</span>,
    },
    {
      key: 'contactPerson',
      header: t('suppliers.columns.contactPerson'),
      render: (row) => <span className="text-ink-secondary">{row.contactPerson || '—'}</span>,
    },
    {
      key: 'phone',
      header: t('suppliers.columns.phone'),
      render: (row) => (
        <span className="tabular-nums text-ink-secondary">{row.phone || '—'}</span>
      ),
    },
    {
      key: 'email',
      header: t('suppliers.columns.email'),
      render: (row) => <span className="text-ink-secondary">{row.email || '—'}</span>,
    },
    {
      key: 'isActive',
      header: t('suppliers.columns.status'),
      render: (row) => (
        <StatusBadge status={row.isActive ? 'success' : 'danger'}>
          {row.isActive ? t('users.active') : t('users.inactive')}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: t('suppliers.columns.actions'),
      align: 'end',
      render: (row) => (
        <div className="inline-flex items-center gap-1">
          <Tooltip content={t('suppliers.supplierDetails')}>
            <button
              type="button"
              onClick={() => navigate(`/suppliers/${row.id}`)}
              aria-label={t('suppliers.supplierDetails')}
              className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>

          <PermissionGuard permission="suppliers.update">
            <Tooltip content={t('suppliers.editSupplier')}>
              <button
                type="button"
                onClick={() => setFormState({ open: true, supplier: row })}
                aria-label={t('suppliers.editSupplier')}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </PermissionGuard>

          <PermissionGuard permission="suppliers.manage_status">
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
          <h2 className="text-xl font-bold text-ink">{t('suppliers.title')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('suppliers.subtitle')}</p>
        </div>

        <PermissionGuard permission="suppliers.create">
          <Button
            variant="primary"
            leftIcon={Plus}
            onClick={() => setFormState({ open: true, supplier: null })}
          >
            {t('suppliers.addSupplier')}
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

      <Card>
        <CardHeader className="gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full">
            <SearchInput
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onClear={() => setSearchInput('')}
              placeholder={t('suppliers.searchPlaceholder')}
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
        </CardHeader>

        <CardContent>
          {error ? (
            <ErrorState
              title={t('suppliers.title')}
              description={error}
              onRetry={loadSuppliers}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={suppliers} emptyMessage={t('common.noData')} />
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

      <SupplierFormModal
        open={formState.open}
        supplier={formState.supplier}
        onClose={() => setFormState({ open: false, supplier: null })}
        onSaved={(_saved, kind) => {
          setFeedback(
            kind === 'created' ? t('suppliers.createdSuccess') : t('suppliers.updatedSuccess')
          );
          loadSuppliers();
        }}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatus}
        loading={actionLoading}
        confirmVariant={statusTarget?.isActive ? 'danger' : 'primary'}
        title={
          statusTarget?.isActive
            ? t('suppliers.confirmDeactivateTitle')
            : t('suppliers.confirmActivateTitle')
        }
        message={
          statusTarget
            ? t(
                statusTarget.isActive
                  ? 'suppliers.confirmDeactivateMsg'
                  : 'suppliers.confirmActivateMsg',
                { name: statusTarget.name }
              )
            : ''
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
