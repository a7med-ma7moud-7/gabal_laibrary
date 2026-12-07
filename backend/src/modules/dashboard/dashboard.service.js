import { getPrismaClient } from '../../config/database.js';
import { formatDateInTimezone, resolveDateRange } from '../../utils/dateRange.js';
import { centsToDecimalString, toCents } from '../../utils/money.js';
import {
  getInventoryOverview,
  listInventoryProducts,
  listStockMovements,
} from '../inventory/inventory.service.js';
import {
  getExpensesByCategory as getReportExpensesByCategory,
  getFinancialSummary,
  getFinancialTrends,
} from '../reports/reports.service.js';

function hasAnyPerm(user, keys) {
  const perms = user?.permissions || [];
  return keys.some((k) => perms.includes(k));
}

function getPermissionFlags(user) {
  return {
    canViewSales: hasAnyPerm(user, ['sales.view', 'sales.summary.view']),
    canViewInventory: hasAnyPerm(user, ['inventory.view']),
    canViewMovements: hasAnyPerm(user, ['inventory.movements.view']),
    canViewPurchases: hasAnyPerm(user, ['purchases.view']),
    canViewExpenses: hasAnyPerm(user, ['expenses.view', 'reports.financial.view']),
    canViewFinancial: hasAnyPerm(user, ['reports.financial.view']),
  };
}

function resolveDashboardRange(query = {}, defaultDays = 1) {
  const tz = query.timezone;
  if (query.startDate || query.endDate) {
    return resolveDateRange(query);
  }
  const now = new Date();
  const tempRange = resolveDateRange({ timezone: tz });
  const todayStr = formatDateInTimezone(now, tempRange.timezone);

  if (defaultDays <= 1) {
    return resolveDateRange({ startDate: todayStr, endDate: todayStr, timezone: tempRange.timezone });
  }

  const [y, m, d] = todayStr.split('-').map(Number);
  const startDt = new Date(Date.UTC(y, m - 1, d - (defaultDays - 1)));
  const startStr = `${startDt.getUTCFullYear()}-${String(startDt.getUTCMonth() + 1).padStart(2, '0')}-${String(startDt.getUTCDate()).padStart(2, '0')}`;
  return resolveDateRange({ startDate: startStr, endDate: todayStr, timezone: tempRange.timezone });
}

