import { Calendar, Info } from 'lucide-react';
import { Button, Card, CardContent, DateInput } from '../ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

const PRESET_KEYS = ['today', 'yesterday', 'last7Days', 'last30Days', 'thisMonth', 'previousMonth'];

export function DashboardFilters({
  preset,
  startDate,
  endDate,
  setStartDate,
  setEndDate,
  rangeError,
  selectPreset,
  applyCustomRange,
}) {
  const { t } = useLanguage();

  function handleSubmit(e) {
    e.preventDefault();
    applyCustomRange();
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="me-1 inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted">
              <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {t('dashboardLive.periodLabel')}:
            </span>
            {PRESET_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectPreset(key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  preset === key
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-surface-subtle text-text-secondary hover:bg-border/60'
                }`}
              >
                {t(`dashboardLive.presets.${key}`)}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
            <div className="w-36 sm:w-40">
              <DateInput
                aria-label={t('dashboardLive.startDate')}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  selectPreset('custom');
                }}
              />
            </div>
            <div className="w-36 sm:w-40">
              <DateInput
                aria-label={t('dashboardLive.endDate')}
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  selectPreset('custom');
                }}
              />
            </div>
            <Button type="submit" size="sm" variant="secondary">
              {t('dashboardLive.apply')}
            </Button>
          </form>
        </div>

        {rangeError && (
          <p className="text-xs font-medium text-danger">
            {t(`dashboardLive.errors.${rangeError}`)}
          </p>
        )}

        <div className="flex items-start gap-2 rounded-lg bg-primary/5 px-3 py-2 text-xs text-primary">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t('dashboardLive.scopeNote')}</span>
        </div>
      </CardContent>
    </Card>
  );
}
