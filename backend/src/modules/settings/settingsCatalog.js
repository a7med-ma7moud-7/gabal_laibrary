export const FIXED_SYSTEM_CONSTANTS = {
  currency: {
    code: 'EGP',
    symbolAr: 'ج.م',
    symbolEn: 'EGP',
    nameAr: 'الجنيه المصري',
    nameEn: 'Egyptian Pound',
    editable: false,
  },
  paymentMethod: {
    supported: ['CASH'],
    editable: false,
  },
  inventoryRules: [
    'Negative stock is strictly prohibited',
    'Product quantities are integer-based only',
    'All stock changes must pass through the centralized Inventory Service',
    'Completed stock movements are immutable',
    'Opening stock must be recorded and traceable',
  ],
};

export const SETTING_CATEGORIES = {
  general: {
    category: 'general',
    updatePermission: 'settings.general.update',
  },
  localization: {
    category: 'localization',
    updatePermission: 'settings.localization.update',
  },
  inventory: {
    category: 'inventory',
    updatePermission: 'settings.inventory.update',
  },
  sales: {
    category: 'sales',
    updatePermission: 'settings.sales.update',
  },
  receipt: {
    category: 'receipt',
    updatePermission: 'settings.receipt.update',
  },
};

export const SETTINGS_CATALOG = [
  // General Library Information
  {
    key: 'library.nameAr',
    category: 'general',
    valueType: 'STRING',
    defaultValue: 'مكتبة جبل',
    description: 'Library display name in Arabic',
  },
  {
    key: 'library.nameEn',
    category: 'general',
    valueType: 'STRING',
    defaultValue: 'Gabal Library',
    description: 'Library display name in English',
  },
  {
    key: 'library.phone',
    category: 'general',
    valueType: 'STRING',
    defaultValue: '+20 100 000 0000',
    description: 'Primary library contact phone number',
  },
  {
    key: 'library.email',
    category: 'general',
    valueType: 'STRING',
    defaultValue: 'info@gaballibrary.local',
    description: 'Primary library contact email address',
  },
  {
    key: 'library.addressAr',
    category: 'general',
    valueType: 'STRING',
    defaultValue: 'القاهرة، مصر — الفرع الرئيسي',
    description: 'Physical library branch address in Arabic',
  },
  {
    key: 'library.addressEn',
    category: 'general',
    valueType: 'STRING',
    defaultValue: 'Cairo, Egypt — Main Branch',
    description: 'Physical library branch address in English',
  },

  // Localization & Regional Settings
  {
    key: 'localization.defaultLanguage',
    category: 'localization',
    valueType: 'STRING',
    defaultValue: 'ar',
    description: 'Default system interface language (ar or en)',
  },
  {
    key: 'localization.timezone',
    category: 'localization',
    valueType: 'STRING',
    defaultValue: 'Africa/Cairo',
    description: 'Business IANA timezone used for date boundaries and reporting',
  },
  {
    key: 'localization.dateFormat',
    category: 'localization',
    valueType: 'STRING',
    defaultValue: 'YYYY-MM-DD',
    description: 'Preferred date display format',
  },
  {
    key: 'localization.timeFormat',
    category: 'localization',
    valueType: 'STRING',
    defaultValue: '12h',
    description: 'Preferred time display format (12h or 24h)',
  },
  {
    key: 'localization.firstDayOfWeek',
    category: 'localization',
    valueType: 'STRING',
    defaultValue: 'saturday',
    description: 'First day of the business week',
  },
  {
    key: 'localization.numberFormat',
    category: 'localization',
    valueType: 'STRING',
    defaultValue: 'standard',
    description: 'Number display style',
  },

  // Inventory Settings
  {
    key: 'inventory.defaultMinStockLevel',
    category: 'inventory',
    valueType: 'INTEGER',
    defaultValue: '10',
    description: 'Default minimum stock alert threshold applied to newly created products',
  },

  // Sales & POS Settings
  {
    key: 'sales.allowDiscounts',
    category: 'sales',
    valueType: 'BOOLEAN',
    defaultValue: 'true',
    description: 'Whether authorized cashiers may apply item or invoice discounts',
  },
  {
    key: 'sales.maxDiscountPercent',
    category: 'sales',
    valueType: 'NUMBER',
    defaultValue: '20',
    description: 'Maximum allowed discount percentage on sales (0–100)',
  },

  // Receipt Settings
  {
    key: 'receipt.defaultLanguage',
    category: 'receipt',
    valueType: 'STRING',
    defaultValue: 'ar',
    description: 'Default language used when rendering customer receipts',
  },
  {
    key: 'receipt.showContactInfo',
    category: 'receipt',
    valueType: 'BOOLEAN',
    defaultValue: 'true',
    description: 'Show library phone and email on printed receipts',
  },
  {
    key: 'receipt.showAddress',
    category: 'receipt',
    valueType: 'BOOLEAN',
    defaultValue: 'true',
    description: 'Show library branch address on printed receipts',
  },
  {
    key: 'receipt.footerAr',
    category: 'receipt',
    valueType: 'STRING',
    defaultValue: 'شكرًا لزيارتكم مكتبة جبل! نتمنى لكم قراءة ممتعة.',
    description: 'Printed receipt footer message in Arabic',
  },
  {
    key: 'receipt.footerEn',
    category: 'receipt',
    valueType: 'STRING',
    defaultValue: 'Thank you for visiting Gabal Library! Enjoy your reading.',
    description: 'Printed receipt footer message in English',
  },
];

export const SETTINGS_BY_KEY = Object.fromEntries(SETTINGS_CATALOG.map((s) => [s.key, s]));

export function parseSettingValue(rawValue, valueType) {
  if (valueType === 'INTEGER') return Number.parseInt(rawValue, 10);
  if (valueType === 'NUMBER') return Number(rawValue);
  if (valueType === 'BOOLEAN') return rawValue === 'true' || rawValue === true;
  return String(rawValue ?? '');
}

export function serializeSettingValue(value, valueType) {
  if (valueType === 'BOOLEAN') return value ? 'true' : 'false';
  if (valueType === 'INTEGER') return String(Number.parseInt(value, 10));
  if (valueType === 'NUMBER') return String(Number(value));
  return String(value ?? '');
}
