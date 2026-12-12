import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  KeyRound,
  LogOut,
  Calendar,
  Globe,
  Sun,
  Moon,
  Info,
  CheckCheck,
  ChevronRight,
  Shield,
  HeartPulse,
  Command,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import ChangePasswordModal from '../../pages/auth/ChangePasswordModal';
import CommandPalette from '../navigation/CommandPalette';

interface TopbarProps {
  onToggleSidebar?: () => void;
}

const breadcrumbTitles: Record<string, string> = {
  '/': 'Dashboard Overview',
  '/attendance': 'Daily Hour Attendance',
  '/students/registration': 'Student Management & Registration',
  '/bulk-operations': 'Bulk CSV Student Wizard',
  '/leaves/mlod': 'ML / OD Management',
  '/leaves/long-absent': 'Long Absent Tracking',
  '/reports/daily': 'Daily Attendance Report',
  '/reports/monthly': 'Monthly Progress Report',
  '/reports/semester': 'Semester Attendance Report',
  '/reports/boost-up': 'Attendance Boost-Up Analytics',
  '/approvals/boost-up': 'Principal Boost-Up Approvals',
  '/calendar': 'Calendar & Day Order Allocation',
  '/masters': 'Academic Masters (Courses, Batches, Sections)',
  '/admin/user-rights': 'User Rights & Permissions Matrix',
  '/admin/features': 'Feature Settings & Differentiators',
  '/admin/system-health': 'System Health & Cloud Architecture',
  '/system-health': 'System Health & Cloud Architecture',
  '/analytics': 'Smart Analytics & Heatmaps',
  '/portal': 'Student Portal & Leave Application',
  '/admin/security': 'Security & Enrolment Center',
  '/settings/sessions': 'Active Devices & Sessions',
};

