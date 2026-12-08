import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Info } from 'lucide-react';
import {
  Button,
  Checkbox,
  Input,
  Modal,
  NumberInput,
  Select,
  Textarea,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { createProductApi, updateProductApi } from '../../services/productsService.js';

const PRICE_REGEX = /^\d{1,10}(\.\d{1,2})?$/;

export function ProductFormModal({
  open,
  onClose,
  product = null,
  activeCategoryTree = [],
  onSaved,
}) {
  const { t } = useLanguage();
  const { hasPermission } = useAuth();
  const isEdit = Boolean(product);
  const canSetOpeningStock = hasPermission('inventory.opening_stock');

  const [form, setForm] = useState({
    name: '',
    sku: '',
    barcode: '',
    description: '',
    mainCategoryId: '',
    categoryId: '',
    purchasePrice: '',
    sellingPrice: '',
    quantity: '0',
    minStockLevel: '10',
    unit: 'PIECE',
    isActive: true,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setServerError('');

    if (product) {
      setForm({
        name: product.name || '',
        sku: product.sku || '',
        barcode: product.barcode || '',
        description: product.description || '',
        mainCategoryId: product.mainCategory?.id || '',
        categoryId: product.categoryId || '',
        purchasePrice: product.purchasePrice || '0.00',
        sellingPrice: product.sellingPrice || '0.00',
        quantity: String(product.quantity ?? 0),
        minStockLevel: String(product.minStockLevel ?? 10),
        unit: product.unit || 'PIECE',
        isActive: Boolean(product.isActive),
      });
    } else {
      setForm({
        name: '',
        sku: '',
        barcode: '',
        description: '',
        mainCategoryId: '',
        categoryId: '',
        purchasePrice: '',
        sellingPrice: '',
        quantity: '0',
        minStockLevel: '10',
        unit: 'PIECE',
        isActive: true,
      });
    }
  }, [open, product]);

  const selectedMain = useMemo(
    () => activeCategoryTree.find((c) => c.id === form.mainCategoryId) || null,
    [activeCategoryTree, form.mainCategoryId]
  );

  const subCategoryOptions = useMemo(() => {
    const subs = selectedMain?.subcategories || [];
    const options = subs.map((s) => ({ value: s.id, label: s.name }));

    // If editing a product whose existing subcategory is now inactive, show it as current option
    if (
      isEdit &&
      product?.subCategory &&
      product.mainCategory?.id === form.mainCategoryId &&
      !options.some((o) => o.value === product.subCategory.id)
    ) {
      options.unshift({
        value: product.subCategory.id,
        label: `${product.subCategory.name} (${t('users.inactive')})`,
      });
    }
    return options;
  }, [selectedMain, isEdit, product, form.mainCategoryId, t]);

  const mainCategoryOptions = useMemo(() => {
    const options = activeCategoryTree.map((c) => ({ value: c.id, label: c.name }));
    if (
      isEdit &&
      product?.mainCategory &&
      !options.some((o) => o.value === product.mainCategory.id)
    ) {
      options.unshift({
        value: product.mainCategory.id,
        label: `${product.mainCategory.name} (${t('users.inactive')})`,
      });
    }
    return options;
  }, [activeCategoryTree, isEdit, product, t]);

  const handleMainCategoryChange = (nextMainId) => {
    setForm((prev) => ({
      ...prev,
      mainCategoryId: nextMainId,
      categoryId: '',
    }));
    setErrors((prev) => ({ ...prev, mainCategoryId: '', categoryId: '' }));
  };

  const validate = () => {
    const nextErrors = {};
    if (form.name.trim().length < 2) {
      nextErrors.name = t('products.validation.nameRequired');
    }
    if (form.sku.trim() && !/^[A-Za-z0-9._-]{2,64}$/.test(form.sku.trim())) {
      nextErrors.sku = t('products.validation.skuRequired');
    }
    if (!form.mainCategoryId) {
      nextErrors.mainCategoryId = t('products.validation.mainCategoryRequired');
    }
    if (!form.categoryId) {
      nextErrors.categoryId = t('products.validation.subCategoryRequired');
    }
    if (!PRICE_REGEX.test(String(form.purchasePrice).trim())) {
      nextErrors.purchasePrice = t('products.validation.priceInvalid');
    }
    if (!PRICE_REGEX.test(String(form.sellingPrice).trim())) {
      nextErrors.sellingPrice = t('products.validation.priceInvalid');
    }

    const minStockNum = Number(form.minStockLevel);
    if (!Number.isInteger(minStockNum) || minStockNum < 0) {
      nextErrors.minStockLevel = t('products.validation.minStockInvalid');
    }

    if (!isEdit) {
      const qtyNum = Number(form.quantity);
      if (!Number.isInteger(qtyNum) || qtyNum < 0) {
        nextErrors.quantity = t('products.validation.quantityInvalid');
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      const basePayload = {
        name: form.name.trim(),
        sku: form.sku.trim() || null,
        barcode: form.barcode.trim() || null,
        description: form.description.trim() || null,
        mainCategoryId: form.mainCategoryId,
        categoryId: form.categoryId,
        purchasePrice: String(form.purchasePrice).trim(),
        sellingPrice: String(form.sellingPrice).trim(),
        minStockLevel: Number.parseInt(form.minStockLevel, 10),
        unit: form.unit,
        isActive: form.isActive,
      };

      const savedProduct = isEdit
        ? await updateProductApi(product.id, basePayload)
        : await createProductApi({
            ...basePayload,
            quantity: canSetOpeningStock ? Number.parseInt(form.quantity || '0', 10) : 0,
          });

      onSaved?.(isEdit ? 'updated' : 'created', savedProduct);
      onClose?.();
    } catch (error) {
      const details = error.response?.data?.error?.details;
      if (details && typeof details === 'object') {
        const mapped = {};
        for (const [key, messages] of Object.entries(details)) {
          if (Array.isArray(messages) && messages[0]) mapped[key] = messages[0];
        }
        setErrors(mapped);
      }
      setServerError(error.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  const setField = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? t('products.editProduct') : t('products.addProduct')}
      size="lg"
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="product-form" variant="primary" loading={submitting}>
            {isEdit ? t('products.form.save') : t('products.form.create')}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-light px-3.5 py-2.5 text-xs text-danger"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={t('products.form.name')}
            required
            value={form.name}
            onChange={setField('name')}
            error={errors.name}
            disabled={submitting}
          />
          <Input
            label={t('products.form.sku')}
            placeholder="e.g. BK-001"
            value={form.sku}
            onChange={setField('sku')}
            error={errors.sku}
            disabled={submitting}
          />
          <Input
            label={t('products.form.barcode')}
            placeholder="e.g. 9780134494166"
            value={form.barcode}
            onChange={setField('barcode')}
            error={errors.barcode}
            disabled={submitting}
          />
          <Select
            label={t('products.form.unit')}
            options={[{ value: 'PIECE', label: t('products.units.PIECE') }]}
            value={form.unit}
            onChange={setField('unit')}
            disabled={submitting}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Select
            label={t('products.form.mainCategory')}
            placeholder={t('products.form.selectMainCategory')}
            required
            options={mainCategoryOptions}
            value={form.mainCategoryId}
            onChange={(e) => handleMainCategoryChange(e.target.value)}
            error={errors.mainCategoryId}
            disabled={submitting}
          />
          <Select
            label={t('products.form.subCategory')}
            placeholder={t('products.form.selectSubCategory')}
            required
            options={subCategoryOptions}
            value={form.categoryId}
            onChange={setField('categoryId')}
            error={errors.categoryId}
            disabled={submitting || !form.mainCategoryId}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={`${t('products.form.purchasePrice')} (${t('common.currency')})`}
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            required
            value={form.purchasePrice}
            onChange={setField('purchasePrice')}
            error={errors.purchasePrice}
            disabled={submitting}
            className="tabular-nums"
          />
          <Input
            label={`${t('products.form.sellingPrice')} (${t('common.currency')})`}
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            required
            value={form.sellingPrice}
            onChange={setField('sellingPrice')}
            error={errors.sellingPrice}
            disabled={submitting}
            className="tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {!isEdit ? (
            <NumberInput
              label={t('products.form.openingQuantity')}
              min={0}
              step={1}
              value={form.quantity}
              onChange={setField('quantity')}
              error={errors.quantity}
              helperText={t('products.form.openingQuantityHint')}
              disabled={submitting || !canSetOpeningStock}
            />
          ) : (
            <div className="rounded-xl border border-border bg-cream/50 px-3.5 py-2.5 text-xs text-ink-secondary flex items-start gap-2">
              <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-ink">
                  {t('products.columns.quantity')}: {product.quantity} {t('products.units.PIECE')}
                </p>
                <p className="mt-0.5">{t('products.form.editQuantityNote')}</p>
              </div>
            </div>
          )}

          <NumberInput
            label={t('products.form.minStockLevel')}
            min={0}
            step={1}
            required
            value={form.minStockLevel}
            onChange={setField('minStockLevel')}
            error={errors.minStockLevel}
            disabled={submitting}
          />
        </div>

        <Textarea
          label={t('products.form.description')}
          rows={2}
          value={form.description}
          onChange={setField('description')}
          disabled={submitting}
        />

        <Checkbox
          label={t('products.form.isActive')}
          checked={form.isActive}
          onChange={setField('isActive')}
          disabled={submitting}
        />
      </form>
    </Modal>
  );
}
