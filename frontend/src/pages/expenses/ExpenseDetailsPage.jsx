import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Ban, Pencil } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
  Modal,
  Textarea,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getExpenseApi, voidExpenseApi } from '../../services/expensesService.js';

export default function ExpenseDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const { t, isRtl } = useLanguage();
  const { hasPermission } = useAuth();
  const canUpdate = hasPermission('expenses.update');
  const canVoid = hasPermission('expenses.void');

  const [expense, setExpense] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState(location.state?.flash || '');

  const [voidModalOpen, setVoidModalOpen] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [voiding, setVoiding] = useState(false);

  const loadExpense = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getExpenseApi(id);
      setExpense(data);
    } catch (err) {
      setError(err?.response?.data?.message || t('common.noData'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    loadExpense();
  }, [loadExpense]);

  async function handleVoidSubmit(e) {
    e.preventDefault();
    if (voidReason.trim().length < 3) {
      setVoidError(t('expenses.voidModal.reasonRequired'));
      return;
    }
    setVoiding(true);
    setVoidError('');
    try {
      const updated = await voidExpenseApi(id, voidReason.trim());
      setExpense(updated);
      setVoidModalOpen(false);
      setVoidReason('');
      setFlash(t('expenses.details.voidedSuccess'));
    } catch (err) {
      setVoidError(err?.response?.data?.message || 'Error');
    } finally {
      setVoiding(false);
    }
  }

  function formatMoney(val) {
    return `${Number(val || 0).toLocaleString(isRtl ? 'ar-EG' : 'en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${t('common.currency')}`;
  }

  if (loading) {
    return (
      <div className="p-8">
        <LoadingState />
      </div>
    );
  }

  if (error || !expense) {
    return (
      <div className="p-8">
        <ErrorState message={error} onRetry={loadExpense} />
      </div>
    );
  }

  const isRecorded = expense.status === 'RECORDED';

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-text-primary">{expense.expenseNumber}</h1>
              <Badge variant={isRecorded ? 'success' : 'danger'}>
                {t(`expenses.status.${expense.status}`)}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-text-secondary">{expense.title}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/expenses">
            <Button variant="secondary" icon={ArrowLeft}>
              {t('expenses.details.backToList')}
            </Button>
          </Link>
          {isRecorded && canUpdate && (
            <Link to={`/expenses/${expense.id}/edit`}>
              <Button variant="secondary" icon={Pencil}>
                {t('expenses.details.edit')}
              </Button>
            </Link>
          )}
          {isRecorded && canVoid && (
            <Button variant="danger" icon={Ban} onClick={() => setVoidModalOpen(true)}>
              {t('expenses.details.voidAction')}
            </Button>
          )}
        </div>
      </div>

      {flash && (
        <div className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
          {flash}
        </div>
      )}

      {!isRecorded && (
        <div className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">{t('expenses.details.voidedBanner')}</p>
            {expense.voidReason && (
              <p className="mt-1">
                <span className="font-medium">{t('expenses.details.voidReason')}:</span>{' '}
                {expense.voidReason}
              </p>
            )}
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('expenses.details.title')}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <div className="text-xs text-text-muted">{t('expenses.details.amount')}</div>
            <div className="mt-1 text-2xl font-bold text-primary">{formatMoney(expense.amount)}</div>
          </div>
          <div>
            <div className="text-xs text-text-muted">{t('expenses.details.category')}</div>
            <div className="mt-1 text-base font-medium text-text-primary">
              {expense.category
                ? isRtl
                  ? expense.category.nameAr || expense.category.name
                  : expense.category.name
                : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-text-muted">{t('expenses.details.expenseDate')}</div>
            <div className="mt-1 text-sm font-medium text-text-primary">
              {String(expense.expenseDate).slice(0, 10)}
            </div>
          </div>
          <div>
            <div className="text-xs text-text-muted">{t('expenses.details.paymentMethod')}</div>
            <div className="mt-1 text-sm font-medium text-text-primary">{t('common.cash')}</div>
          </div>
          <div>
            <div className="text-xs text-text-muted">{t('expenses.details.referenceNumber')}</div>
            <div className="mt-1 text-sm text-text-primary">{expense.referenceNumber || '—'}</div>
          </div>
          <div>
            <div className="text-xs text-text-muted">{t('expenses.details.createdBy')}</div>
            <div className="mt-1 text-sm text-text-primary">
              {expense.createdBy?.fullName || expense.createdBy?.username || '—'}
            </div>
          </div>
          {expense.updatedBy && (
            <div>
              <div className="text-xs text-text-muted">{t('expenses.details.updatedBy')}</div>
              <div className="mt-1 text-sm text-text-primary">
                {expense.updatedBy.fullName || expense.updatedBy.username}
              </div>
            </div>
          )}
          {expense.voidedBy && (
            <div>
              <div className="text-xs text-text-muted">{t('expenses.details.voidedBy')}</div>
              <div className="mt-1 text-sm text-danger">
                {expense.voidedBy.fullName || expense.voidedBy.username}
              </div>
            </div>
          )}
          {expense.description && (
            <div className="sm:col-span-2">
              <div className="text-xs text-text-muted">{t('expenses.details.description')}</div>
              <div className="mt-1 text-sm text-text-primary whitespace-pre-line">
                {expense.description}
              </div>
            </div>
          )}
          {expense.notes && (
            <div className="sm:col-span-2">
              <div className="text-xs text-text-muted">{t('expenses.details.notes')}</div>
              <div className="mt-1 text-sm text-text-primary whitespace-pre-line">
                {expense.notes}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={voidModalOpen}
        onClose={() => setVoidModalOpen(false)}
        title={t('expenses.voidModal.title')}
      >
        <form onSubmit={handleVoidSubmit} className="space-y-4">
          <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
            {t('expenses.voidModal.warning')}
          </div>
          {voidError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {voidError}
            </div>
          )}
          <Textarea
            label={t('expenses.voidModal.reasonLabel')}
            placeholder={t('expenses.voidModal.reasonPlaceholder')}
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            rows={3}
            required
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setVoidModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="danger" loading={voiding}>
              {t('expenses.voidModal.confirm')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
