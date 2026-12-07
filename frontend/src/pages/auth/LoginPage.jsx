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

  return (
    <div className="min-h-screen bg-cream flex flex-col justify-between px-4 py-6 sm:px-6">
      {/* Top Bar */}
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <BrandLogo />
        <button
          type="button"
          onClick={toggleLanguage}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-primary-light/60 hover:text-primary transition-colors"
        >
          <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{language === 'ar' ? 'EN' : 'عربي'}</span>
        </button>
      </div>

      {/* Main Login Card */}
      <main className="mx-auto w-full max-w-md my-8">
        <Card className="shadow-sm">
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
