import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  Users,
  AlertTriangle,
  ChevronRight,
  Sparkles,
  RefreshCw,
  X,
  History,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
  UserCheck,
  UserX,
  FileBarChart,
  SlidersHorizontal,
  Layers,
  Award,
  Bell,
  Check,
  Search,
  CheckSquare,
  Square,
  ShieldCheck,
  Flame,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import PageHeader from '../../components/common/PageHeader';
import {
  dashboardOpeningVariants,
  dashboardStaggerVariants,
  dashboardItemVariants,
} from '../../design-system/animations';

interface CascadeProgramme {
  id: string;
  code: string;
  name: string;
}

interface CascadeBatch {
  id: string;
  name: string;
  _count?: {
    students: number;
  };
}

interface CascadeSection {
  id: string;
  name: string;
  _count?: {
    students: number;
  };
}

interface HourCardData {
  hourNumber: number;
  name: string;
  startTime: string;
  endTime: string;
  sessionType: 'FN' | 'AN';
  isMarked: boolean;
  isLocked: boolean;
  markedBy: string | null;
  markedRole: string | null;
  markedAt: string | null;
  presentCount: number;
  absentCount: number;
  totalStudents: number;
}

interface StudentAttendanceRow {
  id: string;
  registerNo: string;
  fullName: string;
  studentStatus: string;
  status: 'PRESENT' | 'ABSENT';
  isMarked: boolean;
  hasMLOD: boolean;
  mlodType: string | null;
  mlodSession: string | null;
  isLongAbsent: boolean;
}

interface AuditLogEntry {
  id: string;
  studentId?: string;
  studentName?: string | null;
  studentRegisterNo?: string | null;
  previousStatus: string;
  newStatus: string;
  reason?: string;
  changedAt: string;
  changedBy: { id: string; fullName: string; role: { name: string } };
}

