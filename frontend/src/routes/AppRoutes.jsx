import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/auth/ProtectedRoute.jsx';
import { DashboardLayout } from '../layouts/DashboardLayout.jsx';
import AuditLogsPage from '../pages/admin/AuditLogsPage.jsx';
import UserActivityPage from '../pages/admin/UserActivityPage.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import CategoriesPage from '../pages/categories/CategoriesPage.jsx';
import DashboardPage from '../pages/dashboard/DashboardPage.jsx';
import ExpenseCategoriesPage from '../pages/expenses/ExpenseCategoriesPage.jsx';
import ExpenseDetailsPage from '../pages/expenses/ExpenseDetailsPage.jsx';
import ExpenseFormPage from '../pages/expenses/ExpenseFormPage.jsx';
import ExpensesListPage from '../pages/expenses/ExpensesListPage.jsx';
import InventoryOverviewPage from '../pages/inventory/InventoryOverviewPage.jsx';
import InventoryProductsPage from '../pages/inventory/InventoryProductsPage.jsx';
import LowStockPage from '../pages/inventory/LowStockPage.jsx';
import StockAdjustmentsPage from '../pages/inventory/StockAdjustmentsPage.jsx';
import StockMovementsPage from '../pages/inventory/StockMovementsPage.jsx';
import ModulePlaceholderPage from '../pages/placeholders/ModulePlaceholderPage.jsx';
import ProductsPage from '../pages/products/ProductsPage.jsx';
import PurchaseDetailsPage from '../pages/purchases/PurchaseDetailsPage.jsx';
import PurchaseFormPage from '../pages/purchases/PurchaseFormPage.jsx';
import PurchasesListPage from '../pages/purchases/PurchasesListPage.jsx';
import FinancialReportsPage from '../pages/reports/FinancialReportsPage.jsx';
import PosPage from '../pages/sales/PosPage.jsx';
import SaleDetailsPage from '../pages/sales/SaleDetailsPage.jsx';
import SalesHistoryPage from '../pages/sales/SalesHistoryPage.jsx';
import SettingsPage from '../pages/settings/SettingsPage.jsx';
import SupplierDetailsPage from '../pages/suppliers/SupplierDetailsPage.jsx';
import SuppliersListPage from '../pages/suppliers/SuppliersListPage.jsx';
import RolesPermissionsPage from '../pages/users/RolesPermissionsPage.jsx';
import UsersListPage from '../pages/users/UsersListPage.jsx';
import { ALL_NAV_ITEMS } from './navigationConfig.js';

export function AppRoutes() {
  const placeholderItems = ALL_NAV_ITEMS.filter((item) => Boolean(item.placeholderKey));

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="/"
          element={
            <ProtectedRoute permission="dashboard.view">
              <DashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/users"
          element={
            <ProtectedRoute permission="users.view">
              <UsersListPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/roles"
          element={
            <ProtectedRoute permission="roles.view">
              <RolesPermissionsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/categories"
          element={
            <ProtectedRoute permission="categories.view">
              <CategoriesPage mode="main" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/subcategories"
          element={
            <ProtectedRoute permission="categories.view">
              <CategoriesPage mode="sub" />
            </ProtectedRoute>
          }
        />

        <Route
          path="/products"
          element={
            <ProtectedRoute permission="products.view">
              <ProductsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/stock"
          element={
            <ProtectedRoute permission="inventory.view">
              <InventoryOverviewPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/inventory/products"
          element={
            <ProtectedRoute permission="inventory.view">
              <InventoryProductsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/inventory/movements"
          element={
            <ProtectedRoute permission="inventory.movements.view">
              <StockMovementsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/inventory/adjustments"
          element={
            <ProtectedRoute permission="inventory.adjustments.view">
              <StockAdjustmentsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/inventory/low-stock"
          element={
            <ProtectedRoute permission="inventory.view">
              <LowStockPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/suppliers"
          element={
            <ProtectedRoute permission="suppliers.view">
              <SuppliersListPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/suppliers/:id"
          element={
            <ProtectedRoute permission="suppliers.view">
              <SupplierDetailsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/purchases"
          element={
            <ProtectedRoute permission="purchases.view">
              <PurchasesListPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/purchases/create"
          element={
            <ProtectedRoute permission="purchases.create">
              <PurchaseFormPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/purchases/:id"
          element={
            <ProtectedRoute permission="purchases.view">
              <PurchaseDetailsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/purchases/:id/edit"
          element={
            <ProtectedRoute permission="purchases.update">
              <PurchaseFormPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/pos"
          element={
            <ProtectedRoute permission="pos.access">
              <PosPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/sales"
          element={
            <ProtectedRoute permission="sales.view">
              <SalesHistoryPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/sales/history"
          element={
            <ProtectedRoute permission="sales.view">
              <SalesHistoryPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/sales/:id"
          element={
            <ProtectedRoute permission="sales.view_details">
              <SaleDetailsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/expense-categories"
          element={
            <ProtectedRoute permission="expenses.manage_categories">
              <ExpenseCategoriesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/expenses"
          element={
            <ProtectedRoute permission="expenses.view">
              <ExpensesListPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/expenses/create"
          element={
            <ProtectedRoute permission="expenses.create">
              <ExpenseFormPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/expenses/:id"
          element={
            <ProtectedRoute permission="expenses.view">
              <ExpenseDetailsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/expenses/:id/edit"
          element={
            <ProtectedRoute permission="expenses.update">
              <ExpenseFormPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reports/financial"
          element={
            <ProtectedRoute permission="reports.financial.view">
              <FinancialReportsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/finance"
          element={
            <ProtectedRoute permission="reports.financial.view">
              <FinancialReportsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute permission="settings.view">
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/audit-logs"
          element={
            <ProtectedRoute permission="audit_logs.view">
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/user-activity"
          element={
            <ProtectedRoute permission="user_activity.view">
              <UserActivityPage />
            </ProtectedRoute>
          }
        />

        {placeholderItems.map((item) => (
          <Route
            key={item.id}
            path={item.path}
            element={
              <ProtectedRoute permission={item.permission}>
                <ModulePlaceholderPage navItem={item} />
              </ProtectedRoute>
            }
          />
        ))}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