function computePreviousPeriodStrings(startDateStr, endDateStr) {
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  const spanDays = Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;

  const prevEnd = new Date(startMs - 24 * 60 * 60 * 1000);
  const prevStart = new Date(startMs - spanDays * 24 * 60 * 60 * 1000);

  const fmt = (dt) =>
    `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  return { startDate: fmt(prevStart), endDate: fmt(prevEnd) };
}

function computePercentChange(currentCents, previousCents) {
  if (previousCents === 0n) {
    return null;
  }
  const diff = Number(currentCents - previousCents);
  const pct = (diff / Math.abs(Number(previousCents))) * 100;
  return Number(pct.toFixed(1));
}

async function getPurchasesPeriodSummary(range) {
  const prisma = getPrismaClient();
  const receivedPurchases = await prisma.purchase.findMany({
    where: {
      status: 'RECEIVED',
      purchaseDate: {
        gte: range.startUtc,
        lt: range.endExclusiveUtc,
      },
    },
    select: {
      id: true,
      totalAmount: true,
    },
  });

  let totalCents = 0n;
  for (const p of receivedPurchases) {
    totalCents += toCents(p.totalAmount);
  }

  return {
    receivedInvoicesCount: receivedPurchases.length,
    receivedPurchaseValueCents: totalCents,
    receivedPurchaseValue: centsToDecimalString(totalCents),
  };
}

// Allocate invoiceDiscount proportionally across sale items so line net totals equal sale.totalAmount
function allocateSaleItemNetRevenues(sale) {
  const items = sale.items || [];
  if (items.length === 0) return [];

  const lineNetCents = items.map((item) => toCents(item.lineTotal));
  const sumLineNet = lineNetCents.reduce((acc, v) => acc + v, 0n);
  const invDiscCents = toCents(sale.invoiceDiscount);

  if (invDiscCents <= 0n || sumLineNet <= 0n) {
    return items.map((item, idx) => ({ item, netCents: lineNetCents[idx] }));
  }

  let allocated = 0n;
  let maxIdx = 0;
  const discounts = lineNetCents.map((net, idx) => {
    if (net > lineNetCents[maxIdx]) maxIdx = idx;
    const share = (invDiscCents * net) / sumLineNet;
    allocated += share;
    return share;
  });

  const remainder = invDiscCents - allocated;
  if (remainder !== 0n) {
    discounts[maxIdx] += remainder;
  }

  return items.map((item, idx) => {
    const adjusted = lineNetCents[idx] - discounts[idx];
    return { item, netCents: adjusted > 0n ? adjusted : 0n };
  });
}

export async function getDashboardOverview(query, user) {
  const perms = getPermissionFlags(user);
  const range = resolveDashboardRange(query, 1);
  const prevRangeStrings = computePreviousPeriodStrings(range.startDate, range.endDate);
  const prevRange = resolveDateRange({
    startDate: prevRangeStrings.startDate,
    endDate: prevRangeStrings.endDate,
    timezone: range.timezone,
  });

  const needFinancialService = perms.canViewSales || perms.canViewExpenses || perms.canViewFinancial;

  const [
    currentFinancial,
    previousFinancial,
    inventoryOverview,
    currentPurchases,
    previousPurchases,
  ] = await Promise.all([
    needFinancialService
      ? getFinancialSummary({
          startDate: range.startDate,
          endDate: range.endDate,
          timezone: range.timezone,
        })
      : Promise.resolve(null),
    needFinancialService
      ? getFinancialSummary({
          startDate: prevRange.startDate,
          endDate: prevRange.endDate,
          timezone: prevRange.timezone,
        })
      : Promise.resolve(null),
    perms.canViewInventory ? getInventoryOverview() : Promise.resolve(null),
    perms.canViewPurchases ? getPurchasesPeriodSummary(range) : Promise.resolve(null),
    perms.canViewPurchases ? getPurchasesPeriodSummary(prevRange) : Promise.resolve(null),
  ]);

  const salesSection = perms.canViewSales && currentFinancial
    ? {
        netRevenue: currentFinancial.metrics.netSalesRevenue,
        completedSalesCount: currentFinancial.counts.completedSalesCount,
        averageSaleValue: currentFinancial.metrics.averageOrderValue,
        totalItemsSold: currentFinancial.counts.totalItemsSold,
        grossProfit: perms.canViewFinancial ? currentFinancial.metrics.grossProfit : null,
        comparison: {
          netRevenueChangePercent: computePercentChange(
            toCents(currentFinancial.metrics.netSalesRevenue),
            toCents(previousFinancial.metrics.netSalesRevenue)
          ),
          completedSalesChangePercent: computePercentChange(
            BigInt(currentFinancial.counts.completedSalesCount),
            BigInt(previousFinancial.counts.completedSalesCount)
          ),
        },
      }
    : null;

  const inventorySection = perms.canViewInventory && inventoryOverview
    ? {
        activeProductsCount: inventoryOverview.totalActiveProducts,
        totalStockUnits: inventoryOverview.totalStockUnits,
        lowStockProductsCount: inventoryOverview.lowStockProducts,
        outOfStockProductsCount: inventoryOverview.outOfStockProducts,
        isPointInTime: true,
      }
    : null;

  const purchasesSection = perms.canViewPurchases && currentPurchases
    ? {
        receivedInvoicesCount: currentPurchases.receivedInvoicesCount,
        receivedPurchaseValue: currentPurchases.receivedPurchaseValue,
        comparison: {
          receivedPurchaseValueChangePercent: computePercentChange(
            currentPurchases.receivedPurchaseValueCents,
            previousPurchases.receivedPurchaseValueCents
          ),
        },
      }
    : null;

  const expensesSection = perms.canViewExpenses && currentFinancial
    ? {
        totalRecordedExpenses: currentFinancial.metrics.operatingExpenses,
        recordedExpensesCount: currentFinancial.counts.recordedExpensesCount,
        comparison: {
          operatingExpensesChangePercent: computePercentChange(
            toCents(currentFinancial.metrics.operatingExpenses),
            toCents(previousFinancial.metrics.operatingExpenses)
          ),
        },
      }
    : null;

  const financialSection = perms.canViewFinancial && currentFinancial
    ? {
        grossSalesRevenue: currentFinancial.metrics.grossSalesRevenue,
        itemDiscounts: currentFinancial.metrics.itemDiscounts,
        invoiceDiscounts: currentFinancial.metrics.invoiceDiscounts,
        salesDiscounts: currentFinancial.metrics.salesDiscounts,
        netSalesRevenue: currentFinancial.metrics.netSalesRevenue,
        cogs: currentFinancial.metrics.cogs,
        grossProfit: currentFinancial.metrics.grossProfit,
        operatingExpenses: currentFinancial.metrics.operatingExpenses,
        netProfit: currentFinancial.metrics.netProfit,
        grossMarginPercent: currentFinancial.metrics.grossMarginPercent,
        netMarginPercent: currentFinancial.metrics.netMarginPercent,
        comparison: {
          netProfitChangePercent: computePercentChange(
            toCents(currentFinancial.metrics.netProfit),
            toCents(previousFinancial.metrics.netProfit)
          ),
          grossProfitChangePercent: computePercentChange(
            toCents(currentFinancial.metrics.grossProfit),
            toCents(previousFinancial.metrics.grossProfit)
          ),
        },
      }
    : null;

  return {
    period: {
      startDate: range.startDate,
      endDate: range.endDate,
      previousStartDate: prevRange.startDate,
      previousEndDate: prevRange.endDate,
      timezone: range.timezone,
    },
    permissions: perms,
    sales: salesSection,
    inventory: inventorySection,
    purchases: purchasesSection,
    expenses: expensesSection,
    financial: financialSection,
    generatedAt: new Date().toISOString(),
  };
}

export async function getDashboardSalesTrend(query, user) {
  const perms = getPermissionFlags(user);
  const range = resolveDashboardRange(query, 7);
  const granularity = query.groupBy === 'month' ? 'monthly' : 'daily';

  // Reuse Phase 08 financial trends directly so numbers match 100%
  const trends = await getFinancialTrends({
    startDate: range.startDate,
    endDate: range.endDate,
    timezone: range.timezone,
    granularity,
  });

  // Strip sensitive COGS/profit fields if user does not have financial permission
  const series = trends.series.map((point) => ({
    period: point.period,
    netSalesRevenue: point.netSalesRevenue,
    salesCount: point.salesCount,
    ...(perms.canViewFinancial
      ? {
          grossProfit: point.grossProfit,
          netProfit: point.netProfit,
        }
      : {}),
  }));

  return {
    period: trends.period,
    series,
  };
}

export async function getDashboardTopProducts(query) {
  const prisma = getPrismaClient();
  const range = resolveDashboardRange(query, 7);
  const limit = Math.min(Math.max(Number(query.limit || 5), 1), 20);

  const completedSales = await prisma.sale.findMany({
    where: {
      status: 'COMPLETED',
      saleDate: {
        gte: range.startUtc,
        lt: range.endExclusiveUtc,
      },
    },
    include: {
      items: true,
    },
  });

  const productMap = new Map();
  const productIds = new Set();

  for (const sale of completedSales) {
    const allocatedItems = allocateSaleItemNetRevenues(sale);
    for (const { item, netCents } of allocatedItems) {
      const key = item.productId || item.skuSnapshot || item.productNameSnapshot;
      if (item.productId) productIds.add(item.productId);
      const existing = productMap.get(key);
      if (existing) {
        existing.quantitySold += Number(item.quantity || 0);
        existing.netRevenueCents += netCents;
      } else {
        productMap.set(key, {
          productId: item.productId || null,
          productName: item.productNameSnapshot || 'Unknown Product',
          sku: item.skuSnapshot || null,
          quantitySold: Number(item.quantity || 0),
          netRevenueCents: netCents,
        });
      }
    }
  }

  // Enrich with category name when product still exists
  const categoryByProductId = new Map();
  if (productIds.size > 0) {
    const products = await prisma.product.findMany({
      where: { id: { in: Array.from(productIds) } },
      include: { category: { include: { parent: true } } },
    });
    for (const p of products) {
      categoryByProductId.set(p.id, {
        categoryName: p.category?.parent?.name || p.category?.name || null,
        subCategoryName: p.category?.parent ? p.category.name : null,
      });
    }
  }

  const items = Array.from(productMap.values())
    .sort((a, b) => {
      if (b.quantitySold !== a.quantitySold) return b.quantitySold - a.quantitySold;
      return b.netRevenueCents > a.netRevenueCents ? 1 : b.netRevenueCents < a.netRevenueCents ? -1 : 0;
    })
    .slice(0, limit)
    .map((entry) => {
      const catInfo = entry.productId ? categoryByProductId.get(entry.productId) : null;
      return {
        productId: entry.productId,
        productName: entry.productName,
        sku: entry.sku,
        categoryName: catInfo?.categoryName || null,
        subCategoryName: catInfo?.subCategoryName || null,
        quantitySold: entry.quantitySold,
        netRevenue: centsToDecimalString(entry.netRevenueCents),
        netRevenueValue: Number(centsToDecimalString(entry.netRevenueCents)),
      };
    });

  return {
    period: {
      startDate: range.startDate,
      endDate: range.endDate,
      timezone: range.timezone,
    },
    items,
  };
}

export async function getDashboardSalesByCategory(query) {
  const prisma = getPrismaClient();
  const range = resolveDashboardRange(query, 7);
  const limit = Math.min(Math.max(Number(query.limit || 10), 1), 20);

  const completedSales = await prisma.sale.findMany({
    where: {
      status: 'COMPLETED',
      saleDate: {
        gte: range.startUtc,
        lt: range.endExclusiveUtc,
      },
    },
    include: {
      items: true,
    },
  });

  const productIds = new Set();
  for (const sale of completedSales) {
    for (const item of sale.items || []) {
      if (item.productId) productIds.add(item.productId);
    }
  }

  const productCategoryMap = new Map();
  if (productIds.size > 0) {
    const products = await prisma.product.findMany({
      where: { id: { in: Array.from(productIds) } },
      include: { category: { include: { parent: true } } },
    });
    for (const p of products) {
      const mainCat = p.category?.parent || p.category;
      productCategoryMap.set(p.id, {
        categoryId: mainCat?.id || 'uncategorized',
        categoryName: mainCat?.name || 'Uncategorized',
      });
    }
  }

  const categoryTotals = new Map();
  let totalNetRevenueCents = 0n;

  for (const sale of completedSales) {
    const allocatedItems = allocateSaleItemNetRevenues(sale);
    for (const { item, netCents } of allocatedItems) {
      totalNetRevenueCents += netCents;
      const cat = (item.productId && productCategoryMap.get(item.productId)) || {
        categoryId: 'uncategorized',
        categoryName: 'Uncategorized',
      };
      const existing = categoryTotals.get(cat.categoryId);
      if (existing) {
        existing.netRevenueCents += netCents;
        existing.quantitySold += Number(item.quantity || 0);
      } else {
        categoryTotals.set(cat.categoryId, {
          categoryId: cat.categoryId,
          categoryName: cat.categoryName,
          netRevenueCents: netCents,
          quantitySold: Number(item.quantity || 0),
        });
      }
    }
  }

  const categories = Array.from(categoryTotals.values())
    .sort((a, b) => (b.netRevenueCents > a.netRevenueCents ? 1 : b.netRevenueCents < a.netRevenueCents ? -1 : 0))
    .slice(0, limit)
    .map((c) => ({
      categoryId: c.categoryId,
      categoryName: c.categoryName,
      quantitySold: c.quantitySold,
      netRevenue: centsToDecimalString(c.netRevenueCents),
      netRevenueValue: Number(centsToDecimalString(c.netRevenueCents)),
      percentage:
        totalNetRevenueCents > 0n
          ? Number(((Number(c.netRevenueCents) / Number(totalNetRevenueCents)) * 100).toFixed(2))
          : 0,
    }));

  return {
    period: {
      startDate: range.startDate,
      endDate: range.endDate,
      timezone: range.timezone,
    },
    attributionNote:
      'Attributed via current Product-to-Category relationship because SaleItem does not store a historical category snapshot.',
    totalNetRevenue: centsToDecimalString(totalNetRevenueCents),
    categories,
  };
}

export async function getDashboardInventoryAlerts(query) {
  const type = query.type || 'ALL';
  const page = Number(query.page || 1);
  const limit = Math.min(Math.max(Number(query.limit || 5), 1), 20);

  if (type === 'LOW_STOCK' || type === 'OUT_OF_STOCK') {
    const result = await listInventoryProducts({
      page,
      limit,
      stockStatus: type,
      sortBy: 'quantity',
      sortOrder: 'asc',
    });
    return {
      type,
      ...result,
    };
  }

  const [lowStock, outOfStock] = await Promise.all([
    listInventoryProducts({
      page,
      limit,
      stockStatus: 'LOW_STOCK',
      sortBy: 'quantity',
      sortOrder: 'asc',
    }),
    listInventoryProducts({
      page,
      limit,
      stockStatus: 'OUT_OF_STOCK',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    }),
  ]);

  return {
    type: 'ALL',
    lowStock,
    outOfStock,
  };
}

export async function getDashboardRecentActivity(query, user) {
  const prisma = getPrismaClient();
  const perms = getPermissionFlags(user);
  const type = query.type || 'ALL';
  const limit = Math.min(Math.max(Number(query.limit || 5), 1), 20);

  const wantSales = (type === 'ALL' || type === 'SALES') && perms.canViewSales;
  const wantPurchases = (type === 'ALL' || type === 'PURCHASES') && perms.canViewPurchases;
  const wantExpenses = (type === 'ALL' || type === 'EXPENSES') && perms.canViewExpenses;
  const wantInventory = (type === 'ALL' || type === 'INVENTORY') && perms.canViewMovements;

  const [salesRecords, purchaseRecords, expenseRecords, movementResult] = await Promise.all([
    wantSales
      ? prisma.sale.findMany({
          where: { status: 'COMPLETED' },
          include: {
            cashier: { select: { id: true, fullName: true, username: true } },
            items: true,
          },
          orderBy: { saleDate: 'desc' },
          take: limit,
        })
      : Promise.resolve(null),
    wantPurchases
      ? prisma.purchase.findMany({
          where: { status: 'RECEIVED' },
          include: {
            supplier: { select: { id: true, name: true } },
            items: true,
          },
          orderBy: { receivedAt: 'desc' },
          take: limit,
        })
      : Promise.resolve(null),
    wantExpenses
      ? prisma.expense.findMany({
          where: { status: 'RECORDED' },
          include: {
            category: { select: { id: true, name: true, nameAr: true } },
          },
          orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
          take: limit,
        })
      : Promise.resolve(null),
    wantInventory
      ? listStockMovements({ page: 1, limit, sortBy: 'createdAt', sortOrder: 'desc' })
      : Promise.resolve(null),
  ]);

  return {
    sales: salesRecords
      ? salesRecords.map((s) => ({
          id: s.id,
          saleNumber: s.saleNumber,
          saleDate: s.saleDate,
          totalAmount: centsToDecimalString(toCents(s.totalAmount)),
          itemsCount: (s.items || []).reduce((acc, i) => acc + Number(i.quantity || 0), 0),
          status: s.status,
          cashierName: s.cashier?.fullName || s.cashier?.username || null,
        }))
      : null,
    purchases: purchaseRecords
      ? purchaseRecords.map((p) => ({
          id: p.id,
          purchaseNumber: p.purchaseNumber,
          supplierName: p.supplier?.name || null,
          receivedAt: p.receivedAt || p.purchaseDate,
          itemsCount: (p.items || []).length,
          totalAmount: centsToDecimalString(toCents(p.totalAmount)),
          status: p.status,
        }))
      : null,
    expenses: expenseRecords
      ? expenseRecords.map((e) => ({
          id: e.id,
          expenseNumber: e.expenseNumber,
          title: e.title,
          categoryName: e.category?.name || null,
          categoryNameAr: e.category?.nameAr || e.category?.name || null,
          amount: centsToDecimalString(toCents(e.amount)),
          expenseDate: e.expenseDate,
          status: e.status,
        }))
      : null,
    inventoryMovements: movementResult ? movementResult.items : null,
  };
}

export async function getDashboardExpensesByCategory(query) {
  const range = resolveDashboardRange(query, 7);
  return getReportExpensesByCategory({
    startDate: range.startDate,
    endDate: range.endDate,
    timezone: range.timezone,
  });
}
