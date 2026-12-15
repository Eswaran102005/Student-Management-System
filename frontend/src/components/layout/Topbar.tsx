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
      <header className="h-16 sm:h-18 bg-white dark:bg-[#160405] border-b border-[#E8DFDF] dark:border-[#3D1518] sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between transition-colors duration-200">
        {/* Left: Mobile Toggle & Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onToggleSidebar}
            className="p-2 text-[#DC0208] dark:text-[#FFEF93] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] rounded-xl lg:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208] cursor-pointer"
            aria-label="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumb Path */}
          <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#6B5557] dark:text-[#D4B4B6] truncate">
            <span className="text-[#DC0208] dark:text-[#FFEF93] font-extrabold tracking-tight">EduAttend</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#CBD5E1] dark:text-[#3D1518]" />
            <span className="text-[#100001] dark:text-[#FFF7F5] truncate font-bold">{currentTitle}</span>
          </div>

          <span className="sm:hidden text-xs font-extrabold text-[#DC0208] dark:text-[#FFEF93] truncate">
            {currentTitle}
          </span>
        </div>

        {/* Center: Command Palette Trigger Button */}
        <div className="hidden md:flex items-center w-72 lg:w-96">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="w-full pl-3.5 pr-2.5 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#100001] text-[#6B5557] dark:text-[#D4B4B6] hover:border-[#DC0208] dark:hover:border-[#DC0208] flex items-center justify-between transition-colors cursor-pointer group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208]"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-[#6B5557] dark:text-[#D4B4B6] group-hover:text-[#DC0208] dark:group-hover:text-[#FFEF93] transition-colors" />
              <span>Search modules, actions...</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#1D0709] border border-[#E8DFDF] dark:border-[#3D1518] text-[10px] font-mono font-bold text-[#6B5557] dark:text-[#D4B4B6]">
                ⌘K
              </kbd>
            </div>
          </button>
        </div>

        {/* Right: Controls & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {/* Academic Year Pill (Champagne Yellow Highlight) */}
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFEF93]/45 dark:bg-[#FFEF93]/12 border border-[#E5C94C]/60 dark:border-[#FFEF93]/30 text-[11px] font-bold text-[#100001] dark:text-[#FFEF93] tnum">
            <Calendar className="w-3.5 h-3.5 text-[#9A6B00] dark:text-[#FFEF93]" />
            <span>AY 2026–2027</span>
          </div>

          {/* Live Data Refresh */}
          <button
            type="button"
            onClick={() => queryClient.invalidateQueries()}
            className="p-2 text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208] cursor-pointer"
            title="Refresh Active Data"
            aria-label="Refresh Active Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Theme Toggle */}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208] cursor-pointer"
            title="Toggle Theme"
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FBBF24]" />
            ) : (
              <Moon className="w-4 h-4 text-[#100001]" />
            )}
          </button>

          {/* Notification Inbox */}
          <div className="relative">
            <button
              onClick={() => {
                setIsNotificationsOpen(!isNotificationsOpen);
                setIsProfileMenuOpen(false);
              }}
              className="relative p-2 text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208] cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-[#DC0208] text-white rounded-full text-[10px] font-extrabold flex items-center justify-center px-1 tnum">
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
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#1D0709] rounded-2xl shadow-2xl border border-[#E8DFDF] dark:border-[#3D1518] z-50 overflow-hidden text-left">
                  <div className="p-3.5 border-b border-[#E8DFDF] dark:border-[#3D1518] flex items-center justify-between bg-[#FAF7F5] dark:bg-[#160405]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#100001] dark:text-[#FFF7F5]">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DC0208] text-white tnum">
                          {unreadCount} New
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => markReadMutation.mutate('all')}
                        className="text-[11px] font-semibold text-[#DC0208] dark:text-[#FFEF93] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#E8DFDF] dark:divide-[#3D1518] text-xs">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-[#6B5557] dark:text-[#D4B4B6]">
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
                          className={`p-3.5 flex items-start gap-3 hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] cursor-pointer transition-colors ${
                            !n.isRead ? 'bg-[#FFF5F5] dark:bg-[#270B0E]/60' : ''
                          }`}
                        >
                          <Info className="w-4 h-4 text-[#DC0208] dark:text-[#FFEF93] shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-[#100001] dark:text-[#FFF7F5] truncate">{n.title}</div>
                            <p className="text-[11px] text-[#6B5557] dark:text-[#D4B4B6] mt-0.5 leading-relaxed">{n.message}</p>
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
              className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0208] cursor-pointer"
            >
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-[#DC0208] text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs">
                  {user?.fullName?.charAt(0) || 'U'}
                </div>
                <span className="w-2.5 h-2.5 rounded-full bg-[#34D399] ring-2 ring-white dark:ring-[#160405] absolute -bottom-0.5 -right-0.5" />
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-[#100001] dark:text-[#FFF7F5] leading-tight">
                  {user?.fullName}
                </div>
                <div className="text-[10px] font-bold text-[#DC0208] dark:text-[#FFEF93] leading-tight">
                  {user?.role}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B5557] dark:text-[#D4B4B6] hidden sm:block" />
            </button>

            {/* Profile Dropdown */}
            {isProfileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsProfileMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#1D0709] rounded-2xl shadow-2xl border border-[#E8DFDF] dark:border-[#3D1518] py-2 z-50 text-left">
                  <div className="px-4 py-2.5 border-b border-[#E8DFDF] dark:border-[#3D1518]">
                    <p className="text-xs font-bold text-[#100001] dark:text-[#FFF7F5] truncate">{user?.fullName}</p>
                    <p className="text-[10px] text-[#6B5557] dark:text-[#D4B4B6] truncate">{user?.email}</p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF5F5] dark:bg-[#270B0E] text-[#B80207] dark:text-[#FFEF93] border border-[#FFB8BA] dark:border-[#3D1518]">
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
                        className="w-full text-left px-4 py-2 text-xs font-medium text-[#100001] dark:text-[#FFF7F5] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#DC0208] dark:text-[#FFEF93]" />
                        Security & Enrolment
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        navigate('/settings/sessions');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#100001] dark:text-[#FFF7F5] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#6B5557] dark:text-[#D4B4B6]" />
                      Active Device Sessions
                    </button>

                    {(['Super Admin', 'Admin', 'Principal'].includes(user?.role || '')) && (
                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          navigate('/admin/system-health');
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-[#100001] dark:text-[#FFF7F5] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <HeartPulse className="w-3.5 h-3.5 text-[#DC0208] dark:text-[#FFEF93]" />
                        System Health Dashboard
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setIsChangePasswordOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#100001] dark:text-[#FFF7F5] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#6B5557] dark:text-[#D4B4B6]" />
                      Change Password
                    </button>
                  </div>

                  <div className="pt-1 border-t border-[#E8DFDF] dark:border-[#3D1518]">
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
