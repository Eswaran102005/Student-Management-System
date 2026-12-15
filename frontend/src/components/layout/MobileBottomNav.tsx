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
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#160405] border-t border-[#E8DFDF] dark:border-[#3D1518] px-2 py-1.5 flex items-center justify-around shadow-xl"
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
                  ? 'text-[#DC0208] dark:text-[#FFEF93] font-bold'
                  : 'text-[#6B5557] hover:text-[#100001] dark:text-[#D4B4B6]'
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
                    className="absolute -top-1.5 w-6 h-0.5 rounded-full bg-[#DC0208] dark:bg-[#FFEF93]"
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
        className="flex flex-col items-center justify-center py-1 px-3 rounded-xl text-[#6B5557] hover:text-[#DC0208] dark:text-[#D4B4B6] dark:hover:text-[#FFEF93] focus:outline-none"
      >
        <Menu className="w-5 h-5 mb-0.5" />
        <span className="text-[10px] tracking-tight">More</span>
      </button>
    </nav>
  );
};

export default MobileBottomNav;
