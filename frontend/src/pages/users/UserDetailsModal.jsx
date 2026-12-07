import { Badge, Button, Modal, StatusBadge } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

export function UserDetailsModal({ open, onClose, user }) {
  const { language, t } = useLanguage();

  if (!user) return null;

  const formatDate = (iso) => {
    if (!iso) return t('users.neverLoggedIn');
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('users.userDetails')}
      size="md"
      closeLabel={t('common.close')}
      footer={
        <Button variant="outline" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h3 className="text-base font-bold text-ink">{user.fullName}</h3>
            <p className="text-xs text-ink-secondary">@{user.username}</p>
          </div>
          <StatusBadge status={user.isActive ? 'success' : 'danger'}>
            {user.isActive ? t('users.active') : t('users.inactive')}
          </StatusBadge>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-xs text-ink-secondary">{t('users.columns.role')}</dt>
            <dd className="mt-1">
              <Badge variant="primary">{user.role?.name || '—'}</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">{t('users.columns.email')}</dt>
            <dd className="mt-1 font-medium text-ink">{user.email || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">{t('users.form.phone')}</dt>
            <dd className="mt-1 font-medium text-ink tabular-nums">{user.phone || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">{t('users.columns.lastLogin')}</dt>
            <dd className="mt-1 text-ink tabular-nums">{formatDate(user.lastLoginAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-secondary">{t('users.columns.createdAt')}</dt>
            <dd className="mt-1 text-ink tabular-nums">{formatDate(user.createdAt)}</dd>
          </div>
        </dl>

        {user.permissions?.length > 0 && (
          <div className="border-t border-border pt-4 space-y-2">
            <p className="text-xs font-semibold text-ink-secondary">
              {t('roles.permissionsCount', { count: user.permissions.length })}
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
              {user.permissions.map((perm) => (
                <Badge key={perm} variant="neutral" className="text-[11px]">
                  {perm}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
