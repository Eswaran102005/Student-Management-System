import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  UserMinus,
  Search,
  User,
  Calendar,
  Clock,
  RefreshCw,
  AlertTriangle,
  UserCheck,
  ShieldAlert,
  FileText,
  Phone,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DataTable, ColumnDef } from '../../components/data-display/DataTable';

interface StudentSearchResult {
  id: string;
  registerNo: string;
  fullName: string;
  status: string;
  contactNo: string;
  parentEmail?: string;
  programme: { id: string; code: string; name: string };
  batch: { id: string; name: string };
  section: { id: string; name: string };
}

interface LongAbsentRecord {
  id: string;
  date: string;
  remark: string;
  createdAt: string;
}

export const LongAbsentPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentSearchResult | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];
  const [date, setDate] = useState(todayStr);
  const [remark, setRemark] = useState('');

  // 1. Fetch Summary Counts (Long Absent Students list)
  const { data: longAbsentStudentsData } = useQuery({
    queryKey: ['students-long-absent-list'],
    queryFn: async () => {
      const res = await api.get('/students', {
        params: { status: 'LONG_ABSENT', limit: 100 },
      });
      return res.data.data;
    },
  });

  const totalLongAbsentCount = longAbsentStudentsData?.pagination?.total ?? longAbsentStudentsData?.students?.length ?? 0;
  const longAbsentList: StudentSearchResult[] = longAbsentStudentsData?.students || [];

  const { data: activeStudentsCountData } = useQuery({
    queryKey: ['students-active-summary-count'],
    queryFn: async () => {
      const res = await api.get('/students', { params: { status: 'ACTIVE', limit: 1 } });
      return res.data?.data?.pagination?.total ?? 0;
    },
  });
  const totalActiveCount: number = activeStudentsCountData ?? 0;

  // 2. Live Student Search Query
  const { data: searchResults, isFetching: isSearching } = useQuery({
    queryKey: ['student-search-long-absent', searchQuery],
    queryFn: async () => {
      if (!searchQuery.trim()) return [];
      const res = await api.get('/leaves/search-student', {
        params: { query: searchQuery.trim() },
      });
      return res.data.data as StudentSearchResult[];
    },
    enabled: searchQuery.trim().length >= 2,
  });

  // 3. Query Long Absent history for selected student
  const { data: history = [], isFetching: isHistoryLoading } = useQuery({
    queryKey: ['student-long-absent-history', selectedStudent?.id],
    queryFn: async () => {
      if (!selectedStudent?.id) return [];
      const res = await api.get(`/leaves/long-absent/student/${selectedStudent.id}`);
      return res.data.data as LongAbsentRecord[];
    },
    enabled: Boolean(selectedStudent?.id),
  });

  // 4. Save Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStudent) throw new Error('Please select a student');
      const res = await api.post('/leaves/long-absent', {
        studentId: selectedStudent.id,
        date,
        remark,
      });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success('Status Updated', data.message || `${selectedStudent?.fullName} marked as Long Absent.`);
      queryClient.invalidateQueries({ queryKey: ['student-long-absent-history', selectedStudent?.id] });
      queryClient.invalidateQueries({ queryKey: ['students-long-absent-list'] });
      setSelectedStudent((prev) => (prev ? { ...prev, status: 'LONG_ABSENT' } : null));
      setRemark('');
    },
    onError: (err: any) => {
      toast.error('Submission Failed', err.response?.data?.message || 'Failed to record Long Absent entry.');
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: async (studentId: string) => {
      const res = await api.put(`/students/${studentId}/status`, { status: 'ACTIVE' });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Student Reactivated', 'Student status restored to ACTIVE.');
      queryClient.invalidateQueries({ queryKey: ['students-long-absent-list'] });
      queryClient.invalidateQueries({ queryKey: ['students-active-summary-count'] });
      setSelectedStudent((prev) => (prev ? { ...prev, status: 'ACTIVE' } : null));
    },
    onError: (err: any) => {
      toast.error('Reactivation Failed', err.response?.data?.message || 'Unable to reactivate student.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remark.trim()) {
      toast.warning('Remark Required', 'Please enter investigation notes or reason for continuous absence.');
      return;
    }
    saveMutation.mutate();
  };

  // Columns for History Table
  const historyColumns: ColumnDef<LongAbsentRecord>[] = [
    {
      id: 'date',
      header: 'Effective Date',
      accessorKey: 'date',
      sortable: true,
      cell: (row: LongAbsentRecord) => (
        <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
          <Calendar className="w-3.5 h-3.5 text-[#800021]" />
          <span>{new Date(row.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
        </div>
      ),
    },
    {
      id: 'remark',
      header: 'Investigation Notes / Remarks',
      accessorKey: 'remark',
      cell: (row: LongAbsentRecord) => (
        <span className="text-slate-600 dark:text-slate-300 font-medium">
          {row.remark}
        </span>
      ),
    },
    {
      id: 'createdAt',
      header: 'Recorded On',
      accessorKey: 'createdAt',
      sortable: true,
      cell: (row: LongAbsentRecord) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Clock className="w-3.5 h-3.5" />
          <span>{new Date(row.createdAt).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</span>
        </div>
      ),
    },
  ];

  // Columns for Currently Flagged Students Table
  const flaggedColumns: ColumnDef<StudentSearchResult>[] = [
    {
      id: 'registerNo',
      header: 'Reg Number',
      accessorKey: 'registerNo',
      sortable: true,
      cell: (row: StudentSearchResult) => (
        <span className="font-mono font-bold text-xs text-[#800021] dark:text-[#C24366] bg-[#800021]/5 dark:bg-[#800021]/20 px-2 py-0.5 rounded border border-[#800021]/10">
          {row.registerNo}
        </span>
      ),
    },
    {
      id: 'fullName',
      header: 'Student Name',
      accessorKey: 'fullName',
      sortable: true,
      cell: (row: StudentSearchResult) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-slate-100">{row.fullName}</div>
          <div className="text-[11px] text-slate-400">{row.contactNo}</div>
        </div>
      ),
    },
    {
      id: 'programme',
      header: 'Class / Section',
      accessorFn: (row: StudentSearchResult) => `${row.programme.code} - ${row.batch.name} (${row.section.name})`,
      cell: (row: StudentSearchResult) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {row.programme.code} • {row.batch.name} ({row.section.name})
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: (row: StudentSearchResult) => <StatusBadge status={row.status} size="sm" />,
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: (row: StudentSearchResult) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedStudent(row)}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#800021]/10 text-[#800021] dark:text-[#FFE4D8] dark:bg-[#800021]/30 hover:bg-[#800021] hover:text-white transition-colors cursor-pointer"
          >
            View File
          </button>
          <button
            onClick={() => reactivateMutation.mutate(row.id)}
            disabled={reactivateMutation.isPending}
            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
          >
            Reactivate
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. PAGE HEADER */}
      <PageHeader
        breadcrumbs={[
          { label: 'Leave Administration' },
          { label: 'Long Absent Tracking' },
        ]}
        title="Long Absent Tracker"
        subtitle="Audit continuous absenteeism, document inquiry records, and formalize student enrollment status transitions."
        statusBadge={<StatusBadge status="LONG_ABSENT" />}
      />

      {/* 2. STATS ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Flagged Long Absent"
          value={totalLongAbsentCount}
          icon={UserMinus}
          tone="amber"
          trend={{ value: 0, label: 'requires academic committee review', direction: 'neutral' }}
        />
        <StatCard
          label="Active Class Enrolled"
          value={totalActiveCount}
          icon={UserCheck}
          tone="emerald"
          description="Currently active enrolled students"
        />
        <StatCard
          label="In-App Notifications"
          value="Enabled"
          icon={Phone}
          tone="wine"
          description="Dispatched on Long Absent flagging"
        />
        <StatCard
          label="Date Validation"
          value="Enforced"
          icon={ShieldAlert}
          tone="burgundy"
          description="Blocks future dates, ML/OD & present overlaps"
        />
      </div>

      {/* 3. SEARCH HERO BANNER */}
      <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-[#EADDE0] dark:border-[#382630] shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Find Student for Long Absent Filing
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Search by full name or official register number (e.g. BCA-2024-A-0001).
            </p>
          </div>
          {selectedStudent && (
            <button
              onClick={() => {
                setSelectedStudent(null);
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[#800021] dark:text-[#C24366] hover:underline self-start sm:self-center"
            >
              Clear Selection
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student by name or register number..."
            className="w-full pl-11 pr-10 py-2.5 bg-[#FFF8F6] dark:bg-[#281a24] border border-[#EADDE0] dark:border-[#382630] rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-[#1e151b] focus:ring-2 focus:ring-[#800021] transition-all"
          />
          {isSearching && (
            <RefreshCw className="w-4 h-4 text-[#800021] animate-spin absolute right-3.5 top-3.5" />
          )}
        </div>

        {/* Live Search Dropdown */}
        {searchResults && searchResults.length > 0 && (
          <div className="border border-[#EADDE0] dark:border-[#382630] rounded-xl max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-[#1e151b] shadow-lg">
            {searchResults.map((st) => (
              <div
                key={st.id}
                onClick={() => {
                  setSelectedStudent(st);
                  setSearchQuery('');
                }}
                className="p-3.5 hover:bg-[#FFF8F6] dark:hover:bg-[#281a24] cursor-pointer flex items-center justify-between transition-colors"
              >
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">{st.fullName}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                    <span className="font-mono font-bold text-[#800021] dark:text-[#C24366]">{st.registerNo}</span>
                    <span>•</span>
                    <span>{st.programme.code} - {st.batch.name} ({st.section.name})</span>
                  </div>
                </div>
                <StatusBadge status={st.status} size="sm" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. MAIN WORKSPACE */}
      {selectedStudent ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Student Details Card */}
          <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] shadow-xs overflow-hidden h-fit">
            <div className="px-5 py-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/20 border-b border-[#EADDE0] dark:border-[#382630] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center font-bold">
                  {selectedStudent.fullName.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">Student Dossier</h3>
                  <span className="font-mono text-xs font-bold text-[#800021] dark:text-[#C24366]">
                    {selectedStudent.registerNo}
                  </span>
                </div>
              </div>
              <StatusBadge status={selectedStudent.status} size="sm" />
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[10px]">Full Name</span>
                <span className="text-base font-extrabold text-slate-900 dark:text-white">{selectedStudent.fullName}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[10px]">Programme</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{selectedStudent.programme.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[10px]">Batch & Section</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {selectedStudent.batch.name} • {selectedStudent.section.name}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[10px]">Student Contact</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">Tel: {selectedStudent.contactNo || 'N/A'}</span>
              </div>

              {selectedStudent.parentEmail && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-400 font-semibold block uppercase tracking-wider text-[10px]">Guardian Email</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">{selectedStudent.parentEmail}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Long Absent Form & History */}
          <div className="lg:col-span-2 space-y-6">
            {/* Form Card */}
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] shadow-xs overflow-hidden">
              <div className="px-6 py-4 bg-[#FFF8F6] dark:bg-[#281a24] border-b border-[#EADDE0] dark:border-[#382630] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#800021] text-white rounded-lg shadow-xs">
                    <UserMinus className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">Record Continuous Absence Notice</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Changes enrollment status to LONG_ABSENT and stores statutory investigation log.
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                    Effective Absence Date <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 bg-[#FFF8F6] dark:bg-[#281a24] border border-[#EADDE0] dark:border-[#382630] rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:bg-white dark:focus:bg-[#1e151b] focus:ring-2 focus:ring-[#800021]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                    Investigation Notes / Inquiry Remarks <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={remark}
                    onChange={(e) => setRemark(e.target.value)}
                    required
                    placeholder="e.g. Absent continuously for 12 working days without prior leave request. Class advisor attempted phone contact; registered notice dispatched to guardian on file."
                    className="w-full px-3.5 py-2.5 bg-[#FFF8F6] dark:bg-[#281a24] border border-[#EADDE0] dark:border-[#382630] rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-[#1e151b] focus:ring-2 focus:ring-[#800021]"
                  />
                </div>

                {/* Statutory Warning Box */}
                <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-xl flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold">Statutory Academic Impact:</div>
                    <div>
                      Submitting this entry updates <span className="font-bold underline">{selectedStudent.fullName}</span> to{' '}
                      <span className="font-extrabold uppercase text-amber-700 dark:text-amber-300">LONG_ABSENT</span>.
                      They will be excluded from ordinary session hour tallies and listed under the statutory Proforma B detention review.
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={saveMutation.isPending}
                    className="px-6 py-2.5 bg-[#800021] hover:bg-[#66001a] text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    {saveMutation.isPending ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Updating Record...</span>
                      </>
                    ) : (
                      <>
                        <UserMinus className="w-4 h-4" />
                        <span>Mark Long Absent</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* History Table Card */}
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] shadow-xs overflow-hidden">
              <div className="px-6 py-4 bg-[#FFF8F6] dark:bg-[#281a24] border-b border-[#EADDE0] dark:border-[#382630] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#800021]" />
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                    Prior Long Absent History ({history.length})
                  </h3>
                </div>
              </div>

              <div className="p-4">
                <DataTable
                  columns={historyColumns}
                  data={history}
                  loading={isHistoryLoading}
                  emptyMessage="No historical Long Absent entries on file for this student."
                  enableGlobalSearch={false}
                  enableExport={false}
                  initialPageSize={5}
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Currently Flagged Students Table */
        <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] shadow-xs overflow-hidden">
          <div className="px-6 py-4 bg-[#FFF8F6] dark:bg-[#281a24] border-b border-[#EADDE0] dark:border-[#382630] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                Students Currently Flagged as Long Absent ({totalLongAbsentCount})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Students undergoing continuous absenteeism inquiry or awaiting re-enrollment hearings.
              </p>
            </div>
          </div>

          <div className="p-4">
            <DataTable
              columns={flaggedColumns}
              data={longAbsentList}
              loading={!longAbsentStudentsData}
              emptyMessage="No students currently flagged as Long Absent in the institution."
              searchPlaceholder="Filter flagged students..."
              exportFileName="long_absent_students"
              initialPageSize={10}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default LongAbsentPage;