export const Topbar: React.FC<TopbarProps> = ({ onToggleSidebar }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage } = useLanguage();

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Global Ctrl+K / Cmd+K Keyboard Shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Notifications query
  const { data: inboxData } = useQuery({
    queryKey: ['notifications-inbox'],
    queryFn: async () => {
      const res = await api.get('/notifications/inbox');
      return res.data.data;
    },
    refetchInterval: 30000,
  });

  const unreadCount = inboxData?.unreadCount || 0;
  const notifications = inboxData?.notifications || [];

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/notifications/inbox/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-inbox'] });
    },
  });

  const currentTitle = breadcrumbTitles[location.pathname] || 'Campus Portal';

  return (
    <>
      <header className="h-16 sm:h-18 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-[#E2E8F0] dark:border-[#304158] sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between transition-colors duration-200">
        {/* Left: Mobile Toggle & Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onToggleSidebar}
            className="p-2 text-[#0891B2] dark:text-[#22B8E6] hover:bg-[#F1F5F9] dark:hover:bg-[#1D2D43] rounded-xl lg:hidden focus:outline-none cursor-pointer"
            aria-label="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumb Path */}
          <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-[#A7B4C5] truncate">
            <span className="text-[#0891B2] dark:text-[#22B8E6] font-extrabold tracking-tight">EduAttend</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] dark:text-[#304158]" />
            <span className="text-[#172033] dark:text-[#F8FAFC] truncate font-bold">{currentTitle}</span>
          </div>

          <span className="sm:hidden text-xs font-extrabold text-[#0891B2] dark:text-[#22B8E6] truncate">
            {currentTitle}
          </span>
        </div>

        {/* Center: Command Palette Trigger Button */}
        <div className="hidden md:flex items-center w-72 lg:w-96">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="w-full pl-3.5 pr-2.5 py-2 text-xs rounded-xl border border-[#E2E8F0] dark:border-[#304158] bg-[#F4F7FB] dark:bg-[#172438] text-[#64748B] dark:text-[#A7B4C5] hover:border-[#0891B2] dark:hover:border-[#22B8E6] flex items-center justify-between transition-all cursor-pointer group text-left"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-[#64748B] dark:text-[#A7B4C5] group-hover:text-[#0891B2] dark:group-hover:text-[#22B8E6] transition-colors" />
              <span>Search modules, actions...</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#1D2D43] border border-[#E2E8F0] dark:border-[#304158] text-[10px] font-mono font-bold text-[#64748B] dark:text-[#A7B4C5]">
                ⌘K
              </kbd>
            </div>
          </button>
        </div>

        {/* Right: Controls & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Academic Year Pill */}
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F7FB] dark:bg-[#172438] border border-[#E2E8F0] dark:border-[#304158] text-[11px] font-bold text-[#0891B2] dark:text-[#22B8E6]">
            <Calendar className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF]" />
            <span>AY 2026–2027</span>
          </div>

          {/* Live Data Refresh */}
          <button
            type="button"
            onClick={() => queryClient.invalidateQueries()}
            className="p-2 text-[#64748B] dark:text-[#A7B4C5] hover:text-[#0891B2] dark:hover:text-[#22B8E6] hover:bg-[#F1F5F9] dark:hover:bg-[#1D2D43] rounded-xl transition-colors focus:outline-none cursor-pointer"
            title="Refresh Active Data"
            aria-label="Refresh Active Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 text-[#64748B] dark:text-[#A7B4C5] hover:text-[#0891B2] dark:hover:text-[#22B8E6] hover:bg-[#F1F5F9] dark:hover:bg-[#1D2D43] rounded-xl transition-colors focus:outline-none cursor-pointer"
            title="Toggle Theme"
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FBBF24]" />
            ) : (
              <Moon className="w-4 h-4 text-[#172033]" />
            )}
          </button>

          {/* Notification Inbox */}
          <div className="relative">
            <button
              onClick={() => {
                setIsNotificationsOpen(!isNotificationsOpen);
                setIsProfileMenuOpen(false);
              }}
              className="relative p-2 text-[#64748B] dark:text-[#A7B4C5] hover:text-[#0891B2] dark:hover:text-[#22B8E6] hover:bg-[#F1F5F9] dark:hover:bg-[#1D2D43] rounded-xl transition-colors focus:outline-none cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-[#0891B2] dark:bg-[#22B8E6] text-white dark:text-[#080F1D] rounded-full text-[10px] font-extrabold flex items-center justify-center px-1">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Notification Dropdown */}
            {isNotificationsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsNotificationsOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#172438] rounded-2xl shadow-2xl border border-[#E2E8F0] dark:border-[#304158] z-50 overflow-hidden text-left">
                  <div className="p-3.5 border-b border-[#E2E8F0] dark:border-[#304158] flex items-center justify-between bg-[#F4F7FB] dark:bg-[#111827]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC]">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0891B2] dark:bg-[#22B8E6] text-white dark:text-[#080F1D]">
                          {unreadCount} New
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => markReadMutation.mutate('all')}
                        className="text-[11px] font-semibold text-[#0891B2] dark:text-[#22B8E6] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#304158] text-xs">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-[#64748B] dark:text-[#A7B4C5]">
                        No notifications right now.
                      </div>
                    ) : (
                      notifications.map((n: any) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            if (!n.isRead) markReadMutation.mutate(n.id);
                            if (n.linkUrl) navigate(n.linkUrl);
                            setIsNotificationsOpen(false);
                          }}
                          className={`p-3.5 flex items-start gap-3 hover:bg-[#F4F7FB] dark:hover:bg-[#1D2D43] cursor-pointer transition-colors ${
                            !n.isRead ? 'bg-[#0891B2]/5 dark:bg-[#22B8E6]/10' : ''
                          }`}
                        >
                          <Info className="w-4 h-4 text-[#0891B2] dark:text-[#22B8E6] shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-[#172033] dark:text-[#F8FAFC] truncate">{n.title}</div>
                            <p className="text-[11px] text-[#64748B] dark:text-[#A7B4C5] mt-0.5 leading-relaxed">{n.message}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              onClick={() => {
                setIsProfileMenuOpen(!isProfileMenuOpen);
                setIsNotificationsOpen(false);
              }}
              className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1D2D43] transition-colors focus:outline-none cursor-pointer"
            >
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0891B2] to-[#0D9488] dark:from-[#22B8E6] dark:to-[#2DD4BF] text-white dark:text-[#080F1D] flex items-center justify-center font-bold text-xs uppercase shadow-xs">
                  {user?.fullName?.charAt(0) || 'U'}
                </div>
                <span className="w-2.5 h-2.5 rounded-full bg-[#34D399] ring-2 ring-white dark:ring-[#111827] absolute -bottom-0.5 -right-0.5" />
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC] leading-tight">
                  {user?.fullName}
                </div>
                <div className="text-[10px] font-bold text-[#0891B2] dark:text-[#22B8E6] leading-tight">
                  {user?.role}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#64748B] dark:text-[#A7B4C5] hidden sm:block" />
            </button>

            {/* Profile Dropdown */}
            {isProfileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsProfileMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#172438] rounded-2xl shadow-2xl border border-[#E2E8F0] dark:border-[#304158] py-2 z-50 text-left">
                  <div className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#304158]">
                    <p className="text-xs font-bold text-[#172033] dark:text-[#F8FAFC] truncate">{user?.fullName}</p>
                    <p className="text-[10px] text-[#64748B] dark:text-[#A7B4C5] truncate">{user?.email}</p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0891B2]/10 dark:bg-[#22B8E6]/15 text-[#0891B2] dark:text-[#22B8E6] border border-[#0891B2]/25 dark:border-[#22B8E6]/35">
                      {user?.role}
                    </span>
                  </div>

                  <div className="py-1">
                    {['Admin', 'Super Admin', 'Principal', 'Management'].includes(user?.role || '') && (
                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          navigate('/admin/security');
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-[#172033] dark:text-[#F8FAFC] hover:bg-[#F4F7FB] dark:hover:bg-[#1D2D43] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#22B8E6]" />
                        Security & Enrolment
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        navigate('/settings/sessions');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#172033] dark:text-[#F8FAFC] hover:bg-[#F4F7FB] dark:hover:bg-[#1D2D43] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#64748B] dark:text-[#A7B4C5]" />
                      Active Device Sessions
                    </button>

                    {(['Super Admin', 'Admin', 'Principal'].includes(user?.role || '')) && (
                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          navigate('/admin/system-health');
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-[#172033] dark:text-[#F8FAFC] hover:bg-[#F4F7FB] dark:hover:bg-[#1D2D43] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <HeartPulse className="w-3.5 h-3.5 text-[#0D9488] dark:text-[#2DD4BF]" />
                        System Health Dashboard
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setIsChangePasswordOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#172033] dark:text-[#F8FAFC] hover:bg-[#F4F7FB] dark:hover:bg-[#1D2D43] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#64748B] dark:text-[#A7B4C5]" />
                      Change Password
                    </button>
                  </div>

                  <div className="pt-1 border-t border-[#E2E8F0] dark:border-[#304158]">
                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        logout();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-[#DC2626] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Change Password Modal */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />

      {/* Command Palette Modal */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
    </>
  );
};

export default Topbar;
