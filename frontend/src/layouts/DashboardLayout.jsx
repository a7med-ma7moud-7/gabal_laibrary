import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { UiShowcaseModal } from '../components/common/UiShowcaseModal.jsx';
import { Sidebar } from '../components/layout/Sidebar.jsx';
import { TopHeader } from '../components/layout/TopHeader.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';
import { findNavItemByPath } from '../routes/navigationConfig.js';

const SIDEBAR_STORAGE_KEY = 'gabal_library_sidebar_collapsed';

export function DashboardLayout() {
  const { pathname } = useLocation();
  const { t } = useLanguage();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [uiShowcaseOpen, setUiShowcaseOpen] = useState(false);

  const currentNavItem = findNavItemByPath(pathname);

  useEffect(() => {
    const pageTitle = t(currentNavItem.labelKey);
    document.title = `${pageTitle} | ${t('app.name')}`;
  }, [currentNavItem, t]);

  const handleToggleCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleCloseMobile = useCallback(() => {
    setMobileMenuOpen(false);
  }, []);

  return (
    <div className="min-h-screen flex bg-cream text-ink">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={handleCloseMobile}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          currentNavItem={currentNavItem}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenUiShowcase={() => setUiShowcaseOpen(true)}
        />

        <main className="flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <UiShowcaseModal open={uiShowcaseOpen} onClose={() => setUiShowcaseOpen(false)} />
    </div>
  );
}
