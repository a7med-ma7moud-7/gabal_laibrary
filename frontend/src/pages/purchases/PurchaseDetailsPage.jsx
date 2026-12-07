import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  PackageCheck,
  Pencil,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  ErrorState,
  LoadingState,
  Modal,
  StatusBadge,
  Table,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  cancelPurchaseApi,
  getPurchaseApi,
  receivePurchaseApi,
} from '../../services/purchasesService.js';
import { formatCurrency } from '../../utils/formatters.js';

export default function PurchaseDetailsPage() {
  const { id } = useParams();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadPurchase = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getPurchaseApi(id);
      setPurchase(data);
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    loadPurchase();
  }, [loadPurchase]);

  const handleConfirmReceive = async () => {
    if (receiving) return;
    setReceiving(true);
    setActionError('');
    try {
      const { purchase: updated } = await receivePurchaseApi(purchase.id);
      setPurchase(updated);
      setReceiveModalOpen(false);
      setFeedback(t('purchases.details.receivedSuccess'));
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setReceiveModalOpen(false);
    } finally {
      setReceiving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (cancelling) return;
    setCancelling(true);
    setActionError('');
    try {
      const updated = await cancelPurchaseApi(purchase.id);
      setPurchase(updated);
      setCancelModalOpen(false);
      setFeedback(t('purchases.details.cancelledSuccess'));
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setCancelModalOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  const formatDate = (iso, withTime = false) =>
    iso
      ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
        }).format(new Date(iso))
      : '—';

  const statusVariant = (st) =>
    st === 'RECEIVED' ? 'success' : st === 'DRAFT' ? 'warning' : 'danger';

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error || !purchase) {
    return (
      <ErrorState
        title={t('purchases.purchaseDetails')}
        description={error}
        onRetry={loadPurchase}
        retryLabel={t('common.retry')}
      />
    );
  }

  const totalQty = (purchase.items || []).reduce((sum, i) => sum + i.quantity, 0);

  const itemColumns = [
    {
      key: 'productNameSnapshot',
      header: t('products.columns.name'),
      render: (row) => <span className="font-semibold text-ink">{row.productNameSnapshot}</span>,
    },
    {
      key: 'skuSnapshot',
      header: t('products.columns.sku'),
      render: (row) => <span className="font-mono text-xs text-primary">{row.skuSnapshot || '—'}</span>,
    },
    {
      key: 'quantity',
      header: t('purchases.form.quantity'),
      align: 'center',
      render: (row) => <span className="font-bold tabular-nums">{row.quantity}</span>,
    },
    {
      key: 'unitCost',
      header: t('purchases.form.unitCost'),
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {formatCurrency(Number(row.unitCost), language, t('common.currency'))}
        </span>
      ),
    },
    {
      key: 'lineDiscount',
      header: t('purchases.form.lineDiscount'),
      align: 'end',
      render: (row) => (
        <span className="tabular-nums text-ink-secondary">
          {formatCurrency(Number(row.lineDiscount), language, t('common.currency'))}
        </span>
      ),
    },
    {
      key: 'lineTotal',
      header: t('purchases.form.lineTotal'),
      align: 'end',
      render: (row) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(Number(row.lineTotal), language, t('common.currency'))}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Status Actions */}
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
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold font-mono text-ink">{purchase.purchaseNumber}</h2>
              <StatusBadge status={statusVariant(purchase.status)}>
                {t(`purchases.statuses.${purchase.status}`)}
              </StatusBadge>
            </div>
            <p className="text-xs text-ink-secondary mt-0.5">{purchase.supplier?.name}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {purchase.status === 'DRAFT' && (
            <>
              <PermissionGuard permission="purchases.update">
                <Button
                  variant="outline"
                  leftIcon={Pencil}
                  onClick={() => navigate(`/purchases/${purchase.id}/edit`)}
                >
                  {t('purchases.editPurchase')}
                </Button>
              </PermissionGuard>

              <PermissionGuard permission="purchases.cancel">
                <Button
                  variant="danger"
                  leftIcon={XCircle}
                  onClick={() => setCancelModalOpen(true)}
                >
                  {t('purchases.details.cancelInvoice')}
                </Button>
              </PermissionGuard>

              <PermissionGuard permission="purchases.receive">
                <Button
                  variant="primary"
                  leftIcon={PackageCheck}
                  onClick={() => setReceiveModalOpen(true)}
                >
                  {t('purchases.details.receiveGoods')}
                </Button>
              </PermissionGuard>
            </>
          )}

          {purchase.status === 'RECEIVED' && (
            <PermissionGuard permission="inventory.movements.view">
              <Link to="/inventory/movements">
                <Button variant="outline" leftIcon={ArrowLeftRight}>
                  {t('purchases.details.viewMovements')}
                </Button>
              </Link>
            </PermissionGuard>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-success/25 bg-success-light px-4 py-3 text-xs text-success">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback('')} className="underline">
            {t('common.close')}
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-danger/25 bg-danger-light px-4 py-3 text-xs text-danger"
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {actionError}
          </span>
          <button type="button" onClick={() => setActionError('')} className="underline">
            {t('common.close')}
          </button>
        </div>
      )}

      {/* Invoice Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>{t('purchases.form.sectionInfo')}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-secondary">{t('purchases.columns.supplier')}</dt>
              <dd className="mt-1 font-semibold text-primary">
                <Link to={`/suppliers/${purchase.supplierId}`} className="hover:underline">
                  {purchase.supplier?.name || '—'}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('purchases.columns.supplierInvoice')}</dt>
              <dd className="mt-1 font-mono text-ink">{purchase.supplierInvoiceNumber || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('purchases.columns.purchaseDate')}</dt>
              <dd className="mt-1 tabular-nums text-ink">{formatDate(purchase.purchaseDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('purchases.columns.createdBy')}</dt>
              <dd className="mt-1 text-ink">
                {purchase.createdBy?.fullName || '—'} ({formatDate(purchase.createdAt, true)})
              </dd>
            </div>

            {purchase.receivedAt && (
              <div>
                <dt className="text-xs text-ink-secondary">{t('purchases.details.receivedBy')}</dt>
                <dd className="mt-1 font-medium text-success">
                  {purchase.receivedBy?.fullName || '—'} ({formatDate(purchase.receivedAt, true)})
                </dd>
              </div>
            )}

            {purchase.cancelledAt && (
              <div>
                <dt className="text-xs text-ink-secondary">{t('purchases.details.cancelledBy')}</dt>
                <dd className="mt-1 font-medium text-danger">
                  {purchase.cancelledBy?.fullName || '—'} ({formatDate(purchase.cancelledAt, true)})
                </dd>
              </div>
            )}

            {purchase.notes && (
              <div className="sm:col-span-2 lg:col-span-4">
                <dt className="text-xs text-ink-secondary">{t('purchases.form.notes')}</dt>
                <dd className="mt-1 text-ink-secondary">{purchase.notes}</dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Items Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t('purchases.form.sectionItems')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-border overflow-hidden">
            <Table
              columns={itemColumns}
              data={purchase.items || []}
              emptyMessage={t('common.noData')}
            />
          </div>

          <div className="ms-auto max-w-sm space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('purchases.form.subtotal')}</span>
              <span className="font-semibold tabular-nums">
                {formatCurrency(Number(purchase.subtotal), language, t('common.currency'))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('purchases.form.invoiceDiscount')}</span>
              <span className="tabular-nums text-ink-secondary">
                {formatCurrency(Number(purchase.discountAmount), language, t('common.currency'))}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-primary">
              <span>{t('purchases.form.finalTotal')}</span>
              <span className="tabular-nums">
                {formatCurrency(Number(purchase.totalAmount), language, t('common.currency'))}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Receiving Confirmation Modal */}
      <Modal
        open={receiveModalOpen}
        onClose={() => !receiving && setReceiveModalOpen(false)}
        title={t('purchases.receiveModal.title')}
        size="md"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setReceiveModalOpen(false)}
              disabled={receiving}
            >
              {t('purchases.receiveModal.goBack')}
            </Button>
            <Button
              variant="primary"
              leftIcon={PackageCheck}
              onClick={handleConfirmReceive}
              loading={receiving}
            >
              {t('purchases.receiveModal.confirm')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-cream/40 p-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('purchases.columns.purchaseNumber')}</span>
              <span className="font-mono font-bold text-ink">{purchase.purchaseNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('purchases.columns.supplier')}</span>
              <span className="font-semibold text-ink">{purchase.supplier?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('purchases.receiveModal.productsCount')}</span>
              <span className="font-semibold tabular-nums">{purchase.items?.length || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('purchases.receiveModal.totalQty')}</span>
              <span className="font-bold tabular-nums text-primary">+{totalQty}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2">
              <span className="text-ink-secondary">{t('purchases.receiveModal.totalValue')}</span>
              <span className="font-bold tabular-nums text-ink">
                {formatCurrency(Number(purchase.totalAmount), language, t('common.currency'))}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-light px-3.5 py-2.5 text-xs text-ink">
            <ShieldAlert className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t('purchases.receiveModal.warning')}</span>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={handleConfirmCancel}
        loading={cancelling}
        confirmVariant="danger"
        title={t('purchases.cancelModal.title')}
        message={t('purchases.cancelModal.message', { number: purchase.purchaseNumber })}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
      />
    </div>
  );
}
