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
  StatCard,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  getRecentUserActivityApi,
  getUserActivityOverviewApi,
} from '../../services/adminService.js';

export default function UserActivityPage() {
  const { t } = useLanguage();

  const [overview, setOverview] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{t('userActivity.title')}</h1>
        <p className="mt-1 text-sm text-text-secondary">{t('userActivity.subtitle')}</p>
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
      ) : (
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
                      <div key={u.id} className="flex items-center justify-between px-5 py-3">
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
                      </div>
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
                      <div key={u.userId} className="flex items-center justify-between px-5 py-3">
                        <div>
                          <div className="font-medium text-text-primary">{u.fullName}</div>
                          <div className="text-xs text-text-muted">
                            @{u.username} • {u.roleName}
                          </div>
                        </div>
                        <Badge variant="info">
                          {u.actionsCount} {t('userActivity.actionsCount')}
                        </Badge>
                      </div>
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
