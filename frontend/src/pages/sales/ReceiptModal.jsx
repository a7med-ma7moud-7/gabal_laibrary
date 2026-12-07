import { Printer } from 'lucide-react';
import { Button, Modal } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export function ReceiptModal({ open, onClose, sale }) {
  const { language, t } = useLanguage();

  if (!sale) return null;

  const formattedDate = new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(sale.saleDate));

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('pos.printReceipt')}
      size="sm"
      closeLabel={t('common.close')}
      footer={
        <div className="no-print flex items-center gap-2.5">
          <Button variant="outline" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button variant="primary" leftIcon={Printer} onClick={handlePrint}>
            {t('pos.printReceipt')}
          </Button>
        </div>
      }
    >
      <div className="print-receipt-area rounded-xl border border-border bg-surface p-5 text-xs text-ink space-y-4">
        {/* Header */}
        <div className="text-center border-b border-dashed border-border pb-3 space-y-1">
          <h3 className="text-base font-bold text-primary">{t('app.name')}</h3>
          <p className="text-[11px] text-ink-secondary">{t('app.branchLabel')}</p>
          <p className="font-mono font-semibold text-ink pt-1">{sale.saleNumber}</p>
          <p className="text-[11px] text-ink-secondary tabular-nums">{formattedDate}</p>
        </div>

        {/* Metadata */}
        <div className="flex justify-between text-[11px] text-ink-secondary border-b border-dashed border-border pb-2.5">
          <span>
            {t('sales.columns.cashier')}:{' '}
            <strong className="text-ink">{sale.cashier?.fullName || '—'}</strong>
          </span>
          <span>{t('pos.walkInCustomer')}</span>
        </div>

        {/* Items */}
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-border text-ink-secondary">
              <th className="py-1.5 text-start font-medium">{t('products.columns.name')}</th>
              <th className="py-1.5 text-center font-medium">{t('purchases.form.quantity')}</th>
              <th className="py-1.5 text-end font-medium">{t('sales.details.unitPrice')}</th>
              <th className="py-1.5 text-end font-medium">{t('purchases.form.lineTotal')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {(sale.items || []).map((item) => (
              <tr key={item.id}>
                <td className="py-1.5 pe-2 font-medium text-ink">{item.productNameSnapshot}</td>
                <td className="py-1.5 text-center tabular-nums">{item.quantity}</td>
                <td className="py-1.5 text-end tabular-nums">
                  {formatCurrency(Number(item.unitPrice), language, t('common.currency'))}
                </td>
                <td className="py-1.5 text-end font-semibold tabular-nums">
                  {formatCurrency(Number(item.lineTotal), language, t('common.currency'))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="border-t border-dashed border-border pt-3 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-ink-secondary">{t('pos.subtotal')}</span>
            <span className="tabular-nums">
              {formatCurrency(Number(sale.subtotal), language, t('common.currency'))}
            </span>
          </div>

          {Number(sale.discountAmount) > 0 && (
            <div className="flex justify-between text-danger">
              <span>{t('pos.invoiceDiscount')}</span>
              <span className="tabular-nums">
                -{formatCurrency(Number(sale.discountAmount), language, t('common.currency'))}
              </span>
            </div>
          )}

          <div className="flex justify-between border-t border-border pt-2 text-sm font-bold text-primary">
            <span>{t('pos.finalTotal')}</span>
            <span className="tabular-nums">
              {formatCurrency(Number(sale.totalAmount), language, t('common.currency'))}
            </span>
          </div>

          <div className="flex justify-between pt-1">
            <span className="text-ink-secondary">{t('pos.paymentMethod')}</span>
            <span className="font-medium">{t('common.cash')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-secondary">{t('sales.details.amountReceived')}</span>
            <span className="tabular-nums">
              {formatCurrency(Number(sale.amountReceived), language, t('common.currency'))}
            </span>
          </div>
          <div className="flex justify-between font-semibold">
            <span className="text-ink-secondary">{t('sales.details.changeReturned')}</span>
            <span className="tabular-nums text-success">
              {formatCurrency(Number(sale.changeAmount), language, t('common.currency'))}
            </span>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-[11px] text-ink-secondary border-t border-dashed border-border pt-3">
          {t('pos.thankYou')}
        </p>
      </div>
    </Modal>
  );
}
