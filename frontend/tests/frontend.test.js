import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ar from '../src/locales/ar.js';
import en from '../src/locales/en.js';
import { formatCurrency, formatLongDate, formatNumber } from '../src/utils/formatters.js';

function collectKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

describe('Phase 11 — Frontend Localization, Currency & Utility QA', () => {
  it('enforces fixed EGP currency symbol in Arabic and English locales', () => {
    assert.equal(ar.common.currency, 'ج.م');
    assert.equal(en.common.currency, 'EGP');

    const arFormatted = formatCurrency(225, 'ar', ar.common.currency);
    const enFormatted = formatCurrency(225, 'en', en.common.currency);
    assert.ok(arFormatted.includes('ج.م'));
    assert.ok(enFormatted.includes('EGP'));
  });

  it('maintains 100% key parity between Arabic (ar.js) and English (en.js) dictionaries', () => {
    const arKeys = new Set(collectKeys(ar));
    const enKeys = new Set(collectKeys(en));

    const missingInAr = [...enKeys].filter((k) => !arKeys.has(k));
    const missingInEn = [...arKeys].filter((k) => !enKeys.has(k));

    assert.deepEqual(missingInAr, [], `Missing keys in ar.js: ${missingInAr.join(', ')}`);
    assert.deepEqual(missingInEn, [], `Missing keys in en.js: ${missingInEn.join(', ')}`);
  });

  it('includes all required Arabic accounting terminology in Phase 08/09/10 locales', () => {
    assert.equal(ar.financialReports.kpis.grossSalesRevenue, 'إجمالي إيرادات المبيعات');
    assert.equal(ar.financialReports.kpis.salesDiscounts, 'خصومات المبيعات');
    assert.equal(ar.financialReports.kpis.netSalesRevenue, 'صافي إيرادات المبيعات');
    assert.equal(ar.financialReports.kpis.cogs, 'تكلفة البضاعة المباعة');
    assert.equal(ar.financialReports.kpis.grossProfit, 'مجمل الربح');
    assert.equal(ar.financialReports.kpis.operatingExpenses, 'المصروفات التشغيلية');
    assert.equal(ar.financialReports.kpis.netProfit, 'صافي الربح');
    assert.equal(ar.expenses.status.RECORDED, 'مسجل');
    assert.equal(ar.expenses.status.VOIDED, 'ملغي محاسبيًا');
  });

  it('formats numbers and long dates reliably for both ar and en', () => {
    assert.ok(formatNumber(1250, 'en').includes('1,250'));
    assert.ok(formatNumber(1250, 'ar').length > 0);
    assert.ok(formatLongDate(new Date('2026-06-15T12:00:00Z'), 'en').includes('2026'));
    assert.ok(formatLongDate(new Date('2026-06-15T12:00:00Z'), 'ar').length > 0);
  });
});
