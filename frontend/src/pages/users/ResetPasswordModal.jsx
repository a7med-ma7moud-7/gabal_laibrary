import { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Button, Input, Modal } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { resetUserPasswordApi } from '../../services/usersService.js';

export function ResetPasswordModal({ open, onClose, user, onSuccess }) {
  const { t } = useLanguage();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setErrors({});
    setServerError('');
  }, [open, user]);

  if (!user) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');

    const nextErrors = {};
    const strong =
      newPassword.length >= 8 && /[A-Za-z]/.test(newPassword) && /[0-9]/.test(newPassword);
    if (!strong) {
      nextErrors.newPassword = t('users.validation.passwordWeak');
    }
    if (newPassword !== confirmPassword) {
      nextErrors.confirmPassword = t('users.validation.passwordMismatch');
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await resetUserPasswordApi(user.id, newPassword);
      onSuccess?.();
      onClose?.();
    } catch (error) {
      setServerError(error.response?.data?.message || t('auth.errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('users.resetPassword')}
      description={`${user.fullName} (@${user.username})`}
      size="sm"
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="reset-password-form" variant="primary" loading={submitting}>
            {t('users.form.resetAction')}
          </Button>
        </>
      }
    >
      <form id="reset-password-form" onSubmit={handleSubmit} noValidate className="space-y-4">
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
          label={t('users.form.newPassword')}
          type={showNewPassword ? 'text' : 'password'}
          required
          helperText={t('users.form.passwordHint')}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          error={errors.newPassword}
          disabled={submitting}
          rightElement={
            <button
              type="button"
              onClick={() => setShowNewPassword((prev) => !prev)}
              aria-label={showNewPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              className="rounded-md p-1 text-ink-secondary hover:bg-cream hover:text-ink transition-colors"
            >
              {showNewPassword ? (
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
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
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
      </form>
    </Modal>
  );
}
