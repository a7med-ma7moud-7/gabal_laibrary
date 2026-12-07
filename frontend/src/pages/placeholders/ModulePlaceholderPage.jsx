import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, CardContent } from '../../components/ui/index.js';
import { useLanguage } from '../../context/LanguageContext.jsx';

export default function ModulePlaceholderPage({ navItem }) {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const Icon = navItem.icon;
  const title = t(navItem.labelKey);
  const subtitle = t(`placeholders.modules.${navItem.placeholderKey}.subtitle`);
  const features = t(`placeholders.modules.${navItem.placeholderKey}.features`);
  const featureList = Array.isArray(features) ? features : [];

  return (
    <div className="mx-auto max-w-3xl py-4">
      <Card className="overflow-hidden">
        <CardContent className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <Badge variant="primary">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {t('placeholders.badge')}
                </Badge>
                <h2 className="text-xl font-bold text-ink">{title}</h2>
                <p className="text-sm text-ink-secondary">{subtitle}</p>
              </div>
            </div>
          </div>

          <p className="rounded-xl border border-border bg-cream/60 px-4 py-3 text-xs sm:text-sm text-ink-secondary leading-relaxed">
            {t('placeholders.description')}
          </p>

          {featureList.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                {t('placeholders.plannedFeaturesTitle')}
              </h3>
              <ul className="space-y-2.5">
                {featureList.map((feature, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-sm text-ink">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-primary mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2 border-t border-border">
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate('/')}
              leftIcon={ArrowRight}
              className="[&_svg]:ltr:rotate-180"
            >
              {t('common.backToDashboard')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
