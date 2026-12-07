import { useEffect, useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { Badge, Button, LoadingState, Modal, StatusBadge } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getProductApi } from '../../services/productsService.js';
import { formatCurrency } from '../../utils/formatters.js';

export function ProductDetailsModal({ open, onClose, productId }) {
  const { language, t } = useLanguage();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !productId) return;
    let active = true;
    setLoading(true);
    getProductApi(productId)
      .then((data) => {
        if (active) setProduct(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, productId]);

  const formatDate = (iso) =>
    iso
      ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(iso))
      : '—';

  const stockVariant = (status) =>
    status === 'IN_STOCK' ? 'success' : status === 'LOW_STOCK' ? 'warning' : 'danger';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('products.productDetails')}
      size="lg"
      closeLabel={t('common.close')}
      footer={
        <Button variant="outline" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      {loading || !product ? (
        <LoadingState label={t('common.loading')} />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <h3 className="text-base font-bold text-ink">{product.name}</h3>
              <p className="text-xs text-ink-secondary font-mono mt-0.5">
                SKU: {product.sku}
                {product.barcode ? ` • Barcode: ${product.barcode}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={stockVariant(product.stockStatus)}>
                {t(`products.stockStatuses.${product.stockStatus}`)}
              </StatusBadge>
              <StatusBadge status={product.isActive ? 'success' : 'danger'}>
                {product.isActive ? t('users.active') : t('users.inactive')}
              </StatusBadge>
            </div>
          </div>

          {product.description && (
            <p className="text-sm text-ink-secondary leading-relaxed">{product.description}</p>
          )}

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.columns.mainCategory')}</dt>
              <dd className="mt-1 font-medium text-ink">{product.mainCategory?.name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.columns.subCategory')}</dt>
              <dd className="mt-1 font-medium text-ink">{product.subCategory?.name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.form.unit')}</dt>
              <dd className="mt-1 font-medium text-ink">
                {t(`products.units.${product.unit}`)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.columns.purchasePrice')}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">
                {formatCurrency(Number(product.purchasePrice), language, t('common.currency'))}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.columns.sellingPrice')}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-primary">
                {formatCurrency(Number(product.sellingPrice), language, t('common.currency'))}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.columns.quantity')}</dt>
              <dd className="mt-1 font-bold tabular-nums text-ink">
                {product.quantity} / {t('products.columns.minStock')}: {product.minStockLevel}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('categories.columns.createdAt')}</dt>
              <dd className="mt-1 text-xs tabular-nums text-ink-secondary">
                {formatDate(product.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('products.details.updatedAt')}</dt>
              <dd className="mt-1 text-xs tabular-nums text-ink-secondary">
                {formatDate(product.updatedAt)}
              </dd>
            </div>
          </dl>

          {/* Opening Stock Record */}
          <div className="border-t border-border pt-4 space-y-2.5">
            <h4 className="text-xs font-semibold text-ink-secondary inline-flex items-center gap-1.5">
              <PackageCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              {t('products.details.openingStockTitle')}
            </h4>

            {product.openingStockMovement ? (
              <div className="rounded-xl border border-border bg-cream/40 p-3.5 text-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="text-ink-secondary block">{t('products.details.movementType')}</span>
                  <Badge variant="primary" className="mt-1">
                    {product.openingStockMovement.type} (+{product.openingStockMovement.quantity})
                  </Badge>
                </div>
                <div>
                  <span className="text-ink-secondary block">{t('products.details.recordedBy')}</span>
                  <span className="font-medium text-ink mt-1 block">
                    {product.openingStockMovement.createdBy?.fullName || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-ink-secondary block">{t('products.details.recordedAt')}</span>
                  <span className="tabular-nums text-ink mt-1 block">
                    {formatDate(product.openingStockMovement.createdAt)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-ink-secondary">{t('products.details.noOpeningStock')}</p>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
