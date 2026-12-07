export function formatNumber(value, language = 'ar') {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.NumberFormat(locale).format(value);
}

export function formatCurrency(value, language = 'ar', currencyLabel) {
  const formatted = formatNumber(value, language);
  const symbol = currencyLabel || (language === 'ar' ? 'ج.م' : 'EGP');
  return language === 'ar' ? `${formatted} ${symbol}` : `${symbol} ${formatted}`;
}

export function formatLongDate(date = new Date(), language = 'ar') {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}
