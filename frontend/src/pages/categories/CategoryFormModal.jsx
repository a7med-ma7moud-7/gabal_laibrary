import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button, Checkbox, Input, Modal, NumberInput, Select, Textarea } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { createCategoryApi, updateCategoryApi } from '../../services/categoriesService.js';

export function CategoryFormModal({
  open,
  onClose,
  mode = 'main', // 'main' | 'sub'
  category = null,
  activeMainCategories = [],
  onSaved,
}) {
  const { t } = useLanguage();
  const isEdit = Boolean(category);
  const isSubMode = isEdit ? category.type === 'SUB' : mode === 'sub';

  const [form, setForm] = useState({
    name: '',
    description: '',
    parentId: '',
    sortOrder: '0',
    isActive: true,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setServerError('');

    if (category) {
      setForm({
        name: category.name || '',
        description: category.description || '',
        parentId: category.parentId || '',
        sortOrder: String(category.sortOrder ?? 0),
        isActive: Boolean(category.isActive),
      });
    } else {
      setForm({
        name: '',
        description: '',
        parentId: mode === 'sub' ? activeMainCategories[0]?.id || '' : '',
        sortOrder: '0',
        isActive: true,
      });
    }
  }, [open, category, mode, activeMainCategories]);

  const validate = () => {
    const nextErrors = {};
    if (form.name.trim().length < 2) {
      nextErrors.name = t('categories.validation.nameRequired');
    }
    if (isSubMode && !form.parentId) {
      nextErrors.parentId = t('categories.validation.parentRequired');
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
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        sortOrder: Number.parseInt(form.sortOrder || '0', 10) || 0,
        isActive: form.isActive,
        ...(isSubMode ? { parentId: form.parentId } : {}),
      };

      if (isEdit) {
        await updateCategoryApi(category.id, payload);
      } else {
        await createCategoryApi(payload);
      }

      onSaved?.(isEdit ? 'updated' : 'created');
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

  const title = isEdit
    ? t('categories.editCategory')
    : isSubMode
      ? t('categories.addSub')
      : t('categories.addMain');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="category-form" variant="primary" loading={submitting}>
            {isEdit ? t('categories.form.save') : t('categories.form.create')}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-light px-3.5 py-2.5 text-xs text-danger"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <Input
          label={t('categories.form.name')}
          required
          value={form.name}
          onChange={(e) => {
            setForm((prev) => ({ ...prev, name: e.target.value }));
            if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
          }}
          error={errors.name}
          disabled={submitting}
        />

        {isSubMode && (
          <Select
            label={t('categories.form.parent')}
            placeholder={t('categories.form.selectParent')}
            required
            options={activeMainCategories.map((c) => ({ value: c.id, label: c.name }))}
            value={form.parentId}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, parentId: e.target.value }));
              if (errors.parentId) setErrors((prev) => ({ ...prev, parentId: '' }));
            }}
            error={errors.parentId}
            disabled={submitting}
          />
        )}

        <Textarea
          label={t('categories.form.description')}
          rows={3}
          value={form.description}
          onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          disabled={submitting}
        />

        <NumberInput
          label={t('categories.form.sortOrder')}
          min={0}
          value={form.sortOrder}
          onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
          disabled={submitting}
        />

        <Checkbox
          label={t('categories.form.isActive')}
          checked={form.isActive}
          onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
          disabled={submitting}
        />
      </form>
    </Modal>
  );
}
