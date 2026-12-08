import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowRight, Plus, Save, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DateInput,
  Input,
  LoadingState,
  NumberInput,
  SearchInput,
  Select,
  Textarea,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getCategoryTreeApi } from '../../services/categoriesService.js';
import { listProductsApi } from '../../services/productsService.js';
import {
  createPurchaseApi,
  getPurchaseApi,
  updatePurchaseApi,
} from '../../services/purchasesService.js';
import { listSuppliersApi } from '../../services/suppliersService.js';
import { formatCurrency } from '../../utils/formatters.js';
import { ProductFormModal } from '../products/ProductFormModal.jsx';
import { SupplierFormModal } from '../suppliers/SupplierFormModal.jsx';

export default function PurchaseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [suppliers, setSuppliers] = useState([]);
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState([]);
  const [searchingProducts, setSearchingProducts] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [discountAmount, setDiscountAmount] = useState('0.00');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([]);

  const [loadingInit, setLoadingInit] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [quickProductOpen, setQuickProductOpen] = useState(false);
  const [activeCategoryTree, setActiveCategoryTree] = useState([]);

  useEffect(() => {
    listSuppliersApi({ isActive: 'true', limit: 100 })
      .then((res) => setSuppliers(res.items || []))
      .catch(() => {});
    getCategoryTreeApi({ activeOnly: true })
      .then((tree) => setActiveCategoryTree(tree || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    setLoadingInit(true);
    getPurchaseApi(id)
      .then((p) => {
        if (!active) return;
        if (p.status !== 'DRAFT') {
          navigate(`/purchases/${p.id}`, { replace: true });
          return;
        }
        setSupplierId(p.supplierId);
        setSupplierInvoiceNumber(p.supplierInvoiceNumber || '');
        setPurchaseDate(new Date(p.purchaseDate).toISOString().slice(0, 10));
        setDiscountAmount(p.discountAmount || '0.00');
        setNotes(p.notes || '');
        setItems(
          (p.items || []).map((item) => ({
            productId: item.productId,
            name: item.productNameSnapshot,
            sku: item.skuSnapshot || '',
            currentStock: null,
            quantity: String(item.quantity),
            unitCost: item.unitCost,
            lineDiscount: item.lineDiscount || '0.00',
          }))
        );
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || t('auth.errors.generic'));
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, [isEdit, id, navigate, t]);

  useEffect(() => {
    const trimmed = productQuery.trim();
    const timer = setTimeout(() => {
      setSearchingProducts(true);
      listProductsApi({ isActive: 'true', search: trimmed, limit: 8 })
        .then((res) => setProductResults(res.items || []))
        .catch(() => {})
        .finally(() => setSearchingProducts(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [productQuery]);

  const handleAddProduct = (prod) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.productId === prod.id);
      if (existingIndex >= 0) {
        const next = [...prev];
        const currentQty = Number.parseInt(next[existingIndex].quantity || '0', 10) || 0;
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: String(currentQty + 1),
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: prod.id,
          name: prod.name,
          sku: prod.sku,
          currentStock: prod.quantity,
          quantity: '1',
          unitCost: prod.purchasePrice || '0.00',
          lineDiscount: '0.00',
        },
      ];
    });
    setProductQuery('');
  };

  const updateItemField = (productId, field, value) => {
    setItems((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, [field]: value } : item))
    );
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  };

  // Display-only live calculation (backend recalculates authoritatively in exact BigInt cents)
  const totals = useMemo(() => {
    let subtotal = 0;
    const computedLines = items.map((item) => {
      const qty = Number.parseInt(item.quantity, 10) || 0;
      const cost = Number.parseFloat(item.unitCost) || 0;
      const disc = Number.parseFloat(item.lineDiscount) || 0;
      const lineTotal = Math.max(0, qty * cost - disc);
      subtotal += lineTotal;
      return { ...item, lineTotal };
    });
    const invDisc = Number.parseFloat(discountAmount) || 0;
    const finalTotal = Math.max(0, subtotal - invDisc);
    return { computedLines, subtotal, invDisc, finalTotal };
  }, [items, discountAmount]);

  const submitForm = async (redirectToDetails = false) => {
    setError('');
    if (!supplierId) {
      setError(t('purchases.validation.supplierRequired'));
      return;
    }
    if (!purchaseDate) {
      setError(t('purchases.validation.dateRequired'));
      return;
    }
    if (items.length === 0) {
      setError(t('purchases.validation.itemsRequired'));
      return;
    }

    const formattedItems = [];
    for (const item of items) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1) {
        setError(t('purchases.validation.invalidLine'));
        return;
      }
      formattedItems.push({
        productId: item.productId,
        quantity: qty,
        unitCost: String(item.unitCost || '0').trim(),
        lineDiscount: String(item.lineDiscount || '0').trim(),
      });
    }

    setSubmitting(true);
    try {
      const payload = {
        supplierId,
        supplierInvoiceNumber: supplierInvoiceNumber.trim() || null,
        purchaseDate,
        discountAmount: String(discountAmount || '0').trim(),
        notes: notes.trim() || null,
        items: formattedItems,
      };

      const saved = isEdit
        ? await updatePurchaseApi(id, payload)
        : await createPurchaseApi(payload);

      if (redirectToDetails) {
        navigate(`/purchases/${saved.id}`, { replace: true });
      } else {
        navigate('/purchases', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return <LoadingState label={t('common.loading')} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            leftIcon={ArrowRight}
            className="[&_svg]:ltr:rotate-180"
            onClick={() => navigate('/purchases')}
          >
            {t('purchases.title')}
          </Button>
          <h2 className="text-xl font-bold text-ink">
            {isEdit ? t('purchases.editPurchase') : t('purchases.newPurchase')}
          </h2>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-light px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Section A: Invoice Information */}
      <Card>
        <CardHeader>
          <CardTitle>{t('purchases.form.sectionInfo')}</CardTitle>
          <PermissionGuard permission="suppliers.create">
            <Button
              size="sm"
              variant="outline"
              leftIcon={Plus}
              onClick={() => setQuickSupplierOpen(true)}
            >
              {t('purchases.form.quickAddSupplier')}
            </Button>
          </PermissionGuard>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label={t('purchases.form.supplier')}
              placeholder={t('purchases.form.selectSupplier')}
              required
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={suppliers.map((s) => ({
                value: s.id,
                label: s.supplierCode ? `${s.name} (${s.supplierCode})` : s.name,
              }))}
            />
            <Input
              label={t('purchases.form.supplierInvoiceNumber')}
              value={supplierInvoiceNumber}
              onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
            />
            <DateInput
              label={t('purchases.form.purchaseDate')}
              required
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </div>

          <Textarea
            label={t('purchases.form.notes')}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </CardContent>
      </Card>

      {/* Section B: Product Selection */}
      <Card>
        <CardHeader>
          <CardTitle>{t('purchases.form.sectionItems')}</CardTitle>
          <PermissionGuard permission="products.create">
            <Button
              size="sm"
              variant="outline"
              leftIcon={Plus}
              onClick={() => setQuickProductOpen(true)}
            >
              {t('products.addProduct')}
            </Button>
          </PermissionGuard>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <SearchInput
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              onClear={() => setProductQuery('')}
              placeholder={t('purchases.form.searchProducts')}
            />

            {productResults.length > 0 && (
              <div className="mt-2 rounded-xl border border-border bg-cream/40 p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {productResults.map((prod) => (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => handleAddProduct(prod)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-start text-xs hover:border-primary hover:bg-primary-light/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-ink truncate">{prod.name}</p>
                      <p className="text-[11px] font-mono text-ink-secondary">
                        {prod.sku ? `${prod.sku} • ` : ''}
                        {t('purchases.form.currentStock')}: {prod.quantity}
                      </p>
                    </div>
                    <Plus className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
            {searchingProducts && productResults.length === 0 && (
              <p className="text-xs text-ink-secondary mt-2">{t('common.loading')}</p>
            )}
          </div>

          {totals.computedLines.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-cream/30 px-4 py-8 text-center text-xs text-ink-secondary">
              {t('purchases.form.emptyItems')}
            </div>
          ) : (
            <div className="w-full overflow-x-auto rounded-lg border border-border">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-cream/60 text-xs text-ink-secondary">
                    <th className="px-3 py-2.5 text-start">{t('products.columns.name')}</th>
                    <th className="px-3 py-2.5 text-center">{t('purchases.form.currentStock')}</th>
                    <th className="px-3 py-2.5 text-start w-28">{t('purchases.form.quantity')}</th>
                    <th className="px-3 py-2.5 text-start w-32">{t('purchases.form.unitCost')}</th>
                    <th className="px-3 py-2.5 text-start w-32">
                      {t('purchases.form.lineDiscount')}
                    </th>
                    <th className="px-3 py-2.5 text-end">{t('purchases.form.lineTotal')}</th>
                    <th className="px-3 py-2.5 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface">
                  {totals.computedLines.map((line) => (
                    <tr key={line.productId}>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-ink">{line.name}</p>
                        <p className="text-[11px] font-mono text-ink-secondary">{line.sku}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums text-xs text-ink-secondary">
                        {line.currentStock !== null ? line.currentStock : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <NumberInput
                          min={1}
                          step={1}
                          value={line.quantity}
                          onChange={(e) => updateItemField(line.productId, 'quantity', e.target.value)}
                          className="h-9"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={line.unitCost}
                          onChange={(e) => updateItemField(line.productId, 'unitCost', e.target.value)}
                          className="h-9 tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={line.lineDiscount}
                          onChange={(e) =>
                            updateItemField(line.productId, 'lineDiscount', e.target.value)
                          }
                          className="h-9 tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-end font-semibold tabular-nums">
                        {formatCurrency(line.lineTotal, language, t('common.currency'))}
                      </td>
                      <td className="px-3 py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() => removeItem(line.productId)}
                          aria-label="Remove item"
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-danger-light hover:text-danger transition-colors"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section C & D: Invoice Summary + Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7" />
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{t('purchases.form.sectionSummary')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-secondary">{t('purchases.form.subtotal')}</span>
              <span className="font-semibold tabular-nums">
                {formatCurrency(totals.subtotal, language, t('common.currency'))}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-ink-secondary">{t('purchases.form.invoiceDiscount')}</span>
              <div className="w-36">
                <Input
                  type="text"
                  inputMode="decimal"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                  className="h-9 text-end tabular-nums"
                />
              </div>
            </div>

            <div className="border-t border-border pt-3 flex items-center justify-between text-base font-bold text-primary">
              <span>{t('purchases.form.finalTotal')}</span>
              <span className="tabular-nums">
                {formatCurrency(totals.finalTotal, language, t('common.currency'))}
              </span>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
              <Button
                variant="outline"
                onClick={() => navigate('/purchases')}
                disabled={submitting}
              >
                {t('common.cancel')}
              </Button>
              <Button
                variant="secondary"
                leftIcon={Save}
                loading={submitting}
                onClick={() => submitForm(false)}
              >
                {t('purchases.form.saveDraft')}
              </Button>
              <Button
                variant="primary"
                leftIcon={Save}
                loading={submitting}
                onClick={() => submitForm(true)}
              >
                {t('purchases.form.saveAndView')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <SupplierFormModal
        open={quickSupplierOpen}
        onClose={() => setQuickSupplierOpen(false)}
        onSaved={(newSupplier) => {
          setSuppliers((prev) => [newSupplier, ...prev]);
          setSupplierId(newSupplier.id);
        }}
      />

      <ProductFormModal
        open={quickProductOpen}
        onClose={() => setQuickProductOpen(false)}
        product={null}
        activeCategoryTree={activeCategoryTree}
        onSaved={(_mode, newProduct) => {
          if (newProduct) {
            setProductResults((prev) => [
              newProduct,
              ...prev.filter((p) => p.id !== newProduct.id),
            ]);
            handleAddProduct(newProduct);
          }
        }}
      />
    </div>
  );
}
