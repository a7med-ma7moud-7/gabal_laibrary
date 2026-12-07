import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Download,
  Eye,
  FolderTree,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DateInput,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
  SearchInput,
  Select,
  StatCard,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  exportExpensesCsvApi,
  listExpenseCategoriesApi,
  listExpensesApi,
} from '../../services/expensesService.js';

export default function ExpensesListPage() {
  const { t, isRtl } = useLanguage();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('expenses.create');
  const canUpdate = hasPermission('expenses.update');
  const canManageCategories = hasPermission('expenses.manage_categories');

  const [categories, setCategories] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({
    totalRecordedAmount: '0.00',
    recordedCount: 0,
    voidedCount: 0,
  });

  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    status: '',
    startDate: '',
    endDate: '',
    page: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    listExpenseCategoriesApi({ includeInactive: 'true' })
      .then(setCategories)
      .catch(() => {});
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listExpensesApi({
        search: filters.search,
        categoryId: filters.categoryId,
        status: filters.status,
        startDate: filters.startDate,
        endDate: filters.endDate,
        page: filters.page,
        limit: 20,
      });
      setExpenses(data.expenses || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
      setSummary(
        data.summary || { totalRecordedAmount: '0.00', recordedCount: 0, voidedCount: 0 }
      );
    } catch (err) {
      setError(err?.response?.data?.message || t('common.noData'));
    } finally {
      setLoading(false);
    }
  }, [filters, t]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  }

  function clearFilters() {
    setFilters({ search: '', categoryId: '', status: '', startDate: '', endDate: '', page: 1 });
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const blob = await exportExpensesCsvApi({
        search: filters.search,
        categoryId: filters.categoryId,
        status: filters.status,
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'gabal-expenses.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  function formatMoney(val) {
    const num = Number(val || 0);
    return `${num.toLocaleString(isRtl ? 'ar-EG' : 'en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${t('common.currency')}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('expenses.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('expenses.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageCategories && (
            <Link to="/expense-categories">
              <Button variant="secondary" icon={FolderTree}>
                {t('expenses.categoriesButton')}
              </Button>
            </Link>
          )}
          <Button variant="secondary" icon={Download} onClick={handleExportCsv} loading={exporting}>
            {t('expenses.exportCsv')}
          </Button>
          {canCreate && (
            <Link to="/expenses/create">
              <Button variant="primary" icon={Plus}>
                {t('expenses.createButton')}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title={t('expenses.summary.totalRecorded')}
          value={formatMoney(summary.totalRecordedAmount)}
          icon={Receipt}
          tone="primary"
        />
        <StatCard
          title={t('expenses.summary.recordedCount')}
          value={String(summary.recordedCount)}
          icon={Receipt}
          tone="success"
        />
        <StatCard
          title={t('expenses.summary.voidedCount')}
          value={String(summary.voidedCount)}
          icon={Ban}
          tone="warning"
        />
      </div>

      {/* Filters Card */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <SearchInput
              placeholder={t('expenses.searchPlaceholder')}
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
            />
          </div>
          <Select
            value={filters.categoryId}
            onChange={(e) => updateFilter('categoryId', e.target.value)}
            options={[
              { value: '', label: t('expenses.allCategories') },
              ...categories.map((c) => ({
                value: c.id,
                label: isRtl ? c.nameAr || c.name : c.name,
              })),
            ]}
          />
          <Select
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            options={[
              { value: '', label: t('expenses.allStatuses') },
              { value: 'RECORDED', label: t('expenses.status.RECORDED') },
              { value: 'VOIDED', label: t('expenses.status.VOIDED') },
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
              title={t('expenses.clearFilters')}
            />
          </div>
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8">
              <LoadingState />
            </div>
          ) : error ? (
            <div className="p-8">
              <ErrorState message={error} onRetry={loadExpenses} />
            </div>
          ) : expenses.length === 0 ? (
            <div className="p-8">
              <EmptyState title={t('expenses.empty')} />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-surface-subtle/60 text-xs font-semibold uppercase tracking-wide text-text-muted">
                      <th className="px-4 py-3.5 text-start">{t('expenses.table.expenseNumber')}</th>
                      <th className="px-4 py-3.5 text-start">{t('expenses.table.date')}</th>
                      <th className="px-4 py-3.5 text-start">{t('expenses.table.title')}</th>
                      <th className="px-4 py-3.5 text-start">{t('expenses.table.category')}</th>
                      <th className="px-4 py-3.5 text-start">{t('expenses.table.paymentMethod')}</th>
                      <th className="px-4 py-3.5 text-end">{t('expenses.table.amount')}</th>
                      <th className="px-4 py-3.5 text-start">{t('expenses.table.status')}</th>
                      <th className="px-4 py-3.5 text-end">{t('expenses.table.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {expenses.map((exp) => (
                      <tr
                        key={exp.id}
                        className={`hover:bg-surface-subtle/40 transition-colors ${
                          exp.status === 'VOIDED' ? 'opacity-70' : ''
                        }`}
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-primary">
                          <Link to={`/expenses/${exp.id}`} className="hover:underline">
                            {exp.expenseNumber}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5 text-text-secondary">
                          {String(exp.expenseDate).slice(0, 10)}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-text-primary">
                          <div>{exp.title}</div>
                          {exp.referenceNumber && (
                            <div className="text-xs text-text-muted">#{exp.referenceNumber}</div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-text-secondary">
                          {exp.category
                            ? isRtl
                              ? exp.category.nameAr || exp.category.name
                              : exp.category.name
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-text-secondary">{t('common.cash')}</td>
                        <td className="px-4 py-3.5 text-end font-semibold text-text-primary">
                          {formatMoney(exp.amount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge variant={exp.status === 'RECORDED' ? 'success' : 'danger'}>
                            {t(`expenses.status.${exp.status}`)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <Link to={`/expenses/${exp.id}`}>
                              <Button size="sm" variant="ghost" icon={Eye}>
                                {t('common.viewAll').split(' ')[0]}
                              </Button>
                            </Link>
                            {canUpdate && exp.status === 'RECORDED' && (
                              <Link to={`/expenses/${exp.id}/edit`}>
                                <Button size="sm" variant="ghost" icon={Pencil}>
                                  {t('expenses.categories.edit')}
                                </Button>
                              </Link>
                            )}
                          </div>
                        </td>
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
    </div>
  );
}
