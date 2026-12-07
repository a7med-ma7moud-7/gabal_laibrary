import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  KeyRound,
  Pencil,
  Power,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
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
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  deleteUserApi,
  listRolesApi,
  listUsersApi,
  updateUserStatusApi,
} from '../../services/usersService.js';
import { ResetPasswordModal } from './ResetPasswordModal.jsx';
import { UserDetailsModal } from './UserDetailsModal.jsx';
import { UserFormModal } from './UserFormModal.jsx';

export default function UsersListPage() {
  const { language, t } = useLanguage();
  const { user: currentUser, hasPermission } = useAuth();

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formModalState, setFormModalState] = useState({ open: false, user: null });
  const [detailsUser, setDetailsUser] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listUsersApi({
        page,
        limit: 10,
        search: search.trim(),
        roleId: roleFilter,
        isActive: statusFilter,
      });
      setUsers(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter, t]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    if (hasPermission('roles.view')) {
      listRolesApi()
        .then(setRoles)
        .catch(() => {});
    }
  }, [hasPermission]);

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    setActionLoading(true);
    setError('');
    try {
      await updateUserStatusApi(statusTarget.id, !statusTarget.isActive);
      setStatusTarget(null);
      await fetchUsers();
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
      setStatusTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    setError('');
    try {
      await deleteUserApi(deleteTarget.id);
      setDeleteTarget(null);
      await fetchUsers();
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
      setDeleteTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const formatShortDate = (iso) => {
    if (!iso) return t('users.neverLoggedIn');
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  };

  const columns = [
    {
      key: 'fullName',
      header: t('users.columns.fullName'),
      render: (row) => <span className="font-semibold text-ink">{row.fullName}</span>,
    },
    {
      key: 'username',
      header: t('users.columns.username'),
      render: (row) => <span className="text-ink-secondary font-mono text-xs">@{row.username}</span>,
    },
    {
      key: 'email',
      header: t('users.columns.email'),
      render: (row) => <span className="text-ink-secondary">{row.email || '—'}</span>,
    },
    {
      key: 'role',
      header: t('users.columns.role'),
      render: (row) => <Badge variant="primary">{row.role?.name || '—'}</Badge>,
    },
    {
      key: 'isActive',
      header: t('users.columns.status'),
      render: (row) => (
        <StatusBadge status={row.isActive ? 'success' : 'danger'}>
          {row.isActive ? t('users.active') : t('users.inactive')}
        </StatusBadge>
      ),
    },
    {
      key: 'lastLoginAt',
      header: t('users.columns.lastLogin'),
      render: (row) => (
        <span className="text-xs text-ink-secondary tabular-nums">
          {formatShortDate(row.lastLoginAt)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: t('users.columns.createdAt'),
      render: (row) => (
        <span className="text-xs text-ink-secondary tabular-nums">
          {formatShortDate(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('users.columns.actions'),
      align: 'end',
      render: (row) => {
        const isSelf = row.id === currentUser?.id;
        return (
          <div className="inline-flex items-center gap-1">
            <Tooltip content={t('users.userDetails')}>
              <button
                type="button"
                onClick={() => setDetailsUser(row)}
                aria-label={t('users.userDetails')}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>

            <PermissionGuard permission="users.update">
              <Tooltip content={t('users.editUser')}>
                <button
                  type="button"
                  onClick={() => setFormModalState({ open: true, user: row })}
                  aria-label={t('users.editUser')}
                  className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              </Tooltip>

              <Tooltip content={t('users.resetPassword')}>
                <button
                  type="button"
                  onClick={() => setResetUser(row)}
                  aria-label={t('users.resetPassword')}
                  className="rounded-lg p-1.5 text-ink-secondary hover:bg-warning-light hover:text-warning transition-colors"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                </button>
              </Tooltip>

              {!isSelf && (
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
              )}
            </PermissionGuard>

            <PermissionGuard permission="users.delete">
              {!isSelf && (
                <Tooltip content={t('users.deleteUser')}>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    aria-label={t('users.deleteUser')}
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-danger-light hover:text-danger transition-colors"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Tooltip>
              )}
            </PermissionGuard>
          </div>
        );
      },
    },
  ];

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink">{t('users.title')}</h2>
          <p className="text-sm text-ink-secondary mt-1">{t('users.subtitle')}</p>
        </div>

        <PermissionGuard permission="users.create">
          <Button
            variant="primary"
            leftIcon={UserPlus}
            onClick={() => setFormModalState({ open: true, user: null })}
          >
            {t('users.addUser')}
          </Button>
        </PermissionGuard>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-success/25 bg-success-light px-4 py-3 text-xs text-success">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback('')}
            className="underline hover:opacity-80"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      <Card>
        <CardHeader className="gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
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
              placeholder={t('users.searchPlaceholder')}
              aria-label={t('users.searchPlaceholder')}
            />

            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: t('users.allRoles') },
                ...roles.map((r) => ({ value: r.id, label: r.name })),
              ]}
              aria-label={t('users.allRoles')}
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
          </div>
        </CardHeader>

        <CardContent>
          {error ? (
            <ErrorState
              title={t('users.title')}
              description={error}
              onRetry={fetchUsers}
              retryLabel={t('common.retry')}
            />
          ) : loading ? (
            <LoadingState label={t('common.loading')} />
          ) : (
            <>
              <div className="rounded-lg border border-border overflow-hidden">
                <Table columns={columns} data={users} emptyMessage={t('common.noData')} />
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

      <UserFormModal
        open={formModalState.open}
        user={formModalState.user}
        roles={roles}
        onClose={() => setFormModalState({ open: false, user: null })}
        onSaved={fetchUsers}
      />

      <UserDetailsModal
        open={Boolean(detailsUser)}
        user={detailsUser}
        onClose={() => setDetailsUser(null)}
      />

      <ResetPasswordModal
        open={Boolean(resetUser)}
        user={resetUser}
        onClose={() => setResetUser(null)}
        onSuccess={() => setFeedback(t('users.resetPasswordSuccess'))}
      />

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatus}
        loading={actionLoading}
        confirmVariant={statusTarget?.isActive ? 'danger' : 'primary'}
        title={
          statusTarget?.isActive ? t('users.confirmDeactivateTitle') : t('users.confirmActivateTitle')
        }
        message={
          statusTarget
            ? t(
                statusTarget.isActive ? 'users.confirmDeactivateMsg' : 'users.confirmActivateMsg',
                { name: statusTarget.fullName }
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
        title={t('users.confirmDeleteTitle')}
        message={
          deleteTarget ? t('users.confirmDeleteMsg', { name: deleteTarget.fullName }) : ''
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
