import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowDownCircle, ArrowUpCircle, ShieldAlert } from 'lucide-react';
import {
  Badge,
  Button,
  Modal,
  NumberInput,
  Select,
  Textarea,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  createStockAdjustmentApi,
  listInventoryProductsApi,
} from '../../services/inventoryService.js';

const REASON_OPTIONS = [
  'PHYSICAL_COUNT',
  'DAMAGED',
  'LOST',
  'FOUND',
  'DATA_CORRECTION',
  'OTHER',
];

export function StockAdjustmentModal({ open, onClose, initialProduct = null, onCompleted }) {
  const { t } = useLanguage();

  const [products, setProducts] = useState([]);
  const [step, setStep] = useState('form'); // 'form' | 'confirm'
  const [form, setForm] = useState({
    productId: '',
    adjustmentType: 'INCREASE',
    quantity: '1',
    reason: 'PHYSICAL_COUNT',
    notes: '',
  });
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep('form');
    setErrors({});
    setServerError('');
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `adj-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
    setForm({
      productId: initialProduct?.id || '',
      adjustmentType: 'INCREASE',
      quantity: '1',
      reason: 'PHYSICAL_COUNT',
      notes: '',
    });

    listInventoryProductsApi({ isActive: 'true', limit: 100 })
      .then((res) => setProducts(res.items || []))
      .catch(() => {});
  }, [open, initialProduct]);

  const selectedProduct = useMemo(() => {
    if (initialProduct && initialProduct.id === form.productId) {
      return products.find((p) => p.id === form.productId) || initialProduct;
    }
    return products.find((p) => p.id === form.productId) || null;
  }, [products, form.productId, initialProduct]);

  const qtyNum = Number.parseInt(form.quantity, 10);
  const currentQty = selectedProduct?.quantity ?? 0;
  const resultingQty =
    Number.isInteger(qtyNum) && qtyNum > 0
      ? form.adjustmentType === 'INCREASE'
        ? currentQty + qtyNum
        : currentQty - qtyNum
      : currentQty;

  const validate = () => {
    const nextErrors = {};
    if (!form.productId) {
      nextErrors.productId = t('inventory.adjustmentForm.selectProduct');
    }
    if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
      nextErrors.quantity = t('products.validation.quantityInvalid');
    } else if (form.adjustmentType === 'DECREASE' && qtyNum > currentQty) {
      nextErrors.quantity = t('inventory.adjustmentForm.insufficientError');
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleReview = (event) => {
    event.preventDefault();
    setServerError('');
    if (validate()) {
      setStep('confirm');
    }
  };

  const handleConfirmSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setServerError('');

    try {
      const adjustment = await createStockAdjustmentApi({
        productId: form.productId,
        adjustmentType: form.adjustmentType,
        quantity: qtyNum,
        reason: form.reason,
        notes: form.notes.trim() || null,
        idempotencyKey,
      });
      onCompleted?.(adjustment);
      onClose?.();
    } catch (err) {
      setServerError(err.response?.data?.message || t('auth.errors.generic'));
      setStep('form');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        step === 'confirm'
          ? t('inventory.adjustmentForm.confirmStepTitle')
          : t('inventory.adjustmentForm.title')
      }
      size="md"
      closeLabel={t('common.close')}
      footer={
        step === 'form' ? (
          <>
            <Button variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="stock-adjustment-form" variant="primary">
              {t('inventory.adjustmentForm.reviewAction')}
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={() => setStep('form')} disabled={submitting}>
              {t('inventory.adjustmentForm.backToEdit')}
            </Button>
            <Button
              variant={form.adjustmentType === 'DECREASE' ? 'danger' : 'primary'}
              onClick={handleConfirmSubmit}
              loading={submitting}
            >
              {t('inventory.adjustmentForm.confirmAction')}
            </Button>
          </>
        )
      }
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-light px-3.5 py-2.5 text-xs text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      )}

      {step === 'form' ? (
        <form id="stock-adjustment-form" onSubmit={handleReview} noValidate className="space-y-4">
          <Select
            label={t('inventory.adjustmentForm.product')}
            placeholder={t('inventory.adjustmentForm.selectProduct')}
            required
            value={form.productId}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, productId: e.target.value }));
              if (errors.productId) setErrors((prev) => ({ ...prev, productId: '' }));
            }}
            options={products.map((p) => ({
              value: p.id,
              label: `${p.name} (${p.sku}) — ${p.quantity}`,
            }))}
            error={errors.productId}
          />

          {selectedProduct && (
            <div className="rounded-xl border border-border bg-cream/50 px-3.5 py-2.5 text-xs flex items-center justify-between">
              <span className="text-ink-secondary">
                {t('inventory.adjustmentForm.currentBalance')}
              </span>
              <span className="font-bold text-ink tabular-nums">
                {selectedProduct.quantity} {t('products.units.PIECE')}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={t('inventory.adjustmentForm.type')}
              required
              value={form.adjustmentType}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, adjustmentType: e.target.value }));
                if (errors.quantity) setErrors((prev) => ({ ...prev, quantity: '' }));
              }}
              options={[
                { value: 'INCREASE', label: t('inventory.adjustmentTypes.INCREASE') },
                { value: 'DECREASE', label: t('inventory.adjustmentTypes.DECREASE') },
              ]}
            />

            <NumberInput
              label={t('inventory.adjustmentForm.quantity')}
              min={1}
              step={1}
              required
              value={form.quantity}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, quantity: e.target.value }));
                if (errors.quantity) setErrors((prev) => ({ ...prev, quantity: '' }));
              }}
              error={errors.quantity}
            />
          </div>

          <Select
            label={t('inventory.adjustmentForm.reason')}
            required
            value={form.reason}
            onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))}
            options={REASON_OPTIONS.map((key) => ({
              value: key,
              label: t(`inventory.reasons.${key}`),
            }))}
          />

          <Textarea
            label={t('inventory.adjustmentForm.notes')}
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
          />
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-cream/40 p-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <p className="font-bold text-ink">{selectedProduct?.name}</p>
                <p className="text-xs font-mono text-ink-secondary">{selectedProduct?.sku}</p>
              </div>
              <Badge variant={form.adjustmentType === 'INCREASE' ? 'success' : 'danger'}>
                {form.adjustmentType === 'INCREASE' ? (
                  <ArrowUpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ArrowDownCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t(`inventory.adjustmentTypes.${form.adjustmentType}`)}
              </Badge>
            </div>

            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border border-border bg-surface p-2.5">
                <dt className="text-[11px] text-ink-secondary">
                  {t('inventory.adjustmentForm.currentBalance')}
                </dt>
                <dd className="text-lg font-bold tabular-nums text-ink mt-0.5">{currentQty}</dd>
              </div>
              <div className="rounded-lg border border-border bg-surface p-2.5">
                <dt className="text-[11px] text-ink-secondary">
                  {t('inventory.adjustmentForm.quantity')}
                </dt>
                <dd
                  className={`text-lg font-bold tabular-nums mt-0.5 ${
                    form.adjustmentType === 'INCREASE' ? 'text-success' : 'text-danger'
                  }`}
                >
                  {form.adjustmentType === 'INCREASE' ? `+${qtyNum}` : `-${qtyNum}`}
                </dd>
              </div>
              <div className="rounded-lg border border-primary/25 bg-primary-light/60 p-2.5">
                <dt className="text-[11px] text-primary">
                  {t('inventory.adjustmentForm.resultingBalance')}
                </dt>
                <dd className="text-lg font-bold tabular-nums text-primary mt-0.5">
                  {resultingQty}
                </dd>
              </div>
            </dl>

            <div className="text-xs space-y-1 pt-1">
              <p>
                <span className="text-ink-secondary">{t('inventory.adjustmentForm.reason')}: </span>
                <span className="font-semibold text-ink">
                  {t(`inventory.reasons.${form.reason}`)}
                </span>
              </p>
              {form.notes.trim() && (
                <p>
                  <span className="text-ink-secondary">{t('inventory.adjustmentForm.notes')}: </span>
                  <span className="text-ink">{form.notes.trim()}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-light px-3.5 py-2.5 text-xs text-ink">
            <ShieldAlert className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t('inventory.adjustmentForm.immutableNotice')}</span>
          </div>
        </div>
      )}
    </Modal>
  );
}
