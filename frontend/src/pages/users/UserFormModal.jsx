import { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Button, Checkbox, Input, Modal, Select } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { createUserApi, updateUserApi } from '../../services/usersService.js';

export function UserFormModal({ open, onClose, user, roles = [], onSaved }) {
  const { t } = useLanguage();
  const isEdit = Boolean(user);

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    roleId: '',
    isActive: true,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setServerError('');
    setShowPassword(false);
    setShowConfirmPassword(false);

    if (user) {
      setForm({
        fullName: user.fullName || '',
        username: user.username || '',
        email: user.email || '',
        phone: user.phone || '',
        password: '',
        confirmPassword: '',
        roleId: user.role?.id || '',
        isActive: Boolean(user.isActive),
      });
    } else {
      const defaultRole = roles.find((r) => r.name === 'ADMIN') || roles[0];
      setForm({
        fullName: '',
        username: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        roleId: defaultRole?.id || '',
        isActive: true,
      });
    }
  }, [open, user, roles]);

  const validate = () => {
    const nextErrors = {};
    if (form.fullName.trim().length < 2) {
      nextErrors.fullName = t('users.validation.fullNameRequired');
    }
    if (!/^[a-zA-Z0-9._-]{3,50}$/.test(form.username.trim())) {
      nextErrors.username = t('users.validation.usernameRequired');
    }
    if (!form.roleId) {
      nextErrors.roleId = t('users.validation.roleRequired');
    }

    if (!isEdit) {
      const strong =
        form.password.length >= 8 && /[A-Za-z]/.test(form.password) && /[0-9]/.test(form.password);
      if (!strong) {
        nextErrors.password = t('users.validation.passwordWeak');
      }
      if (form.password !== form.confirmPassword) {
        nextErrors.confirmPassword = t('users.validation.passwordMismatch');
      }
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
      if (isEdit) {
        await updateUserApi(user.id, {
          fullName: form.fullName.trim(),
          username: form.username.trim().toLowerCase(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          roleId: form.roleId,
          isActive: form.isActive,
        });
      } else {
        await createUserApi({
          fullName: form.fullName.trim(),
          username: form.username.trim().toLowerCase(),
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          password: form.password,
          roleId: form.roleId,
          isActive: form.isActive,
        });
      }
      onSaved?.();
      onClose?.();
    } catch (error) {
      const details = error.response?.data?.error?.details;
      if (details && typeof details === 'object') {
        const mapped = {};
        for (const [key, messages] of Object.entries(details)) {
          if (Array.isArray(messages) && messages[0]) {
            mapped[key] = messages[0];
          }
        }
        setErrors(mapped);
      }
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
      title={isEdit ? t('users.editUser') : t('users.addUser')}
      size="md"
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="user-form" variant="primary" loading={submitting}>
            {isEdit ? t('users.form.saveChanges') : t('users.form.createAccount')}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={handleSubmit} noValidate className="space-y-4">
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
            label={t('users.form.fullName')}
            required
            value={form.fullName}
            onChange={setField('fullName')}
            error={errors.fullName}
            disabled={submitting}
          />
          <Input
            label={t('users.form.username')}
            required
            value={form.username}
            onChange={setField('username')}
            error={errors.username}
            disabled={submitting}
          />
          <Input
            label={t('users.form.email')}
            type="email"
            value={form.email}
            onChange={setField('email')}
            error={errors.email}
            disabled={submitting}
          />
          <Input
            label={t('users.form.phone')}
            value={form.phone}
            onChange={setField('phone')}
            error={errors.phone}
            disabled={submitting}
          />
        </div>

        {!isEdit && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('users.form.password')}
              type={showPassword ? 'text' : 'password'}
              required
              helperText={t('users.form.passwordHint')}
              value={form.password}
              onChange={setField('password')}
              error={errors.password}
              disabled={submitting}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  className="rounded-md p-1 text-ink-secondary hover:bg-cream hover:text-ink transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />
            <Input
              label={t('users.form.confirmPassword')}
              type={showConfirmPassword ? 'text' : 'password'}
              required
              value={form.confirmPassword}
              onChange={setField('confirmPassword')}
              error={errors.confirmPassword}
              disabled={submitting}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  className="rounded-md p-1 text-ink-secondary hover:bg-cream hover:text-ink transition-colors"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              }
            />
          </div>
        )}

        <Checkbox
          label={t('users.form.isActive')}
          checked={form.isActive}
          onChange={setField('isActive')}
          disabled={submitting}
        />
      </form>
    </Modal>
  );
}