function getLocalDateString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const DashboardPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user, hasPermission } = useAuth();
  const toast = useToast();
  const location = useLocation();

  const todayStr = getLocalDateString();

  // Opening Animation State (triggered strictly on login or replay, never on module navigation)
  const [isOpening, setIsOpening] = useState<boolean>(() => {
    const shouldOpen = sessionStorage.getItem('eduattend_dashboard_opening') === 'true';
    if (shouldOpen) {
      sessionStorage.removeItem('eduattend_dashboard_opening');
    }
    return shouldOpen;
  });

  useEffect(() => {
    if (isOpening) {
      const timer = setTimeout(() => {
        setIsOpening(false);
      }, 950);
      return () => clearTimeout(timer);
    }
  }, [isOpening]);

  const handleReplayOpening = () => {
    setIsOpening(true);
    setTimeout(() => {
      setIsOpening(false);
    }, 950);
  };

  // Cascading Selection State
  const [selectedProg, setSelectedProg] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedSec, setSelectedSec] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Attendance Sheet Drawer State
  const [activeHour, setActiveHour] = useState<number | null>(null);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, 'PRESENT' | 'ABSENT'>>({});
  const [modifyReason, setModifyReason] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState('');

  // 1. Query Cascading Options
  const { data: cascadeData } = useQuery({
    queryKey: ['dashboard-cascade', selectedProg, selectedBatch],
    queryFn: async () => {
      const res = await api.get('/masters/cascade', {
        params: {
          programmeId: selectedProg || undefined,
          batchId: selectedBatch || undefined,
        },
      });
      return res.data.data as {
        programmes: CascadeProgramme[];
        batches: CascadeBatch[];
        sections: CascadeSection[];
      };
    },
  });

  const programmes = cascadeData?.programmes || [];
  const batches = cascadeData?.batches || [];
  const sections = cascadeData?.sections || [];

  // Auto-select first options if none chosen
  useEffect(() => {
    if (!selectedProg && programmes.length > 0) {
      setSelectedProg(programmes[0].id);
    }
  }, [programmes, selectedProg]);

  useEffect(() => {
    if (selectedProg && !selectedBatch && batches.length > 0) {
      const preferred =
        batches.find((b) => (b._count?.students ?? 0) > 0) ||
        batches.find((b) => b.name === '2024-2027') ||
        batches[0];
      setSelectedBatch(preferred.id);
    }
  }, [batches, selectedProg, selectedBatch]);

  useEffect(() => {
    if (selectedBatch && !selectedSec && sections.length > 0) {
      const preferred =
        sections.find((s) => (s._count?.students ?? 0) > 0) ||
        sections.find((s) => s.name === 'Section A' || s.name === 'A') ||
        sections[0];
      setSelectedSec(preferred.id);
    }
  }, [sections, selectedBatch, selectedSec]);

  // Reset dependent dropdowns on user change
  const handleProgChange = (id: string) => {
    setSelectedProg(id);
    setSelectedBatch('');
    setSelectedSec('');
  };

  const handleBatchChange = (id: string) => {
    setSelectedBatch(id);
    setSelectedSec('');
  };

  const isAllDropdownsSelected = Boolean(selectedProg && selectedBatch && selectedSec);

  // 1b. Query Active Semester boundaries for date picker guard
  const { data: semestersList } = useQuery({
    queryKey: ['dashboard-semesters'],
    queryFn: async () => {
      const res = await api.get('/masters/semesters');
      return (res.data.data || []) as Array<{ id: string; startDate: string; endDate: string; isActive: boolean }>;
    },
  });
  const activeSemesterStartStr = useMemo(() => {
    const active = semestersList?.find((s) => s.isActive);
    return active?.startDate ? new Date(active.startDate).toISOString().split('T')[0] : undefined;
  }, [semestersList]);

  // 2. Query Hours Status for the selected section and date
  const {
    data: hoursStatusData,
    isLoading: isHoursLoading,
    error: hoursError,
    refetch: refetchHours,
  } = useQuery({
    queryKey: ['hours-status', selectedProg, selectedBatch, selectedSec, selectedDate],
    queryFn: async () => {
      if (!isAllDropdownsSelected || !selectedDate) return null;
      const res = await api.get('/attendance/hours-status', {
        params: {
          programmeId: selectedProg,
          batchId: selectedBatch,
          sectionId: selectedSec,
          date: selectedDate,
        },
      });
      return res.data.data as {
        date: string;
        dayOrder: number | null;
        isNonWorkingDay: boolean;
        nonWorkingReason: string | null;
        hours: HourCardData[];
      };
    },
    enabled: isAllDropdownsSelected && Boolean(selectedDate),
    retry: false,
  });
  const dateRestrictionMessage = (hoursError as any)?.response?.data?.message || null;

  // 3. Query Session Students for Drawer Marking
  const { data: sessionData, isLoading: isSessionLoading } = useQuery({
    queryKey: ['session-students', selectedProg, selectedBatch, selectedSec, selectedDate, activeHour],
    queryFn: async () => {
      if (!isAllDropdownsSelected || !selectedDate || activeHour === null) return null;
      const res = await api.get('/attendance/session-students', {
        params: {
          programmeId: selectedProg,
          batchId: selectedBatch,
          sectionId: selectedSec,
          date: selectedDate,
          hour: activeHour,
        },
      });
      return res.data.data as {
        hour: number;
        date: string;
        isMarked: boolean;
        isLocked: boolean;
        students: StudentAttendanceRow[];
        audits: AuditLogEntry[];
      };
    },
    enabled: isAllDropdownsSelected && Boolean(selectedDate) && activeHour !== null,
  });

  // Initialize attendanceMap on session load
  useEffect(() => {
    if (sessionData?.students) {
      const initialMap: Record<string, 'PRESENT' | 'ABSENT'> = {};
      sessionData.students.forEach((st) => {
        initialMap[st.id] = st.status;
      });
      setAttendanceMap(initialMap);
      setModifyReason('');
    }
  }, [sessionData]);

  // 4. Save Attendance Mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activeHour) return;
      const payload = {
        programmeId: selectedProg,
        batchId: selectedBatch,
        sectionId: selectedSec,
        date: selectedDate,
        hour: activeHour,
        dayOrder: hoursStatusData?.dayOrder || 1,
        reason: modifyReason || undefined,
        attendance: Object.entries(attendanceMap).map(([studentId, status]) => ({
          studentId,
          status,
        })),
      };
      const res = await api.post('/attendance/save', payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(
        'Attendance Recorded!',
        data.message || `Hour ${activeHour} attendance saved successfully.`
      );
      queryClient.invalidateQueries({ queryKey: ['hours-status'] });
      queryClient.invalidateQueries({ queryKey: ['session-students'] });
      setActiveHour(null);
    },
    onError: (err: any) => {
      toast.error(
        'Attendance Save Failed',
        err.response?.data?.message || 'Could not commit attendance records.'
      );
    },
  });

  // Toggle P/A status
  const toggleStatus = (studentId: string) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === 'PRESENT' ? 'ABSENT' : 'PRESENT',
    }));
  };

  // Mark all present / absent
  const markAll = (status: 'PRESENT' | 'ABSENT') => {
    if (!sessionData?.students) return;
    const newMap: Record<string, 'PRESENT' | 'ABSENT'> = {};
    sessionData.students.forEach((s) => {
      newMap[s.id] = status;
    });
    setAttendanceMap(newMap);
  };

  // Calculated Metrics
  const hoursList = hoursStatusData?.hours || [];
  const totalStudentsEnrolled = hoursList[0]?.totalStudents ?? 0;
  const markedHours = hoursList.filter((h) => h.isMarked);
  const presentAvg =
    markedHours.length > 0
      ? Math.round(
          markedHours.reduce((acc, h) => acc + h.presentCount, 0) / markedHours.length
        )
      : 0;
  const absentAvg = Math.max(0, totalStudentsEnrolled - presentAvg);
  const attendancePercentage =
    totalStudentsEnrolled > 0
      ? Math.round((presentAvg / totalStudentsEnrolled) * 100)
      : 0;

  const canViewAnalytics =
    user?.role === 'Admin' || user?.role === 'Super Admin' || hasPermission('ANALYTICS', 'canView');

  const { data: liveKpisResp } = useQuery({
    queryKey: ['dashboard-live-kpis'],
    queryFn: async () => {
      const res = await api.get('/analytics/kpis');
      return res.data?.data as {
        overallPercentage: number;
        markedHoursToday: number;
        pendingHoursToday: number;
        absenteesToday: number;
        mlodCountToday: number;
        totalActiveStudents: number;
      };
    },
    enabled: canViewAnalytics,
  });

  const canApproveBoostUp =
    user?.role === 'Principal' || user?.role === 'Admin' || user?.role === 'Super Admin' || hasPermission('BOOST_UP', 'canApprove');

  const { data: boostUpPendingCount } = useQuery({
    queryKey: ['dashboard-boostup-pending'],
    queryFn: async () => {
      const res = await api.get('/boost-up/requests', { params: { status: 'PENDING' } });
      return Array.isArray(res.data?.data) ? res.data.data.length : 0;
    },
    enabled: canApproveBoostUp,
  });

  const canApproveRegs =
    user?.role === 'Admin' || user?.role === 'Super Admin' || hasPermission('STUDENT_REGISTRATION', 'canApprove');

  const { data: pendingRegsCount } = useQuery({
    queryKey: ['dashboard-pending-regs'],
    queryFn: async () => {
      const res = await api.get('/admin/students/registrations/pending');
      return Array.isArray(res.data?.data) ? res.data.data.length : 0;
    },
    enabled: canApproveRegs,
  });

  const { data: liveTrendResp } = useQuery({
    queryKey: ['dashboard-live-trend'],
    queryFn: async () => {
      const res = await api.get('/analytics/trend', { params: { days: 7 } });
      return (res.data?.data?.trend || []) as Array<{ label: string; attendance: number; present?: number; absent?: number }>;
    },
    enabled: canViewAnalytics,
  });

  const { data: liveHeatmapResp } = useQuery({
    queryKey: ['dashboard-live-programmes'],
    queryFn: async () => {
      const res = await api.get('/analytics/heatmap');
      return (res.data?.data?.programmes || []) as Array<{ name: string; rate: number }>;
    },
    enabled: canViewAnalytics,
  });

  // Chart Data: Weekly Trend (from analytics API when authorized, else live loaded hour metrics)
  const weeklyTrendData = useMemo(() => {
    if (liveTrendResp && liveTrendResp.length > 0) {
      return liveTrendResp.map((pt) => ({
        day: pt.label,
        attendance: pt.attendance ?? 0,
        present: pt.present ?? presentAvg,
        absent: pt.absent ?? absentAvg,
      }));
    }
    return hoursList
      .filter((h) => h.isMarked)
      .map((h) => ({
        day: `H${h.hourNumber}`,
        attendance: h.totalStudents > 0 ? Math.round((h.presentCount / h.totalStudents) * 100) : 0,
        present: h.presentCount,
        absent: h.absentCount,
      }));
  }, [liveTrendResp, hoursList, presentAvg, absentAvg]);

  const weeklyAvgRate = useMemo(() => {
    if (weeklyTrendData.length === 0) return null;
    const sum = weeklyTrendData.reduce((acc, d) => acc + (d.attendance || 0), 0);
    return Math.round((sum / weeklyTrendData.length) * 10) / 10;
  }, [weeklyTrendData]);

  const roleHeaderInfo = useMemo(() => {
    switch (user?.role) {
      case 'Super Admin':
      case 'Admin':
        return {
          title: 'Institutional Command Dashboard',
          subtitle: 'Live campus attendance, pending student approvals, department benchmarks, and hourly timetables.',
        };
      case 'Principal':
        return {
          title: 'Principal Executive Dashboard',
          subtitle: 'Institution-wide attendance health, Boost-Up review queue, and executive performance analytics.',
        };
      case 'HOD':
        return {
          title: 'Department Attendance Dashboard',
          subtitle: `Department-scoped attendance operations, class hour tracking, and student monitoring${user?.department ? ` (${user.department})` : ''}.`,
        };
      default:
        return {
          title: 'Faculty & Classroom Dashboard',
          subtitle: 'Interactive hourly attendance sheet, working-day verification, and student leave status.',
        };
    }
  }, [user?.role, user?.department]);

  // Chart Data: Programme Distribution from analytics DB records
  const programmeComparisonData = useMemo(() => {
    if (liveHeatmapResp && liveHeatmapResp.length > 0) {
      return liveHeatmapResp;
    }
    return hoursList.map((h) => ({
      name: `H${h.hourNumber}`,
      rate: h.isMarked && h.totalStudents > 0 ? Math.round((h.presentCount / h.totalStudents) * 100) : 0,
    }));
  }, [liveHeatmapResp, hoursList]);

  // Drawer Filtered Students
  const drawerStudents = useMemo(() => {
    const list = sessionData?.students || [];
    if (!drawerSearch || !drawerSearch.trim()) return list;
    const term = drawerSearch.trim().toLowerCase();
    return list.filter(
      (s) =>
        (s.fullName && s.fullName.toLowerCase().includes(term)) ||
        (s.registerNo && s.registerNo.toLowerCase().includes(term))
    );
  }, [sessionData, drawerSearch]);

  return (
    <motion.div
      key={isOpening ? 'opening-mode' : 'normal-mode'}
      variants={isOpening ? dashboardOpeningVariants : dashboardStaggerVariants}
      initial="hidden"
      animate={isOpening ? 'visible' : 'show'}
      className="space-y-6 sm:space-y-8 text-left relative"
      style={{
        clipPath: isOpening ? undefined : 'none',
      }}
    >
      {/* 1. Header with Breadcrumbs & Action Pill */}
      <motion.div variants={dashboardItemVariants}>
        <PageHeader
          title={roleHeaderInfo.title}
          subtitle={roleHeaderInfo.subtitle}
          breadcrumbs={[{ label: 'Dashboard' }]}
          badge={
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFEF93]/45 dark:bg-[#FFEF93]/12 text-[#100001] dark:text-[#FFEF93] border border-[#E5C94C]/60 dark:border-[#FFEF93]/30 flex items-center gap-1.5 tnum">
              <Sparkles className="w-3.5 h-3.5 text-[#9A6B00] dark:text-[#FFEF93]" />
              <span>{user?.role || 'Campus'} • AY 2026–2027</span>
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReplayOpening}
                className="px-3.5 py-2 rounded-xl border border-[#FFB8BA] dark:border-[#3D1518] bg-[#FFF5F5] dark:bg-[#270B0E] text-xs font-bold text-[#B80207] dark:text-[#FFEF93] hover:bg-[#DC0208] hover:text-white dark:hover:bg-[#DC0208] dark:hover:text-white flex items-center gap-1.5 transition-[background-color,color,transform] duration-150 hover:-translate-y-[1px] active:translate-y-[1px] cursor-pointer group"
                title="Replay Left-Top Opening Animation"
              >
                <Sparkles className="w-3.5 h-3.5 group-hover:rotate-12 transition-transform" />
                <span className="hidden sm:inline">Replay Opening</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  refetchHours();
                  queryClient.invalidateQueries({ queryKey: ['dashboard-live-kpis'] });
                  queryClient.invalidateQueries({ queryKey: ['dashboard-live-trend'] });
                  queryClient.invalidateQueries({ queryKey: ['dashboard-live-programmes'] });
                }}
                className="px-3.5 py-2 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] text-xs font-bold text-[#6B5557] dark:text-[#D4B4B6] hover:text-[#DC0208] dark:hover:text-[#FFEF93] hover:border-[#DC0208] dark:hover:border-[#DC0208] flex items-center gap-2 transition-[border-color,color,transform] duration-150 hover:-translate-y-[1px] active:translate-y-[1px] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Telemetry</span>
              </button>
            </div>
          }
        />
      </motion.div>

      {/* 1b. Role-Specific Live Institutional Metrics Strip (Real DB Data Only) */}
      {(canViewAnalytics || canApproveBoostUp || canApproveRegs) && (
        <motion.div
          variants={dashboardItemVariants}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {canViewAnalytics && (
            <>
              <div className="p-4 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6]">
                    Campus Active Students
                  </span>
                  <div className="text-xl font-extrabold text-[#100001] dark:text-[#FFF7F5] tnum mt-0.5">
                    {liveKpisResp?.totalActiveStudents ?? 0}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[#DC0208]/10 dark:bg-[#FFEF93]/15 text-[#DC0208] dark:text-[#FFEF93] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6]">
                    Today Marked / Pending
                  </span>
                  <div className="text-xl font-extrabold text-[#100001] dark:text-[#FFF7F5] tnum mt-0.5">
                    {liveKpisResp?.markedHoursToday ?? 0} / {liveKpisResp?.pendingHoursToday ?? 0}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[#B80207]/10 dark:bg-[#DC0208]/15 text-[#B80207] dark:text-[#DC0208] flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
            </>
          )}

          {canApproveBoostUp && (
            <Link
              to="/approvals/boost-up"
              className="p-4 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] hover:border-[#DC0208] dark:hover:border-[#FFEF93] flex items-center justify-between transition-colors"
            >
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6]">
                  Boost-Up Review Queue
                </span>
                <div className="text-xl font-extrabold text-[#100001] dark:text-[#FFF7F5] tnum mt-0.5">
                  {boostUpPendingCount ?? 0} Pending
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center">
                <Award className="w-4 h-4" />
              </div>
            </Link>
          )}

          {canApproveRegs && (
            <Link
              to="/admin/security"
              className="p-4 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] hover:border-[#DC0208] dark:hover:border-[#FFEF93] flex items-center justify-between transition-colors"
            >
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6]">
                  Student Registrations
                </span>
                <div className="text-xl font-extrabold text-[#100001] dark:text-[#FFF7F5] tnum mt-0.5">
                  {pendingRegsCount ?? 0} Pending
                </div>
              </div>
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-[#DC0208] dark:text-[#FFEF93] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </Link>
          )}
        </motion.div>
      )}

      {/* 2. Cascading Classroom Filter Toolbar */}
      <motion.div
        variants={dashboardItemVariants}
        className="p-5 sm:p-6 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] shadow-xs"
      >
        <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-[#E8DFDF] dark:border-[#3D1518]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#DC0208]/10 dark:bg-[#FFEF93]/15 text-[#DC0208] dark:text-[#FFEF93] flex items-center justify-center font-bold">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#100001] dark:text-[#FFF7F5] block">
                Classroom & Timetable Filter
              </span>
              <span className="text-[11px] text-[#6B5557] dark:text-[#D4B4B6]">
                Select Programme, Batch, and Section to load student attendance
              </span>
            </div>
          </div>

          {/* Day Order Badge */}
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${
                hoursStatusData?.isNonWorkingDay
                  ? 'bg-amber-500/15 text-[#D97706] dark:text-[#FBBF24] border border-amber-500/30'
                  : 'bg-[#DC0208] text-white shadow-xs'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>
                {dateRestrictionMessage
                  ? 'Restricted Date'
                  : !isAllDropdownsSelected
                  ? 'Select Filters'
                  : hoursStatusData?.isNonWorkingDay
                  ? 'Non-Working Day'
                  : hoursStatusData?.dayOrder
                  ? `Day Order ${hoursStatusData.dayOrder}`
                  : 'Day Order 1'}
              </span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {/* Programme */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6] mb-1.5">
              1. Programme <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
            </label>
            <select
              value={selectedProg}
              onChange={(e) => handleProgChange(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#160405] border border-[#E8DFDF] dark:border-[#3D1518] rounded-xl font-bold text-[#100001] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#DC0208]/20 focus:border-[#DC0208] dark:focus:border-[#FFEF93] transition-[border-color,box-shadow] duration-150"
            >
              <option value="">-- Select Programme --</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Batch */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6] mb-1.5">
              2. Batch <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
            </label>
            <select
              value={selectedBatch}
              onChange={(e) => handleBatchChange(e.target.value)}
              disabled={!selectedProg}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#160405] border border-[#E8DFDF] dark:border-[#3D1518] rounded-xl font-bold text-[#100001] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#DC0208]/20 focus:border-[#DC0208] dark:focus:border-[#FFEF93] transition-[border-color,box-shadow] duration-150 disabled:opacity-40"
            >
              <option value="">-- Select Batch --</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {b._count?.students !== undefined ? `(${b._count.students} students)` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Section */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6] mb-1.5">
              3. Section <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
            </label>
            <select
              value={selectedSec}
              onChange={(e) => setSelectedSec(e.target.value)}
              disabled={!selectedBatch}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#160405] border border-[#E8DFDF] dark:border-[#3D1518] rounded-xl font-bold text-[#100001] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#DC0208]/20 focus:border-[#DC0208] dark:focus:border-[#FFEF93] transition-[border-color,box-shadow] duration-150 disabled:opacity-40"
            >
              <option value="">-- Select Section --</option>
              {sections.map((s) => {
                const label = s.name.toLowerCase().startsWith('section') ? s.name : `Section ${s.name}`;
                return (
                  <option key={s.id} value={s.id}>
                    {label} {s._count?.students !== undefined ? `(${s._count.students} students)` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6] mb-1.5">
              4. Attendance Date <span className="text-[#DC2626] dark:text-[#F87171]">*</span>
            </label>
            <input
              type="date"
              min={activeSemesterStartStr}
              max={todayStr}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF7F5] dark:bg-[#160405] border border-[#E8DFDF] dark:border-[#3D1518] rounded-xl font-bold text-[#100001] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#DC0208]/20 focus:border-[#DC0208] dark:focus:border-[#FFEF93] transition-[border-color,box-shadow] duration-150"
            />
          </div>
        </div>
      </motion.div>

      {/* 3. Real-time KPI Metric Cards */}
      <motion.div
        variants={dashboardItemVariants}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5"
      >
        <motion.div variants={dashboardItemVariants}>
          <StatCard
            title="Total Enrolled"
            value={totalStudentsEnrolled}
            subtitle="Active students in section"
            icon={Users}
            accentColor="cyan"
          />
        </motion.div>
        <motion.div variants={dashboardItemVariants}>
          <StatCard
            title="Present Today"
            value={presentAvg}
            subtitle="Average present in marked hours"
            icon={UserCheck}
            accentColor="emerald"
          />
        </motion.div>
        <motion.div variants={dashboardItemVariants}>
          <StatCard
            title="Absentees"
            value={absentAvg}
            subtitle="Requiring mentor follow-up"
            icon={UserX}
            accentColor="rose"
          />
        </motion.div>
        <motion.div variants={dashboardItemVariants}>
          <StatCard
            title="Attendance Rate"
            value={attendancePercentage}
            suffix="%"
            subtitle="Proforma A threshold: 75%"
            icon={TrendingUp}
            accentColor={attendancePercentage >= 75 ? 'turquoise' : 'amber'}
          />
        </motion.div>
      </motion.div>

      {/* 4. Timetable Hours Schedule Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2/3): Timetable Hour Cards */}
        <motion.div variants={dashboardItemVariants} className="lg:col-span-2 space-y-4">
          <div className="p-5 sm:p-6 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#100001] dark:text-[#FFF7F5]">
                  Timetable Hour Schedule
                </h3>
                <p className="text-xs text-[#6B5557] dark:text-[#D4B4B6] mt-0.5">
                  Tap any hour card to launch the Attendance Marking Sheet
                </p>
              </div>
              <span className="text-[11px] font-bold text-[#DC0208] dark:text-[#FFEF93] bg-[#DC0208]/10 dark:bg-[#FFEF93]/15 px-2.5 py-1 rounded-full border border-[#DC0208]/25 dark:border-[#FFEF93]/35">
                {hoursList.length || 6} Hourly Slots
              </span>
            </div>

            {/* Missing dropdown selection empty state ("No Records Found") */}
            {!isAllDropdownsSelected ? (
              <div className="p-8 rounded-2xl bg-[#FAF7F5] dark:bg-[#160405] border border-dashed border-[#E8DFDF] dark:border-[#3D1518] text-center space-y-2">
                <Users className="w-8 h-8 text-[#DC0208]/40 dark:text-[#FFEF93]/40 mx-auto" />
                <h4 className="font-extrabold text-sm text-[#100001] dark:text-white">
                  No Records Found
                </h4>
                <p className="text-xs text-[#6B5557] dark:text-[#D4B4B6] max-w-md mx-auto">
                  Please select Programme, Batch, Section, and Date from the filter bar above to load hourly attendance.
                </p>
              </div>
            ) : dateRestrictionMessage ? (
              <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 text-center space-y-2">
                <ShieldAlert className="w-8 h-8 text-rose-600 dark:text-rose-400 mx-auto" />
                <h4 className="font-extrabold text-sm text-rose-900 dark:text-rose-200">
                  Date Not Selectable
                </h4>
                <p className="text-xs text-rose-800 dark:text-rose-300 max-w-md mx-auto">
                  {dateRestrictionMessage}
                </p>
              </div>
            ) : hoursStatusData?.isNonWorkingDay ? (
              <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-800 text-center space-y-2">
                <ShieldAlert className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
                <h4 className="font-extrabold text-sm text-amber-900 dark:text-amber-200">
                  Non-Working Day Declared
                </h4>
                <p className="text-xs text-amber-800 dark:text-amber-300 max-w-md mx-auto">
                  {hoursStatusData.nonWorkingReason ||
                    'Attendance marking is disabled because this date is designated as a holiday in the academic calendar.'}
                </p>
              </div>
            ) : null}

            {/* Hour Cards Grid */}
            {isAllDropdownsSelected && !dateRestrictionMessage && !hoursStatusData?.isNonWorkingDay && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {isHoursLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-28 rounded-2xl bg-[#E8DFDF]/60 dark:bg-[#270B0E]/60 animate-pulse"
                    />
                  ))
                ) : hoursList.length === 0 ? (
                  // Default standard hours if none returned
                  [1, 2, 3, 4, 5, 6].map((hourNum) => (
                    <motion.div
                      key={hourNum}
                      whileHover={{ scale: 1.015, y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => setActiveHour(hourNum)}
                      className="p-4 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] hover:border-[#DC0208] dark:hover:border-[#FFEF93] transition-all cursor-pointer group hover:shadow-md"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#DC0208] to-[#B80207] dark:from-[#FFEF93] dark:to-[#DC0208] text-white dark:text-[#100001] flex items-center justify-center font-extrabold text-xs">
                            H{hourNum}
                          </span>
                          <span className="font-bold text-xs text-[#100001] dark:text-[#FFF7F5]">
                            Hour {hourNum}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#DC0208]/10 dark:bg-[#FFEF93]/15 text-[#DC0208] dark:text-[#FFEF93]">
                          {hourNum <= 3 ? 'FN' : 'AN'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#6B5557] dark:text-[#D4B4B6] mb-2.5">
                        <Clock className="w-3.5 h-3.5 text-[#B80207] dark:text-[#DC0208]" />
                        <span>
                          {hourNum === 1
                            ? '09:00 - 10:00'
                            : hourNum === 2
                            ? '10:00 - 11:00'
                            : hourNum === 3
                            ? '11:15 - 12:15'
                            : hourNum === 4
                            ? '12:15 - 13:15'
                            : hourNum === 5
                            ? '14:00 - 15:00'
                            : '15:00 - 16:00'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#E8DFDF] dark:border-[#3D1518]">
                        <StatusBadge status="PENDING" label="Tap to Mark" size="sm" />
                        <span className="text-xs font-bold text-[#DC0208] dark:text-[#FFEF93] group-hover:translate-x-0.5 transition-transform">
                          Attendance &rarr;
                        </span>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  hoursList.map((hour) => (
                    <motion.div
                      key={hour.hourNumber}
                      whileHover={{ scale: 1.015, y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => setActiveHour(hour.hourNumber)}
                      className={`p-4 rounded-2xl border transition-all duration-200 cursor-pointer group hover:shadow-md ${
                        hour.isMarked
                          ? 'bg-[#FAF7F5] dark:bg-[#160405] border-[#E8DFDF] dark:border-[#3D1518] hover:border-[#DC0208] dark:hover:border-[#FFEF93]'
                          : 'bg-white dark:bg-[#1D0709] border-[#E8DFDF] dark:border-[#3D1518] hover:border-[#B80207] dark:hover:border-[#DC0208]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#DC0208] to-[#B80207] dark:from-[#FFEF93] dark:to-[#DC0208] text-white dark:text-[#100001] flex items-center justify-center font-extrabold text-xs">
                            H{hour.hourNumber}
                          </span>
                          <span className="font-bold text-xs text-[#100001] dark:text-[#FFF7F5]">
                            {hour.name}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#DC0208]/10 dark:bg-[#FFEF93]/15 text-[#DC0208] dark:text-[#FFEF93]">
                          {hour.sessionType}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#6B5557] dark:text-[#D4B4B6] mb-2.5">
                        <Clock className="w-3.5 h-3.5 text-[#B80207] dark:text-[#DC0208]" />
                        <span className="tnum font-medium">
                          {hour.startTime} – {hour.endTime}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#E8DFDF] dark:border-[#3D1518]">
                        {hour.isMarked ? (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#059669] dark:text-[#34D399]">
                            <CheckCircle2 className="w-4 h-4" />
                            <span className="tnum">
                              {hour.presentCount} P / {hour.absentCount} A
                            </span>
                          </div>
                        ) : (
                          <StatusBadge status="PENDING" label="Pending" size="sm" />
                        )}
                        <span className="text-xs font-bold text-[#DC0208] dark:text-[#FFEF93] group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                          Attendance &rarr;
                        </span>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* 7-Day Weekly Attendance Area Chart */}
          <div className="p-5 sm:p-6 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-extrabold text-[#100001] dark:text-[#FFF7F5]">
                  Attendance Trajectory
                </h3>
                <p className="text-xs text-[#6B5557] dark:text-[#D4B4B6] mt-0.5">
                  Percentage rate across active lecture sessions
                </p>
              </div>
              {weeklyAvgRate !== null && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#B80207]/10 dark:bg-[#DC0208]/15 text-[#B80207] dark:text-[#DC0208] border border-[#B80207]/25 dark:border-[#DC0208]/30 tnum">
                  Avg: {weeklyAvgRate}%
                </span>
              )}
            </div>

            {weeklyTrendData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-[#6B5557] dark:text-[#D4B4B6] border border-dashed border-[#E8DFDF] dark:border-[#3D1518] rounded-xl">
                No marked attendance trajectory data available yet.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyTrendData}>
                    <defs>
                      <linearGradient id="attendanceGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#DC0208" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#DC0208" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#3D1518" opacity={0.22} />
                    <XAxis
                      dataKey="day"
                      stroke="#6B5557"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      stroke="#6B5557"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F172A',
                        borderColor: '#3D1518',
                        borderRadius: '12px',
                        color: '#FFF7F5',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="attendance"
                      stroke="#DC0208"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#attendanceGradient)"
                      isAnimationActive={true}
                      animationDuration={900}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </motion.div>

        {/* Right (1/3): Programme Breakdown & Quick Actions */}
        <motion.div variants={dashboardItemVariants} className="space-y-6">
          {/* Programme Comparison BarChart */}
          <div className="p-5 sm:p-6 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] shadow-xs">
            <h3 className="text-sm font-extrabold text-[#100001] dark:text-[#FFF7F5] mb-1">
              Department & Programme Benchmarks
            </h3>
            <p className="text-xs text-[#6B5557] dark:text-[#D4B4B6] mb-4">
              Attendance rate across active sections
            </p>

            {programmeComparisonData.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-[#6B5557] dark:text-[#D4B4B6] border border-dashed border-[#E8DFDF] dark:border-[#3D1518] rounded-xl">
                No programme benchmark data yet.
              </div>
            ) : (
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={programmeComparisonData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#3D1518" opacity={0.18} />
                    <XAxis type="number" domain={[0, 100]} hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke="#6B5557"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      width={70}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1D0709',
                        borderColor: '#3D1518',
                        borderRadius: '12px',
                        color: '#FFF7F5',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="rate"
                      fill="#DC0208"
                      radius={[0, 6, 6, 0]}
                      isAnimationActive={true}
                      animationDuration={850}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Quick Action Shortcuts */}
          <div className="p-5 sm:p-6 rounded-2xl border border-[#E8DFDF] dark:border-[#3D1518] bg-white dark:bg-[#1D0709] shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6] mb-3">
              Operational Shortcuts
            </h3>
            <div className="space-y-2 text-xs">
              <Link
                to="/leaves/mlod"
                className="w-full p-2.5 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] hover:bg-[#DC0208]/5 dark:hover:bg-[#270B0E] hover:border-[#DC0208] dark:hover:border-[#FFEF93] transition-all flex items-center justify-between text-[#100001] dark:text-[#FFF7F5] font-bold"
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#DC0208] dark:text-[#FFEF93]" />
                  <span>Submit ML / OD Application</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#6B5557]" />
              </Link>

              <Link
                to="/reports/daily"
                className="w-full p-2.5 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] hover:bg-[#DC0208]/5 dark:hover:bg-[#270B0E] hover:border-[#DC0208] dark:hover:border-[#FFEF93] transition-all flex items-center justify-between text-[#100001] dark:text-[#FFF7F5] font-bold"
              >
                <div className="flex items-center gap-2.5">
                  <FileBarChart className="w-4 h-4 text-[#DC0208] dark:text-[#FFEF93]" />
                  <span>Daily PDF & Excel Reports</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#6B5557]" />
              </Link>

              <Link
                to="/students/registration"
                className="w-full p-2.5 rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] hover:bg-[#DC0208]/5 dark:hover:bg-[#270B0E] hover:border-[#DC0208] dark:hover:border-[#FFEF93] transition-all flex items-center justify-between text-[#100001] dark:text-[#FFF7F5] font-bold"
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-[#059669] dark:text-[#34D399]" />
                  <span>Student Directory & Onboarding</span>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#6B5557]" />
              </Link>
            </div>
          </div>

          {/* Institutional Compliance Notice */}
          <div className="p-5 rounded-2xl border border-[#DC0208]/25 dark:border-[#FFEF93]/30 bg-[#DC0208]/5 dark:bg-[#1D0709] text-xs space-y-2">
            <div className="flex items-center gap-2 text-[#DC0208] dark:text-[#FFEF93] font-bold">
              <ShieldAlert className="w-4 h-4" />
              <span>Proforma Attendance Rules</span>
            </div>
            <p className="text-[11px] text-[#6B5557] dark:text-[#D4B4B6] leading-relaxed">
              Students with attendance ≥ 75% are eligible for Proforma A. Attendance modifications
              trigger permanent audit entries logged with timestamp and faculty credentials.
            </p>
          </div>
        </motion.div>
      </div>

      {/* 5. Attendance Marking Sheet Drawer */}
      <AnimatePresence>
        {activeHour !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-end bg-[#100001]/60 backdrop-blur-xs">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 350 }}
              className="w-full max-w-2xl h-full bg-white dark:bg-[#1D0709] shadow-2xl flex flex-col overflow-hidden text-left"
            >
              {/* Drawer Header */}
              <div className="p-5 border-b border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#DC0208] text-white flex items-center justify-center font-extrabold text-sm shadow-xs">
                    H{activeHour}
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[#100001] dark:text-white">
                      Hour {activeHour} Attendance Sheet
                    </h3>
                    <p className="text-[11px] text-[#6B5557] dark:text-[#D4B4B6] font-medium">
                      {selectedDate} • Day Order {hoursStatusData?.dayOrder || 1}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowHistory(!showHistory)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border cursor-pointer ${
                      showHistory
                        ? 'bg-[#DC0208] text-white border-[#DC0208]'
                        : 'bg-white dark:bg-[#1D0709] text-[#6B5557] dark:text-[#D4B4B6] border-[#E8DFDF] dark:border-[#3D1518]'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Audit Log</span>
                  </button>
                  <button
                    onClick={() => setActiveHour(null)}
                    className="p-1.5 text-[#6B5557] hover:text-[#100001] dark:hover:text-white rounded-xl hover:bg-[#E8DFDF]/50 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Batch Actions & Counters */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF7F5] dark:bg-[#160405] border border-[#E8DFDF] dark:border-[#3D1518]">
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 tnum">
                      Present: {Object.values(attendanceMap).filter((s) => s === 'PRESENT').length}
                    </span>
                    <span className="font-bold text-[#DC2626] dark:text-[#F87171] bg-red-50 dark:bg-red-950/40 px-2.5 py-1 rounded-lg border border-red-200 dark:border-red-900/50 tnum">
                      Absent: {Object.values(attendanceMap).filter((s) => s === 'ABSENT').length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => markAll('PRESENT')}
                      className="px-2.5 py-1 bg-white dark:bg-[#1D0709] hover:bg-emerald-50 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      All Present
                    </button>
                    <button
                      type="button"
                      onClick={() => markAll('ABSENT')}
                      className="px-2.5 py-1 bg-white dark:bg-[#1D0709] hover:bg-red-50 dark:hover:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-[#DC2626] dark:text-[#F87171] rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      All Absent
                    </button>
                  </div>
                </div>

                {/* Audit History Panel */}
                {showHistory && (
                  <div className="p-4 rounded-2xl bg-[#B80207]/5 dark:bg-[#B80207]/20 border border-[#B80207]/20 space-y-2">
                    <div className="text-xs font-bold text-[#B80207] dark:text-[#9fb4d4] uppercase tracking-wider flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5" />
                      <span>Hour Modification History</span>
                    </div>
                    {sessionData?.audits && sessionData.audits.length > 0 ? (
                      <div className="space-y-1.5 text-xs divide-y divide-[#E8DFDF] dark:divide-[#3D1518]">
                        {sessionData.audits.map((a) => (
                          <div key={a.id} className="pt-1.5 flex items-center justify-between">
                            <div>
                              <span className="font-bold text-[#100001] dark:text-white">
                                {a.changedBy?.fullName || 'Faculty'}
                              </span>{' '}
                              changed{' '}
                              {a.studentName && (
                                <span className="font-semibold text-[#100001] dark:text-white">
                                  {a.studentName}{a.studentRegisterNo ? ` (${a.studentRegisterNo})` : ''}
                                </span>
                              )}{' '}
                              status from{' '}
                              <span className="font-semibold">{a.previousStatus}</span> to{' '}
                              <span className="font-bold text-[#DC0208] dark:text-[#FFEF93]">{a.newStatus}</span>
                              {a.reason && (
                                <p className="text-[10px] text-[#6B5557] mt-0.5">
                                  Reason: {a.reason}
                                </p>
                              )}
                            </div>
                            <span className="text-[10px] text-[#6B5557] shrink-0 tnum">
                              {new Date(a.changedAt).toLocaleTimeString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#6B5557] dark:text-[#D4B4B6]">
                        No prior modifications recorded for this hour session.
                      </p>
                    )}
                  </div>
                )}

                {/* Quick Search Inside Drawer */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B5557] dark:text-[#D4B4B6] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={drawerSearch}
                    onChange={(e) => setDrawerSearch(e.target.value)}
                    placeholder="Search student by name or Reg No..."
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white placeholder-[#6B5557]/70 dark:placeholder-[#D4B4B6] focus:outline-none focus:ring-2 focus:ring-[#DC0208]/20 focus:border-[#DC0208]"
                  />
                  {drawerSearch && (
                    <button
                      type="button"
                      onClick={() => setDrawerSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6B5557] hover:text-[#100001] dark:text-[#D4B4B6] dark:hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Student Attendance List */}
                <div className="border border-[#E8DFDF] dark:border-[#3D1518] rounded-2xl overflow-hidden divide-y divide-[#f4eaec] dark:divide-[#2d1e26]">
                  {isSessionLoading ? (
                    <div className="p-8 text-center text-xs text-[#6B5557] dark:text-[#D4B4B6] animate-pulse">
                      Loading classroom roster...
                    </div>
                  ) : !sessionData?.students || sessionData.students.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#6B5557] dark:text-[#D4B4B6] space-y-3">
                      <Users className="w-10 h-10 text-[#DC0208]/30 dark:text-[#FFEF93]/30 mx-auto" />
                      <div>
                        <p className="font-extrabold text-sm text-[#100001] dark:text-white">
                          No Records Found — No Students Enrolled in this Section
                        </p>
                        <p className="text-[11px] text-[#6B5557] dark:text-[#D4B4B6] max-w-xs mx-auto mt-1">
                          This batch/section currently has 0 registered students. Switch to an active section with students to mark attendance.
                        </p>
                      </div>
                      {batches.some((b) => (b._count?.students ?? 0) > 0 || b.name === '2024-2027') && (
                        <button
                          type="button"
                          onClick={() => {
                            const activeBatch = batches.find((b) => (b._count?.students ?? 0) > 0) || batches.find((b) => b.name === '2024-2027');
                            if (activeBatch) {
                              setSelectedBatch(activeBatch.id);
                              setSelectedSec('');
                            }
                          }}
                          className="px-4 py-2 bg-[#DC0208] text-white rounded-xl text-xs font-bold hover:bg-[#B80207] transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#FF69B4]" />
                          <span>Switch to 2024–2027 (Active Section)</span>
                        </button>
                      )}
                    </div>
                  ) : drawerStudents.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#6B5557] dark:text-[#D4B4B6] space-y-2">
                      <p className="font-bold text-[#100001] dark:text-white">
                        No students found matching your search{drawerSearch ? `: "${drawerSearch}"` : ''}
                      </p>
                      {drawerSearch && (
                        <button
                          type="button"
                          onClick={() => setDrawerSearch('')}
                          className="text-xs text-[#DC0208] dark:text-[#FFEF93] underline font-semibold cursor-pointer"
                        >
                          Clear search filter
                        </button>
                      )}
                    </div>
                  ) : (
                    drawerStudents.map((st) => {
                      const currentStatus = attendanceMap[st.id] || 'PRESENT';
                      const isPresent = currentStatus === 'PRESENT';

                      return (
                        <div
                          key={st.id}
                          className="p-3 sm:p-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF7F5]/60 dark:hover:bg-[#270B0E]/50 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-xs text-[#100001] dark:text-white truncate">
                                {st.fullName}
                              </span>
                              {st.hasMLOD && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                  {st.mlodType} ({st.mlodSession})
                                </span>
                              )}
                              {st.isLongAbsent && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                  Long Absent
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-[#6B5557] dark:text-[#D4B4B6]">
                              {st.registerNo}
                            </span>
                          </div>

                          {/* Interactive Toggle Switch */}
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleStatus(st.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                                isPresent
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'bg-rose-600 text-white shadow-xs'
                              }`}
                            >
                              {isPresent ? 'PRESENT' : 'ABSENT'}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Audit Reason Input */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B5557] dark:text-[#D4B4B6] mb-1">
                    Modification Reason / Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={modifyReason}
                    onChange={(e) => setModifyReason(e.target.value)}
                    placeholder="e.g. Student reported late with authorized permission slip"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] text-[#100001] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#DC0208]/20 focus:border-[#DC0208]"
                  />
                </div>
              </div>

              {/* Drawer Footer Actions */}
              <div className="p-4 border-t border-[#E8DFDF] dark:border-[#3D1518] bg-[#FAF7F5] dark:bg-[#160405] flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveHour(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-[#6B5557] hover:text-[#100001] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="px-5 py-2.5 rounded-xl bg-[#DC0208] hover:bg-[#B80207] text-white text-xs font-bold shadow-sm transition-[background-color,transform] duration-150 hover:-translate-y-[1px] active:translate-y-[1px] active:scale-[0.985] disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {saveMutation.isPending ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Attendance...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Commit Attendance</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default DashboardPage;
