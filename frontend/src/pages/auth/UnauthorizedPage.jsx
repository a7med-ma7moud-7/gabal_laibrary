import { ArrowRight, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

export default function UnauthorizedPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-lg py-12">
      <Card>
        <CardContent className="p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-light text-danger">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-bold text-ink">{t('auth.unauthorizedTitle')}</h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              {t('auth.unauthorizedSubtitle')}
            </p>
          </div>

          <Button
            variant="primary"
            onClick={() => navigate('/')}
            leftIcon={ArrowRight}
            className="[&_svg]:ltr:rotate-180"
          >
            {t('common.backToDashboard')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
