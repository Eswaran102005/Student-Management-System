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
      <header className="h-16 sm:h-18 bg-white/95 dark:bg-[#1e151b]/95 backdrop-blur-md border-b border-[#EADDE0] dark:border-[#38232c] sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between transition-colors duration-200">
        {/* Left: Mobile Toggle & Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onToggleSidebar}
            className="p-2 text-[#800021] dark:text-[#f0abb9] hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] rounded-xl lg:hidden focus:outline-none"
            aria-label="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumb Path */}
          <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-[#81747A] dark:text-[#a89aa1] truncate">
            <span className="text-[#800021] dark:text-[#f0abb9] font-bold">Apex University</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#EADDE0] dark:text-[#38232c]" />
            <span className="text-[#292126] dark:text-white truncate font-bold">{currentTitle}</span>
          </div>

          <span className="sm:hidden text-xs font-extrabold text-[#800021] dark:text-[#f0abb9] truncate">
            {currentTitle}
          </span>
        </div>

        {/* Center: Command Palette Trigger Button */}
        <div className="hidden md:flex items-center w-72 lg:w-96">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className="w-full pl-3.5 pr-2.5 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] dark:text-[#a89aa1] hover:border-[#800021] dark:hover:border-[#f0abb9] flex items-center justify-between transition-all cursor-pointer group text-left"
          >
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-[#81747A] dark:text-[#a89aa1] group-hover:text-[#800021] transition-colors" />
              <span>Search modules, actions...</span>
            </div>
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded-md bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c] text-[10px] font-mono font-bold text-[#81747A] dark:text-[#c7b9c1]">
                ⌘K
              </kbd>
            </div>
          </button>
        </div>

        {/* Right: Controls & Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Academic Year Pill */}
          <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] text-[11px] font-bold text-[#800021] dark:text-[#f0abb9]">
            <Calendar className="w-3.5 h-3.5 text-[#881144] dark:text-[#f0abb9]" />
            <span>AY 2026–2027</span>
          </div>

          {/* Theme Toggle */}
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 text-[#81747A] dark:text-[#a89aa1] hover:text-[#800021] dark:hover:text-[#f0abb9] hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] rounded-xl transition-colors focus:outline-none cursor-pointer"
            title="Toggle Theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-[#243A66]" />
            )}
          </button>

          {/* Notification Inbox */}
          <div className="relative">
            <button
              onClick={() => {
                setIsNotificationsOpen(!isNotificationsOpen);
                setIsProfileMenuOpen(false);
              }}
              className="relative p-2 text-[#81747A] dark:text-[#a89aa1] hover:text-[#800021] dark:hover:text-[#f0abb9] hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] rounded-xl transition-colors focus:outline-none cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-[#800021] text-white rounded-full text-[10px] font-bold flex items-center justify-center px-1 animate-pulse">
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
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl shadow-2xl border border-[#EADDE0] dark:border-[#38232c] z-50 overflow-hidden text-left">
                  <div className="p-3.5 border-b border-[#EADDE0] dark:border-[#38232c] flex items-center justify-between bg-[#FFF8F6] dark:bg-[#140D11]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#292126] dark:text-white">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#800021] text-white">
                          {unreadCount} New
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => markReadMutation.mutate('all')}
                        className="text-[11px] font-semibold text-[#800021] dark:text-[#f0abb9] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#f4eaec] dark:divide-[#2d1e26] text-xs">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-[#81747A] dark:text-[#a89aa1]">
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
                          className={`p-3.5 flex items-start gap-3 hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] cursor-pointer transition-colors ${
                            !n.isRead ? 'bg-[#FFE4D8]/30 dark:bg-[#400010]/20' : ''
                          }`}
                        >
                          <Info className="w-4 h-4 text-[#800021] dark:text-[#f0abb9] shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-[#292126] dark:text-white truncate">{n.title}</div>
                            <p className="text-[11px] text-[#81747A] dark:text-[#c2b5bc] mt-0.5 leading-relaxed">{n.message}</p>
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
              className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] transition-colors focus:outline-none cursor-pointer"
            >
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-[#800021] text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs">
                  {user?.fullName?.charAt(0) || 'U'}
                </div>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1e151b] absolute -bottom-0.5 -right-0.5" />
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-bold text-[#292126] dark:text-white leading-tight">
                  {user?.fullName}
                </div>
                <div className="text-[10px] font-bold text-[#800021] dark:text-[#f0abb9] leading-tight">
                  {user?.role}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#81747A] hidden sm:block" />
            </button>

            {/* Profile Dropdown */}
            {isProfileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsProfileMenuOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl shadow-2xl border border-[#EADDE0] dark:border-[#38232c] py-2 z-50 text-left">
                  <div className="px-4 py-2.5 border-b border-[#EADDE0] dark:border-[#38232c]">
                    <p className="text-xs font-bold text-[#292126] dark:text-white truncate">{user?.fullName}</p>
                    <p className="text-[10px] text-[#81747A] dark:text-[#a89aa1] truncate">{user?.email}</p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fdf2f4] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021]">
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
                        className="w-full text-left px-4 py-2 text-xs font-medium text-[#292126] dark:text-white hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#800021] dark:text-[#f0abb9]" />
                        Security & Enrolment
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        navigate('/settings/sessions');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#292126] dark:text-white hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#81747A] dark:text-[#a89aa1]" />
                      Active Device Sessions
                    </button>

                    {(['Super Admin', 'Admin', 'Principal'].includes(user?.role || '')) && (
                      <button
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          navigate('/admin/system-health');
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-[#292126] dark:text-white hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <HeartPulse className="w-3.5 h-3.5 text-[#800021] dark:text-[#f0abb9]" />
                        System Health Dashboard
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        setIsChangePasswordOpen(true);
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#292126] dark:text-white hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#81747A] dark:text-[#a89aa1]" />
                      Change Password
                    </button>
                  </div>

                  <div className="pt-1 border-t border-[#EADDE0] dark:border-[#38232c]">
                    <button
                      onClick={() => {
                        setIsProfileMenuOpen(false);
                        logout();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-[#800021] dark:text-[#f0abb9] hover:bg-[#fdf2f4] dark:hover:bg-[#400010]/30 flex items-center gap-2.5 transition-colors cursor-pointer"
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
