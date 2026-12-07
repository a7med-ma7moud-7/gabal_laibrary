import { getPrismaClient } from '../../config/database.js';
import {
  buildCsv,
  formatDateInTimezone,
  resolveDateRange,
} from '../../utils/dateRange.js';
import { centsToDecimalString, toCents } from '../../utils/money.js';

function computePercentage(numeratorCents, denominatorCents) {
  if (denominatorCents === 0n) return '0.00';
  const ratio = (Number(numeratorCents) / Number(denominatorCents)) * 100;
  return ratio.toFixed(2);
}

function enumerateDateBuckets(startDateStr, endDateStr, granularity) {
  const buckets = [];
  if (granularity === 'daily') {
    const [sy, sm, sd] = startDateStr.split('-').map(Number);
    const [ey, em, ed] = endDateStr.split('-').map(Number);
    const cursor = new Date(Date.UTC(sy, sm - 1, sd));
    const end = new Date(Date.UTC(ey, em - 1, ed));

    while (cursor <= end) {
      const y = cursor.getUTCFullYear();
      const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
      const d = String(cursor.getUTCDate()).padStart(2, '0');
      buckets.push(`${y}-${m}-${d}`);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  } else {
    const [sy, sm] = startDateStr.split('-').map(Number);
    const [ey, em] = endDateStr.split('-').map(Number);
    let y = sy;
    let m = sm;
    while (y < ey || (y === ey && m <= em)) {
      buckets.push(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }
  return buckets;
}

function resolveGranularity(startDateStr, endDateStr, requested) {
  if (requested === 'daily' || requested === 'monthly') {
    return requested;
  }
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  const daySpan = Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
  return daySpan <= 62 ? 'daily' : 'monthly';
}

function toBucketKey(date, timezone, granularity) {
  const dateStr = formatDateInTimezone(date, timezone);
  return granularity === 'monthly' ? dateStr.slice(0, 7) : dateStr;
}

function aggregateSaleCents(sale) {
  const subtotalCents = toCents(sale.subtotal);
  const itemDiscountCents = toCents(sale.itemDiscountTotal);
  const invoiceDiscountCents = toCents(sale.invoiceDiscount);
  const totalDiscountCents = itemDiscountCents + invoiceDiscountCents;
  const netSalesCents = subtotalCents - totalDiscountCents;

  let cogsCents = 0n;
  let itemCount = 0;
  for (const item of sale.items || []) {
    cogsCents += toCents(item.lineCostTotal);
    itemCount += Number(item.quantity || 0);
  }

  return {
    subtotalCents,
    itemDiscountCents,
    invoiceDiscountCents,
    totalDiscountCents,
    netSalesCents,
    cogsCents,
    itemCount,
  };
}

export async function getFinancialSummary(query = {}) {
  const prisma = getPrismaClient();
  const range = resolveDateRange(query);

  const [completedSales, cancelledSalesCount, recordedExpenses, voidedExpensesCount] =
    await Promise.all([
      prisma.sale.findMany({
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
      }),
      prisma.sale.count({
        where: {
          status: 'CANCELLED',
          saleDate: {
            gte: range.startUtc,
            lt: range.endExclusiveUtc,
          },
        },
      }),
      prisma.expense.findMany({
        where: {
          status: 'RECORDED',
          expenseDate: {
            gte: range.startUtc,
            lt: range.endExclusiveUtc,
          },
        },
        include: {
          category: true,
        },
      }),
      prisma.expense.count({
        where: {
          status: 'VOIDED',
          expenseDate: {
            gte: range.startUtc,
            lt: range.endExclusiveUtc,
          },
        },
      }),
    ]);

  let grossSalesRevenueCents = 0n;
  let itemDiscountsCents = 0n;
  let invoiceDiscountsCents = 0n;
  let totalItemsSold = 0;
  let cogsCents = 0n;

  for (const sale of completedSales) {
    const agg = aggregateSaleCents(sale);
    grossSalesRevenueCents += agg.subtotalCents;
    itemDiscountsCents += agg.itemDiscountCents;
    invoiceDiscountsCents += agg.invoiceDiscountCents;
    cogsCents += agg.cogsCents;
    totalItemsSold += agg.itemCount;
  }

  const salesDiscountsCents = itemDiscountsCents + invoiceDiscountsCents;
  const netSalesRevenueCents = grossSalesRevenueCents - salesDiscountsCents;
  const grossProfitCents = netSalesRevenueCents - cogsCents;

  let operatingExpensesCents = 0n;
  for (const expense of recordedExpenses) {
    operatingExpensesCents += toCents(expense.amount);
  }

  const netProfitCents = grossProfitCents - operatingExpensesCents;

  const averageOrderValueCents =
    completedSales.length > 0
      ? netSalesRevenueCents / BigInt(completedSales.length)
      : 0n;

  return {
    period: {
      startDate: range.startDate,
      endDate: range.endDate,
      timezone: range.timezone,
    },
    metrics: {
      grossSalesRevenue: centsToDecimalString(grossSalesRevenueCents),
      itemDiscounts: centsToDecimalString(itemDiscountsCents),
      invoiceDiscounts: centsToDecimalString(invoiceDiscountsCents),
      salesDiscounts: centsToDecimalString(salesDiscountsCents),
      netSalesRevenue: centsToDecimalString(netSalesRevenueCents),
      cogs: centsToDecimalString(cogsCents),
      grossProfit: centsToDecimalString(grossProfitCents),
      operatingExpenses: centsToDecimalString(operatingExpensesCents),
      netProfit: centsToDecimalString(netProfitCents),
      grossMarginPercent: computePercentage(grossProfitCents, netSalesRevenueCents),
      netMarginPercent: computePercentage(netProfitCents, netSalesRevenueCents),
      averageOrderValue: centsToDecimalString(averageOrderValueCents),
    },
    counts: {
      completedSalesCount: completedSales.length,
      cancelledSalesCount,
      recordedExpensesCount: recordedExpenses.length,
      voidedExpensesCount,
      totalItemsSold,
    },
  };
}

export async function getFinancialTrends(query = {}) {
  const prisma = getPrismaClient();
  const range = resolveDateRange(query);
  const granularity = resolveGranularity(range.startDate, range.endDate, query.granularity);
  const bucketKeys = enumerateDateBuckets(range.startDate, range.endDate, granularity);

  const [completedSales, recordedExpenses] = await Promise.all([
    prisma.sale.findMany({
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
    }),
    prisma.expense.findMany({
      where: {
        status: 'RECORDED',
        expenseDate: {
          gte: range.startUtc,
          lt: range.endExclusiveUtc,
        },
      },
    }),
  ]);

  const map = new Map();
  for (const key of bucketKeys) {
    map.set(key, {
      period: key,
      grossSalesRevenueCents: 0n,
      salesDiscountsCents: 0n,
      netSalesRevenueCents: 0n,
      cogsCents: 0n,
      operatingExpensesCents: 0n,
      salesCount: 0,
      expensesCount: 0,
    });
  }

  for (const sale of completedSales) {
    const key = toBucketKey(sale.saleDate, range.timezone, granularity);
    const bucket = map.get(key);
    if (!bucket) continue;
    const agg = aggregateSaleCents(sale);
    bucket.grossSalesRevenueCents += agg.subtotalCents;
    bucket.salesDiscountsCents += agg.totalDiscountCents;
    bucket.netSalesRevenueCents += agg.netSalesCents;
    bucket.cogsCents += agg.cogsCents;
    bucket.salesCount += 1;
  }

  for (const expense of recordedExpenses) {
    const key = toBucketKey(expense.expenseDate, range.timezone, granularity);
    const bucket = map.get(key);
    if (!bucket) continue;
    bucket.operatingExpensesCents += toCents(expense.amount);
    bucket.expensesCount += 1;
  }

  const series = bucketKeys.map((key) => {
    const b = map.get(key);
    const grossProfitCents = b.netSalesRevenueCents - b.cogsCents;
    const netProfitCents = grossProfitCents - b.operatingExpensesCents;

    return {
      period: b.period,
      grossSalesRevenue: Number(centsToDecimalString(b.grossSalesRevenueCents)),
      salesDiscounts: Number(centsToDecimalString(b.salesDiscountsCents)),
      netSalesRevenue: Number(centsToDecimalString(b.netSalesRevenueCents)),
      cogs: Number(centsToDecimalString(b.cogsCents)),
      grossProfit: Number(centsToDecimalString(grossProfitCents)),
      operatingExpenses: Number(centsToDecimalString(b.operatingExpensesCents)),
      netProfit: Number(centsToDecimalString(netProfitCents)),
      salesCount: b.salesCount,
      expensesCount: b.expensesCount,
    };
  });

  return {
    period: {
      startDate: range.startDate,
      endDate: range.endDate,
      timezone: range.timezone,
      granularity,
    },
    series,
  };
}

export async function getExpensesByCategory(query = {}) {
  const prisma = getPrismaClient();
  const range = resolveDateRange(query);

  const recordedExpenses = await prisma.expense.findMany({
    where: {
      status: 'RECORDED',
      expenseDate: {
        gte: range.startUtc,
        lt: range.endExclusiveUtc,
      },
    },
    include: {
      category: true,
    },
  });

  const grouped = new Map();
  let totalExpensesCents = 0n;

  for (const expense of recordedExpenses) {
    const amountCents = toCents(expense.amount);
    totalExpensesCents += amountCents;
    const key = expense.categoryId;
    const existing = grouped.get(key);
    if (existing) {
      existing.totalCents += amountCents;
      existing.count += 1;
    } else {
      grouped.set(key, {
        categoryId: expense.categoryId,
        categoryName: expense.category?.name || 'Uncategorized',
        categoryNameAr: expense.category?.nameAr || expense.category?.name || 'غير مصنف',
        totalCents: amountCents,
        count: 1,
      });
    }
  }

  const categories = Array.from(grouped.values())
    .sort((a, b) => (b.totalCents > a.totalCents ? 1 : b.totalCents < a.totalCents ? -1 : 0))
    .map((entry) => ({
      categoryId: entry.categoryId,
      categoryName: entry.categoryName,
      categoryNameAr: entry.categoryNameAr,
      totalAmount: centsToDecimalString(entry.totalCents),
      amountValue: Number(centsToDecimalString(entry.totalCents)),
      count: entry.count,
      percentage: Number(computePercentage(entry.totalCents, totalExpensesCents)),
    }));

  return {
    period: {
      startDate: range.startDate,
      endDate: range.endDate,
      timezone: range.timezone,
    },
    totalOperatingExpenses: centsToDecimalString(totalExpensesCents),
    categories,
  };
}

export async function getSalesVsExpenses(query = {}) {
  const trends = await getFinancialTrends(query);
  return {
    period: trends.period,
    series: trends.series.map((item) => ({
      period: item.period,
      netSalesRevenue: item.netSalesRevenue,
      operatingExpenses: item.operatingExpenses,
      grossProfit: item.grossProfit,
      netProfit: item.netProfit,
      cogs: item.cogs,
    })),
  };
}

export async function exportFinancialSummaryCsv(query = {}) {
  const [summary, byCategory] = await Promise.all([
    getFinancialSummary(query),
    getExpensesByCategory(query),
  ]);

  const headers = ['Section', 'Metric', 'Value'];
  const rows = [
    ['Period', 'Start Date', summary.period.startDate],
    ['Period', 'End Date', summary.period.endDate],
    ['Period', 'Timezone', summary.period.timezone],
    ['Profit & Loss', 'Gross Sales Revenue', summary.metrics.grossSalesRevenue],
    ['Profit & Loss', 'Item Discounts', summary.metrics.itemDiscounts],
    ['Profit & Loss', 'Invoice Discounts', summary.metrics.invoiceDiscounts],
    ['Profit & Loss', 'Total Sales Discounts', summary.metrics.salesDiscounts],
    ['Profit & Loss', 'Net Sales Revenue', summary.metrics.netSalesRevenue],
    ['Profit & Loss', 'Cost of Goods Sold (COGS)', summary.metrics.cogs],
    ['Profit & Loss', 'Gross Profit', summary.metrics.grossProfit],
    ['Profit & Loss', 'Operating Expenses', summary.metrics.operatingExpenses],
    ['Profit & Loss', 'Net Profit', summary.metrics.netProfit],
    ['Margins', 'Gross Margin (%)', summary.metrics.grossMarginPercent],
    ['Margins', 'Net Margin (%)', summary.metrics.netMarginPercent],
    ['Counts', 'Completed Sales', summary.counts.completedSalesCount],
    ['Counts', 'Cancelled Sales (Excluded)', summary.counts.cancelledSalesCount],
    ['Counts', 'Recorded Expenses', summary.counts.recordedExpensesCount],
    ['Counts', 'Voided Expenses (Excluded)', summary.counts.voidedExpensesCount],
    ...byCategory.categories.map((cat) => [
      'Expenses by Category',
      `${cat.categoryName} (${cat.categoryNameAr})`,
      cat.totalAmount,
    ]),
  ];

  return {
    filename: `financial-report-${summary.period.startDate}-to-${summary.period.endDate}.csv`,
    csv: buildCsv(headers, rows),
  };
}
