import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getDashboardExpensesByCategoryApi,
  getDashboardInventoryAlertsApi,
  getDashboardOverviewApi,
  getDashboardRecentActivityApi,
  getDashboardSalesByCategoryApi,
  getDashboardSalesTrendApi,
  getDashboardTopProductsApi,
} from '../services/dashboardService.js';

function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDashboardPresetRange(preset) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (preset) {
    case 'yesterday': {
      const y = new Date(today);
      y.setDate(today.getDate() - 1);
      return { startDate: toIsoDate(y), endDate: toIsoDate(y) };
    }
    case 'last7Days': {
      const s = new Date(today);
      s.setDate(today.getDate() - 6);
      return { startDate: toIsoDate(s), endDate: toIsoDate(today) };
    }
    case 'last30Days': {
      const s = new Date(today);
      s.setDate(today.getDate() - 29);
      return { startDate: toIsoDate(s), endDate: toIsoDate(today) };
    }
    case 'thisMonth': {
      const s = new Date(today.getFullYear(), today.getMonth(), 1);
      return { startDate: toIsoDate(s), endDate: toIsoDate(today) };
    }
    case 'previousMonth': {
      const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const e = new Date(today.getFullYear(), today.getMonth(), 0);
      return { startDate: toIsoDate(s), endDate: toIsoDate(e) };
    }
    case 'today':
    default:
      return { startDate: toIsoDate(today), endDate: toIsoDate(today) };
  }
}

export function useDashboard() {
  const { hasPermission } = useAuth();

  const canViewSales = hasPermission('sales.view') || hasPermission('sales.summary.view');
  const canViewInventory = hasPermission('inventory.view');
  const canViewExpenses =
    hasPermission('expenses.view') || hasPermission('reports.financial.view');
  const canViewFinancial = hasPermission('reports.financial.view');

  const initialRange = getDashboardPresetRange('today');
  const [preset, setPreset] = useState('today');
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [activeRange, setActiveRange] = useState(initialRange);
  const [rangeError, setRangeError] = useState('');

  // Independent widget states so one failed widget never breaks the whole dashboard
  const [overview, setOverview] = useState({ data: null, loading: true, error: '' });
  const [salesTrend, setSalesTrend] = useState({ data: null, loading: canViewSales, error: '' });
  const [topProducts, setTopProducts] = useState({ data: null, loading: canViewSales, error: '' });
  const [salesByCategory, setSalesByCategory] = useState({
    data: null,
    loading: canViewSales,
    error: '',
  });
  const [inventoryAlerts, setInventoryAlerts] = useState({
    data: null,
    loading: canViewInventory,
    error: '',
  });
  const [recentActivity, setRecentActivity] = useState({ data: null, loading: true, error: '' });
  const [expensesByCategory, setExpensesByCategory] = useState({
    data: null,
    loading: canViewExpenses,
    error: '',
  });
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadAll = useCallback(async () => {
    const periodParams = { startDate: activeRange.startDate, endDate: activeRange.endDate };
    // For single-day presets (Today/Yesterday), show Last 7 Days in trend chart for a meaningful curve
    const isSingleDay = activeRange.startDate === activeRange.endDate;
    const trendParams = isSingleDay ? getDashboardPresetRange('last7Days') : periodParams;

    setOverview((s) => ({ ...s, loading: true, error: '' }));
    setRecentActivity((s) => ({ ...s, loading: true, error: '' }));
    if (canViewSales) {
      setSalesTrend((s) => ({ ...s, loading: true, error: '' }));
      setTopProducts((s) => ({ ...s, loading: true, error: '' }));
      setSalesByCategory((s) => ({ ...s, loading: true, error: '' }));
    }
    if (canViewInventory) {
      setInventoryAlerts((s) => ({ ...s, loading: true, error: '' }));
    }
    if (canViewExpenses) {
      setExpensesByCategory((s) => ({ ...s, loading: true, error: '' }));
    }

    const tasks = [
      getDashboardOverviewApi(periodParams)
        .then((data) => setOverview({ data, loading: false, error: '' }))
        .catch((err) =>
          setOverview((s) => ({
            ...s,
            loading: false,
            error: err?.response?.data?.message || 'Failed to load overview',
          }))
        ),
      getDashboardRecentActivityApi({ type: 'ALL', limit: 5 })
        .then((data) => setRecentActivity({ data, loading: false, error: '' }))
        .catch((err) =>
          setRecentActivity((s) => ({
            ...s,
            loading: false,
            error: err?.response?.data?.message || 'Failed to load recent activity',
          }))
        ),
    ];

    if (canViewSales) {
      tasks.push(
        getDashboardSalesTrendApi(trendParams)
          .then((data) => setSalesTrend({ data, loading: false, error: '' }))
          .catch((err) =>
            setSalesTrend((s) => ({
              ...s,
              loading: false,
              error: err?.response?.data?.message || 'Failed to load sales trend',
            }))
          ),
        getDashboardTopProductsApi({ ...periodParams, limit: 5 })
          .then((data) => setTopProducts({ data, loading: false, error: '' }))
          .catch((err) =>
            setTopProducts((s) => ({
              ...s,
              loading: false,
              error: err?.response?.data?.message || 'Failed to load top products',
            }))
          ),
        getDashboardSalesByCategoryApi({ ...periodParams, limit: 8 })
          .then((data) => setSalesByCategory({ data, loading: false, error: '' }))
          .catch((err) =>
            setSalesByCategory((s) => ({
              ...s,
              loading: false,
              error: err?.response?.data?.message || 'Failed to load sales by category',
            }))
          )
      );
    }

    if (canViewInventory) {
      tasks.push(
        getDashboardInventoryAlertsApi({ type: 'ALL', page: 1, limit: 5 })
          .then((data) => setInventoryAlerts({ data, loading: false, error: '' }))
          .catch((err) =>
            setInventoryAlerts((s) => ({
              ...s,
              loading: false,
              error: err?.response?.data?.message || 'Failed to load inventory alerts',
            }))
          )
      );
    }

    if (canViewExpenses) {
      tasks.push(
        getDashboardExpensesByCategoryApi(periodParams)
          .then((data) => setExpensesByCategory({ data, loading: false, error: '' }))
          .catch((err) =>
            setExpensesByCategory((s) => ({
              ...s,
              loading: false,
              error: err?.response?.data?.message || 'Failed to load expenses by category',
            }))
          )
      );
    }

    await Promise.allSettled(tasks);
    setLastUpdated(new Date());
  }, [activeRange, canViewSales, canViewInventory, canViewExpenses]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function selectPreset(nextPreset) {
    setPreset(nextPreset);
    setRangeError('');
    if (nextPreset !== 'custom') {
      const range = getDashboardPresetRange(nextPreset);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
      setActiveRange(range);
    }
  }

  function applyCustomRange() {
    const todayStr = toIsoDate(new Date());
    if (!startDate || !endDate) {
      setRangeError('REQUIRED');
      return;
    }
    if (startDate > endDate) {
      setRangeError('ORDER');
      return;
    }
    if (endDate > todayStr) {
      setRangeError('FUTURE');
      return;
    }
    setRangeError('');
    setPreset('custom');
    setActiveRange({ startDate, endDate });
  }

  return {
    preset,
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    activeRange,
    rangeError,
    selectPreset,
    applyCustomRange,
    refresh: loadAll,
    lastUpdated,
    permissions: {
      canViewSales,
      canViewInventory,
      canViewExpenses,
      canViewFinancial,
    },
    overview,
    salesTrend,
    topProducts,
    salesByCategory,
    inventoryAlerts,
    recentActivity,
    expensesByCategory,
  };
}
