import React, { useState, useMemo } from 'react';
import {
  Search,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Eye,
  X,
  CheckSquare,
  Square,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

export interface Column<T = any> {
  key?: string;
  id?: string;
  accessorKey?: string;
  header: string | React.ReactNode;
  sortable?: boolean;
  render?: (row: T, index: number) => React.ReactNode;
  cell?: (row: T, index: number) => React.ReactNode;
  accessorFn?: (row: T) => any;
  className?: string;
  width?: string;
}

export type ColumnDef<T = any> = Column<T>;

export interface DataTableProps<T = any> {
  columns: Column<T>[];
  data: T[];
  keyField?: keyof T | ((row: T) => string);
  isLoading?: boolean;
  loading?: boolean;
  searchPlaceholder?: string;
  searchField?: (row: T) => string;
  defaultPageSize?: number;
  initialPageSize?: number;
  selectable?: boolean;
  onSelectionChange?: (selectedRows: T[]) => void;
  bulkActions?: (selectedRows: T[], clearSelection: () => void) => React.ReactNode;
  exportFileName?: string;
  enableExport?: boolean;
  enableGlobalSearch?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyDescription?: string;
  extraFilters?: React.ReactNode;
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data = [],
  keyField = 'id',
  isLoading = false,
  loading,
  searchPlaceholder = 'Search records...',
  searchField,
  defaultPageSize = 10,
  initialPageSize,
  selectable = false,
  onSelectionChange,
  bulkActions,
  exportFileName = 'export-data',
  enableExport = true,
  enableGlobalSearch = true,
  emptyTitle,
  emptyMessage,
  emptyDescription = 'Try adjusting your filters or search terms.',
  extraFilters,
}: DataTableProps<T>) {
  const actualLoading = loading !== undefined ? loading : isLoading;
  const actualDefaultPageSize = initialPageSize !== undefined ? initialPageSize : defaultPageSize;
  const actualEmptyTitle = emptyMessage || emptyTitle || 'No records found';

  const shouldReduceMotion = useReducedMotion();

  // Normalize column keys
  const getColKey = (col: Column<T>, idx: number): string => {
    return col.key || col.id || col.accessorKey || `col_${idx}`;
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(actualDefaultPageSize);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    () => new Set(columns.map((c, i) => getColKey(c, i)))
  );
  const [showColMenu, setShowColMenu] = useState(false);

  React.useEffect(() => {
    setVisibleColumns(new Set(columns.map((c, i) => getColKey(c, i))));
  }, [columns]);

  // Row Key Extractor
  const getRowKey = (row: T, index: number): string => {
    if (typeof keyField === 'function') return keyField(row);
    if (row && row[keyField] !== undefined) return String(row[keyField]);
    return String(index);
  };

  // Cell Content Extractor
  const getCellValue = (col: Column<T>, row: T, index: number): React.ReactNode => {
    if (col.cell) return col.cell(row, index);
    if (col.render) return col.render(row, index);
    if (col.accessorFn) return col.accessorFn(row);
    const key = col.accessorKey || col.key || col.id;
    if (key && row[key] !== undefined) return row[key];
    return '—';
  };

  // Filtered Data based on Search
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return data;
    const term = searchTerm.toLowerCase();

    return data.filter((row) => {
      if (searchField) {
        return searchField(row).toLowerCase().includes(term);
      }
      return Object.values(row).some((val) =>
        String(val ?? '').toLowerCase().includes(term)
      );
    });
  }, [data, searchTerm, searchField]);

  // Sorted Data
  const sortedData = useMemo(() => {
    if (!sortKey) return filteredData;

    const sortCol = columns.find((c, i) => getColKey(c, i) === sortKey || (c.accessorKey || c.key || c.id) === sortKey);

    return [...filteredData].sort((a, b) => {
      const aVal = sortCol?.accessorFn ? sortCol.accessorFn(a) : a[sortKey];
      const bVal = sortCol?.accessorFn ? sortCol.accessorFn(b) : b[sortKey];

      if (aVal === bVal) return 0;
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      const compare = String(aVal).localeCompare(String(bVal), undefined, { numeric: true });
      return sortDirection === 'asc' ? compare : -compare;
    });
  }, [filteredData, sortKey, sortDirection, columns]);

  // Paginated Slices
  const totalPages = Math.ceil(sortedData.length / pageSize) || 1;

  React.useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, currentPage, pageSize]);

  // Sorting Handler
  const handleSort = (key: string) => {
    if (sortKey === key) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortKey(null);
      }
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  // Selection Handlers
  const toggleSelectAll = () => {
    const pageKeys = paginatedData.map((r, i) => getRowKey(r, i));
    const allPageSelected = pageKeys.length > 0 && pageKeys.every((k) => selectedKeys.has(k));
    const newSet = new Set(selectedKeys);
    if (allPageSelected) {
      pageKeys.forEach((k) => newSet.delete(k));
    } else {
      pageKeys.forEach((k) => newSet.add(k));
    }
    setSelectedKeys(newSet);
    onSelectionChange?.(data.filter((r, i) => newSet.has(getRowKey(r, i))));
  };

  const toggleSelectRow = (row: T, index: number) => {
    const key = getRowKey(row, index);
    const newSet = new Set(selectedKeys);
    if (newSet.has(key)) {
      newSet.delete(key);
    } else {
      newSet.add(key);
    }
    setSelectedKeys(newSet);

    const selectedRows = data.filter((r, i) => newSet.has(getRowKey(r, i)));
    onSelectionChange?.(selectedRows);
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
    onSelectionChange?.([]);
  };

  // CSV Export
  const handleExportCSV = () => {
    const activeCols = columns.filter((c, i) => visibleColumns.has(getColKey(c, i)));
    const headers = activeCols.map((c) =>
      typeof c.header === 'string' ? c.header : getColKey(c, 0)
    );

    const csvRows = sortedData.map((row) =>
      activeCols.map((c) => {
        let val = '';
        if (c.accessorFn) val = String(c.accessorFn(row) ?? '');
        else {
          const key = c.accessorKey || c.key || c.id;
          val = key && row[key] !== undefined ? String(row[key]) : '';
        }
        return `"${val.replace(/"/g, '""')}"`;
      }).join(',')
    );

    const csvContent = [headers.join(','), ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${exportFileName}-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-3.5 text-left">
      {/* Controls Bar: Search, Filters, Column Visibility, Export, Bulk Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Left Side: Search + Extra Filters */}
        <div className="flex items-center gap-2.5 flex-1 flex-wrap">
          {enableGlobalSearch && (
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-[#6B5557] dark:text-[#D4B4B6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] text-xs font-semibold text-[#100001] dark:text-[#FFF7F5] placeholder-[#6B5557]/70 dark:placeholder-[#D4B4B6] focus:outline-none focus:ring-2 focus:ring-[#DC0208]/20 focus:border-[#DC0208] dark:focus:border-[#FFEF93] transition-[border-color,box-shadow] duration-150 shadow-xs"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B5557] hover:text-[#100001] dark:text-[#D4B4B6] dark:hover:text-white p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {extraFilters}
        </div>

        {/* Right Side: Column Selector & CSV Export */}
        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          {/* Column Visibility Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowColMenu(!showColMenu)}
              className="px-3 py-2 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-xs font-bold text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] flex items-center gap-1.5 transition-colors shadow-xs"
              title="Toggle Columns"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Columns</span>
            </button>

            {showColMenu && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setShowColMenu(false)} />
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#1D0709] rounded-2xl shadow-xl border border-[#E8DFDF] dark:border-[#3D1518] p-2 z-30 space-y-1">
                  <div className="px-2 py-1 text-[11px] font-bold uppercase text-[#6B5557] dark:text-[#D4B4B6] border-b border-[#E8DFDF] dark:border-[#3D1518] mb-1">
                    Display Columns
                  </div>
                  {columns.map((col, idx) => {
                    const key = getColKey(col, idx);
                    const isVisible = visibleColumns.has(key);
                    return (
                      <label
                        key={key}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-xs font-semibold text-[#100001] dark:text-white cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={isVisible}
                          onChange={() => {
                            const newSet = new Set(visibleColumns);
                            if (isVisible) {
                              if (newSet.size > 1) newSet.delete(key);
                            } else {
                              newSet.add(key);
                            }
                            setVisibleColumns(newSet);
                          }}
                          className="rounded text-[#DC0208] focus:ring-[#DC0208]"
                        />
                        <span className="truncate">
                          {typeof col.header === 'string' ? col.header : key}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Export CSV Button */}
          {enableExport && (
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={sortedData.length === 0}
              className="px-3 py-2 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-xs font-bold text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 transition-colors shadow-xs"
              title="Export as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar (if rows selected) */}
      {selectable && selectedKeys.size > 0 && bulkActions && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-2xl bg-[#FFF5F5] dark:bg-[#270B0E] border border-[#FFB8BA] dark:border-[#DC0208]/40 flex items-center justify-between gap-3 text-xs"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#DC0208] dark:bg-[#FFEF93] animate-pulse" />
            <span className="font-bold text-[#B80207] dark:text-[#FFEF93]">
              {selectedKeys.size} {selectedKeys.size === 1 ? 'row' : 'rows'} selected
            </span>
            <button
              type="button"
              onClick={clearSelection}
              className="text-[#6B5557] hover:text-[#100001] dark:text-[#D4B4B6] dark:hover:text-white underline ml-2 cursor-pointer"
            >
              Deselect all
            </button>
          </div>
          <div className="flex items-center gap-2">
            {bulkActions(
              data.filter((r, i) => selectedKeys.has(getRowKey(r, i))),
              clearSelection
            )}
          </div>
        </motion.div>
      )}

      {/* Modern Enterprise Table Card */}
      <div className="bg-white dark:bg-[#1D0709] rounded-2xl sm:rounded-3xl border border-[#E8DFDF] dark:border-[#3D1518] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5]/60 dark:bg-[#160405]/60 text-[11px] font-bold text-[#6B5557] dark:text-[#D4B4B6] uppercase tracking-wider">
                {selectable && (
                  <th className="py-3.5 px-4 w-10 text-center">
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      className="text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] transition-colors"
                    >
                      {selectedKeys.size === paginatedData.length && paginatedData.length > 0 ? (
                        <CheckSquare className="w-4 h-4 text-[#DC0208] dark:text-[#FFEF93]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                )}
                {columns
                  .filter((c, i) => visibleColumns.has(getColKey(c, i)))
                  .map((col, idx) => {
                    const key = getColKey(col, idx);
                    const isSorted = sortKey === key;
                    const canSort = col.sortable !== false;

                    return (
                      <th
                        key={key}
                        onClick={() => canSort && handleSort(key)}
                        style={{ width: col.width }}
                        className={`py-3.5 px-4 ${canSort ? 'cursor-pointer select-none hover:text-[#100001] dark:hover:text-white' : ''} ${
                          col.className || ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>{col.header}</span>
                          {canSort && (
                            <span className="text-[#6B5557] dark:text-[#D4B4B6]">
                              {isSorted ? (
                                sortDirection === 'asc' ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-[#DC0208] dark:text-[#FFEF93]" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-[#DC0208] dark:text-[#FFEF93]" />
                                )
                              ) : (
                                <ChevronsUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                              )}
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E8DFDF]/60 dark:divide-[#3D1518]/60 text-[#100001] dark:text-[#FFF7F5]">
              {actualLoading ? (
                // Skeleton Rows
                Array.from({ length: pageSize > 6 ? 6 : pageSize }).map((_, rIdx) => (
                  <tr key={`skel-${rIdx}`} className="animate-pulse">
                    {selectable && <td className="py-4 px-4 w-10"><div className="w-4 h-4 bg-slate-200 dark:bg-slate-800 rounded mx-auto" /></td>}
                    {columns
                      .filter((c, i) => visibleColumns.has(getColKey(c, i)))
                      .map((c, cIdx) => (
                        <td key={cIdx} className="py-4 px-4">
                          <div
                            className="h-4 bg-slate-200 dark:bg-slate-800 rounded"
                            style={{ width: `${60 + ((cIdx * 17) % 35)}%` }}
                          />
                        </td>
                      ))}
                  </tr>
                ))
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.filter((c, i) => visibleColumns.has(getColKey(c, i))).length + (selectable ? 1 : 0)}
                    className="py-12 px-4 text-center"
                  >
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto text-center">
                      <div className="w-12 h-12 rounded-2xl bg-[#FAF7F5] dark:bg-[#160405] border border-[#E8DFDF] dark:border-[#3D1518] flex items-center justify-center text-[#6B5557] dark:text-[#D4B4B6] mb-3">
                        <Sparkles className="w-6 h-6 text-[#DC0208]/60 dark:text-[#FFEF93]/60" />
                      </div>
                      <h3 className="text-sm font-bold text-[#100001] dark:text-white">
                        {actualEmptyTitle}
                      </h3>
                      <p className="text-xs text-[#6B5557] dark:text-[#D4B4B6] mt-1">
                        {emptyDescription}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedData.map((row, index) => {
                  const key = getRowKey(row, index);
                  const isSelected = selectedKeys.has(key);

                  return (
                    <motion.tr
                      key={key}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                      animate={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                      transition={shouldReduceMotion ? undefined : { duration: 0.2, delay: Math.min(index * 0.02, 0.25) }}
                      className={`hover:bg-[#FAF7F5]/60 dark:hover:bg-[#270B0E]/50 transition-colors ${
                        isSelected ? 'bg-[#FFF5F5]/60 dark:bg-[#270B0E]/40' : ''
                      }`}
                    >
                      {selectable && (
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => toggleSelectRow(row, index)}
                            className="text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] transition-colors"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-[#DC0208] dark:text-[#FFEF93]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      )}
                      {columns
                        .filter((c, i) => visibleColumns.has(getColKey(c, i)))
                        .map((col, idx) => {
                          const colKey = getColKey(col, idx);
                          return (
                            <td key={colKey} className={`py-3.5 px-4 ${col.className || ''}`}>
                              {getCellValue(col, row, index)}
                            </td>
                          );
                        })}
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-t border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5]/40 dark:bg-[#160405]/40 text-xs text-[#6B5557] dark:text-[#D4B4B6]">
          {/* Row count & Page Size Selector */}
          <div className="flex items-center gap-3">
            <span>
              Showing{' '}
              <strong className="text-[#100001] dark:text-white font-bold tnum">
                {sortedData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}
              </strong>{' '}
              to{' '}
              <strong className="text-[#100001] dark:text-white font-bold tnum">
                {Math.min(currentPage * pageSize, sortedData.length)}
              </strong>{' '}
              of{' '}
              <strong className="text-[#100001] dark:text-white font-bold tnum">
                {sortedData.length}
              </strong>{' '}
              entries
            </span>

            <div className="flex items-center gap-1.5 ml-2">
              <span className="text-[11px]">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="py-1 px-2 rounded-lg border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] text-xs font-semibold text-[#100001] dark:text-white focus:outline-none"
              >
                {[5, 10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center gap-1 self-end sm:self-auto">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              className="p-1.5 rounded-lg border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-[#6B5557] dark:text-[#D4B4B6] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-2 font-bold text-xs text-[#100001] dark:text-white tnum">
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              className="p-1.5 rounded-lg border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] hover:bg-[#FAF7F5] dark:hover:bg-[#270B0E] text-[#6B5557] dark:text-[#D4B4B6] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DataTable;
