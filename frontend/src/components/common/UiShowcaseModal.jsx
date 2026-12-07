import { useState } from 'react';
import { Check, Info, Sparkles } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  DateInput,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  NumberInput,
  Radio,
  SearchInput,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
  TextInput,
  Tooltip,
} from '../ui/index.js';

export function UiShowcaseModal({ open, onClose }) {
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState('buttons');
  const [searchValue, setSearchValue] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const tabs = [
    { id: 'buttons', label: t('uiShowcase.buttonsTab') },
    { id: 'inputs', label: t('uiShowcase.inputsTab') },
    { id: 'states', label: t('uiShowcase.statesTab') },
  ];

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={t('uiShowcase.title')}
        description={t('uiShowcase.subtitle')}
        size="lg"
        closeLabel={t('common.close')}
        footer={
          <Button variant="outline" onClick={onClose}>
            {t('common.close')}
          </Button>
        }
      >
        <div className="space-y-5">
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

          {activeTab === 'buttons' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-secondary">Variants</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary">Primary</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="danger">Danger</Button>
                  <Button variant="primary" loading>
                    Loading
                  </Button>
                  <Button variant="primary" disabled>
                    Disabled
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-secondary">Sizes</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm">Small</Button>
                  <Button size="md">Medium</Button>
                  <Button size="lg">Large</Button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink-secondary">Badges & Statuses</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary">Primary</Badge>
                  <Badge variant="neutral">Neutral</Badge>
                  <StatusBadge status="success">Success</StatusBadge>
                  <StatusBadge status="warning">Warning</StatusBadge>
                  <StatusBadge status="danger">Danger</StatusBadge>
                  <StatusBadge status="info">Info</StatusBadge>
                  <Tooltip content={language === 'ar' ? 'مثال على التلميح' : 'Tooltip preview'}>
                    <span className="inline-flex items-center gap-1 text-xs text-primary underline decoration-dotted cursor-help">
                      <Info className="h-3.5 w-3.5" />
                      Tooltip
                    </span>
                  </Tooltip>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'inputs' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                label={language === 'ar' ? 'اسم المنتج' : 'Product Name'}
                placeholder={language === 'ar' ? 'مثال: كتاب الأدب العربي' : 'e.g. Arabic Literature Book'}
                required
              />
              <NumberInput
                label={language === 'ar' ? 'الكمية' : 'Quantity'}
                placeholder="0"
                defaultValue="12"
              />
              <SearchInput
                label={language === 'ar' ? 'بحث' : 'Search'}
                placeholder={t('common.searchPlaceholder')}
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onClear={() => setSearchValue('')}
              />
              <DateInput label={language === 'ar' ? 'التاريخ' : 'Date'} />
              <Select
                label={language === 'ar' ? 'التصنيف' : 'Category'}
                placeholder={language === 'ar' ? 'اختر التصنيف' : 'Select category'}
                defaultValue=""
                options={[
                  { value: 'books', label: language === 'ar' ? 'كتب' : 'Books' },
                  { value: 'stationery', label: language === 'ar' ? 'أدوات مكتبية' : 'Stationery' },
                ]}
              />
              <TextInput
                label={language === 'ar' ? 'حقل به خطأ' : 'Input with error'}
                error={language === 'ar' ? 'هذا الحقل مطلوب' : 'This field is required'}
              />
              <Textarea
                containerClassName="sm:col-span-2"
                label={language === 'ar' ? 'ملاحظات' : 'Notes'}
                placeholder={language === 'ar' ? 'أضف ملاحظة اختيارية...' : 'Add an optional note...'}
                rows={2}
              />
              <Checkbox
                label={language === 'ar' ? 'تفعيل تنبيه الحد الأدنى' : 'Enable low-stock alert'}
                defaultChecked
              />
              <div className="flex items-center gap-4">
                <Radio name="payment_preview" label={t('common.cash')} defaultChecked />
                <Radio
                  name="payment_preview"
                  label={language === 'ar' ? 'خيار معطل' : 'Disabled option'}
                  disabled
                />
              </div>
            </div>
          )}

          {activeTab === 'states' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary" leftIcon={Sparkles} onClick={() => setConfirmOpen(true)}>
                  {t('uiShowcase.openConfirm')}
                </Button>
                {confirmed && (
                  <Badge variant="success">
                    <Check className="h-3 w-3" />
                    {t('uiShowcase.confirmedNotice')}
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <EmptyState
                  title={t('common.noData')}
                  description={t('common.notImplemented')}
                />
                <div className="rounded-xl border border-border bg-surface flex items-center justify-center">
                  <LoadingState label={t('common.loading')} />
                </div>
                <ErrorState
                  title={language === 'ar' ? 'حالة خطأ تجريبية' : 'Sample Error State'}
                  description={language === 'ar' ? 'معاينة شكل رسائل الخطأ في النظام.' : 'Preview of error recovery UI.'}
                  retryLabel={t('common.retry')}
                  onRetry={() => {}}
                />
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmed(true);
          setConfirmOpen(false);
        }}
        title={t('uiShowcase.confirmTitle')}
        message={t('uiShowcase.confirmMessage')}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </>
  );
}
