import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  Clock,
  UserMinus,
  FileBarChart,
  TrendingUp,
  ShieldCheck,
  Calendar,
  Database,
  Sliders,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  GraduationCap,
  X,
  Sparkles,
  HeartPulse,
  UploadCloud,
  LineChart,
  MessageSquare,
  UserCheck,
  Bell,
  GitPullRequest,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useRealtimeMessages } from '../../hooks/useRealtimeMessages';
import Tooltip from '../common/Tooltip';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavItem {
  name: string;
  code: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
}) => {
  const { user, hasPermission } = useAuth();
  const location = useLocation();
  const { unreadCount: messagingUnreadCount } = useRealtimeMessages();

  // Navigation Grouped by Enterprise SaaS Domains
  const navSections: NavSection[] = [
    {
      title: 'Core Overview',
      items: [
        ...(user?.role === 'Student' || user?.role === 'Parent'
          ? [{ name: 'Student Portal', code: 'STUDENT_PORTAL', path: '/portal', icon: GraduationCap }]
          : [{ name: 'Dashboard', code: 'DASHBOARD', path: '/', icon: LayoutDashboard }]),
        { name: 'Messaging Hub', code: 'MESSAGING', path: '/messages', icon: MessageSquare },
      ],
    },
    {
      title: 'Academics & Attendance',
      items: [
        { name: 'Attendance Marking', code: 'ATTENDANCE', path: '/attendance', icon: CheckSquare },
        { name: 'Student Directory', code: 'STUDENT_REGISTRATION', path: '/students/registration', icon: Users },
        { name: 'ML / OD Management', code: 'ML_OD', path: '/leaves/mlod', icon: Clock },
        { name: 'Long Absent Tracking', code: 'LONG_ABSENT', path: '/leaves/long-absent', icon: UserMinus },
      ],
    },
    {
      title: 'Reports & Approvals',
      items: [
        { name: 'Attendance Reports', code: 'REPORTS', path: '/reports/daily', icon: FileBarChart },
        { name: 'Scheduled Reports', code: 'SCHEDULED_REPORTS', path: '/schedules/reports', icon: Clock },
        { name: 'Smart Analytics', code: 'ANALYTICS', path: '/analytics', icon: LineChart },
        { name: 'Attendance Boost-up', code: 'BOOST_UP_REPORT', path: '/reports/boost-up', icon: TrendingUp },
        { name: 'Boost-up Approvals', code: 'BOOST_UP', path: '/approvals/boost-up', icon: ShieldCheck },
        { name: 'Workflow Approvals', code: 'WORKFLOWS', path: '/approvals/workflows', icon: GitPullRequest },
      ],
    },
    {
      title: 'Institution & Masters',
      items: [
        { name: 'Academic Calendar', code: 'CALENDAR', path: '/calendar', icon: Calendar },
        { name: 'Master Screens', code: 'MASTERS', path: '/masters', icon: Database },
        { name: 'Substitute Staff', code: 'SUBSTITUTES', path: '/admin/substitutes', icon: UserPlus },
        { name: 'Bulk Import Wizard', code: 'BULK_OPERATIONS', path: '/bulk-operations', icon: UploadCloud },
      ],
    },
    {
      title: 'Administration & System',
      items: [
        { name: 'User Management', code: 'USER_MANAGEMENT', path: '/admin/users', icon: UserCheck },
        { name: 'Security & Enrolment', code: 'USER_RIGHTS_SEC', path: '/admin/security', icon: ShieldCheck },
        { name: 'User Rights Matrix', code: 'USER_RIGHTS', path: '/admin/user-rights', icon: Sliders },
        { name: 'Notifications Center', code: 'NOTIFICATIONS', path: '/notifications', icon: Bell },
        { name: 'System Telemetry', code: 'AUDIT_LOGS', path: '/admin/system-health', icon: HeartPulse },
        { name: 'Feature Settings', code: 'FEATURE_SETTINGS', path: '/admin/features', icon: Settings },
      ],
    },
  ];

  // Collapsed sections toggle state
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  const toggleSection = (title: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  // RBAC Filtering backed by server-verified permissions
  const filterItem = (item: NavItem) => {
    if (item.code === 'MESSAGING') return true;
    if (user?.role === 'Admin' || user?.role === 'Super Admin') return true;

    if (item.code === 'STUDENT_PORTAL') {
      return user?.role === 'Student' || user?.role === 'Parent' || hasPermission('STUDENT_PORTAL', 'canView');
    }
    if (item.code === 'BOOST_UP') {
      return hasPermission('BOOST_UP', 'canApprove');
    }
    if (item.code === 'BOOST_UP_REPORT' || item.code === 'SCHEDULED_REPORTS') {
      return hasPermission('REPORTS', 'canView');
    }
    if (item.code === 'SUBSTITUTES') {
      return hasPermission('MASTERS', 'canView');
    }
    if (item.code === 'BULK_OPERATIONS') {
      return hasPermission('STUDENT_REGISTRATION', 'canView') || hasPermission('BULK_OPERATIONS', 'canView');
    }
    if (item.code === 'USER_MANAGEMENT' || item.code === 'USER_RIGHTS_SEC') {
      return hasPermission('USER_RIGHTS', 'canView');
    }

    return hasPermission(item.code, 'canView');
  };

  return (
    <>
      {/* Mobile Backdrop with Smooth Fade */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="mobile-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
            className="fixed inset-0 bg-[#292126]/60 backdrop-blur-xs z-40 lg:hidden"
            onClick={onClose}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Deep Burgundy Enterprise Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 bg-gradient-to-b from-[#800021] via-[#6d0722] to-[#243A66] text-[#FFF8F6] flex flex-col transition-transform duration-250 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } ${isCollapsed ? 'w-20' : 'w-64'} shadow-2xl border-r border-white/10 will-change-transform`}
      >
        {/* Header / Brand */}
        <div className="h-16 sm:h-18 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white font-extrabold shadow-sm shrink-0">
              <GraduationCap className="w-5 h-5 text-[#FFE4D8]" />
            </div>
            {!isCollapsed && (
              <div className="leading-tight truncate text-left">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-white block">
                  Apex University
                </span>
                <span className="text-[10px] text-[#FFE4D8]/80 font-bold tracking-wider uppercase block">
                  Campus & Attendance
                </span>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="lg:hidden text-white/70 hover:text-white p-1.5 rounded-xl hover:bg-white/10 focus:outline-none cursor-pointer"
            aria-label="Close navigation drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Institution Badge */}
        {!isCollapsed && (
          <div className="mx-3.5 mt-3 p-2 rounded-xl bg-black/20 border border-white/10 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5 text-[#FFE4D8]">
              <Sparkles className="w-3.5 h-3.5 text-[#FF69B4]" />
              <span className="font-bold text-[10px] tracking-wider uppercase">AY 2026–2027</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#881144] text-[10px] font-bold text-white uppercase tracking-wider">
              {user?.role || 'Staff'}
            </span>
          </div>
        )}

        {/* Navigation Sections */}
        <nav
          className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3 text-left custom-scrollbar"
          aria-label="Main Navigation"
        >
          {navSections.map((sec) => {
            const visibleItems = sec.items.filter(filterItem);
            if (visibleItems.length === 0) return null;

            const isSectionClosed = collapsedSections[sec.title];

            return (
              <div key={sec.title} className="space-y-1">
                {/* Section Header (when expanded) */}
                {!isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleSection(sec.title)}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase text-[#FFE4D8]/60 hover:text-white transition-colors cursor-pointer"
                  >
                    <span>{sec.title}</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-200 ${
                        isSectionClosed ? '-rotate-90' : 'rotate-0'
                      }`}
                    />
                  </button>
                )}

                {/* Section Items */}
                <AnimatePresence initial={false}>
                  {(!isSectionClosed || isCollapsed) && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18, ease: 'easeInOut' }}
                      className="space-y-0.5"
                    >
                      {visibleItems.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                          item.path === '/'
                            ? location.pathname === '/'
                            : location.pathname.startsWith(item.path);

                        const navLinkContent = (
                          <NavLink
                            to={item.path}
                            onClick={() => {
                              if (window.innerWidth < 1024) onClose();
                            }}
                            className={`relative flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 group cursor-pointer ${
                              isActive
                                ? 'bg-white text-[#800021] font-bold shadow-md'
                                : 'text-white/85 hover:bg-white/10 hover:text-white'
                            } ${isCollapsed ? 'justify-center' : ''}`}
                          >
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-110 ${
                                isActive ? 'text-[#800021]' : 'text-[#FFE4D8]'
                              }`}
                            />
                            {!isCollapsed ? (
                              <>
                                <span className="truncate flex-1">{item.name}</span>
                                {item.code === 'MESSAGING' && messagingUnreadCount > 0 && (
                                  <span
                                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                                      isActive ? 'bg-[#800021] text-white' : 'bg-white text-[#800021]'
                                    }`}
                                  >
                                    {messagingUnreadCount > 9 ? '9+' : messagingUnreadCount}
                                  </span>
                                )}
                                {isActive && (
                                  <motion.div
                                    layoutId="sidebar-active-indicator"
                                    className="w-1.5 h-1.5 rounded-full bg-[#800021]"
                                    transition={{ duration: 0.2 }}
                                  />
                                )}
                              </>
                            ) : (
                              item.code === 'MESSAGING' && messagingUnreadCount > 0 && (
                                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#f0abb9] ring-2 ring-[#800021]" />
                              )
                            )}
                          </NavLink>
                        );

                        if (isCollapsed) {
                          return (
                            <Tooltip key={item.path} content={item.name} position="right">
                              {navLinkContent}
                            </Tooltip>
                          );
                        }

                        return <div key={item.path}>{navLinkContent}</div>;
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </nav>

        {/* Footer Collapse Toggle & User Profile */}
        <div className="p-3 border-t border-white/10 bg-black/20 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#FFE4D8] text-[#800021] flex items-center justify-center font-extrabold text-xs shrink-0 shadow-sm">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
              {!isCollapsed && (
                <div className="flex-1 min-w-0 text-left">
                  <div className="text-xs font-bold text-white truncate leading-tight">
                    {user?.fullName}
                  </div>
                  <div className="text-[10px] text-[#FFE4D8]/70 truncate">{user?.email}</div>
                </div>
              )}
            </div>

            {/* Collapse / Expand Toggle Button (Desktop Only) */}
            <button
              type="button"
              onClick={onToggleCollapse}
              className="hidden lg:flex p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
