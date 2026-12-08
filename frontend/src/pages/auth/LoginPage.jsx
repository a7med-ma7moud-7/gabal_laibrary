import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Boxes,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Moon,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sun,
  User,
} from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo.jsx';
import { Button, Input, LoadingState } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';

export default function LoginPage() {
  const { isAuthenticated, isInitializing, login } = useAuth();
  const { language, isRtl, toggleLanguage, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = `${t('auth.signIn')} | ${t('app.name')}`;
  }, [t]);

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream">
        <LoadingState label={t('common.loading')} />
      </div>
    );
  }

  if (isAuthenticated) {
    const redirectTo = location.state?.from?.pathname || '/';
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setAuthError('');

    const errors = {};
    if (!username.trim()) {
      errors.username = t('auth.validation.usernameRequired');
    }
    if (!password) {
      errors.password = t('auth.validation.passwordRequired');
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await login({ username: username.trim(), password });
      const redirectTo = location.state?.from?.pathname || '/';
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const code = error.response?.data?.error?.code;
      if (code === 'ACCOUNT_INACTIVE') {
        setAuthError(t('auth.errors.accountInactive'));
      } else if (error.response?.status === 401 || code === 'INVALID_CREDENTIALS') {
        setAuthError(t('auth.errors.invalidCredentials'));
      } else {
        setAuthError(error.response?.data?.message || t('auth.errors.generic'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const highlights = isRtl
    ? [
        {
          icon: ShoppingCart,
          title: 'نقطة بيع سريعة (POS)',
          desc: 'بيع نقدي فوري، دعم الباركود، وطباعة إيصالات احترافية.',
        },
        {
          icon: Boxes,
          title: 'إدارة المخزون الذكية',
          desc: 'تتبع لحظي للأرصدة، سجل حركات غير قابل للتعديل، وتنبيهات نواقص.',
        },
        {
          icon: ShoppingBag,
          title: 'المشتريات والموردون',
          desc: 'استلام فواتير الشراء وحساب تلقائي لمتوسط التكلفة المرجح.',
        },
        {
          icon: BarChart3,
          title: 'تقارير مالية دقيقة',
          desc: 'قائمة دخل شاملة، متابعة المصروفات، وصافي ربح حقيقي بالجنيه المصري.',
        },
      ]
    : [
        {
          icon: ShoppingCart,
          title: 'Fast Point of Sale',
          desc: 'Instant cash checkout, barcode scanning, and bilingual receipts.',
        },
        {
          icon: Boxes,
          title: 'Smart Inventory Control',
          desc: 'Real-time stock balances, immutable ledger, and low-stock alerts.',
        },
        {
          icon: ShoppingBag,
          title: 'Purchases & Suppliers',
          desc: 'Atomic purchase receiving with automatic weighted average cost.',
        },
        {
          icon: BarChart3,
          title: 'Accurate Financial Reports',
          desc: 'Complete Profit & Loss analytics, operating expenses, and live net profit.',
        },
      ];

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-surface">
      {/* Brand Editorial Showcase Panel (Desktop) */}
      <aside className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#102B24] via-[#183F35] to-[#245749] p-8 xl:p-12 text-white">
        {/* Ambient radial light + subtle mountain contour curves */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -end-32 h-96 w-96 rounded-full bg-[#3A7D6A]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -start-24 h-80 w-80 rounded-full bg-[#F5F1E8]/10 blur-3xl"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 900 320"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 w-full opacity-20"
        >
          <path
            d="M0 220 C 180 140, 340 270, 520 175 C 680 95, 790 190, 900 130 L 900 320 L 0 320 Z"
            fill="#F5F1E8"
            fillOpacity="0.18"
          />
          <path
            d="M0 265 C 220 205, 400 295, 620 215 C 760 165, 830 225, 900 195 L 900 320 L 0 320 Z"
            fill="#F5F1E8"
            fillOpacity="0.12"
          />
        </svg>

        {/* Top Brand Row */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/12 ring-1 ring-white/20 backdrop-blur-sm">
              <BookOpen className="h-6 w-6 text-[#F5F1E8]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight text-white">{t('app.name')}</p>
              <p className="text-xs text-[#F5F1E8]/75">{t('app.branchLabel')}</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#F5F1E8] ring-1 ring-white/15 backdrop-blur-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
            <span>{t('app.tagline')}</span>
          </span>
        </div>

        {/* Center Hero + Feature Cards */}
        <div className="relative z-10 my-auto py-4 space-y-6 max-w-xl">
          <div className="space-y-2.5">
            <h2 className="text-2xl xl:text-3xl font-bold leading-snug tracking-tight text-white">
              {isRtl
                ? 'إدارة متكاملة لمكتبة جبل في منصة واحدة سريعة وآمنة'
                : 'Complete Library Operations in One Fast, Secure Workspace'}
            </h2>
            <p className="text-sm leading-relaxed text-[#F5F1E8]/80">
              {isRtl
                ? 'تحكّم في المبيعات اليومية، المخزون، الموردين، المصروفات التشغيلية، والتقارير المالية بدقة محاسبية عالية.'
                : 'Manage daily cash POS sales, real-time inventory, supplier purchases, operating expenses, and live Profit & Loss reports.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white/[0.07] p-3.5 ring-1 ring-white/12 backdrop-blur-sm transition-colors hover:bg-white/[0.11]"
                >
                  <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/12 text-[#F5F1E8]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#F5F1E8]/70">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Strip */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-4 text-xs text-[#F5F1E8]/70">
          <span>
            {isRtl
              ? 'العملة المعتمدة: الجنيه المصري (EGP) • الدفع النقدي'
              : 'Fixed Currency: Egyptian Pound (EGP) • Cash Only'}
          </span>
          <span className="font-mono text-[11px] text-[#F5F1E8]/60">v1.0</span>
        </div>
      </aside>

      {/* Form Panel (Full-height, subtle ambient shading, zero scroll on desktop) */}
      <section className="relative overflow-hidden lg:col-span-6 xl:col-span-5 flex min-h-dvh lg:min-h-0 lg:h-full flex-col justify-between bg-gradient-to-br from-[#FBF9F4] via-[#F5F1E8]/75 to-[#EAE5D8]/65 dark:from-[#0C1412] dark:via-[#101C19] dark:to-[#152420] px-6 py-5 sm:px-10 lg:px-10 xl:px-14">
        {/* Subtle ambient shading & delicate contour wash on light panel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -end-24 h-72 w-72 rounded-full bg-[#183F35]/[0.07] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -start-24 h-80 w-80 rounded-full bg-[#285B4B]/[0.08] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(24, 63, 53, 0.08) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 600 220"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-36 w-full"
        >
          <path
            d="M0 155 C 150 95, 290 190, 450 120 C 520 90, 565 125, 600 105 L 600 220 L 0 220 Z"
            fill="#183F35"
            fillOpacity="0.055"
          />
          <path
            d="M0 185 C 180 135, 340 205, 600 148 L 600 220 L 0 220 Z"
            fill="#183F35"
            fillOpacity="0.045"
          />
        </svg>

        {/* Top Controls */}
        <div className="relative z-10 flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <BrandLogo />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? t('common.lightMode') : t('common.darkMode')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border/90 bg-surface/90 backdrop-blur-sm text-ink shadow-xs hover:border-primary/40 hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-warning" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/90 bg-surface/90 backdrop-blur-sm px-3.5 text-xs font-semibold text-ink shadow-xs hover:border-primary/40 hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{language === 'ar' ? 'English' : 'العربية'}</span>
            </button>
          </div>
        </div>

        {/* Centered Login Form */}
        <main className="relative z-10 mx-auto my-auto w-full max-w-md py-4">
          <div className="rounded-3xl border border-border/80 bg-surface/95 backdrop-blur-md p-6 sm:p-8 shadow-[0_22px_55px_-24px_rgba(24,63,53,0.22)] space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-light px-3 py-1 text-[11px] font-semibold text-primary">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isRtl ? 'بوابة الموظفين المصرح لهم' : 'Authorized Staff Portal'}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-ink pt-1">
                {t('auth.loginTitle')}
              </h1>
              <p className="text-sm text-ink-secondary leading-relaxed">
                {t('auth.loginSubtitle')}
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-light px-3.5 py-3 text-xs font-medium text-danger"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <Input
                label={t('auth.usernameLabel')}
                placeholder={t('auth.usernamePlaceholder')}
                leftIcon={User}
                autoComplete="username"
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (fieldErrors.username) {
                    setFieldErrors((prev) => ({ ...prev, username: '' }));
                  }
                }}
                error={fieldErrors.username}
                disabled={submitting}
              />

              <Input
                label={t('auth.passwordLabel')}
                type={showPassword ? 'text' : 'password'}
                placeholder={t('auth.passwordPlaceholder')}
                leftIcon={Lock}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
                error={fieldErrors.password}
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

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full mt-2 h-11 text-sm font-semibold"
              >
                {submitting ? t('auth.signingIn') : t('auth.signIn')}
              </Button>
            </form>

            <div className="border-t border-border pt-4 text-xs text-ink-secondary leading-relaxed">
              {t('auth.internalNotice')}
            </div>
          </div>
        </main>

        {/* Bottom Footer */}
        <footer className="relative z-10 text-center text-xs text-ink-secondary">
          {t('app.name')} — {t('app.branchLabel')}
        </footer>
      </section>
    </div>
  );
}
