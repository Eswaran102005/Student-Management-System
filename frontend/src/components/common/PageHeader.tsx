import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import LineReveal from './LineReveal';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  badge?: React.ReactNode;
  statusBadge?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  breadcrumbs,
  actions,
  badge,
  statusBadge,
  className = '',
}) => {
  const displayBadge = badge || statusBadge;

  return (
    <div className={`mb-6 sm:mb-8 text-left ${className}`}>
      {/* Breadcrumb Navigation */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-2.5">
          <ol className="flex items-center gap-1.5 text-xs text-[#53434B] dark:text-[#d1c3cb]">
            <li>
              <Link
                to="/"
                className="hover:text-[#800021] dark:hover:text-[#f0abb9] transition-colors flex items-center"
              >
                <Home className="w-3.5 h-3.5" />
              </Link>
            </li>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={idx} className="flex items-center gap-1.5">
                  <ChevronRight className="w-3 h-3 text-[#EADDE0] dark:text-[#5a3e4d]" />
                  {isLast || !crumb.href ? (
                    <span className="font-semibold text-[#292126] dark:text-[#fcf6f8] truncate max-w-[200px]">
                      {crumb.label}
                    </span>
                  ) : (
                    <Link
                      to={crumb.href}
                      className="hover:text-[#800021] dark:hover:text-[#f0abb9] transition-colors truncate max-w-[180px]"
                    >
                      {crumb.label}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      {/* Title & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <LineReveal
              text={title}
              as="h1"
              lineClassName="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#292126] dark:text-[#fcf6f8]"
            />
            {displayBadge && <div>{displayBadge}</div>}
          </div>
          {subtitle && (
            <LineReveal
              text={subtitle}
              as="p"
              delay={0.12}
              lineClassName="text-xs sm:text-sm text-[#53434B] dark:text-[#d1c3cb] mt-1 font-medium leading-relaxed"
            />
          )}
        </div>

        {actions && <div className="flex items-center gap-2.5 shrink-0 flex-wrap">{actions}</div>}
      </div>
    </div>
  );
};

export default PageHeader;
