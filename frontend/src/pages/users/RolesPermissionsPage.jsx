import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Save, Shield } from 'lucide-react';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  ConfirmDialog,
  ErrorState,
  LoadingState,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  listPermissionsApi,
  listRolesApi,
  updateRolePermissionsApi,
} from '../../services/usersService.js';
import { cn } from '../../utils/cn.js';

export default function RolesPermissionsPage() {
  const { t } = useLanguage();
  const { hasPermission, refreshUser } = useAuth();

  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedPermIds, setSelectedPermIds] = useState(new Set());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [rolesList, permsList] = await Promise.all([listRolesApi(), listPermissionsApi()]);
      setRoles(rolesList);
      setPermissions(permsList);
      if (rolesList.length > 0) {
        setSelectedRoleId((prev) => prev || rolesList[0].id);
      }
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (activeRole) {
      setSelectedPermIds(new Set((activeRole.permissions || []).map((p) => p.id)));
      setSuccessMsg('');
    }
  }, [activeRole]);

  const groupedPermissions = useMemo(() => {
    const groups = {};
    for (const perm of permissions) {
      if (!groups[perm.module]) groups[perm.module] = [];
      groups[perm.module].push(perm);
    }
    return Object.entries(groups);
  }, [permissions]);

  const canManage = hasPermission('roles.manage');

  const togglePermission = (permId) => {
    if (!canManage) return;
    setSelectedPermIds((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) {
        next.delete(permId);
      } else {
        next.add(permId);
      }
      return next;
    });
  };

  const handleConfirmSave = async () => {
    if (!activeRole) return;
    setSaving(true);
    setError('');
    try {
      const updatedRole = await updateRolePermissionsApi(activeRole.id, [...selectedPermIds]);
      setRoles((prev) => prev.map((r) => (r.id === updatedRole.id ? updatedRole : r)));
      setConfirmOpen(false);
      setSuccessMsg(t('roles.savedSuccess'));
      await refreshUser().catch(() => {});
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
      setConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState label={t('common.loading')} />;
  }

  if (error && roles.length === 0) {
    return (
      <ErrorState
        title={t('auth.errors.generic')}
        description={error}
        onRetry={loadData}
        retryLabel={t('common.retry')}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-ink">{t('roles.title')}</h2>
        <p className="text-sm text-ink-secondary mt-1">{t('roles.subtitle')}</p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-danger/25 bg-danger-light px-4 py-3 text-xs text-danger"
        >
          {error}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-success/25 bg-success-light px-4 py-3 text-xs text-success font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Roles List */}
        <div className="lg:col-span-4 space-y-3">
          {roles.map((role) => {
            const isSelected = role.id === activeRole?.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={cn(
                  'w-full text-start rounded-xl border p-4 transition-colors',
                  isSelected
                    ? 'border-primary bg-primary-light/60 shadow-xs'
                    : 'border-border bg-surface hover:bg-cream/50'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-sm text-ink">
                    <Shield className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    {role.name}
                  </span>
                  {role.isSystem && (
                    <Badge variant="neutral" className="text-[10px]">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                      {t('roles.systemBadge')}
                    </Badge>
                  )}
                </div>

                {role.description && (
                  <p className="text-xs text-ink-secondary mt-1.5 line-clamp-2">
                    {role.description}
                  </p>
                )}

                <div className="mt-3 flex items-center gap-3 text-[11px] text-ink-secondary">
                  <span>{t('roles.usersCount', { count: role.userCount })}</span>
                  <span>•</span>
                  <span>{t('roles.permissionsCount', { count: role.permissionCount })}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Permissions Matrix */}
        <div className="lg:col-span-8">
          {activeRole && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{activeRole.name}</CardTitle>
                  <CardDescription>{activeRole.description}</CardDescription>
                </div>

                <PermissionGuard permission="roles.manage">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={Save}
                    onClick={() => setConfirmOpen(true)}
                    disabled={selectedPermIds.size === 0}
                  >
                    {t('roles.savePermissions')}
                  </Button>
                </PermissionGuard>
              </CardHeader>

              <CardContent className="space-y-5">
                {activeRole.name === 'ADMIN' && (
                  <p className="rounded-lg border border-primary/20 bg-primary-light/60 px-3.5 py-2.5 text-xs text-primary">
                    {t('roles.adminCoreNote')}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {groupedPermissions.map(([moduleName, modulePerms]) => (
                    <div
                      key={moduleName}
                      className="rounded-xl border border-border bg-cream/35 p-4 space-y-2.5"
                    >
                      <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                        {moduleName}
                      </h4>
                      <div className="space-y-2">
                        {modulePerms.map((perm) => (
                          <Checkbox
                            key={perm.id}
                            label={perm.name}
                            description={perm.key}
                            checked={selectedPermIds.has(perm.id)}
                            onChange={() => togglePermission(perm.id)}
                            disabled={!canManage}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSave}
        loading={saving}
        title={t('roles.confirmSaveTitle')}
        message={activeRole ? t('roles.confirmSaveMsg', { role: activeRole.name }) : ''}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
