import React, { useState, useEffect, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import MobileBottomNav from './MobileBottomNav';
import PageTransition from './PageTransition';
import { ToastProvider } from '../../contexts/ToastContext';
import SplashScreen from '../feedback/SplashScreen';
import TopLeftRevealOverlay from '../navigation/TopLeftRevealOverlay';
import RouteLoader from '../feedback/RouteLoader';

export const AppShell: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('eduattend_sidebar_collapsed') === 'true';
  });

  const location = useLocation();

  const [showLoginReveal, setShowLoginReveal] = useState<boolean>(() => {
    const shouldShow = sessionStorage.getItem('eduattend_login_opening') === 'true';
    if (shouldShow) {
      sessionStorage.removeItem('eduattend_login_opening');
    }
    return shouldShow;
  });

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    const hasSeen = sessionStorage.getItem('eduattend_splash_shown');
    return !hasSeen;
  });

  // Background prefetching of frequent module bundles to guarantee instant 0ms mobile transitions
  useEffect(() => {
    const prefetchTimer = setTimeout(() => {
      import('../../pages/leaves/MLODPage');
      import('../../pages/students/StudentRegistrationPage');
      import('../../pages/reports/ReportsPage');
      import('../../pages/masters/MastersPage');
      import('../../pages/admin/UserRightsPage');
      import('../../pages/calendar/CalendarPage');
      import('../../pages/leaves/LongAbsentPage');
    }, 600);
    return () => clearTimeout(prefetchTimer);
  }, []);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('eduattend_sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleSplashFinish = () => {
    sessionStorage.setItem('eduattend_splash_shown', 'true');
    setShowSplash(false);
  };

  const handleLoginRevealFinish = () => {
    sessionStorage.removeItem('eduattend_login_opening');
    setShowLoginReveal(false);
  };

  return (
    <ToastProvider>
      {showSplash && <SplashScreen onFinish={handleSplashFinish} minimumDuration={650} />}
      {showLoginReveal && <TopLeftRevealOverlay onComplete={handleLoginRevealFinish} duration={850} />}

      <div className="min-h-screen bg-[#FFF8F6] dark:bg-[#140D11] flex transition-colors duration-200">
        {/* Deep Burgundy Collapsible Sidebar */}
        <Sidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          isCollapsed={isCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />

        {/* Main App Content Area */}
        <div
          className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-300 ease-in-out ${
            isCollapsed ? 'lg:pl-20' : 'lg:pl-64'
          }`}
        >
          <Topbar onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-8">
            <AnimatePresence mode="wait" initial={false}>
              <PageTransition key={location.pathname}>
                <Suspense fallback={<RouteLoader />}>
                  <Outlet />
                </Suspense>
              </PageTransition>
            </AnimatePresence>
          </main>

          {/* Mobile Navigation Dock */}
          <MobileBottomNav onOpenMenu={() => setIsSidebarOpen(true)} />
        </div>
      </div>
    </ToastProvider>
  );
};

export default AppShell;
