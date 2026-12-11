import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  LayoutDashboard,
  CheckSquare,
  Users,
  Clock,
  UserMinus,
  FileBarChart,
  TrendingUp,
  Calendar,
  Database,
  Sliders,
  Settings,
  Bell,
  HeartPulse,
  LineChart,
  UploadCloud,
  GraduationCap,
  Sparkles,
  ArrowRight,
  X,
} from 'lucide-react';
import { modalVariants, backdropVariants } from '../../design-system/animations';
import { useAuth } from '../../contexts/AuthContext';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  name: string;
  category: 'Navigation' | 'Actions' | 'Administration';
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  shortcut?: string;
  roleRestriction?: string[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();

  const commands: (CommandItem & { moduleCode?: string; requiredAction?: 'canView' | 'canApprove' })[] = [
    { id: 'dash', name: 'Dashboard Overview', category: 'Navigation', path: '/', icon: LayoutDashboard, moduleCode: 'DASHBOARD' },
    { id: 'att', name: 'Attendance Marking', category: 'Navigation', path: '/attendance', icon: CheckSquare, moduleCode: 'ATTENDANCE' },
    { id: 'stud', name: 'Student Directory & Registration', category: 'Navigation', path: '/students/registration', icon: Users, moduleCode: 'STUDENT_REGISTRATION' },
    { id: 'mlod', name: 'ML / OD Application', category: 'Navigation', path: '/leaves/mlod', icon: Clock, moduleCode: 'ML_OD' },
    { id: 'long-abs', name: 'Long Absent Tracker', category: 'Navigation', path: '/leaves/long-absent', icon: UserMinus, moduleCode: 'LONG_ABSENT' },
    { id: 'rep', name: 'Attendance Reports Engine', category: 'Navigation', path: '/reports/daily', icon: FileBarChart, moduleCode: 'REPORTS' },
    { id: 'boost', name: 'Boost-Up Approvals', category: 'Navigation', path: '/approvals/boost-up', icon: TrendingUp, moduleCode: 'BOOST_UP', requiredAction: 'canApprove' },
    { id: 'cal', name: 'Academic Calendar & Day Orders', category: 'Navigation', path: '/calendar', icon: Calendar, moduleCode: 'CALENDAR' },
    { id: 'mast', name: 'Master Screens (Programmes, Batches)', category: 'Administration', path: '/masters', icon: Database, moduleCode: 'MASTERS' },
    { id: 'urights', name: 'User Rights & Permission Matrix', category: 'Administration', path: '/admin/user-rights', icon: Sliders, moduleCode: 'USER_RIGHTS' },
    { id: 'health', name: 'System Health & Cloud Architecture', category: 'Administration', path: '/admin/system-health', icon: HeartPulse, moduleCode: 'AUDIT_LOGS' },
    { id: 'analytics', name: 'Smart Analytics & Early Warning', category: 'Navigation', path: '/analytics', icon: LineChart, moduleCode: 'ANALYTICS' },
    { id: 'notif', name: 'Notification Templates', category: 'Administration', path: '/notifications', icon: Bell, moduleCode: 'NOTIFICATIONS' },
    { id: 'bulk', name: 'Bulk Student Excel Importer', category: 'Actions', path: '/bulk-operations', icon: UploadCloud, moduleCode: 'STUDENT_REGISTRATION' },
    { id: 'portal', name: 'Student Attendance Portal', category: 'Navigation', path: '/portal', icon: GraduationCap, moduleCode: 'STUDENT_PORTAL' },
    { id: 'msg', name: 'Messaging Hub', category: 'Navigation', path: '/messages', icon: Sparkles },
  ];

  // Filter commands by server-backed permissions and search query
  const filteredCommands = commands.filter((c) => {
    if (c.moduleCode && user && !['Admin', 'Super Admin'].includes(user.role)) {
      if (!hasPermission(c.moduleCode, c.requiredAction || 'canView')) {
        return false;
      }
    }
    if (c.roleRestriction && user && !c.roleRestriction.includes(user.role)) {
      return false;
    }
    if (!query.trim()) return true;
    return (
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.category.toLowerCase().includes(query.toLowerCase())
    );
  });

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % (filteredCommands.length || 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev === 0 ? (filteredCommands.length || 1) - 1 : prev - 1
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredCommands[selectedIndex]) {
          navigate(filteredCommands[selectedIndex].path);
          onClose();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredCommands, selectedIndex, navigate, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4">
          {/* Backdrop */}
          <motion.div
            variants={backdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-[#292126]/60 backdrop-blur-xs"
          />

          {/* Dialog */}
          <motion.div
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-lg bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] shadow-2xl relative z-10 overflow-hidden text-left"
          >
            {/* Search Header */}
            <div className="p-4 border-b border-[#EADDE0] dark:border-[#38232c] flex items-center gap-3">
              <Search className="w-5 h-5 text-[#800021] dark:text-[#f0abb9] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command or module name..."
                className="w-full text-sm font-medium bg-transparent text-[#292126] dark:text-white placeholder-[#81747A] dark:placeholder-[#7d6a75] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="text-[#81747A] hover:text-[#292126] dark:hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Command Results */}
            <div className="max-h-80 overflow-y-auto p-2 divide-y divide-[#f4eaec] dark:divide-[#2d1e26]">
              {filteredCommands.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#81747A] dark:text-[#a89aa1]">
                  No matching module found.
                </div>
              ) : (
                filteredCommands.map((cmd, idx) => {
                  const isSelected = idx === selectedIndex;
                  const Icon = cmd.icon;

                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={() => {
                        navigate(cmd.path);
                        onClose();
                      }}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`w-full p-2.5 rounded-xl flex items-center justify-between transition-colors text-left text-xs ${
                        isSelected
                          ? 'bg-[#800021] text-white shadow-xs'
                          : 'text-[#292126] dark:text-[#fcf6f8] hover:bg-[#FFF8F6] dark:hover:bg-[#271a21]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <p className="font-bold truncate">{cmd.name}</p>
                          <p
                            className={`text-[10px] ${
                              isSelected ? 'text-white/80' : 'text-[#81747A] dark:text-[#a89aa1]'
                            }`}
                          >
                            {cmd.category}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSelected && <ArrowRight className="w-4 h-4 text-white" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Navigation Hints */}
            <div className="p-3 bg-[#FFF8F6] dark:bg-[#140D11] border-t border-[#EADDE0] dark:border-[#38232c] flex items-center justify-between text-[11px] text-[#81747A] dark:text-[#a89aa1]">
              <div className="flex items-center gap-3">
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#271a21] border border-[#EADDE0] dark:border-[#38232c] font-mono text-[10px]">
                    ↑
                  </kbd>{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#271a21] border border-[#EADDE0] dark:border-[#38232c] font-mono text-[10px]">
                    ↓
                  </kbd>{' '}
                  to navigate
                </span>
                <span>
                  <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#271a21] border border-[#EADDE0] dark:border-[#38232c] font-mono text-[10px]">
                    ↵
                  </kbd>{' '}
                  to select
                </span>
              </div>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#271a21] border border-[#EADDE0] dark:border-[#38232c] font-mono text-[10px]">
                  ESC
                </kbd>{' '}
                to close
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CommandPalette;

