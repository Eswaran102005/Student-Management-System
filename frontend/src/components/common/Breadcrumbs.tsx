import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items = [], className = '' }) => {
  return (
    <nav aria-label="Breadcrumb" className={`flex items-center ${className}`}>
      <ol className="flex items-center gap-1.5 text-xs text-[#6B5557] dark:text-[#D4B4B6]">
        <li>
          <Link
            to="/"
            className="hover:text-[#DC0208] dark:hover:text-[#FFEF93] transition-colors flex items-center"
            title="Home"
          >
            <Home className="w-3.5 h-3.5" />
          </Link>
        </li>
        {items.map((crumb, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={idx} className="flex items-center gap-1.5">
              <ChevronRight className="w-3 h-3 text-[#6B5557]/60 dark:text-[#D4B4B6]/60" />
              {isLast || !crumb.href ? (
                <span className="font-semibold text-[#100001] dark:text-[#FFF7F5] truncate max-w-[200px]">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  to={crumb.href}
                  className="hover:text-[#DC0208] dark:hover:text-[#FFEF93] transition-colors truncate max-w-[180px]"
                >
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;

