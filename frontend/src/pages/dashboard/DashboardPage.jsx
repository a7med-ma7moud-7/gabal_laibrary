import { DashboardFilters } from '../../components/dashboard/DashboardFilters.jsx';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader.jsx';
import { DashboardKpiGrid } from '../../components/dashboard/DashboardKpiGrid.jsx';
import { FinancialAndExpensesSection } from '../../components/dashboard/FinancialAndExpensesSection.jsx';
import { InventoryAlertsSection } from '../../components/dashboard/InventoryAlertsSection.jsx';
import { RecentActivitySection } from '../../components/dashboard/RecentActivitySection.jsx';
import { SalesAnalyticsSection } from '../../components/dashboard/SalesAnalyticsSection.jsx';
import { useDashboard } from '../../hooks/useDashboard.js';

export default function DashboardPage() {
  const {
    preset,
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    rangeError,
    selectPreset,
    applyCustomRange,
    refresh,
    lastUpdated,
    permissions,
    overview,
    salesTrend,
    topProducts,
    salesByCategory,
    inventoryAlerts,
    recentActivity,
    expensesByCategory,
  } = useDashboard();

  return (
    <div className="space-y-6">
      <DashboardHeader
        lastUpdated={lastUpdated}
        loading={overview.loading}
        onRefresh={refresh}
      />

      <DashboardFilters
        preset={preset}
        startDate={startDate}
        endDate={endDate}
        setStartDate={setStartDate}
        setEndDate={setEndDate}
        rangeError={rangeError}
        selectPreset={selectPreset}
        applyCustomRange={applyCustomRange}
      />

      <DashboardKpiGrid overview={overview} onRetry={refresh} />

      {permissions.canViewSales && (
        <SalesAnalyticsSection
          salesTrend={salesTrend}
          topProducts={topProducts}
          salesByCategory={salesByCategory}
          onRetry={refresh}
        />
      )}

      {(permissions.canViewFinancial || permissions.canViewExpenses) && (
        <FinancialAndExpensesSection
          financial={overview.data?.financial}
          canViewFinancial={permissions.canViewFinancial}
          canViewExpenses={permissions.canViewExpenses}
          expensesByCategory={expensesByCategory}
          onRetry={refresh}
        />
      )}

      {permissions.canViewInventory && (
        <InventoryAlertsSection inventoryAlerts={inventoryAlerts} onRetry={refresh} />
      )}

      <RecentActivitySection recentActivity={recentActivity} onRetry={refresh} />
    </div>
  );
}
