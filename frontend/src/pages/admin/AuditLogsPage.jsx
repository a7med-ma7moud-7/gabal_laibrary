import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, Lock, RotateCcw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DateInput,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Pagination,
  SearchInput,
  Select,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { exportAuditLogsCsvApi, listAuditLogsApi } from '../../services/adminService.js';

const ENTITY_OPTIONS = [
  'User',
  'Role',
  'Category',
  'Product',
  'StockMovement',
  'StockAdjustment',
  'Supplier',
  'Purchase',
  'Sale',
  'Expense',
  'ExpenseCategory',
  'SystemSetting',
];

export default function AuditLogsPage() {
  const { t } = useLanguage();
  const { hasPermission } = useAuth();
  const canExport = hasPermission('audit_logs.export');
  const canViewDetails = hasPermission('audit_logs.view_details');

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [filters, setFilters] = useState({
    search: '',
    entityType: '',
    startDate: '',
    endDate: '',
    page: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAuditLogsApi({
        search: filters.search,
        entityType: filters.entityType,
        startDate: filters.startDate,
        endDate: filters.endDate,
        page: filters.page,
        limit: 20,
      });
      setLogs(data.logs || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err?.response?.data?.message || t('common.noData'));
    } finally {
      setLoading(false);
    }
  }, [filters, t]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  }

  function clearFilters() {
    setFilters({ search: '', entityType: '', startDate: '', endDate: '', page: 1 });
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const blob = await exportAuditLogsCsvApi({
        search: filters.search,
        entityType: filters.entityType,
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'gabal-audit-logs.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('auditLogs.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('auditLogs.subtitle')}</p>
        </div>
        {canExport && (
          <Button variant="secondary" icon={Download} onClick={handleExportCsv} loading={exporting}>
            {t('auditLogs.exportCsv')}
          </Button>
        )}
      </div>

      {/* Immutability Notice */}
      <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-primary">
        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('auditLogs.immutableNotice')}</span>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <SearchInput
              placeholder={t('auditLogs.searchPlaceholder')}
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
            />
          </div>
          <Select
            value={filters.entityType}
            onChange={(e) => updateFilter('entityType', e.target.value)}
            options={[
              { value: '', label: t('auditLogs.allEntities') },
              ...ENTITY_OPTIONS.map((ent) => ({ value: ent, label: ent })),
            ]}
          />
          <DateInput
            value={filters.startDate}
            onChange={(e) => updateFilter('startDate', e.target.value)}
            aria-label={t('expenses.startDate')}
          />
          <div className="flex items-center gap-2">
            <DateInput
              value={filters.endDate}
              onChange={(e) => updateFilter('endDate', e.target.value)}
              aria-label={t('expenses.endDate')}
            />
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={clearFilters}
              title={t('auditLogs.clearFilters')}
            />
          </div>
        </CardContent>
      </Card>

      {/* Immutable Audit Logs Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8">
              <LoadingState />
            </div>
          ) : error ? (
            <div className="p-8">
              <ErrorState message={error} onRetry={loadLogs} />
            </div>
          ) : logs.length === 0 ? (
            <div className="p-8">
              <EmptyState title={t('auditLogs.empty')} />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                      <th className="px-4 py-3 text-start">{t('auditLogs.table.timestamp')}</th>
                      <th className="px-4 py-3 text-start">{t('auditLogs.table.user')}</th>
                      <th className="px-4 py-3 text-start">{t('auditLogs.table.action')}</th>
                      <th className="px-4 py-3 text-start">{t('auditLogs.table.entity')}</th>
                      <th className="px-4 py-3 text-start">{t('auditLogs.table.description')}</th>
                      <th className="px-4 py-3 text-start">{t('auditLogs.table.ip')}</th>
                      {canViewDetails && (
                        <th className="px-4 py-3 text-end">{t('auditLogs.table.details')}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-surface-subtle/40">
                        <td className="px-4 py-3 font-mono text-xs text-text-secondary">
                          {new Date(log.createdAt).toISOString().slice(0, 19).replace('T', ' ')}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-text-primary">
                            {log.user?.fullName || 'System'}
                          </div>
                          {log.user?.username && (
                            <div className="text-xs text-text-muted">@{log.user.username}</div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="info">{log.action}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-text-secondary">
                          <div>{log.entityType}</div>
                          {log.entityId && (
                            <div className="font-mono text-[11px] text-text-muted">
                              {log.entityId}
                            </div>
                          )}
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-text-primary">
                          {log.description}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-text-muted">
                          {log.ipAddress || '—'}
                        </td>
                        {canViewDetails && (
                          <td className="px-4 py-3 text-end">
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={Eye}
                              onClick={() => setSelectedLog(log)}
                            >
                              {t('auditLogs.table.details')}
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination.totalPages > 1 && (
                <div className="border-t border-border p-4">
                  <Pagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    total={pagination.total}
                    limit={pagination.limit}
                    onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
                  />
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Audit Log Details Modal (Read-only) */}
      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={t('auditLogs.modal.title')}
      >
        {selectedLog && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-surface-subtle p-3.5 text-xs">
              <div>
                <div className="text-text-muted">{t('auditLogs.table.action')}</div>
                <div className="mt-0.5 font-semibold text-primary">{selectedLog.action}</div>
              </div>
              <div>
                <div className="text-text-muted">{t('auditLogs.table.timestamp')}</div>
                <div className="mt-0.5 font-mono">
                  {new Date(selectedLog.createdAt).toISOString()}
                </div>
              </div>
              <div>
                <div className="text-text-muted">{t('auditLogs.table.user')}</div>
                <div className="mt-0.5 font-medium">
                  {selectedLog.user?.fullName || 'System'}{' '}
                  {selectedLog.user?.username ? `(@${selectedLog.user.username})` : ''}
                </div>
              </div>
              <div>
                <div className="text-text-muted">{t('auditLogs.table.entity')}</div>
                <div className="mt-0.5 font-medium">
                  {selectedLog.entityType} {selectedLog.entityId ? `#${selectedLog.entityId}` : ''}
                </div>
              </div>
              <div>
                <div className="text-text-muted">{t('auditLogs.table.ip')}</div>
                <div className="mt-0.5 font-mono">{selectedLog.ipAddress || '—'}</div>
              </div>
              <div>
                <div className="text-text-muted">{t('auditLogs.modal.userAgent')}</div>
                <div className="mt-0.5 truncate">{selectedLog.userAgent || '—'}</div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-text-muted">
                {t('auditLogs.table.description')}
              </div>
              <p className="mt-1 text-sm text-text-primary">{selectedLog.description}</p>
            </div>

            <div>
              <div className="text-xs font-semibold text-text-muted">
                {t('auditLogs.modal.metadata')}
              </div>
              {selectedLog.metadata ? (
                <pre
                  dir="ltr"
                  className="mt-1.5 max-h-60 overflow-auto rounded-xl border border-border bg-surface-subtle p-3 font-mono text-xs text-text-primary"
                >
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              ) : (
                <p className="mt-1 text-xs text-text-muted">{t('auditLogs.modal.noMetadata')}</p>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setSelectedLog(null)}>
                {t('common.close')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
