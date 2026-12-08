import { useCallback, useEffect, useState } from 'react';
import { Activity, Info, UserCheck, Users, UserX } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
  StatCard,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  getRecentUserActivityApi,
  getUserActivityByUserIdApi,
  getUserActivityOverviewApi,
} from '../../services/adminService.js';

export default function UserActivityPage() {
  const { t } = useLanguage();

  const [overview, setOverview] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedUserData, setSelectedUserData] = useState(null);
  const [loadingUser, setLoadingUser] = useState(false);
  const [userError, setUserError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, rec] = await Promise.all([
        getUserActivityOverviewApi(),
        getRecentUserActivityApi(15),
      ]);
      setOverview(ov);
      setRecent(rec.items || []);
    } catch (err) {
      setError(err?.response?.data?.message || t('common.noData'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadSelectedUser = useCallback(
    async (userId) => {
      if (!userId) {
        setSelectedUserData(null);
        setUserError('');
        return;
      }
      setLoadingUser(true);
      setUserError('');
      try {
        const data = await getUserActivityByUserIdApi(userId, 50);
        setSelectedUserData(data);
      } catch (err) {
        setUserError(err?.response?.data?.message || t('common.noData'));
      } finally {
        setLoadingUser(false);
      }
    },
    [t]
  );

  useEffect(() => {
    loadSelectedUser(selectedUserId);
  }, [selectedUserId, loadSelectedUser]);

  const usersList = overview?.users || [];
  const userOptions = [
    { value: '', label: t('userActivity.allUsers') },
    ...usersList.map((u) => ({
      value: u.id,
      label: `${u.fullName} (@${u.username})${u.roleName ? ` — ${u.roleName}` : ''}`,
    })),
  ];

  return (
    <div className="space-y-6">
      {/* Header + User Selector Dropdown */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('userActivity.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('userActivity.subtitle')}</p>
        </div>

        <div className="w-full sm:w-72">
          <Select
            label={t('userActivity.filterByUser')}
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            options={userOptions}
            disabled={loading}
          />
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-primary">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t('userActivity.lastLoginNote')}</span>
      </div>

      {loading ? (
        <div className="p-8">
          <LoadingState />
        </div>
      ) : error ? (
        <div className="p-8">
          <ErrorState message={error} onRetry={loadData} />
        </div>
      ) : selectedUserId ? (
        /* Single User Filtered Activity View */
        loadingUser ? (
          <div className="p-8">
            <LoadingState />
          </div>
        ) : userError ? (
          <div className="p-8">
            <ErrorState message={userError} onRetry={() => loadSelectedUser(selectedUserId)} />
          </div>
        ) : selectedUserData ? (
          <div className="space-y-6">
            {/* User Summary Card */}
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-bold text-text-primary">
                      {selectedUserData.user.fullName}
                    </h2>
                    <Badge variant={selectedUserData.user.isActive ? 'success' : 'neutral'}>
                      {selectedUserData.user.isActive
                        ? t('users.status.active')
                        : t('users.status.inactive')}
                    </Badge>
                  </div>
                  <p className="text-xs text-text-muted">
                    @{selectedUserData.user.username} • {selectedUserData.user.roleName || '—'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-xs">
                  <div>
                    <div className="text-text-muted">{t('userActivity.lastLogin')}</div>
                    <div className="mt-0.5 font-mono font-semibold text-text-primary">
                      {selectedUserData.user.lastLoginAt
                        ? new Date(selectedUserData.user.lastLoginAt)
                            .toISOString()
                            .slice(0, 19)
                            .replace('T', ' ')
                        : t('userActivity.neverLoggedIn')}
                    </div>
                  </div>
                  <div>
                    <div className="text-text-muted">{t('userActivity.actionsCount')}</div>
                    <div className="mt-0.5 text-base font-bold text-primary">
                      {selectedUserData.recentActions.length}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* User's Actions Table */}
            <Card>
              <CardHeader className="flex flex-row items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                <CardTitle>{t('userActivity.userActionsTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {selectedUserData.recentActions.length === 0 ? (
                  <div className="p-6">
                    <EmptyState title={t('userActivity.noUserActions')} />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                          <th className="px-4 py-3 text-start">{t('auditLogs.table.timestamp')}</th>
                          <th className="px-4 py-3 text-start">{t('auditLogs.table.action')}</th>
                          <th className="px-4 py-3 text-start">{t('auditLogs.table.entity')}</th>
                          <th className="px-4 py-3 text-start">{t('auditLogs.table.description')}</th>
                          <th className="px-4 py-3 text-start">{t('auditLogs.table.ip')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {selectedUserData.recentActions.map((item) => (
                          <tr key={item.id} className="hover:bg-surface-subtle/40">
                            <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                              {new Date(item.createdAt).toISOString().slice(0, 19).replace('T', ' ')}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="info">{item.action}</Badge>
                            </td>
                            <td className="px-4 py-3 text-xs text-text-secondary">
                              {item.entityType}
                            </td>
                            <td className="px-4 py-3 text-xs text-text-primary">
                              {item.description}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-text-muted">
                              {item.ipAddress || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : null
      ) : (
        /* All Users Overview */
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              title={t('userActivity.totalUsers')}
              value={String(overview?.summary?.totalUsers || 0)}
              icon={Users}
              tone="primary"
            />
            <StatCard
              title={t('userActivity.activeUsers')}
              value={String(overview?.summary?.activeUsersCount || 0)}
              icon={UserCheck}
              tone="success"
            />
            <StatCard
              title={t('userActivity.inactiveUsers')}
              value={String(overview?.summary?.inactiveUsersCount || 0)}
              icon={UserX}
              tone="warning"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Latest Logins */}
            <Card>
              <CardHeader>
                <CardTitle>{t('userActivity.latestLoginsTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {(overview?.latestLogins || []).length === 0 ? (
                  <div className="p-6">
                    <EmptyState title={t('common.noData')} />
                  </div>
                ) : (
                  <div className="divide-y divide-border/70 text-sm">
                    {overview.latestLogins.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUserId(u.id)}
                        className="flex w-full items-center justify-between px-5 py-3 text-start hover:bg-surface-subtle/50 transition-colors"
                      >
                        <div>
                          <div className="font-medium text-text-primary">{u.fullName}</div>
                          <div className="text-xs text-text-muted">
                            @{u.username} • {u.roleName}
                          </div>
                        </div>
                        <div className="font-mono text-xs text-text-secondary">
                          {u.lastLoginAt
                            ? new Date(u.lastLoginAt).toISOString().slice(0, 19).replace('T', ' ')
                            : t('userActivity.neverLoggedIn')}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Most Active Users */}
            <Card>
              <CardHeader>
                <CardTitle>{t('userActivity.mostActiveTitle')}</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {(overview?.mostActiveUsers || []).length === 0 ? (
                  <div className="p-6">
                    <EmptyState title={t('common.noData')} />
                  </div>
                ) : (
                  <div className="divide-y divide-border/70 text-sm">
                    {overview.mostActiveUsers.map((u) => (
                      <button
                        key={u.userId}
                        type="button"
                        onClick={() => setSelectedUserId(u.userId)}
                        className="flex w-full items-center justify-between px-5 py-3 text-start hover:bg-surface-subtle/50 transition-colors"
                      >
                        <div>
                          <div className="font-medium text-text-primary">{u.fullName}</div>
                          <div className="text-xs text-text-muted">
                            @{u.username} • {u.roleName}
                          </div>
                        </div>
                        <Badge variant="info">
                          {u.actionsCount} {t('userActivity.actionsCount')}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Actions */}
          <Card>
            <CardHeader className="flex flex-row items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <CardTitle>{t('userActivity.recentActionsTitle')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {recent.length === 0 ? (
                <div className="p-6">
                  <EmptyState title={t('common.noData')} />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                        <th className="px-4 py-3 text-start">{t('auditLogs.table.timestamp')}</th>
                        <th className="px-4 py-3 text-start">{t('auditLogs.table.user')}</th>
                        <th className="px-4 py-3 text-start">{t('auditLogs.table.action')}</th>
                        <th className="px-4 py-3 text-start">{t('auditLogs.table.description')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {recent.map((item) => (
                        <tr key={item.id} className="hover:bg-surface-subtle/40">
                          <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                            {new Date(item.createdAt).toISOString().slice(0, 19).replace('T', ' ')}
                          </td>
                          <td className="px-4 py-3 font-medium text-text-primary">
                            {item.user?.fullName || 'System'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="info">{item.action}</Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-text-secondary">
                            {item.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
