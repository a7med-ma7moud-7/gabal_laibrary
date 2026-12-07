import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatCurrency, formatNumber } from '../../utils/formatters.js';

export function RecentActivitySection({ recentActivity, onRetry }) {
  const { language, isRtl, t } = useLanguage();
  const currency = t('common.currency');
  const data = recentActivity.data;

  const availableTabs = useMemo(() => {
    const tabs = [];
    if (data?.sales !== null && data?.sales !== undefined) {
      tabs.push({ id: 'sales', label: t('dashboardLive.recent.salesTab') });
    }
    if (data?.purchases !== null && data?.purchases !== undefined) {
      tabs.push({ id: 'purchases', label: t('dashboardLive.recent.purchasesTab') });
    }
    if (data?.expenses !== null && data?.expenses !== undefined) {
      tabs.push({ id: 'expenses', label: t('dashboardLive.recent.expensesTab') });
    }
    if (data?.inventoryMovements !== null && data?.inventoryMovements !== undefined) {
      tabs.push({ id: 'inventory', label: t('dashboardLive.recent.inventoryTab') });
    }
    return tabs;
  }, [data, t]);

  const [activeTab, setActiveTab] = useState('sales');

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  if (!recentActivity.loading && !recentActivity.error && availableTabs.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>{t('dashboardLive.sections.recentActivity')}</CardTitle>
        {availableTabs.length > 0 && (
          <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface-subtle p-1">
            {availableTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </CardHeader>
      <CardContent className="p-0">
        {recentActivity.loading ? (
          <div className="p-6">
            <LoadingState />
          </div>
        ) : recentActivity.error ? (
          <div className="p-6">
            <ErrorState message={recentActivity.error} onRetry={onRetry} />
          </div>
        ) : activeTab === 'sales' ? (
          data.sales.length === 0 ? (
            <div className="p-6">
              <EmptyState title={t('dashboardLive.recent.empty')} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.saleNumber')}</th>
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.date')}</th>
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.cashier')}</th>
                    <th className="px-4 py-3 text-end">{t('dashboardLive.recent.items')}</th>
                    <th className="px-4 py-3 text-end">{t('dashboardLive.recent.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.sales.map((s) => (
                    <tr key={s.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                        <Link to={`/sales/${s.id}`} className="hover:underline">
                          {s.saleNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-xs text-text-secondary">
                        {String(s.saleDate).slice(0, 16).replace('T', ' ')}
                      </td>
                      <td className="px-4 py-3 text-text-secondary">{s.cashierName || '—'}</td>
                      <td className="px-4 py-3 text-end">
                        {formatNumber(s.itemsCount, language)}
                      </td>
                      <td className="px-4 py-3 text-end font-semibold text-text-primary">
                        {formatCurrency(Number(s.totalAmount || 0), language, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'purchases' ? (
          data.purchases.length === 0 ? (
            <div className="p-6">
              <EmptyState title={t('dashboardLive.recent.empty')} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.purchaseNumber')}</th>
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.supplier')}</th>
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.date')}</th>
                    <th className="px-4 py-3 text-end">{t('dashboardLive.recent.items')}</th>
                    <th className="px-4 py-3 text-end">{t('dashboardLive.recent.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.purchases.map((p) => (
                    <tr key={p.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                        <Link to={`/purchases/${p.id}`} className="hover:underline">
                          {p.purchaseNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-text-primary">{p.supplierName || '—'}</td>
                      <td className="px-4 py-3 text-xs text-text-secondary">
                        {String(p.receivedAt).slice(0, 10)}
                      </td>
                      <td className="px-4 py-3 text-end">
                        {formatNumber(p.itemsCount, language)}
                      </td>
                      <td className="px-4 py-3 text-end font-semibold text-text-primary">
                        {formatCurrency(Number(p.totalAmount || 0), language, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === 'expenses' ? (
          data.expenses.length === 0 ? (
            <div className="p-6">
              <EmptyState title={t('dashboardLive.recent.empty')} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.expenseNumber')}</th>
                    <th className="px-4 py-3 text-start">{t('expenses.table.title')}</th>
                    <th className="px-4 py-3 text-start">{t('expenses.table.category')}</th>
                    <th className="px-4 py-3 text-start">{t('dashboardLive.recent.date')}</th>
                    <th className="px-4 py-3 text-end">{t('dashboardLive.recent.amount')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {data.expenses.map((e) => (
                    <tr key={e.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-primary">
                        <Link to={`/expenses/${e.id}`} className="hover:underline">
                          {e.expenseNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium text-text-primary">{e.title}</td>
                      <td className="px-4 py-3 text-xs text-text-secondary">
                        {isRtl ? e.categoryNameAr || e.categoryName : e.categoryName}
                      </td>
                      <td className="px-4 py-3 text-xs text-text-secondary">
                        {String(e.expenseDate).slice(0, 10)}
                      </td>
                      <td className="px-4 py-3 text-end font-semibold text-danger">
                        {formatCurrency(Number(e.amount || 0), language, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : data.inventoryMovements.length === 0 ? (
          <div className="p-6">
            <EmptyState title={t('dashboardLive.recent.empty')} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                  <th className="px-4 py-3 text-start">{t('dashboardLive.topProducts.product')}</th>
                  <th className="px-4 py-3 text-start">{t('dashboardLive.recent.movement')}</th>
                  <th className="px-4 py-3 text-end">{t('dashboardLive.topProducts.qty')}</th>
                  <th className="px-4 py-3 text-end">{t('dashboardLive.recent.balance')}</th>
                  <th className="px-4 py-3 text-start">{t('dashboardLive.recent.date')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {data.inventoryMovements.map((m) => (
                  <tr key={m.id} className="hover:bg-surface-subtle/40">
                    <td className="px-4 py-3 font-medium text-text-primary">
                      {m.product?.name || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={m.direction === 'IN' ? 'success' : 'warning'}>
                        {m.movementType}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-end font-semibold">
                      {m.direction === 'IN' ? '+' : '-'}
                      {formatNumber(m.quantity, language)}
                    </td>
                    <td className="px-4 py-3 text-end text-xs text-text-secondary">
                      {m.previousQuantity} → {m.newQuantity}
                    </td>
                    <td className="px-4 py-3 text-xs text-text-secondary">
                      {String(m.createdAt).slice(0, 16).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
