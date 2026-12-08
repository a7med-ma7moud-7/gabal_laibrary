import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Boxes,
  ClipboardList,
  FileBarChart,
  FileText,
  FolderTree,
  History,
  LayoutDashboard,
  PieChart,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';

export const NAVIGATION_GROUPS = [
  {
    id: 'overview',
    labelKey: 'nav.groups.overview',
    items: [
      {
        id: 'dashboard',
        path: '/',
        labelKey: 'nav.items.dashboard',
        icon: LayoutDashboard,
        permission: 'dashboard.view',
      },
    ],
  },
  {
    id: 'administration',
    labelKey: 'nav.groups.administration',
    items: [
      {
        id: 'users',
        path: '/users',
        labelKey: 'nav.items.users',
        icon: Users,
        permission: 'users.view',
      },
      {
        id: 'auditLogs',
        path: '/admin/audit-logs',
        labelKey: 'nav.items.auditLogs',
        icon: FileText,
        permission: 'audit_logs.view',
      },
      {
        id: 'userActivity',
        path: '/admin/user-activity',
        labelKey: 'nav.items.userActivity',
        icon: Activity,
        permission: 'user_activity.view',
      },
    ],
  },
  {
    id: 'inventory',
    labelKey: 'nav.groups.inventory',
    items: [
      {
        id: 'products',
        path: '/products',
        labelKey: 'nav.items.products',
        icon: BookOpen,
        permission: 'products.view',
      },
      {
        id: 'categories',
        path: '/categories',
        labelKey: 'nav.items.categories',
        icon: FolderTree,
        permission: 'categories.view',
      },
      {
        id: 'subcategories',
        path: '/subcategories',
        labelKey: 'nav.items.subcategories',
        icon: FolderTree,
        permission: 'categories.view',
      },
      {
        id: 'stock',
        path: '/stock',
        labelKey: 'nav.items.stock',
        icon: Boxes,
        permission: 'inventory.view',
      },
      {
        id: 'inventoryProducts',
        path: '/inventory/products',
        labelKey: 'nav.items.inventoryProducts',
        icon: ClipboardList,
        permission: 'inventory.view',
      },
      {
        id: 'stockMovements',
        path: '/inventory/movements',
        labelKey: 'nav.items.stockMovements',
        icon: ArrowLeftRight,
        permission: 'inventory.movements.view',
      },
      {
        id: 'stockAdjustments',
        path: '/inventory/adjustments',
        labelKey: 'nav.items.stockAdjustments',
        icon: SlidersHorizontal,
        permission: 'inventory.adjustments.view',
      },
      {
        id: 'lowStockAlerts',
        path: '/inventory/low-stock',
        labelKey: 'nav.items.lowStockAlerts',
        icon: AlertTriangle,
        permission: 'inventory.view',
      },
    ],
  },
  {
    id: 'purchases',
    labelKey: 'nav.groups.purchases',
    items: [
      {
        id: 'purchases',
        path: '/purchases',
        labelKey: 'nav.items.purchases',
        icon: ShoppingBag,
        permission: 'purchases.view',
      },
      {
        id: 'suppliers',
        path: '/suppliers',
        labelKey: 'nav.items.suppliers',
        icon: Truck,
        permission: 'suppliers.view',
      },
    ],
  },
  {
    id: 'sales',
    labelKey: 'nav.groups.sales',
    items: [
      {
        id: 'pos',
        path: '/pos',
        labelKey: 'nav.items.pos',
        icon: ShoppingCart,
        permission: 'pos.access',
      },
      {
        id: 'salesHistory',
        path: '/sales',
        labelKey: 'nav.items.salesHistory',
        icon: History,
        permission: 'sales.view',
      },
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.groups.finance',
    items: [
      {
        id: 'expenses',
        path: '/expenses',
        labelKey: 'nav.items.expenses',
        icon: Receipt,
        permission: 'expenses.view',
      },
      {
        id: 'expenseCategories',
        path: '/expense-categories',
        labelKey: 'nav.items.expenseCategories',
        icon: FolderTree,
        permission: 'expenses.manage_categories',
      },
      {
        id: 'financialReports',
        path: '/reports/financial',
        labelKey: 'nav.items.financialReports',
        icon: Wallet,
        permission: 'reports.financial.view',
      },
    ],
  },
  {
    id: 'reports',
    labelKey: 'nav.groups.reports',
    items: [
      {
        id: 'salesReports',
        path: '/reports/sales',
        labelKey: 'nav.items.salesReports',
        icon: BarChart3,
        placeholderKey: 'salesReports',
        permission: 'reports.view',
      },
      {
        id: 'inventoryReports',
        path: '/reports/inventory',
        labelKey: 'nav.items.inventoryReports',
        icon: FileBarChart,
        placeholderKey: 'inventoryReports',
        permission: 'reports.view',
      },
      {
        id: 'profitReports',
        path: '/reports/profit',
        labelKey: 'nav.items.profitReports',
        icon: PieChart,
        placeholderKey: 'profitReports',
        permission: 'reports.view',
      },
    ],
  },
  {
    id: 'settings',
    labelKey: 'nav.groups.settings',
    items: [
      {
        id: 'settings',
        path: '/settings',
        labelKey: 'nav.items.settings',
        icon: Settings,
        permission: 'settings.view',
      },
    ],
  },
];

export const ALL_NAV_ITEMS = NAVIGATION_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    ...item,
    groupId: group.id,
    groupLabelKey: group.labelKey,
  }))
);

export function findNavItemByPath(pathname) {
  const exact = ALL_NAV_ITEMS.find((item) => item.path === pathname);
  if (exact) return exact;
  if (pathname.startsWith('/purchases')) {
    return ALL_NAV_ITEMS.find((item) => item.path === '/purchases') || ALL_NAV_ITEMS[0];
  }
  if (pathname.startsWith('/suppliers')) {
    return ALL_NAV_ITEMS.find((item) => item.path === '/suppliers') || ALL_NAV_ITEMS[0];
  }
  if (pathname.startsWith('/sales')) {
    return ALL_NAV_ITEMS.find((item) => item.path === '/sales') || ALL_NAV_ITEMS[0];
  }
  if (pathname.startsWith('/expenses')) {
    return ALL_NAV_ITEMS.find((item) => item.path === '/expenses') || ALL_NAV_ITEMS[0];
  }
  if (pathname.startsWith('/expense-categories')) {
    return ALL_NAV_ITEMS.find((item) => item.path === '/expense-categories') || ALL_NAV_ITEMS[0];
  }
  if (pathname.startsWith('/reports/financial') || pathname === '/finance') {
    return ALL_NAV_ITEMS.find((item) => item.path === '/reports/financial') || ALL_NAV_ITEMS[0];
  }
  return ALL_NAV_ITEMS[0];
}
