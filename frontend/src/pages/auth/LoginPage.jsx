import { useEffect, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Globe, Lock, ShieldCheck, User } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo.jsx';
import { Button, Card, CardContent, Input, LoadingState } from '../../components/ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

export default function LoginPage() {
  const { isAuthenticated, isInitializing, login } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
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
      <div className="min-h-screen flex items-center justify-center auth-ambient-bg">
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

  return (
    <div className="min-h-screen auth-ambient-bg flex flex-col justify-between px-4 py-6 sm:px-6">
      {/* Subtle Gabal Mountain Contour Curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[44vh] w-full select-none"
      >
        <path
          d="M0 290 C 240 210, 420 340, 690 250 C 940 168, 1180 285, 1440 205 L 1440 420 L 0 420 Z"
          fill="#183F35"
          fillOpacity="0.045"
        />
        <path
          d="M0 335 C 310 265, 530 370, 840 285 C 1090 216, 1270 310, 1440 265 L 1440 420 L 0 420 Z"
          fill="#183F35"
          fillOpacity="0.065"
        />
        <path
          d="M0 288 C 240 208, 420 338, 690 248 C 940 166, 1180 283, 1440 203"
          fill="none"
          stroke="#183F35"
          strokeOpacity="0.12"
          strokeWidth="1.25"
        />
      </svg>
      {/* Top Bar */}
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <BrandLogo />
        <button
          type="button"
          onClick={toggleLanguage}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/80 bg-surface/90 backdrop-blur-sm px-3 text-xs font-medium text-ink shadow-xs hover:bg-primary-light/70 hover:text-primary transition-colors"
        >
          <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{language === 'ar' ? 'EN' : 'عربي'}</span>
        </button>
      </div>

      {/* Main Login Card */}
      <main className="mx-auto w-full max-w-md my-8">
        <Card className="bg-surface/95 backdrop-blur-sm border-border/80 shadow-[0_18px_45px_-22px_rgba(24,63,53,0.22)]">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-light px-2.5 py-1 text-[11px] font-medium text-primary">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('app.tagline')}</span>
              </div>
              <h1 className="text-xl font-bold text-ink tracking-tight pt-1">
                {t('auth.loginTitle')}
              </h1>
              <p className="text-xs sm:text-sm text-ink-secondary">{t('auth.loginSubtitle')}</p>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-light px-3.5 py-3 text-xs text-danger"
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
                className="w-full mt-2"
              >
                {submitting ? t('auth.signingIn') : t('auth.signIn')}
              </Button>
            </form>

            <p className="border-t border-border pt-4 text-xs text-ink-secondary leading-relaxed">
              {t('auth.internalNotice')}
            </p>
          </CardContent>
        </Card>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-ink-secondary">
        {t('app.name')} — {t('app.branchLabel')}
      </footer>
    </div>
  );
}
