import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FileBarChart,
  Calendar as CalendarIcon,
  Download,
  Search,
  Filter,
  FileSpreadsheet,
  FileText,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
  Sparkles,
  Users,
  Percent,
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import Tabs from '../../components/common/Tabs';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingButton from '../../components/common/LoadingButton';

type ReportTab = 'daily' | 'monthly' | 'semester' | 'boost_up';

export const ReportsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  // Determine active tab based on route pathname
  const getTabFromPath = (): ReportTab => {
    if (location.pathname.includes('/reports/monthly')) return 'monthly';
    if (location.pathname.includes('/reports/semester')) return 'semester';
    if (location.pathname.includes('/reports/boost-up')) return 'boost_up';
    return 'daily';
  };

  const activeTab = getTabFromPath();

  const handleTabChange = (tab: ReportTab) => {
    if (tab === 'daily') navigate('/reports/daily');
    else if (tab === 'monthly') navigate('/reports/monthly');
    else if (tab === 'semester') navigate('/reports/semester');
    else if (tab === 'boost_up') navigate('/reports/boost-up');
  };

  const now = new Date();
  const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentMonthLocal = todayLocal.slice(0, 7);

  // Cascading Selection state
  const [selectedProgramme, setSelectedProgramme] = useState<string>('');
  const [selectedBatch, setSelectedBatch] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(todayLocal);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthLocal);
  const [selectedSemester, setSelectedSemester] = useState<string>('');
  const [selectedProforma, setSelectedProforma] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // 1. Fetch Cascading Masters (Programme -> Batch -> Section)
  const { data: cascadeData } = useQuery({
    queryKey: ['masters-cascade', selectedProgramme, selectedBatch],
    queryFn: async () => {
      const res = await api.get('/masters/cascade', {
        params: {
          programmeId: selectedProgramme || undefined,
          batchId: selectedBatch || undefined,
        },
      });
      return res.data.data as {
        programmes: Array<{ id: string; code: string; name: string }>;
        batches: Array<{ id: string; name: string }>;
        sections: Array<{ id: string; name: string }>;
      };
    },
  });

  const programmes = cascadeData?.programmes || [];
  const batches = cascadeData?.batches || [];
  const sections = cascadeData?.sections || [];

  // Auto-select first programme if none selected
  useEffect(() => {
    if (programmes.length > 0 && !selectedProgramme) {
      const bca = programmes.find((p) => p.code === 'BCA') || programmes[0];
      setSelectedProgramme(bca.id);
    }
  }, [programmes, selectedProgramme]);

  // Auto-select first batch if available
  useEffect(() => {
    if (batches.length > 0 && !selectedBatch) {
      const b2024 = batches.find((b) => b.name === '2024-2027') || batches[0];
      setSelectedBatch(b2024.id);
    }
  }, [batches, selectedBatch]);

  // Auto-select first section if available
  useEffect(() => {
    if (sections.length > 0 && !selectedSection) {
      const secA = sections.find((s) => s.name === 'A' || s.name === 'Section A') || sections[0];
      setSelectedSection(secA.id);
    }
  }, [sections, selectedSection]);

  const handleProgrammeChange = (id: string) => {
    setSelectedProgramme(id);
    setSelectedBatch('');
    setSelectedSection('');
  };

  const handleBatchChange = (id: string) => {
    setSelectedBatch(id);
    setSelectedSection('');
  };

  // 2. Fetch Semesters list for Semester Report
  const { data: semestersData } = useQuery({
    queryKey: ['semesters-list'],
    queryFn: async () => {
      const res = await api.get('/masters/semesters');
      return res.data.data;
    },
    enabled: activeTab === 'semester',
  });

  useEffect(() => {
    if (semestersData?.length && !selectedSemester) {
      const activeSem = semestersData.find((s: any) => s.isActive) || semestersData[0];
      setSelectedSemester(activeSem.id);
    }
  }, [semestersData, selectedSemester]);

  // 3. Fetch Active Report Data
  const {
    data: reportData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: [
      'reports-data',
      activeTab,
      selectedProgramme,
      selectedBatch,
      selectedSection,
      selectedDate,
      selectedMonth,
      selectedSemester,
      selectedProforma,
      searchTerm,
    ],
    queryFn: async () => {
      if (!selectedProgramme || !selectedBatch || !selectedSection) return null;

      if (activeTab === 'daily') {
        const res = await api.get('/reports/daily', {
          params: {
            programmeId: selectedProgramme,
            batchId: selectedBatch,
            sectionId: selectedSection,
            date: selectedDate,
            search: searchTerm || undefined,
          },
        });
        return res.data.data;
      }

      if (activeTab === 'monthly') {
        const res = await api.get('/reports/monthly', {
          params: {
            programmeId: selectedProgramme,
            batchId: selectedBatch,
            sectionId: selectedSection,
            month: selectedMonth,
            search: searchTerm || undefined,
          },
        });
        return res.data.data;
      }

      if (activeTab === 'semester') {
        const res = await api.get('/reports/semester', {
          params: {
            programmeId: selectedProgramme,
            batchId: selectedBatch,
            sectionId: selectedSection,
            semesterId: selectedSemester || undefined,
            search: searchTerm || undefined,
          },
        });
        return res.data.data;
      }

      if (activeTab === 'boost_up') {
        const res = await api.get('/reports/boost-up', {
          params: {
            programmeId: selectedProgramme,
            batchId: selectedBatch,
            sectionId: selectedSection,
            proformaId: selectedProforma || undefined,
            month: selectedMonth || undefined,
            search: searchTerm || undefined,
          },
        });
        return res.data.data;
      }

      return null;
    },
    enabled: !!(selectedProgramme && selectedBatch && selectedSection),
  });

  // Export Engine Trigger
  const handleExport = async (format: 'pdf' | 'excel') => {
    try {
      setIsExporting(true);
      const params: any = {
        programmeId: selectedProgramme,
        batchId: selectedBatch,
        sectionId: selectedSection,
        search: searchTerm || undefined,
      };

      if (activeTab === 'daily') params.date = selectedDate;
      if (activeTab === 'monthly') params.month = selectedMonth;
      if (activeTab === 'semester') params.semesterId = selectedSemester;
      if (activeTab === 'boost_up') {
        params.proformaId = selectedProforma;
        params.month = selectedMonth;
      }

      const endpoint = `/reports/export/${activeTab}/${format}`;
      const response = await api.get(endpoint, {
        params,
        responseType: 'blob',
      });

      const blob = new Blob([response.data], {
        type:
          format === 'pdf'
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${activeTab}_attendance_report_${Date.now()}.${
        format === 'pdf' ? 'pdf' : 'xlsx'
      }`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success('Report Downloaded', `Successfully exported ${activeTab} report as ${format.toUpperCase()}.`);
    } catch (err) {
      console.error('Export download error:', err);
      toast.error('Download Failed', 'Could not generate report export.');
    } finally {
      setIsExporting(false);
    }
  };

  const isConfigured = !!(selectedProgramme && selectedBatch && selectedSection);
  const studentsCount = reportData?.students?.length || reportData?.requests?.length || 0;

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* 1. Header with Breadcrumbs & Export Actions */}
      <PageHeader
        title="Attendance Reports & Analytics"
        subtitle="Comprehensive daily hour tracking, monthly aggregates, semester eligibility & boost-up analytics."
        breadcrumbs={[{ label: 'Reports' }, { label: `${activeTab.replace('_', ' ').toUpperCase()} Report` }]}
        badge={
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#881144] dark:text-[#f0abb9]" />
            <span>Official Records</span>
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleExport('excel')}
              disabled={!isConfigured || isExporting}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              title="Export formatted Excel spreadsheet"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{isExporting ? 'Exporting...' : 'Export Excel'}</span>
            </button>
            <button
              onClick={() => handleExport('pdf')}
              disabled={!isConfigured || isExporting}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 rounded-xl transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              title="Export formatted PDF document"
            >
              <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>{isExporting ? 'Exporting...' : 'Export PDF'}</span>
            </button>
          </div>
        }
      />

      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Roster Total"
          value={studentsCount}
          subtitle="Students in current report"
          icon={Users}
          accentColor="burgundy"
        />
        <StatCard
          title="Scheduled Hours"
          value={reportData?.totalHoursScheduled || reportData?.totalHoursMarked || 6}
          subtitle="Class periods tracked"
          icon={Clock}
          accentColor="slate"
        />
        <StatCard
          title="Session Status"
          value={reportData?.isMarked ? 'Marked' : 'Pending'}
          subtitle="Attendance lock status"
          icon={CheckCircle2}
          accentColor={reportData?.isMarked ? 'emerald' : 'amber'}
        />
        <StatCard
          title="Compliance Target"
          value="75%"
          subtitle="Minimum condonation threshold"
          icon={Percent}
          accentColor="wine"
        />
      </div>

      {/* 3. Navigation Tabs */}
      <Tabs
        tabs={[
          { id: 'daily', label: 'Daily Attendance Report', icon: Clock },
          { id: 'monthly', label: 'Monthly Aggregate Report', icon: CalendarIcon },
          { id: 'semester', label: 'Semester Eligibility Report', icon: Layers },
          { id: 'boost_up', label: 'Attendance Boost Up Report', icon: Sparkles },
        ]}
        activeTab={activeTab}
        onChange={(id) => handleTabChange(id as ReportTab)}
      />

      {/* 4. Filter Toolbar */}
      <div className="bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] p-5 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5 items-end text-xs">
          {/* Programme */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
              Programme
            </label>
            <select
              value={selectedProgramme}
              onChange={(e) => handleProgrammeChange(e.target.value)}
              className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
            >
              <option value="">Select Programme</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} - {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Batch */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
              Batch
            </label>
            <select
              value={selectedBatch}
              onChange={(e) => handleBatchChange(e.target.value)}
              disabled={!selectedProgramme}
              className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20 disabled:opacity-50"
            >
              <option value="">Select Batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
              Section
            </label>
            <select
              value={selectedSection}
              onChange={(e) => setSelectedSection(e.target.value)}
              disabled={!selectedBatch}
              className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20 disabled:opacity-50"
            >
              <option value="">Select Section</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name.startsWith('Section') ? s.name : `Section ${s.name}`}
                </option>
              ))}
            </select>
          </div>

          {/* Dynamic Filter depending on tab */}
          {activeTab === 'daily' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                Attendance Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
              />
            </div>
          )}

          {activeTab === 'monthly' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                Month & Year
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
              />
            </div>
          )}

          {activeTab === 'semester' && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                Semester
              </label>
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
              >
                <option value="">Active Semester</option>
                {semestersData?.map((sem: any) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.name} {sem.isActive ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeTab === 'boost_up' && (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                  Proforma Category
                </label>
                <select
                  value={selectedProforma}
                  onChange={(e) => setSelectedProforma(e.target.value)}
                  className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
                >
                  <option value="">All Proformas</option>
                  {reportData?.proformas?.map((pf: any) => (
                    <option key={pf.id} value={pf.id}>
                      {pf.code} - {pf.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
                  Month Filter
                </label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full text-xs bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl px-3 py-2 text-[#292126] dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
                />
              </div>
            </>
          )}

          {/* Student Search */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1] mb-1.5">
              Search by Reg No / Name
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#81747A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Filter by register number or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c] rounded-xl text-[#292126] dark:text-white font-semibold placeholder-[#81747A] focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Advisory Notice (Monthly, Semester & Boost-Up future/previous semester warnings) */}
      {(activeTab === 'monthly' || activeTab === 'semester' || activeTab === 'boost_up') && reportData?.warningMessage && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wide">
              Report Advisory Notice
            </h4>
            <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">{reportData.warningMessage}</p>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {!isConfigured ? (
        <div className="bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF8F6] dark:bg-[#140D11] mx-auto flex items-center justify-center text-[#81747A] mb-3">
            <Filter className="w-6 h-6 text-[#800021] dark:text-[#f0abb9]" />
          </div>
          <h3 className="text-sm font-bold text-[#292126] dark:text-white">Select Section Hierarchy</h3>
          <p className="text-xs text-[#81747A] dark:text-[#a89aa1] max-w-sm mx-auto mt-1">
            Please pick a Programme, Batch, and Section from the toolbar above to generate this report.
          </p>
        </div>
      ) : isLoading ? (
        <div className="bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] p-12 text-center space-y-3">
          <div className="animate-spin w-8 h-8 border-3 border-[#800021] border-t-transparent rounded-full mx-auto" />
          <p className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Calculating report metrics...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* TAB 1: DAILY ATTENDANCE REPORT */}
          {activeTab === 'daily' && (
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] overflow-hidden">
              <div className="px-6 py-4 bg-[#FFF8F6]/70 dark:bg-[#140D11]/70 border-b border-[#EADDE0] dark:border-[#38232c] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Date:</span>
                  <span className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] bg-[#fdf2f4] dark:bg-[#400010] px-2 py-0.5 rounded-lg border border-[#f0abb9] dark:border-[#800021]">
                    {selectedDate}
                  </span>
                  <span className="text-xs text-[#EADDE0] dark:text-[#38232c]">|</span>
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Scheduled:</span>
                  <span className="text-xs font-bold text-[#292126] dark:text-white">
                    {reportData?.totalHoursScheduled || 0} Hours
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={reportData?.isMarked ? 'SUCCESS' : 'PENDING'} label={reportData?.isMarked ? 'Attendance Marked' : 'Pending'} size="sm" />
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">
                    {reportData?.students?.length || 0} Students
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#243A66] text-white uppercase text-[10px] tracking-wider font-bold">
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Register Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-2 text-center w-12">H1</th>
                      <th className="py-3 px-2 text-center w-12">H2</th>
                      <th className="py-3 px-2 text-center w-12">H3</th>
                      <th className="py-3 px-2 text-center w-12">H4</th>
                      <th className="py-3 px-2 text-center w-12">H5</th>
                      <th className="py-3 px-2 text-center w-12">H6</th>
                      <th className="py-3 px-3 text-center">Present</th>
                      <th className="py-3 px-3 text-center">Absent</th>
                      <th className="py-3 px-4 text-right">Daily %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EADDE0]/60 dark:divide-[#38232c]/60 text-[#292126] dark:text-white">
                    {reportData?.students?.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="py-8 text-center text-[#81747A]">
                          No students found matching your criteria.
                        </td>
                      </tr>
                    ) : (
                      reportData?.students?.map((student: any, idx: number) => {
                        const renderHourChip = (status: string) => {
                          if (status === 'P') {
                            return (
                              <span className="inline-block w-6 h-6 leading-6 text-center text-[10px] font-bold rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                                P
                              </span>
                            );
                          }
                          if (status === 'A') {
                            return (
                              <span className="inline-block w-6 h-6 leading-6 text-center text-[10px] font-bold rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                                A
                              </span>
                            );
                          }
                          if (status === 'OD') {
                            return (
                              <span className="inline-block w-6 h-6 leading-6 text-center text-[10px] font-bold rounded-lg bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
                                OD
                              </span>
                            );
                          }
                          if (status === 'ML') {
                            return (
                              <span className="inline-block w-6 h-6 leading-6 text-center text-[10px] font-bold rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                ML
                              </span>
                            );
                          }
                          return (
                            <span className="inline-block w-6 h-6 leading-6 text-center text-[10px] font-bold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400">
                              —
                            </span>
                          );
                        };

                        return (
                          <tr key={student.id} className="hover:bg-[#FFF8F6]/60 dark:hover:bg-[#271a21]/50 transition-colors">
                            <td className="py-3 px-4 text-center font-mono text-[#81747A] text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-[#800021] dark:text-[#f0abb9]">
                              {student.registerNo}
                            </td>
                            <td className="py-3 px-4 font-semibold text-[#292126] dark:text-white">
                              <div className="flex items-center gap-2">
                                <span>{student.fullName}</span>
                                {student.studentStatus === 'LONG_ABSENT' && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-bold">
                                    LONG ABSENT
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-2 text-center">{renderHourChip(student.hours?.H1)}</td>
                            <td className="py-3 px-2 text-center">{renderHourChip(student.hours?.H2)}</td>
                            <td className="py-3 px-2 text-center">{renderHourChip(student.hours?.H3)}</td>
                            <td className="py-3 px-2 text-center">{renderHourChip(student.hours?.H4)}</td>
                            <td className="py-3 px-2 text-center">{renderHourChip(student.hours?.H5)}</td>
                            <td className="py-3 px-2 text-center">{renderHourChip(student.hours?.H6)}</td>
                            <td className="py-3 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400">
                              {student.presentCount}
                            </td>
                            <td className="py-3 px-3 text-center font-bold text-rose-700 dark:text-rose-400">
                              {student.absentCount}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span
                                className={`font-mono font-bold px-2 py-0.5 rounded-lg text-xs ${
                                  student.dailyPercentage >= 75
                                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60'
                                    : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60'
                                }`}
                              >
                                {student.dailyPercentage}%
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: MONTHLY ATTENDANCE REPORT */}
          {activeTab === 'monthly' && (
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] overflow-hidden">
              <div className="px-6 py-4 bg-[#FFF8F6]/70 dark:bg-[#140D11]/70 border-b border-[#EADDE0] dark:border-[#38232c] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Month:</span>
                  <span className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] bg-[#fdf2f4] dark:bg-[#400010] px-2 py-0.5 rounded-lg border border-[#f0abb9] dark:border-[#800021]">
                    {selectedMonth}
                  </span>
                  <span className="text-xs text-[#EADDE0] dark:text-[#38232c]">|</span>
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Marked Hours:</span>
                  <span className="text-xs font-bold text-[#292126] dark:text-white">
                    {reportData?.totalHoursMarked || 0} Hours
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">
                    {reportData?.students?.length || 0} Students
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#243A66] text-white uppercase text-[10px] tracking-wider font-bold">
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Register Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-3 text-center">Working Hours</th>
                      <th className="py-3 px-3 text-center">Attended</th>
                      <th className="py-3 px-3 text-center">ML / OD Hours</th>
                      <th className="py-3 px-3 text-center">Absent</th>
                      <th className="py-3 px-4 text-right">Monthly %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EADDE0]/60 dark:divide-[#38232c]/60 text-[#292126] dark:text-white">
                    {reportData?.students?.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[#81747A]">
                          No attendance records found for this month.
                        </td>
                      </tr>
                    ) : (
                      reportData?.students?.map((student: any, idx: number) => (
                        <tr key={student.id} className="hover:bg-[#FFF8F6]/60 dark:hover:bg-[#271a21]/50 transition-colors">
                          <td className="py-3 px-4 text-center font-mono text-[#81747A] text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-[#800021] dark:text-[#f0abb9]">
                            {student.registerNo}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#292126] dark:text-white">
                            <div className="flex items-center gap-2">
                              <span>{student.fullName}</span>
                              {student.studentStatus === 'LONG_ABSENT' && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-bold">
                                  LONG ABSENT
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#81747A] dark:text-[#a89aa1]">
                            {student.totalHours}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400">
                            {student.presentHours}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-blue-700 dark:text-blue-400">
                            {student.mlodHours}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-rose-700 dark:text-rose-400">
                            {student.absentHours}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span
                              className={`font-mono font-bold px-2 py-0.5 rounded-lg ${
                                student.percentage >= 75
                                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60'
                                  : student.percentage >= 65
                                  ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60'
                                  : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60'
                              }`}
                            >
                              {student.percentage}%
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: SEMESTER ATTENDANCE REPORT */}
          {activeTab === 'semester' && (
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] overflow-hidden">
              <div className="px-6 py-4 bg-[#FFF8F6]/70 dark:bg-[#140D11]/70 border-b border-[#EADDE0] dark:border-[#38232c] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Semester:</span>
                  <span className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] bg-[#fdf2f4] dark:bg-[#400010] px-2 py-0.5 rounded-lg border border-[#f0abb9] dark:border-[#800021]">
                    {reportData?.semester?.name || 'Current'}
                  </span>
                  <span className="text-xs text-[#EADDE0] dark:text-[#38232c]">|</span>
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Semester Hours:</span>
                  <span className="text-xs font-bold text-[#292126] dark:text-white">
                    {reportData?.totalHoursMarked || 0} Hours
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">
                    {reportData?.students?.length || 0} Students
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#243A66] text-white uppercase text-[10px] tracking-wider font-bold">
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Register Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-3 text-center">Working Hours</th>
                      <th className="py-3 px-3 text-center">Attended Hours</th>
                      <th className="py-3 px-3 text-center">ML / OD</th>
                      <th className="py-3 px-4 text-center">Semester %</th>
                      <th className="py-3 px-4 text-center">Proforma Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EADDE0]/60 dark:divide-[#38232c]/60 text-[#292126] dark:text-white">
                    {reportData?.students?.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-[#81747A]">
                          No students found in this semester.
                        </td>
                      </tr>
                    ) : (
                      reportData?.students?.map((student: any, idx: number) => (
                        <tr key={student.id} className="hover:bg-[#FFF8F6]/60 dark:hover:bg-[#271a21]/50 transition-colors">
                          <td className="py-3 px-4 text-center font-mono text-[#81747A] text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-[#800021] dark:text-[#f0abb9]">
                            {student.registerNo}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#292126] dark:text-white">
                            <div className="flex items-center gap-2">
                              <span>{student.fullName}</span>
                              {student.studentStatus === 'LONG_ABSENT' && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 font-bold">
                                  LONG ABSENT
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#81747A] dark:text-[#a89aa1]">
                            {student.totalHours}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400">
                            {student.presentHours}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-blue-700 dark:text-blue-400">
                            {student.mlodHours}
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-bold">
                            <span
                              className={`px-2 py-0.5 rounded-lg ${
                                student.percentage >= 75
                                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60'
                                  : student.percentage >= 65
                                  ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60'
                                  : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60'
                              }`}
                            >
                              {student.percentage}%
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            {student.percentage >= 75 ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Eligible (Regular)
                              </span>
                            ) : student.percentage >= 65 ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                Proforma B (Condonation)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                Proforma C (Detained)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: ATTENDANCE BOOST UP REPORT */}
          {activeTab === 'boost_up' && (
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl sm:rounded-3xl shadow-xs border border-[#EADDE0] dark:border-[#38232c] overflow-hidden">
              <div className="px-6 py-4 bg-[#FFF8F6]/70 dark:bg-[#140D11]/70 border-b border-[#EADDE0] dark:border-[#38232c] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#81747A] dark:text-[#a89aa1]">Requests Logged:</span>
                  <span className="text-xs font-bold text-[#800021] dark:text-[#f0abb9] bg-[#fdf2f4] dark:bg-[#400010] px-2 py-0.5 rounded-lg border border-[#f0abb9] dark:border-[#800021]">
                    {reportData?.requests?.length || 0} Records
                  </span>
                </div>
                <div className="text-xs text-[#81747A] dark:text-[#a89aa1] font-medium">
                  Principal approval required for all Proforma Boost-Up entries
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#243A66] text-white uppercase text-[10px] tracking-wider font-bold">
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Register Number</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Proforma</th>
                      <th className="py-3 px-3 text-center">Current %</th>
                      <th className="py-3 px-3 text-center">Boost Up %</th>
                      <th className="py-3 px-3 text-center">Shortage %</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4">Approved By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EADDE0]/60 dark:divide-[#38232c]/60 text-[#292126] dark:text-white">
                    {reportData?.requests?.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-[#81747A]">
                          No Boost Up requests found matching criteria.
                        </td>
                      </tr>
                    ) : (
                      reportData?.requests?.map((req: any, idx: number) => (
                        <tr key={req.id} className="hover:bg-[#FFF8F6]/60 dark:hover:bg-[#271a21]/50 transition-colors">
                          <td className="py-3 px-4 text-center font-mono text-[#81747A] text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-[#800021] dark:text-[#f0abb9]">
                            {req.student?.registerNo}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#292126] dark:text-white">
                            {req.student?.fullName}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#81747A] dark:text-[#a89aa1]">
                            {req.proforma?.code} - {req.proforma?.name}
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-semibold text-[#292126] dark:text-white">
                            {req.currentPercentage}%
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold text-[#800021] dark:text-[#f0abb9] bg-[#fdf2f4]/50 dark:bg-[#400010]/30">
                            +{req.boostUpPercentage}%
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-semibold text-amber-700 dark:text-amber-400">
                            {req.shortagePercentage}%
                          </td>
                          <td className="py-3 px-4 text-center">
                            <StatusBadge status={req.status || 'PENDING'} size="sm" />
                          </td>
                          <td className="py-3 px-4 text-[11px] text-[#81747A] dark:text-[#a89aa1]">
                            {req.approvedBy?.fullName || 'Pending Review'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
