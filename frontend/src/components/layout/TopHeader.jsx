import { useState } from 'react';
import { Bell, Globe, Layers, LogOut, Menu, Moon, ShoppingCart, Sun, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { Badge, Breadcrumbs, Dropdown, DropdownItem, SearchInput, Tooltip } from '../ui/index.js';

export function TopHeader({ currentNavItem, onOpenMobileMenu, onOpenUiShowcase }) {
  const { language, toggleLanguage, t } = useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { user, hasPermission, logout } = useAuth();
  const navigate = useNavigate();
  const [headerSearch, setHeaderSearch] = useState('');

  const handleLogout = async (closeMenu) => {
    closeMenu?.();
    await logout();
    navigate('/login', { replace: true });
  };

  const pageTitle = t(currentNavItem.labelKey);
  const breadcrumbItems =
    currentNavItem.path === '/'
      ? [{ label: t('app.name') }, { label: pageTitle }]
      : [
          { label: t('nav.items.dashboard'), to: '/' },
          { label: t(currentNavItem.groupLabelKey) },
          { label: pageTitle },
        ];

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Start: Mobile Menu + Title & Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t('nav.openMenu')}
            className="lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-ink hover:bg-cream transition-colors"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-ink truncate leading-tight">
              {pageTitle}
            </h1>
            <Breadcrumbs items={breadcrumbItems} className="hidden sm:flex mt-0.5" />
          </div>
        </div>

        {/* End: Quick Sale + Search + Utilities */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {hasPermission('pos.access') && (
            <Link
              to="/pos"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-white shadow-xs hover:bg-primary-hover transition-colors"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('dashboardLive.quickActions.newSale')}</span>
            </Link>
          )}

          <div className="hidden md:block w-56 xl:w-72">
            <SearchInput
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              onClear={() => setHeaderSearch('')}
              placeholder={t('common.searchPlaceholder')}
              aria-label={t('common.searchPlaceholder')}
              className="h-9 text-xs bg-cream/50"
            />
          </div>

          <Tooltip content={t('header.uiKitPreview')} position="bottom">
            <button
              type="button"
              onClick={onOpenUiShowcase}
              aria-label={t('header.uiKitPreview')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
            </button>
          </Tooltip>

          {/* Theme Toggle (Light / Dark) */}
          <Tooltip
            content={isDark ? t('common.lightMode') : t('common.darkMode')}
            position="bottom"
          >
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? t('common.lightMode') : t('common.darkMode')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-warning" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-primary" aria-hidden="true" />
              )}
            </button>
          </Tooltip>

          {/* Language Toggle */}
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 sm:px-3 text-xs font-medium text-ink hover:bg-primary-light/60 hover:text-primary transition-colors"
          >
            <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{language === 'ar' ? 'EN' : 'عربي'}</span>
          </button>

          {/* Notifications (Visual Placeholder) */}
          <Dropdown
            trigger={
              <button
                type="button"
                aria-label={t('header.notificationsTitle')}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
              </button>
            }
            menuClassName="w-72 p-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-ink">{t('header.notificationsTitle')}</p>
                <Badge variant="neutral" className="text-[10px]">
                  {t('common.comingSoon')}
                </Badge>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                {t('header.notificationsEmpty')}
              </p>
            </div>
          </Dropdown>

          {/* Authenticated User Profile Menu */}
          <Dropdown
            trigger={
              <button
                type="button"
                aria-label={user?.fullName || t('header.profileName')}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface ps-1.5 pe-2.5 hover:bg-cream/60 transition-colors"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary-light text-primary">
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="hidden sm:block text-start leading-tight">
                  <span className="block text-xs font-semibold text-ink max-w-28 truncate">
                    {user?.fullName || t('header.profileName')}
                  </span>
                  {user?.role?.name && (
                    <span className="block text-[10px] text-ink-secondary leading-none mt-0.5">
                      {user.role.name}
                    </span>
                  )}
                </span>
              </button>
            }
            menuClassName="w-64 p-2"
          >
            {({ close }) => (
              <div className="space-y-2">
                <div className="px-2 py-1.5 border-b border-border">
                  <p className="text-sm font-semibold text-ink truncate">
                    {user?.fullName || t('header.profileName')}
                  </p>
                  <p className="text-xs text-ink-secondary truncate">@{user?.username}</p>
                  {user?.role?.name && (
                    <Badge variant="primary" className="mt-1.5 text-[10px]">
                      {user.role.name}
                    </Badge>
                  )}
                </div>

                <DropdownItem
                  icon={LogOut}
                  danger
                  onClick={() => handleLogout(close)}
                >
                  {t('auth.logout')}
                </DropdownItem>
              </div>
            )}
          </Dropdown>
        </div>
      </div>
    </header>
  );
}
