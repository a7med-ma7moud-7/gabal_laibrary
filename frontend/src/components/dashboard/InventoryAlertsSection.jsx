import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, PackageX } from 'lucide-react';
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
import { formatNumber } from '../../utils/formatters.js';

export function InventoryAlertsSection({ inventoryAlerts, onRetry }) {
  const { language, t } = useLanguage();

  const lowStockItems = inventoryAlerts.data?.lowStock?.items || [];
  const outOfStockItems = inventoryAlerts.data?.outOfStock?.items || [];

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Low Stock Products */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
            <CardTitle>{t('dashboardLive.alerts.lowStockTitle')}</CardTitle>
          </div>
          <Link
            to="/inventory/low-stock"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            {t('dashboardLive.alerts.viewInventory')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {inventoryAlerts.loading ? (
            <div className="p-6">
              <LoadingState />
            </div>
          ) : inventoryAlerts.error ? (
            <div className="p-6">
              <ErrorState message={inventoryAlerts.error} onRetry={onRetry} />
            </div>
          ) : lowStockItems.length === 0 ? (
            <div className="p-6">
              <EmptyState title={t('dashboardLive.alerts.noLowStock')} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                    <th className="px-4 py-2.5 text-start">{t('dashboardLive.alerts.product')}</th>
                    <th className="px-4 py-2.5 text-end">{t('dashboardLive.alerts.qty')}</th>
                    <th className="px-4 py-2.5 text-end">{t('dashboardLive.alerts.min')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {lowStockItems.map((p) => (
                    <tr key={p.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3">
                        <Link
                          to="/inventory/products"
                          className="font-medium text-text-primary hover:text-primary hover:underline"
                        >
                          {p.name}
                        </Link>
                        <div className="font-mono text-xs text-text-muted">{p.sku}</div>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <Badge variant="warning">{formatNumber(p.quantity, language)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-end text-xs text-text-secondary">
                        {formatNumber(p.minStockLevel, language)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Out of Stock Products */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <PackageX className="h-4 w-4 text-danger" aria-hidden="true" />
            <CardTitle>{t('dashboardLive.alerts.outOfStockTitle')}</CardTitle>
          </div>
          <Link
            to="/inventory/products"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            {t('dashboardLive.alerts.viewInventory')}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {inventoryAlerts.loading ? (
            <div className="p-6">
              <LoadingState />
            </div>
          ) : inventoryAlerts.error ? (
            <div className="p-6">
              <ErrorState message={inventoryAlerts.error} onRetry={onRetry} />
            </div>
          ) : outOfStockItems.length === 0 ? (
            <div className="p-6">
              <EmptyState title={t('dashboardLive.alerts.noOutOfStock')} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-border bg-surface-subtle/60 text-xs font-semibold text-text-muted">
                    <th className="px-4 py-2.5 text-start">{t('dashboardLive.alerts.product')}</th>
                    <th className="px-4 py-2.5 text-start">{t('dashboardLive.alerts.category')}</th>
                    <th className="px-4 py-2.5 text-end">{t('dashboardLive.alerts.qty')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {outOfStockItems.map((p) => (
                    <tr key={p.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3">
                        <Link
                          to="/inventory/products"
                          className="font-medium text-text-primary hover:text-primary hover:underline"
                        >
                          {p.name}
                        </Link>
                        <div className="font-mono text-xs text-text-muted">{p.sku}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-text-secondary">
                        {p.mainCategory?.name || p.subCategory?.name || '—'}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <Badge variant="danger">0</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
