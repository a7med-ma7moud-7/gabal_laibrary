import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Boxes,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Info,
  Lock,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  NumberInput,
  Select,
  Textarea,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getAllSettingsApi, updateSettingsCategoryApi } from '../../services/settingsService.js';

const SUPPORTED_TIMEZONES = [
  'Africa/Cairo',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Amman',
  'Asia/Kuwait',
  'UTC',
  'Europe/London',
  'America/New_York',
];

const TAB_CONFIG = [
  { id: 'general', icon: Building2, permission: 'settings.general.update', sensitive: false },
  { id: 'localization', icon: Globe, permission: 'settings.localization.update', sensitive: true },
  { id: 'inventory', icon: Boxes, permission: 'settings.inventory.update', sensitive: true },
  { id: 'sales', icon: ShoppingCart, permission: 'settings.sales.update', sensitive: true },
  { id: 'receipt', icon: Printer, permission: 'settings.receipt.update', sensitive: false },
];

export default function SettingsPage() {
  const { t, isRtl } = useLanguage();
  const { hasPermission } = useAuth();

  const [activeTab, setActiveTab] = useState('general');
  const [serverSettings, setServerSettings] = useState(null);
  const [draft, setDraft] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [pendingTab, setPendingTab] = useState(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAllSettingsApi();
      setServerSettings(data.settings);
      setDraft(data.settings[activeTab] || {});
    } catch (err) {
      setError(err?.response?.data?.message || t('common.noData'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, t]);

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentTabMeta = TAB_CONFIG.find((c) => c.id === activeTab) || TAB_CONFIG[0];
  const canEditCurrent = hasPermission(currentTabMeta.permission);

  const isDirty = useMemo(() => {
    if (!serverSettings || !serverSettings[activeTab]) return false;
    const orig = serverSettings[activeTab];
    return Object.keys(orig).some((k) => String(orig[k] ?? '') !== String(draft[k] ?? ''));
  }, [serverSettings, activeTab, draft]);

  function handleSelectTab(nextTab) {
    if (nextTab === activeTab) return;
    if (isDirty) {
      setPendingTab(nextTab);
      return;
    }
    setActiveTab(nextTab);
    setDraft(serverSettings?.[nextTab] || {});
    setFeedback({ type: '', text: '' });
  }

  function confirmDiscardAndSwitch() {
    if (!pendingTab) return;
    setActiveTab(pendingTab);
    setDraft(serverSettings?.[pendingTab] || {});
    setFeedback({ type: '', text: '' });
    setPendingTab(null);
  }

  function handleReset() {
    setDraft(serverSettings?.[activeTab] || {});
    setFeedback({ type: '', text: '' });
  }

  function buildPayload() {
    const payload = { ...draft };
    if (activeTab === 'inventory') {
      payload['inventory.defaultMinStockLevel'] = Number(payload['inventory.defaultMinStockLevel']);
    }
    if (activeTab === 'sales') {
      payload['sales.maxDiscountPercent'] = Number(payload['sales.maxDiscountPercent']);
      payload['sales.allowDiscounts'] = Boolean(payload['sales.allowDiscounts']);
    }
    if (activeTab === 'receipt') {
      payload['receipt.showContactInfo'] = Boolean(payload['receipt.showContactInfo']);
      payload['receipt.showAddress'] = Boolean(payload['receipt.showAddress']);
    }
    return payload;
  }

  function handleSaveClick(e) {
    e.preventDefault();
    if (!canEditCurrent || !isDirty) return;
    if (currentTabMeta.sensitive) {
      setConfirmSaveOpen(true);
    } else {
      executeSave();
    }
  }

  async function executeSave() {
    setConfirmSaveOpen(false);
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const payload = buildPayload();
      const updated = await updateSettingsCategoryApi(activeTab, payload);
      setServerSettings((prev) => ({ ...prev, [activeTab]: updated.values }));
      setDraft(updated.values);
      setFeedback({ type: 'success', text: t('settingsPage.savedSuccess') });
    } catch (err) {
      const msg = err?.response?.data?.message || 'Validation failed';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  }

  const generalInfo = serverSettings?.general || {};
  const receiptIsAr = (draft['receipt.defaultLanguage'] || 'ar') === 'ar';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('settingsPage.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('settingsPage.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('audit_logs.view') && (
            <Link to="/admin/audit-logs">
              <Button variant="secondary" size="sm" icon={FileText}>
                {t('nav.items.auditLogs')}
              </Button>
            </Link>
          )}
          {hasPermission('user_activity.view') && (
            <Link to="/admin/user-activity">
              <Button variant="secondary" size="sm" icon={Activity}>
                {t('nav.items.userActivity')}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Fixed Currency Notice (Non-editable EGP) */}
      <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-primary">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <span className="font-bold">{t('settingsPage.fixedCurrencyTitle')}: </span>
          <span>{t('settingsPage.fixedCurrencyValue')}</span>
        </div>
      </div>

      {loading ? (
        <div className="p-10">
          <LoadingState />
        </div>
      ) : error ? (
        <div className="p-10">
          <ErrorState message={error} onRetry={loadSettings} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Section Navigation */}
          <aside className="lg:col-span-3">
            <Card>
              <CardContent className="flex flex-row gap-1 overflow-x-auto p-2 lg:flex-col">
                {TAB_CONFIG.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectTab(tab.id)}
                      className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-white shadow-xs'
                          : 'text-text-secondary hover:bg-surface-subtle hover:text-text-primary'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t(`settingsPage.tabs.${tab.id}`)}</span>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          </aside>

          {/* Active Section Form */}
          <div className="space-y-6 lg:col-span-9">
            {feedback.text && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
                  feedback.type === 'error'
                    ? 'border-danger/30 bg-danger/10 text-danger'
                    : 'border-success/30 bg-success/10 text-success'
                }`}
              >
                {feedback.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            {!canEditCurrent && (
              <div className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs text-warning">
                <Lock className="h-4 w-4 shrink-0" />
                <span>{t('settingsPage.readOnlyNote')}</span>
              </div>
            )}

            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>{t(`settingsPage.${activeTab}.title`)}</CardTitle>
                  <CardDescription>{t(`settingsPage.${activeTab}.subtitle`)}</CardDescription>
                </div>
                {isDirty && <Badge variant="warning">{t('settingsPage.unsavedBadge')}</Badge>}
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSaveClick} className="space-y-5">
                  {/* GENERAL */}
                  {activeTab === 'general' && (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label={t('settingsPage.general.nameAr')}
                          value={draft['library.nameAr'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'library.nameAr': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          required
                        />
                        <Input
                          label={t('settingsPage.general.nameEn')}
                          value={draft['library.nameEn'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'library.nameEn': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          required
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Input
                          label={t('settingsPage.general.phone')}
                          value={draft['library.phone'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'library.phone': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                        />
                        <Input
                          label={t('settingsPage.general.email')}
                          type="email"
                          value={draft['library.email'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'library.email': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Textarea
                          label={t('settingsPage.general.addressAr')}
                          value={draft['library.addressAr'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'library.addressAr': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          rows={2}
                        />
                        <Textarea
                          label={t('settingsPage.general.addressEn')}
                          value={draft['library.addressEn'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'library.addressEn': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          rows={2}
                        />
                      </div>
                    </>
                  )}

                  {/* LOCALIZATION */}
                  {activeTab === 'localization' && (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Select
                          label={t('settingsPage.localization.defaultLanguage')}
                          value={draft['localization.defaultLanguage'] ?? 'ar'}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              'localization.defaultLanguage': e.target.value,
                            }))
                          }
                          disabled={!canEditCurrent}
                          options={[
                            { value: 'ar', label: t('settingsPage.localization.langAr') },
                            { value: 'en', label: t('settingsPage.localization.langEn') },
                          ]}
                        />
                        <Select
                          label={t('settingsPage.localization.timezone')}
                          value={draft['localization.timezone'] ?? 'Africa/Cairo'}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'localization.timezone': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          options={SUPPORTED_TIMEZONES.map((tz) => ({ value: tz, label: tz }))}
                        />
                        <Select
                          label={t('settingsPage.localization.dateFormat')}
                          value={draft['localization.dateFormat'] ?? 'YYYY-MM-DD'}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'localization.dateFormat': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          options={[
                            { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
                            { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
                            { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
                          ]}
                        />
                        <Select
                          label={t('settingsPage.localization.timeFormat')}
                          value={draft['localization.timeFormat'] ?? '12h'}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'localization.timeFormat': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          options={[
                            { value: '12h', label: '12h' },
                            { value: '24h', label: '24h' },
                          ]}
                        />
                        <Select
                          label={t('settingsPage.localization.firstDayOfWeek')}
                          value={draft['localization.firstDayOfWeek'] ?? 'saturday'}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              'localization.firstDayOfWeek': e.target.value,
                            }))
                          }
                          disabled={!canEditCurrent}
                          options={[
                            { value: 'saturday', label: isRtl ? 'السبت' : 'Saturday' },
                            { value: 'sunday', label: isRtl ? 'الأحد' : 'Sunday' },
                            { value: 'monday', label: isRtl ? 'الإثنين' : 'Monday' },
                          ]}
                        />
                        <Select
                          label={t('settingsPage.localization.numberFormat')}
                          value={draft['localization.numberFormat'] ?? 'standard'}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'localization.numberFormat': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          options={[
                            { value: 'standard', label: isRtl ? 'قياسي' : 'Standard' },
                            { value: 'western', label: isRtl ? 'أرقام غربية (0-9)' : 'Western (0-9)' },
                          ]}
                        />
                      </div>
                      <div className="flex items-start gap-2 rounded-xl bg-surface-subtle p-3 text-xs text-text-secondary">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span>{t('settingsPage.localization.note')}</span>
                      </div>
                    </>
                  )}

                  {/* INVENTORY */}
                  {activeTab === 'inventory' && (
                    <>
                      <div className="max-w-sm">
                        <NumberInput
                          label={t('settingsPage.inventory.defaultMinStock')}
                          min={0}
                          step={1}
                          value={draft['inventory.defaultMinStockLevel'] ?? 10}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              'inventory.defaultMinStockLevel': e.target.value,
                            }))
                          }
                          disabled={!canEditCurrent}
                          required
                        />
                        <p className="mt-1.5 text-xs text-text-muted">
                          {t('settingsPage.inventory.defaultMinStockHint')}
                        </p>
                      </div>

                      <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
                        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                          <ShieldCheck className="h-4 w-4 text-primary" />
                          <span>{t('settingsPage.inventory.rulesTitle')}</span>
                        </div>
                        <ul className="mt-2.5 list-disc space-y-1.5 ps-5 text-xs text-text-secondary">
                          {(t('settingsPage.inventory.rules') || []).map((rule, idx) => (
                            <li key={idx}>{rule}</li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}

                  {/* SALES & POS */}
                  {activeTab === 'sales' && (
                    <>
                      <Checkbox
                        label={t('settingsPage.sales.allowDiscounts')}
                        checked={Boolean(draft['sales.allowDiscounts'])}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, 'sales.allowDiscounts': e.target.checked }))
                        }
                        disabled={!canEditCurrent}
                      />
                      <div className="max-w-xs">
                        <NumberInput
                          label={t('settingsPage.sales.maxDiscountPercent')}
                          min={0}
                          max={100}
                          step={1}
                          value={draft['sales.maxDiscountPercent'] ?? 20}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              'sales.maxDiscountPercent': e.target.value,
                            }))
                          }
                          disabled={!canEditCurrent}
                          required
                        />
                      </div>

                      <div className="rounded-xl border border-border bg-surface-subtle/60 p-4">
                        <div className="text-xs font-bold text-text-primary">
                          {t('settingsPage.sales.paymentTitle')}
                        </div>
                        <p className="mt-1 text-xs text-text-secondary">
                          {t('settingsPage.sales.paymentValue')}
                        </p>
                      </div>
                    </>
                  )}

                  {/* RECEIPT + LIVE PREVIEW */}
                  {activeTab === 'receipt' && (
                    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                      <div className="space-y-4 xl:col-span-7">
                        <Select
                          label={t('settingsPage.receipt.defaultLanguage')}
                          value={draft['receipt.defaultLanguage'] ?? 'ar'}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'receipt.defaultLanguage': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          options={[
                            { value: 'ar', label: t('settingsPage.localization.langAr') },
                            { value: 'en', label: t('settingsPage.localization.langEn') },
                          ]}
                        />
                        <Checkbox
                          label={t('settingsPage.receipt.showContactInfo')}
                          checked={Boolean(draft['receipt.showContactInfo'])}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              'receipt.showContactInfo': e.target.checked,
                            }))
                          }
                          disabled={!canEditCurrent}
                        />
                        <Checkbox
                          label={t('settingsPage.receipt.showAddress')}
                          checked={Boolean(draft['receipt.showAddress'])}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'receipt.showAddress': e.target.checked }))
                          }
                          disabled={!canEditCurrent}
                        />
                        <Textarea
                          label={t('settingsPage.receipt.footerAr')}
                          value={draft['receipt.footerAr'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'receipt.footerAr': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          rows={2}
                        />
                        <Textarea
                          label={t('settingsPage.receipt.footerEn')}
                          value={draft['receipt.footerEn'] ?? ''}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, 'receipt.footerEn': e.target.value }))
                          }
                          disabled={!canEditCurrent}
                          rows={2}
                        />
                      </div>

                      {/* Live Receipt Preview */}
                      <div className="xl:col-span-5">
                        <div className="rounded-2xl border-2 border-dashed border-primary/30 bg-white p-5 shadow-xs">
                          <div className="mb-3 flex justify-center">
                            <Badge variant="info">{t('settingsPage.receipt.previewBadge')}</Badge>
                          </div>
                          <div
                            dir={receiptIsAr ? 'rtl' : 'ltr'}
                            className="space-y-3 text-xs text-ink"
                          >
                            <div className="border-b border-dashed border-border pb-3 text-center">
                              <div className="text-base font-bold text-primary">
                                {receiptIsAr
                                  ? generalInfo['library.nameAr'] || 'مكتبة جبل'
                                  : generalInfo['library.nameEn'] || 'Gabal Library'}
                              </div>
                              {draft['receipt.showAddress'] && (
                                <div className="mt-1 text-[11px] text-text-secondary">
                                  {receiptIsAr
                                    ? generalInfo['library.addressAr']
                                    : generalInfo['library.addressEn']}
                                </div>
                              )}
                              {draft['receipt.showContactInfo'] && (
                                <div className="mt-0.5 text-[11px] text-text-muted">
                                  {generalInfo['library.phone']} • {generalInfo['library.email']}
                                </div>
                              )}
                            </div>

                            <div className="flex justify-between text-[11px] text-text-muted">
                              <span>{t('settingsPage.receipt.previewSaleNo')}</span>
                              <span>{new Date().toISOString().slice(0, 10)}</span>
                            </div>

                            <div className="space-y-1.5 border-y border-dashed border-border py-2.5">
                              <div className="flex justify-between">
                                <span>{t('settingsPage.receipt.previewItem1')}</span>
                                <span className="font-medium">
                                  {receiptIsAr ? '260.00 ج.م' : '260.00 EGP'}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>{t('settingsPage.receipt.previewItem2')}</span>
                                <span className="font-medium">
                                  {receiptIsAr ? '20.00 ج.م' : '20.00 EGP'}
                                </span>
                              </div>
                            </div>

                            <div className="flex justify-between text-sm font-bold text-primary">
                              <span>{t('settingsPage.receipt.previewTotal')}</span>
                              <span>{receiptIsAr ? '280.00 ج.م' : '280.00 EGP'}</span>
                            </div>

                            <div className="border-t border-dashed border-border pt-3 text-center text-[11px] text-text-secondary">
                              {receiptIsAr
                                ? draft['receipt.footerAr'] || '—'
                                : draft['receipt.footerEn'] || '—'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {canEditCurrent && (
                    <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                      <Button
                        type="button"
                        variant="secondary"
                        icon={RotateCcw}
                        disabled={!isDirty || saving}
                        onClick={handleReset}
                      >
                        {t('settingsPage.cancel')}
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        icon={Save}
                        disabled={!isDirty}
                        loading={saving}
                      >
                        {t('settingsPage.save')}
                      </Button>
                    </div>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Sensitive Change Confirmation Modal */}
      <Modal
        open={confirmSaveOpen}
        onClose={() => setConfirmSaveOpen(false)}
        title={t('settingsPage.confirmSensitiveTitle')}
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">{t('settingsPage.confirmSensitiveBody')}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmSaveOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={executeSave} loading={saving}>
              {t('common.confirm')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Unsaved Changes Guard Modal */}
      <Modal
        open={Boolean(pendingTab)}
        onClose={() => setPendingTab(null)}
        title={t('settingsPage.unsavedBadge')}
      >
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">{t('settingsPage.unsavedWarning')}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPendingTab(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={confirmDiscardAndSwitch}>
              {t('common.confirm')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
