import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  DateInput,
  Input,
  LoadingState,
  NumberInput,
  Select,
  Textarea,
} from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  createExpenseApi,
  getExpenseApi,
  listExpenseCategoriesApi,
  updateExpenseApi,
} from '../../services/expensesService.js';

function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function ExpenseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { t, isRtl } = useLanguage();

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    categoryId: '',
    title: '',
    amount: '',
    expenseDate: todayIsoDate(),
    paymentMethod: 'CASH',
    referenceNumber: '',
    description: '',
    notes: '',
  });

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      try {
        const cats = await listExpenseCategoriesApi({ includeInactive: isEdit ? 'true' : 'false' });
        if (!active) return;
        setCategories(cats);

        if (isEdit) {
          const exp = await getExpenseApi(id);
          if (!active) return;
          if (exp.status === 'VOIDED') {
            navigate(`/expenses/${id}`, { replace: true });
            return;
          }
          setForm({
            categoryId: exp.categoryId || '',
            title: exp.title || '',
            amount: String(exp.amount || ''),
            expenseDate: String(exp.expenseDate || todayIsoDate()).slice(0, 10),
            paymentMethod: exp.paymentMethod || 'CASH',
            referenceNumber: exp.referenceNumber || '',
            description: exp.description || '',
            notes: exp.notes || '',
          });
        }
      } catch (err) {
        if (active) setError(err?.response?.data?.message || 'Error');
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [id, isEdit, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.categoryId) {
      setError(t('expenses.form.validation.categoryRequired'));
      return;
    }
    if (!form.title.trim()) {
      setError(t('expenses.form.validation.titleRequired'));
      return;
    }
    const amt = Number(form.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError(t('expenses.form.validation.amountPositive'));
      return;
    }
    if (!form.expenseDate) {
      setError(t('expenses.form.validation.dateRequired'));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        categoryId: form.categoryId,
        title: form.title.trim(),
        amount: amt,
        expenseDate: form.expenseDate,
        paymentMethod: 'CASH',
        referenceNumber: form.referenceNumber.trim() || undefined,
        description: form.description.trim() || undefined,
        notes: form.notes.trim() || undefined,
      };
      if (isEdit) {
        const updated = await updateExpenseApi(id, payload);
        navigate(`/expenses/${updated.id}`, {
          state: { flash: t('expenses.form.updatedSuccess') },
        });
      } else {
        const created = await createExpenseApi(payload);
        navigate(`/expenses/${created.id}`, {
          state: { flash: t('expenses.form.createdSuccess') },
        });
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8">
        <LoadingState />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">
            {isEdit ? t('expenses.form.editTitle') : t('expenses.form.createTitle')}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">{t('expenses.form.subtitle')}</p>
        </div>
        <Link to="/expenses">
          <Button variant="secondary" icon={ArrowLeft}>
            {t('expenses.form.backToList')}
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label={t('expenses.form.category')}
                value={form.categoryId}
                onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                required
                options={[
                  { value: '', label: t('expenses.form.selectCategory') },
                  ...categories.map((c) => ({
                    value: c.id,
                    label: isRtl ? c.nameAr || c.name : c.name,
                  })),
                ]}
              />

              <DateInput
                label={t('expenses.form.expenseDate')}
                value={form.expenseDate}
                onChange={(e) => setForm((f) => ({ ...f, expenseDate: e.target.value }))}
                required
              />
            </div>

            <Input
              label={t('expenses.form.titleLabel')}
              placeholder={t('expenses.form.titlePlaceholder')}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumberInput
                label={t('expenses.form.amount')}
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                required
              />
              <Input
                label={t('expenses.form.paymentMethod')}
                value={t('common.cash')}
                disabled
              />
              <Input
                label={t('expenses.form.referenceNumber')}
                value={form.referenceNumber}
                onChange={(e) => setForm((f) => ({ ...f, referenceNumber: e.target.value }))}
              />
            </div>

            <Textarea
              label={t('expenses.form.description')}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
            />

            <Textarea
              label={t('expenses.form.notes')}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={2}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Link to="/expenses">
                <Button type="button" variant="secondary">
                  {t('common.cancel')}
                </Button>
              </Link>
              <Button type="submit" variant="primary" icon={Save} loading={saving}>
                {isEdit ? t('expenses.form.saveEdit') : t('expenses.form.saveCreate')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
