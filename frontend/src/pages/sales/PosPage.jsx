import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  Input,
  LoadingState,
  Modal,
  Pagination,
  SearchInput,
  Select,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getCategoryTreeApi } from '../../services/categoriesService.js';
import { checkoutPosApi, searchPosProductsApi } from '../../services/salesService.js';
import { formatCurrency } from '../../utils/formatters.js';
import { ReceiptModal } from './ReceiptModal.jsx';

export default function PosPage() {
  const { language, t } = useLanguage();
  const { hasPermission } = useAuth();
  const canApplyDiscount = hasPermission('pos.discount.apply');

  // Catalog state
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [categoryTree, setCategoryTree] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Cart state
  const [cart, setCart] = useState([]);
  const [invoiceDiscount, setInvoiceDiscount] = useState('0.00');
  const [cartWarning, setCartWarning] = useState('');
  const [clearCartOpen, setClearCartOpen] = useState(false);

  // Checkout state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [amountReceived, setAmountReceived] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Completed Sale & Receipt
  const [lastCompletedSale, setLastCompletedSale] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (hasPermission('categories.view')) {
      getCategoryTreeApi({ activeOnly: true })
        .then((tree) => setCategoryTree(tree || []))
        .catch(() => {});
    }
  }, [hasPermission]);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const data = await searchPosProductsApi({
        page,
        limit: 12,
        search: debouncedSearch,
        categoryId,
        subcategoryId,
      });
      setProducts(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
    } catch {
      setProducts([]);
    } finally {
      setLoadingCatalog(false);
    }
  }, [page, debouncedSearch, categoryId, subcategoryId]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const subCategories = useMemo(() => {
    if (!categoryId) return categoryTree.flatMap((m) => m.subcategories || []);
    return categoryTree.find((m) => m.id === categoryId)?.subcategories || [];
  }, [categoryTree, categoryId]);

  const addToCart = useCallback(
    (product) => {
      setCartWarning('');
      if (product.quantity <= 0) return;

      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          if (existing.quantity >= product.quantity) {
            setCartWarning(t('pos.maxStockReached', { max: product.quantity }));
            return prev;
          }
          return prev.map((i) =>
            i.productId === product.id
              ? { ...i, quantity: i.quantity + 1, availableStock: product.quantity }
              : i
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            sku: product.sku,
            unitPrice: Number(product.sellingPrice),
            availableStock: product.quantity,
            quantity: 1,
            lineDiscount: '0.00',
          },
        ];
      });
    },
    [t]
  );

  // Barcode scanner support: pressing Enter in search looks for exact barcode/SKU match and adds to cart
  const handleSearchKeyDown = async (event) => {
    if (event.key !== 'Enter') return;
    const code = searchInput.trim();
    if (!code) return;
    event.preventDefault();

    try {
      const res = await searchPosProductsApi({ search: code, limit: 5 });
      const items = res.items || [];
      const exactMatch = items.find(
        (p) =>
          (p.barcode && p.barcode.toLowerCase() === code.toLowerCase()) ||
          p.sku.toLowerCase() === code.toLowerCase()
      );
      const target = exactMatch || (items.length === 1 ? items[0] : null);
      if (target && target.quantity > 0) {
        addToCart(target);
        setSearchInput('');
      }
    } catch {
      // Ignore transient search errors
    }
  };

  const updateCartQuantity = (productId, nextQty) => {
    setCartWarning('');
    setCart((prev) =>
      prev.map((item) => {
        if (item.productId !== productId) return item;
        const parsed = Number.parseInt(nextQty, 10);
        if (!Number.isInteger(parsed) || parsed < 1) return { ...item, quantity: 1 };
        if (parsed > item.availableStock) {
          setCartWarning(t('pos.maxStockReached', { max: item.availableStock }));
          return { ...item, quantity: item.availableStock };
        }
        return { ...item, quantity: parsed };
      })
    );
  };

  const updateItemDiscount = (productId, value) => {
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, lineDiscount: value } : item))
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  // Live display totals (backend recalculates authoritatively in BigInt cents at checkout)
  const totals = useMemo(() => {
    let subtotal = 0;
    let itemDiscounts = 0;
    for (const item of cart) {
      const lineSub = item.quantity * item.unitPrice;
      const disc = canApplyDiscount ? Math.max(0, Number.parseFloat(item.lineDiscount) || 0) : 0;
      subtotal += lineSub;
      itemDiscounts += Math.min(disc, lineSub);
    }
    const invDisc = canApplyDiscount
      ? Math.max(0, Number.parseFloat(invoiceDiscount) || 0)
      : 0;
    const finalTotal = Math.max(0, subtotal - itemDiscounts - invDisc);
    return { subtotal, itemDiscounts, invDisc, finalTotal };
  }, [cart, invoiceDiscount, canApplyDiscount]);

  const receivedNum = Number.parseFloat(amountReceived) || 0;
  const changeDue = receivedNum - totals.finalTotal;

  const openCheckoutModal = () => {
    setCheckoutError('');
    setAmountReceived(totals.finalTotal.toFixed(2));
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `pos-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
    setCheckoutOpen(true);
  };

  const handleConfirmCheckout = async () => {
    if (submitting) return;
    setCheckoutError('');

    if (receivedNum < totals.finalTotal) {
      setCheckoutError(t('pos.insufficientCash'));
      return;
    }

    setSubmitting(true);
    try {
      const sale = await checkoutPosApi({
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          lineDiscount: canApplyDiscount ? String(item.lineDiscount || '0.00').trim() : '0.00',
        })),
        invoiceDiscount: canApplyDiscount ? String(invoiceDiscount || '0.00').trim() : '0.00',
        amountReceived: String(amountReceived).trim(),
        paymentMethod: 'CASH',
        idempotencyKey,
      });

      setCheckoutOpen(false);
      setCart([]);
      setInvoiceDiscount('0.00');
      setLastCompletedSale(sale);
      await loadCatalog();
    } catch (err) {
      setCheckoutError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const to = Math.min(pagination.page * pagination.limit, pagination.total);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-ink">{t('pos.title')}</h2>
        <p className="text-sm text-ink-secondary mt-0.5">{t('pos.subtitle')}</p>
      </div>

      {lastCompletedSale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/30 bg-success-light px-4 py-3 text-xs text-success">
          <span className="inline-flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {t('pos.saleSuccess', { number: lastCompletedSale.saleNumber })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              leftIcon={Printer}
              onClick={() => setReceiptOpen(true)}
            >
              {t('pos.printReceipt')}
            </Button>
            <button
              type="button"
              onClick={() => setLastCompletedSale(null)}
              className="underline px-1"
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Product Catalog (Start Side) */}
        <Card className="lg:col-span-7 xl:col-span-8">
          <CardHeader className="gap-3">
            <CardTitle>{t('pos.catalogTitle')}</CardTitle>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full">
              <div className="sm:col-span-3">
                <SearchInput
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onClear={() => setSearchInput('')}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={t('pos.searchPlaceholder')}
                  aria-label={t('pos.searchPlaceholder')}
                />
              </div>
              {categoryTree.length > 0 && (
                <>
                  <Select
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setSubcategoryId('');
                      setPage(1);
                    }}
                    options={[
                      { value: '', label: t('products.allMainCategories') },
                      ...categoryTree.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                  <Select
                    value={subcategoryId}
                    onChange={(e) => {
                      setSubcategoryId(e.target.value);
                      setPage(1);
                    }}
                    options={[
                      { value: '', label: t('products.allSubCategories') },
                      ...subCategories.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {loadingCatalog ? (
              <LoadingState label={t('common.loading')} />
            ) : products.length === 0 ? (
              <EmptyState title={t('common.noData')} />
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {products.map((prod) => {
                    const outOfStock = prod.quantity <= 0;
                    const inCart = cart.find((c) => c.productId === prod.id);
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(prod)}
                        className={`text-start rounded-xl border p-3.5 transition-colors flex flex-col justify-between gap-2.5 ${
                          outOfStock
                            ? 'border-border bg-cream/40 opacity-60 cursor-not-allowed'
                            : inCart
                              ? 'border-primary bg-primary-light/50 shadow-xs'
                              : 'border-border bg-surface hover:border-primary/50 hover:bg-cream/30'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-ink line-clamp-2">
                              {prod.name}
                            </p>
                            {inCart && (
                              <Badge variant="primary" className="shrink-0">
                                ×{inCart.quantity}
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-ink-secondary">{prod.sku}</p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-border/70">
                          <span className="text-sm font-bold text-primary tabular-nums">
                            {formatCurrency(Number(prod.sellingPrice), language, t('common.currency'))}
                          </span>
                          <Badge variant={outOfStock ? 'danger' : 'success'}>
                            {outOfStock
                              ? t('pos.outOfStock')
                              : `${t('pos.availableStock')}: ${prod.quantity}`}
                          </Badge>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  onPageChange={setPage}
                  previousLabel={t('common.previous')}
                  nextLabel={t('common.next')}
                  summary={t('common.showing', { from, to, total: pagination.total })}
                />
              </>
            )}
          </CardContent>
        </Card>

        {/* Current Cart (End Side) */}
        <Card className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>{t('pos.cartTitle')}</CardTitle>
              {cart.length > 0 && <Badge variant="primary">{cart.length}</Badge>}
            </div>

            {cart.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setClearCartOpen(true)}>
                {t('pos.clearCart')}
              </Button>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {cartWarning && (
              <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-light px-3 py-2 text-xs text-ink">
                <AlertCircle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
                <span>{cartWarning}</span>
              </div>
            )}

            {cart.length === 0 ? (
              <EmptyState icon={ShoppingCart} description={t('pos.emptyCart')} />
            ) : (
              <>
                <div className="space-y-2.5 max-h-[360px] overflow-y-auto pe-1">
                  {cart.map((item) => {
                    const lineTotal = Math.max(
                      0,
                      item.quantity * item.unitPrice -
                        (canApplyDiscount ? Number.parseFloat(item.lineDiscount) || 0 : 0)
                    );
                    return (
                      <div
                        key={item.productId}
                        className="rounded-xl border border-border bg-cream/35 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink truncate">{item.name}</p>
                            <p className="text-[11px] text-ink-secondary tabular-nums">
                              {formatCurrency(item.unitPrice, language, t('common.currency'))} •{' '}
                              {t('pos.availableStock')}: {item.availableStock}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId)}
                            aria-label="Remove item"
                            className="rounded-md p-1 text-ink-secondary hover:bg-danger-light hover:text-danger transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-border bg-surface hover:bg-cream"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={item.availableStock}
                              value={item.quantity}
                              onChange={(e) => updateCartQuantity(item.productId, e.target.value)}
                              aria-label={t('purchases.form.quantity')}
                              className="h-7 w-12 rounded-md border border-border bg-surface text-center text-xs font-semibold tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                              aria-label="Increase quantity"
                              className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-border bg-surface hover:bg-cream"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <span className="text-xs font-bold text-ink tabular-nums">
                            {formatCurrency(lineTotal, language, t('common.currency'))}
                          </span>
                        </div>

                        {canApplyDiscount && (
                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                            <span className="text-[11px] text-ink-secondary">
                              {t('purchases.form.lineDiscount')}
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.lineDiscount}
                              onChange={(e) => updateItemDiscount(item.productId, e.target.value)}
                              className="h-7 w-20 rounded-md border border-border bg-surface px-2 text-end text-xs tabular-nums"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Totals */}
                <div className="border-t border-border pt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">{t('pos.subtotal')}</span>
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(totals.subtotal, language, t('common.currency'))}
                    </span>
                  </div>

                  {canApplyDiscount && (
                    <>
                      {totals.itemDiscounts > 0 && (
                        <div className="flex justify-between text-xs text-danger">
                          <span>{t('pos.itemDiscounts')}</span>
                          <span className="tabular-nums">
                            -{formatCurrency(totals.itemDiscounts, language, t('common.currency'))}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-ink-secondary">
                          {t('pos.invoiceDiscount')}
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={invoiceDiscount}
                          onChange={(e) => setInvoiceDiscount(e.target.value)}
                          className="h-8 w-24 rounded-lg border border-border bg-surface px-2.5 text-end text-xs tabular-nums"
                        />
                      </div>
                    </>
                  )}

                  <div className="flex justify-between border-t border-border pt-2.5 text-lg font-bold text-primary">
                    <span>{t('pos.finalTotal')}</span>
                    <span className="tabular-nums">
                      {formatCurrency(totals.finalTotal, language, t('common.currency'))}
                    </span>
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={Banknote}
                  onClick={openCheckoutModal}
                  disabled={totals.finalTotal <= 0}
                  className="w-full"
                >
                  {t('pos.completeSale')}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Checkout Confirmation Modal */}
      <Modal
        open={checkoutOpen}
        onClose={() => !submitting && setCheckoutOpen(false)}
        title={t('pos.checkoutTitle')}
        size="md"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setCheckoutOpen(false)}
              disabled={submitting}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              leftIcon={Banknote}
              onClick={handleConfirmCheckout}
              loading={submitting}
              disabled={receivedNum < totals.finalTotal}
            >
              {t('pos.confirmSale')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {checkoutError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-light px-3.5 py-2.5 text-xs text-danger"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{checkoutError}</span>
            </div>
          )}

          <div className="rounded-xl border border-border bg-cream/40 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('pos.paymentMethod')}</span>
              <Badge variant="primary">{t('common.cash')}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('pos.subtotal')}</span>
              <span className="tabular-nums">
                {formatCurrency(totals.subtotal, language, t('common.currency'))}
              </span>
            </div>
            {totals.itemDiscounts + totals.invDisc > 0 && (
              <div className="flex justify-between text-danger">
                <span>{t('pos.invoiceDiscount')}</span>
                <span className="tabular-nums">
                  -
                  {formatCurrency(
                    totals.itemDiscounts + totals.invDisc,
                    language,
                    t('common.currency')
                  )}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-primary">
              <span>{t('pos.finalTotal')}</span>
              <span className="tabular-nums">
                {formatCurrency(totals.finalTotal, language, t('common.currency'))}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-end gap-2">
              <Input
                containerClassName="flex-1"
                label={t('pos.amountReceived')}
                type="text"
                inputMode="decimal"
                required
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
                className="tabular-nums text-base font-semibold"
              />
              <Button
                variant="outline"
                onClick={() => setAmountReceived(totals.finalTotal.toFixed(2))}
              >
                {t('pos.exactAmount')}
              </Button>
            </div>

            <div
              className={`rounded-xl border p-3.5 flex items-center justify-between ${
                changeDue < 0
                  ? 'border-danger/30 bg-danger-light text-danger'
                  : 'border-success/30 bg-success-light text-success'
              }`}
            >
              <span className="text-xs font-semibold">{t('pos.changeDue')}</span>
              <span className="text-lg font-bold tabular-nums">
                {changeDue < 0
                  ? t('pos.insufficientCash')
                  : formatCurrency(changeDue, language, t('common.currency'))}
              </span>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={clearCartOpen}
        onClose={() => setClearCartOpen(false)}
        onConfirm={() => {
          setCart([]);
          setInvoiceDiscount('0.00');
          setClearCartOpen(false);
        }}
        confirmVariant="danger"
        title={t('pos.clearCartTitle')}
        message={t('pos.clearCartMsg')}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />

      <ReceiptModal
        open={receiptOpen}
        sale={lastCompletedSale}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}
