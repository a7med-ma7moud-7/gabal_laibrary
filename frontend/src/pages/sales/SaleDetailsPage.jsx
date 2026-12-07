import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Printer,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { PermissionGuard } from '../../components/auth/ProtectedRoute.jsx';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
  Modal,
  StatusBadge,
  Table,
  Textarea,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { cancelSaleApi, getSaleApi } from '../../services/salesService.js';
import { formatCurrency } from '../../utils/formatters.js';
import { ReceiptModal } from './ReceiptModal.jsx';

export default function SaleDetailsPage() {
  const { id } = useParams();
  const { language, t } = useLanguage();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();

  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadSale = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getSaleApi(id);
      setSale(data);
    } catch (err) {
      setError(err.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    loadSale();
  }, [loadSale]);

  const handleConfirmCancel = async () => {
    if (cancelReason.trim().length < 3) {
      setReasonError(t('sales.cancelModal.reasonRequired'));
      return;
    }
    setReasonError('');
    setCancelling(true);
    setActionError('');
    try {
      const updated = await cancelSaleApi(sale.id, cancelReason.trim());
      setSale(updated);
      setCancelOpen(false);
      setCancelReason('');
      setFeedback(t('sales.details.cancelledSuccess'));
    } catch (err) {
      setActionError(err.response?.data?.message || t('auth.errors.generic'));
      setCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  };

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

  if (loading) return <LoadingState label={t('common.loading')} />;
  if (error || !sale) {
    return (
      <ErrorState
        title={t('sales.saleDetails')}
        description={error}
        onRetry={loadSale}
        retryLabel={t('common.retry')}
      />
    );
  }

  const canViewCost = hasPermission('sales.cost.view') && sale.totalCost !== undefined;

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
      key: 'unitPrice',
      header: t('sales.details.unitPrice'),
      align: 'end',
      render: (row) => (
        <span className="tabular-nums">
          {formatCurrency(Number(row.unitPrice), language, t('common.currency'))}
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
    ...(canViewCost
      ? [
          {
            key: 'unitCostSnapshot',
            header: t('sales.details.unitCost'),
            align: 'end',
            render: (row) => (
              <span className="tabular-nums text-ink-secondary">
                {formatCurrency(Number(row.unitCostSnapshot), language, t('common.currency'))}
              </span>
            ),
          },
          {
            key: 'lineCostTotal',
            header: t('sales.details.lineCostTotal'),
            align: 'end',
            render: (row) => (
              <span className="font-medium tabular-nums text-ink">
                {formatCurrency(Number(row.lineCostTotal), language, t('common.currency'))}
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            leftIcon={ArrowRight}
            className="[&_svg]:ltr:rotate-180"
            onClick={() => navigate('/sales')}
          >
            {t('sales.title')}
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold font-mono text-ink">{sale.saleNumber}</h2>
              <StatusBadge status={sale.status === 'COMPLETED' ? 'success' : 'danger'}>
                {t(`sales.statuses.${sale.status}`)}
              </StatusBadge>
            </div>
            <p className="text-xs text-ink-secondary tabular-nums mt-0.5">
              {formatDate(sale.saleDate)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PermissionGuard permission="sales.receipt.print">
            <Button variant="outline" leftIcon={Printer} onClick={() => setReceiptOpen(true)}>
              {t('pos.reprintReceipt')}
            </Button>
          </PermissionGuard>

          {sale.status === 'COMPLETED' && (
            <PermissionGuard permission="sales.cancel">
              <Button variant="danger" leftIcon={XCircle} onClick={() => setCancelOpen(true)}>
                {t('sales.details.cancelSale')}
              </Button>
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

      {/* Invoice Information */}
      <Card>
        <CardHeader>
          <CardTitle>{t('sales.saleDetails')}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-secondary">{t('sales.columns.cashier')}</dt>
              <dd className="mt-1 font-semibold text-ink">{sale.cashier?.fullName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('sales.columns.paymentMethod')}</dt>
              <dd className="mt-1 font-medium text-ink">{t('common.cash')}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('sales.details.amountReceived')}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">
                {formatCurrency(Number(sale.amountReceived), language, t('common.currency'))}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('sales.details.changeReturned')}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-success">
                {formatCurrency(Number(sale.changeAmount), language, t('common.currency'))}
              </dd>
            </div>

            {sale.status === 'CANCELLED' && (
              <>
                <div>
                  <dt className="text-xs text-ink-secondary">{t('sales.details.cancelledBy')}</dt>
                  <dd className="mt-1 font-medium text-danger">
                    {sale.cancelledBy?.fullName || '—'} ({formatDate(sale.cancelledAt)})
                  </dd>
                </div>
                <div className="sm:col-span-3">
                  <dt className="text-xs text-ink-secondary">
                    {t('sales.details.cancellationReason')}
                  </dt>
                  <dd className="mt-1 text-danger">{sale.cancellationReason}</dd>
                </div>
              </>
            )}
          </dl>
        </CardContent>
      </Card>

      {/* Sold Items & Totals */}
      <Card>
        <CardHeader>
          <CardTitle>{t('purchases.form.sectionItems')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-border overflow-hidden">
            <Table columns={itemColumns} data={sale.items || []} emptyMessage={t('common.noData')} />
          </div>

          <div className="ms-auto max-w-sm space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('pos.subtotal')}</span>
              <span className="tabular-nums">
                {formatCurrency(Number(sale.subtotal), language, t('common.currency'))}
              </span>
            </div>
            {Number(sale.itemDiscountTotal) > 0 && (
              <div className="flex justify-between text-danger">
                <span>{t('pos.itemDiscounts')}</span>
                <span className="tabular-nums">
                  -{formatCurrency(Number(sale.itemDiscountTotal), language, t('common.currency'))}
                </span>
              </div>
            )}
            {Number(sale.invoiceDiscount) > 0 && (
              <div className="flex justify-between text-danger">
                <span>{t('pos.invoiceDiscount')}</span>
                <span className="tabular-nums">
                  -{formatCurrency(Number(sale.invoiceDiscount), language, t('common.currency'))}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-primary">
              <span>{t('pos.finalTotal')}</span>
              <span className="tabular-nums">
                {formatCurrency(Number(sale.totalAmount), language, t('common.currency'))}
              </span>
            </div>
            {canViewCost && (
              <div className="flex justify-between border-t border-dashed border-border pt-2 text-xs text-ink-secondary">
                <span>{t('sales.details.totalCogs')}</span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatCurrency(Number(sale.totalCost), language, t('common.currency'))}
                </span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Cancellation Modal */}
      <Modal
        open={cancelOpen}
        onClose={() => !cancelling && setCancelOpen(false)}
        title={t('sales.cancelModal.title')}
        size="md"
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelling}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              leftIcon={XCircle}
              onClick={handleConfirmCancel}
              loading={cancelling}
            >
              {t('sales.cancelModal.confirm')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-cream/40 p-3.5 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('sales.columns.saleNumber')}</span>
              <span className="font-mono font-bold text-ink">{sale.saleNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">{t('pos.finalTotal')}</span>
              <span className="font-bold tabular-nums">
                {formatCurrency(Number(sale.totalAmount), language, t('common.currency'))}
              </span>
            </div>
            <div className="border-t border-border pt-2 space-y-1">
              {(sale.items || []).map((i) => (
                <div key={i.id} className="flex justify-between">
                  <span>{i.productNameSnapshot}</span>
                  <span className="font-semibold text-success tabular-nums">+{i.quantity}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning-light px-3.5 py-2.5 text-xs text-ink">
            <ShieldAlert className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <span>{t('sales.cancelModal.warning')}</span>
          </div>

          <Textarea
            label={t('sales.cancelModal.reasonLabel')}
            placeholder={t('sales.cancelModal.reasonPlaceholder')}
            required
            rows={3}
            value={cancelReason}
            onChange={(e) => {
              setCancelReason(e.target.value);
              if (reasonError) setReasonError('');
            }}
            error={reasonError}
            disabled={cancelling}
          />
        </div>
      </Modal>

      <ReceiptModal open={receiptOpen} sale={sale} onClose={() => setReceiptOpen(false)} />
    </div>
  );
}
