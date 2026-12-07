import { useEffect, useMemo } from 'react';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { NAVIGATION_GROUPS } from '../../routes/navigationConfig.js';
import { cn } from '../../utils/cn.js';
import { BrandLogo } from '../common/BrandLogo.jsx';
import { Tooltip } from '../ui/index.js';

function SidebarContent({ collapsed, onToggleCollapse, onCloseMobile, isMobile = false }) {
  const { t, isRtl } = useLanguage();
  const { hasPermission } = useAuth();

  const visibleGroups = useMemo(
    () =>
      NAVIGATION_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => hasPermission(item.permission)),
      })).filter((group) => group.items.length > 0),
    [hasPermission]
  );

  return (
    <div className="flex h-full flex-col bg-surface">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border px-4',
          collapsed && !isMobile ? 'justify-center' : 'justify-between gap-2'
        )}
      >
        <NavLink to="/" onClick={onCloseMobile} className="min-w-0">
          <BrandLogo collapsed={collapsed && !isMobile} />
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t('nav.closeMenu')}
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-cream hover:text-ink transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : (
          !collapsed && (
            <Tooltip content={t('nav.collapseSidebar')} position="bottom">
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={t('nav.collapseSidebar')}
                className="rounded-lg p-1.5 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
              >
                <PanelLeftClose
                  className={cn('h-4 w-4', isRtl && 'rotate-180')}
                  aria-hidden="true"
                />
              </button>
            </Tooltip>
          )
        )}
      </div>

      <nav
        aria-label="Main navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {visibleGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            {(!collapsed || isMobile) && (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-secondary/80">
                {t(group.labelKey)}
              </p>
            )}

            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const label = t(item.labelKey);

                const linkElement = (
                  <NavLink
                    to={item.path}
                    end={item.path === '/' || item.path === '/sales'}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150',
                        collapsed && !isMobile && 'justify-center px-2',
                        isActive
                          ? 'bg-primary text-white shadow-xs'
                          : 'text-ink-secondary hover:bg-primary-light/70 hover:text-primary'
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
                  </NavLink>
                );

                return (
                  <li key={item.id}>
                    {collapsed && !isMobile ? (
                      <Tooltip content={label} position="end" className="w-full justify-center">
                        {linkElement}
                      </Tooltip>
                    ) : (
                      linkElement
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {!isMobile && (
        <div className="shrink-0 border-t border-border p-3">
          {collapsed ? (
            <div className="flex justify-center">
              <Tooltip content={t('nav.expandSidebar')} position="end">
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label={t('nav.expandSidebar')}
                  className="rounded-lg p-2 text-ink-secondary hover:bg-primary-light/60 hover:text-primary transition-colors"
                >
                  <PanelLeftOpen
                    className={cn('h-4 w-4', isRtl && 'rotate-180')}
                    aria-hidden="true"
                  />
                </button>
              </Tooltip>
            </div>
          ) : (
            <div className="rounded-lg bg-cream/80 px-3 py-2.5 border border-border/70">
              <p className="text-[11px] font-semibold text-primary">{t('app.phaseBadge')}</p>
              <p className="text-[11px] text-ink-secondary mt-0.5">{t('app.tagline')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { pathname } = useLocation();

  useEffect(() => {
    onCloseMobile?.();
  }, [pathname, onCloseMobile]);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseMobile?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 border-e border-border bg-surface transition-[width] duration-200 sticky top-0 h-dvh',
          collapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
        />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 start-0 z-10 w-72 max-w-[85vw] border-e border-border bg-surface shadow-xl">
            <SidebarContent
              collapsed={false}
              onCloseMobile={onCloseMobile}
              isMobile
            />
          </aside>
        </div>
      )}
    </>
  );
}
