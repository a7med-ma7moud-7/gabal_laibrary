import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button, Checkbox, Input, Modal, Textarea } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { createSupplierApi, updateSupplierApi } from '../../services/suppliersService.js';

export function SupplierFormModal({ open, onClose, supplier = null, onSaved }) {
  const { t } = useLanguage();
  const isEdit = Boolean(supplier);

  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    address: '',
    taxNumber: '',
    notes: '',
    isActive: true,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setServerError('');

    if (supplier) {
      setForm({
        name: supplier.name || '',
        contactPerson: supplier.contactPerson || '',
        phone: supplier.phone || '',
        email: supplier.email || '',
        address: supplier.address || '',
        taxNumber: supplier.taxNumber || '',
        notes: supplier.notes || '',
        isActive: Boolean(supplier.isActive),
      });
    } else {
      setForm({
        name: '',
        contactPerson: '',
        phone: '',
        email: '',
        address: '',
        taxNumber: '',
        notes: '',
        isActive: true,
      });
    }
  }, [open, supplier]);

  const validate = () => {
    const nextErrors = {};
    if (form.name.trim().length < 2) {
      nextErrors.name = t('suppliers.validation.nameRequired');
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = t('suppliers.validation.emailInvalid');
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
        contactPerson: form.contactPerson.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        taxNumber: form.taxNumber.trim() || null,
        notes: form.notes.trim() || null,
        ...(isEdit ? { isActive: form.isActive } : {}),
      };

      const saved = isEdit
        ? await updateSupplierApi(supplier.id, payload)
        : await createSupplierApi(payload);

      onSaved?.(saved, isEdit ? 'updated' : 'created');
      onClose?.();
    } catch (error) {
      setServerError(error.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  const setField = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? t('suppliers.editSupplier') : t('suppliers.addSupplier')}
      size="lg"
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="supplier-form" variant="primary" loading={submitting}>
            {isEdit ? t('suppliers.form.save') : t('suppliers.form.create')}
          </Button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-light px-3.5 py-2.5 text-xs text-danger"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={t('suppliers.form.name')}
            required
            value={form.name}
            onChange={setField('name')}
            error={errors.name}
            disabled={submitting}
          />
          <Input
            label={t('suppliers.form.contactPerson')}
            value={form.contactPerson}
            onChange={setField('contactPerson')}
            disabled={submitting}
          />
          <Input
            label={t('suppliers.form.phone')}
            value={form.phone}
            onChange={setField('phone')}
            disabled={submitting}
          />
          <Input
            label={t('suppliers.form.email')}
            type="email"
            value={form.email}
            onChange={setField('email')}
            error={errors.email}
            disabled={submitting}
          />
          <Input
            label={t('suppliers.form.address')}
            value={form.address}
            onChange={setField('address')}
            disabled={submitting}
          />
          <Input
            label={t('suppliers.form.taxNumber')}
            value={form.taxNumber}
            onChange={setField('taxNumber')}
            disabled={submitting}
          />
        </div>

        <Textarea
          label={t('suppliers.form.notes')}
          rows={2}
          value={form.notes}
          onChange={setField('notes')}
          disabled={submitting}
        />

        {isEdit && (
          <Checkbox
            label={t('suppliers.form.isActive')}
            checked={form.isActive}
            onChange={setField('isActive')}
            disabled={submitting}
          />
        )}
      </form>
    </Modal>
  );
}
