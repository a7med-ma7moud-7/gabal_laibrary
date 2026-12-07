import { useEffect, useState } from 'react';
import { Badge, Button, LoadingState, Modal, StatusBadge } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { getCategoryApi } from '../../services/categoriesService.js';

export function CategoryDetailsModal({ open, onClose, categoryId }) {
  const { language, t } = useLanguage();
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !categoryId) return;
    let active = true;
    setLoading(true);
    getCategoryApi(categoryId)
      .then((data) => {
        if (active) setDetails(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, categoryId]);

  const formatDate = (iso) =>
    iso
      ? new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(new Date(iso))
      : '—';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('categories.categoryDetails')}
      size="md"
      closeLabel={t('common.close')}
      footer={
        <Button variant="outline" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
    >
      {loading || !details ? (
        <LoadingState label={t('common.loading')} />
      ) : (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <h3 className="text-base font-bold text-ink">{details.name}</h3>
              {details.description && (
                <p className="text-xs text-ink-secondary mt-1">{details.description}</p>
              )}
            </div>
            <StatusBadge status={details.isActive ? 'success' : 'danger'}>
              {details.isActive ? t('users.active') : t('users.inactive')}
            </StatusBadge>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-ink-secondary">{t('categories.columns.type')}</dt>
              <dd className="mt-1">
                <Badge variant={details.type === 'MAIN' ? 'primary' : 'info'}>
                  {details.type === 'MAIN'
                    ? t('categories.mainCategory')
                    : t('categories.subCategory')}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('categories.columns.parent')}</dt>
              <dd className="mt-1 font-medium text-ink">{details.parentName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('categories.columns.products')}</dt>
              <dd className="mt-1 font-semibold tabular-nums text-ink">{details.productsCount}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-secondary">{t('categories.columns.createdAt')}</dt>
              <dd className="mt-1 tabular-nums text-ink">{formatDate(details.createdAt)}</dd>
            </div>
          </dl>

          {details.type === 'MAIN' && (
            <div className="border-t border-border pt-4 space-y-2">
              <p className="text-xs font-semibold text-ink-secondary">
                {t('categories.columns.subcategories')} ({details.subcategories?.length || 0})
              </p>
              {details.subcategories?.length > 0 ? (
                <ul className="space-y-1.5">
                  {details.subcategories.map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between rounded-lg border border-border bg-cream/40 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-ink">{sub.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-ink-secondary tabular-nums">
                          {sub.productsCount} {t('categories.columns.products')}
                        </span>
                        <StatusBadge status={sub.isActive ? 'success' : 'danger'}>
                          {sub.isActive ? t('users.active') : t('users.inactive')}
                        </StatusBadge>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-secondary">{t('categories.noSubcategories')}</p>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
