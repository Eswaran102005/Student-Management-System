import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  CheckSquare,
  Clock,
  FileBarChart,
  Menu,
} from 'lucide-react';

interface MobileBottomNavProps {
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onOpenMenu }) => {
  const navItems = [
    { name: 'Dashboard', to: '/', icon: LayoutDashboard },
    { name: 'Attendance', to: '/attendance', icon: CheckSquare },
    { name: 'ML / OD', to: '/leaves/mlod', icon: Clock },
    { name: 'Reports', to: '/reports/daily', icon: FileBarChart },
  ];

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#111C2E] border-t border-[#E2E8F0] dark:border-[#29384D] px-2 py-1.5 flex items-center justify-around shadow-xl"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-colors duration-150 ${
                isActive
                  ? 'text-[#2563EB] dark:text-[#60A5FA] font-bold'
                  : 'text-[#64748B] hover:text-[#172033] dark:text-[#A7B4C8]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="text-[10px] tracking-tight">{item.name}</span>
                {isActive && (
                  <motion.div
                    layoutId="mobile-nav-active-pill"
                    className="absolute -top-1.5 w-6 h-0.5 rounded-full bg-[#2563EB] dark:bg-[#60A5FA]"
                    transition={{ duration: 0.24, ease: [0.65, 0, 0.35, 1] }}
                  />
                )}
              </>
            )}
          </NavLink>
        );
      })}

      <button
        type="button"
        onClick={onOpenMenu}
        className="flex flex-col items-center justify-center py-1 px-3 rounded-xl text-[#64748B] hover:text-[#2563EB] dark:text-[#A7B4C8] dark:hover:text-[#60A5FA] focus:outline-none"
      >
        <Menu className="w-5 h-5 mb-0.5" />
        <span className="text-[10px] tracking-tight">More</span>
      </button>
    </nav>
  );
};

export default MobileBottomNav;
