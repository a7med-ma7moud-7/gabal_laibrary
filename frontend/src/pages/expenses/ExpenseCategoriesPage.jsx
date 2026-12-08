import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FolderPlus, Pencil, Power, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  Textarea,
} from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import {
  createExpenseCategoryApi,
  deleteExpenseCategoryApi,
  listExpenseCategoriesApi,
  updateExpenseCategoryApi,
  updateExpenseCategoryStatusApi,
} from '../../services/expensesService.js';

const EMPTY_FORM = { name: '', nameAr: '', description: '' };

export default function ExpenseCategoriesPage() {
  const { t, isRtl } = useLanguage();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('expenses.manage_categories');

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listExpenseCategoriesApi({ includeInactive: 'true' });
      setCategories(data);
    } catch (err) {
      setError(err?.response?.data?.message || t('common.noData'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function openCreate() {
    setEditingCat(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(cat) {
    setEditingCat(cat);
    setForm({
      name: cat.name || '',
      nameAr: cat.nameAr || '',
      description: cat.description || '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError(t('expenses.categories.nameEn'));
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        name: form.name.trim(),
        nameAr: form.nameAr.trim() || undefined,
        description: form.description.trim() || undefined,
      };
      if (editingCat) {
        await updateExpenseCategoryApi(editingCat.id, payload);
        setFeedback({ type: 'success', text: t('expenses.categories.updatedSuccess') });
      } else {
        await createExpenseCategoryApi(payload);
        setFeedback({ type: 'success', text: t('expenses.categories.createdSuccess') });
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      setFormError(err?.response?.data?.message || 'Error');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(cat) {
    setFeedback({ type: '', text: '' });
    try {
      await updateExpenseCategoryStatusApi(cat.id, !cat.isActive);
      setFeedback({ type: 'success', text: t('expenses.categories.updatedSuccess') });
      await loadCategories();
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.message || 'Error' });
    }
  }

  async function handleDelete(cat) {
    if (cat.expensesCount > 0) {
      setFeedback({ type: 'error', text: t('expenses.categories.cannotDeleteUsed') });
      return;
    }
    setFeedback({ type: '', text: '' });
    try {
      await deleteExpenseCategoryApi(cat.id);
      setFeedback({ type: 'success', text: t('expenses.categories.deletedSuccess') });
      await loadCategories();
    } catch (err) {
      setFeedback({ type: 'error', text: err?.response?.data?.message || 'Error' });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('expenses.categories.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('expenses.categories.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/expenses">
            <Button variant="secondary" icon={ArrowLeft}>
              {t('expenses.categories.backToExpenses')}
            </Button>
          </Link>
          {canManage && (
            <Button variant="primary" icon={FolderPlus} onClick={openCreate}>
              {t('expenses.categories.addButton')}
            </Button>
          )}
        </div>
      </div>

      {feedback.text && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'error'
              ? 'border-danger/30 bg-danger/10 text-danger'
              : 'border-success/30 bg-success/10 text-success'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8">
              <LoadingState />
            </div>
          ) : error ? (
            <div className="p-8">
              <ErrorState message={error} onRetry={loadCategories} />
            </div>
          ) : categories.length === 0 ? (
            <div className="p-8">
              <EmptyState title={t('common.noData')} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-subtle/60 text-start text-xs font-semibold uppercase tracking-wide text-text-muted">
                    <th className="px-5 py-3.5 text-start">
                      {isRtl ? t('expenses.categories.nameAr') : t('expenses.categories.nameEn')}
                    </th>
                    <th className="px-5 py-3.5 text-start">
                      {isRtl ? t('expenses.categories.nameEn') : t('expenses.categories.nameAr')}
                    </th>
                    <th className="px-5 py-3.5 text-start">{t('expenses.categories.expensesCount')}</th>
                    <th className="px-5 py-3.5 text-start">{t('expenses.categories.status')}</th>
                    {canManage && (
                      <th className="px-5 py-3.5 text-end">{t('expenses.table.actions')}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-surface-subtle/40 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-text-primary">
                        <div>{isRtl ? cat.nameAr || cat.name : cat.name}</div>
                        {cat.description && (
                          <div className="mt-0.5 text-xs text-text-muted">{cat.description}</div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-text-secondary">
                        {isRtl ? cat.name : cat.nameAr || '—'}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-text-primary">
                        {cat.expensesCount ?? 0}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={cat.isActive ? 'success' : 'neutral'}>
                          {cat.isActive
                            ? t('expenses.categories.active')
                            : t('expenses.categories.inactive')}
                        </Badge>
                      </td>
                      {canManage && (
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={Pencil}
                              onClick={() => openEdit(cat)}
                              title={t('expenses.categories.edit')}
                            >
                              {t('expenses.categories.edit')}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={Power}
                              onClick={() => handleToggleStatus(cat)}
                            >
                              {cat.isActive
                                ? t('expenses.categories.deactivate')
                                : t('expenses.categories.activate')}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={Trash2}
                              disabled={cat.expensesCount > 0}
                              onClick={() => handleDelete(cat)}
                              title={
                                cat.expensesCount > 0
                                  ? t('expenses.categories.cannotDeleteUsed')
                                  : t('expenses.categories.delete')
                              }
                            >
                              {t('expenses.categories.delete')}
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingCat
            ? t('expenses.categories.editModalTitle')
            : t('expenses.categories.createModalTitle')
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {formError}
            </div>
          )}
          <Input
            label={t('expenses.categories.nameEn')}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <Input
            label={t('expenses.categories.nameAr')}
            value={form.nameAr}
            onChange={(e) => setForm((f) => ({ ...f, nameAr: e.target.value }))}
          />
          <Textarea
            label={t('expenses.categories.description')}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={3}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {t('common.confirm')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
