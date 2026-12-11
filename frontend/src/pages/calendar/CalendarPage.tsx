import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  Play,
  Flag,
  Activity as ActivityIcon,
  ChevronLeft,
  ChevronRight,
  Sun,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  CalendarCheck,
  ShieldAlert,
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DataTable, ColumnDef } from '../../components/data-display/DataTable';
import Modal from '../../components/common/Modal';
import { pageTransition } from '../../design-system/animations';

export const CalendarPage: React.FC = () => {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<'day_orders' | 'holidays' | 'hours' | 'activities' | 'non_working'>('day_orders');
  const [isLoading, setIsLoading] = useState(false);

  // Data states
  const [semesters, setSemesters] = useState<any[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('');
  const [holidays, setHolidays] = useState<any[]>([]);
  const [calendarLevels, setCalendarLevels] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [nonWorkingDays, setNonWorkingDays] = useState<any[]>([]);
  const [workingDaySplits, setWorkingDaySplits] = useState<any[]>([]);
  const [courseConfigs, setCourseConfigs] = useState<any[]>([]);
  const [programmes, setProgrammes] = useState<any[]>([]);
  const [selectedLevelId, setSelectedLevelId] = useState<string>('');
  const [dayOrderAllocations, setDayOrderAllocations] = useState<any[]>([]);

  // Generator form
  const [totalDayOrders, setTotalDayOrders] = useState<number>(6);
  const [workingDaysPerWeek, setWorkingDaysPerWeek] = useState<number>(5);

  // Month navigation for visual calendar
  const [currentCalendarDate, setCurrentCalendarDate] = useState<Date>(new Date());

  // Modals
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [isHourModalOpen, setIsHourModalOpen] = useState(false);
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [isSubActivityModalOpen, setIsSubActivityModalOpen] = useState(false);
  const [isLevelModalOpen, setIsLevelModalOpen] = useState(false);
  const [isNonWorkingModalOpen, setIsNonWorkingModalOpen] = useState(false);
  const [isWorkingSplitModalOpen, setIsWorkingSplitModalOpen] = useState(false);
  const [isCourseConfigModalOpen, setIsCourseConfigModalOpen] = useState(false);

  // Form states
  const [holidayForm, setHolidayForm] = useState({ name: '', date: '', description: '', isRestricted: false });
  const [hourForm, setHourForm] = useState({ calendarLevelId: '', hourNumber: 1, name: '', startTime: '09:00', endTime: '10:00', sessionType: 'FN' });
  const [activityForm, setActivityForm] = useState({ name: '' });
  const [subActivityForm, setSubActivityForm] = useState({ activityId: '', name: '' });
  const [levelForm, setLevelForm] = useState({
    name: '',
    code: '',
    session: '',
    startDate: '',
    endDate: '',
    noOfWorkingDays: 90,
    noOfWorkingHours: 6,
    workingDaysPerWeek: 5,
  });
  const [nonWorkingForm, setNonWorkingForm] = useState({ date: '', reason: '' });
  const [workingSplitForm, setWorkingSplitForm] = useState({ date: '', activityId: '', description: '' });
  const [courseConfigForm, setCourseConfigForm] = useState({ programmeId: '', calendarLevelId: '' });

  useEffect(() => {
    fetchInitialCalendarData();
  }, []);

  const fetchInitialCalendarData = async () => {
    try {
      const [semRes, holRes, levRes, actRes, nwdRes, splitRes, cfgRes, progRes] = await Promise.all([
        api.get('/masters/semesters'),
        api.get('/calendar/holidays'),
        api.get('/calendar/levels'),
        api.get('/calendar/activities'),
        api.get('/calendar/non-working-days'),
        api.get('/calendar/working-day-splits'),
        api.get('/calendar/course-configs'),
        api.get('/masters/programmes'),
      ]);

      if (semRes.data.success) {
        setSemesters(semRes.data.data);
        if (semRes.data.data.length > 0 && !selectedSemesterId) {
          setSelectedSemesterId(semRes.data.data[0].id);
        }
      }
      if (holRes.data.success) setHolidays(holRes.data.data);
      if (levRes.data.success) {
        setCalendarLevels(levRes.data.data);
        if (levRes.data.data.length > 0) {
          setHourForm((prev) => ({ ...prev, calendarLevelId: prev.calendarLevelId || levRes.data.data[0].id }));
          setSelectedLevelId((prev) => prev || levRes.data.data[0].id);
        }
      }
      if (actRes.data.success) setActivities(actRes.data.data);
      if (nwdRes.data.success) setNonWorkingDays(nwdRes.data.data);
      if (splitRes.data.success) setWorkingDaySplits(splitRes.data.data);
      if (cfgRes.data.success) setCourseConfigs(cfgRes.data.data);
      if (progRes.data.success) setProgrammes(progRes.data.data);
    } catch (err) {
      console.error('Failed to fetch calendar data:', err);
      toast.error('Data Load Error', 'Could not load institutional calendar configuration.');
    }
  };

  // Run Day Order Generator
  const handleGenerateDayOrders = async () => {
    if (!selectedSemesterId) {
      toast.warning('Semester Required', 'Please select a semester before generating Day Orders.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.post('/calendar/generate-day-orders', {
        semesterId: selectedSemesterId,
        totalDayOrders: Number(totalDayOrders),
        workingDaysPerWeek: Number(workingDaysPerWeek),
      });

      if (res.data.success) {
        toast.success('Schedule Generated', res.data.message || 'Day orders allocated across all teaching days.');
        fetchDayOrderAllocations();
      }
    } catch (err: any) {
      toast.error('Generation Failed', err.response?.data?.message || 'Failed to generate day order schedule.');
    } finally {
      setIsLoading(false);
    }
  };

  // Holiday creation
  const handleCreateHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/holidays', holidayForm);
      if (res.data.success) {
        setIsHolidayModalOpen(false);
        setHolidayForm({ name: '', date: '', description: '', isRestricted: false });
        fetchInitialCalendarData();
        toast.success('Holiday Added', 'Holiday mapped and automatically synced to non-working days.');
      }
    } catch (err: any) {
      toast.error('Holiday Creation Error', err.response?.data?.message || 'Failed to add holiday.');
    }
  };

  // Hour mapping creation
  const handleCreateHour = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/hours', {
        ...hourForm,
        hourNumber: Number(hourForm.hourNumber),
      });
      if (res.data.success) {
        setIsHourModalOpen(false);
        fetchInitialCalendarData();
        toast.success('Hour Configured', `Hour ${hourForm.hourNumber} successfully saved.`);
      }
    } catch (err: any) {
      toast.error('Hour Configuration Error', err.response?.data?.message || 'Failed to add hour mapping.');
    }
  };

  // Activity creation
  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/activities', activityForm);
      if (res.data.success) {
        setIsActivityModalOpen(false);
        setActivityForm({ name: '' });
        fetchInitialCalendarData();
        toast.success('Activity Registered', 'New academic calendar activity created.');
      }
    } catch (err: any) {
      toast.error('Activity Error', err.response?.data?.message || 'Failed to create activity.');
    }
  };

  // Sub-Activity creation
  const handleCreateSubActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/sub-activities', subActivityForm);
      if (res.data.success) {
        setIsSubActivityModalOpen(false);
        setSubActivityForm({ activityId: '', name: '' });
        fetchInitialCalendarData();
        toast.success('Sub-Activity Added', 'Sub-activity successfully linked.');
      }
    } catch (err: any) {
      toast.error('Sub-Activity Error', err.response?.data?.message || 'Failed to create sub-activity.');
    }
  };

  // Calendar Level creation
  const handleCreateLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/levels', {
        ...levelForm,
        noOfWorkingDays: Number(levelForm.noOfWorkingDays),
        noOfWorkingHours: Number(levelForm.noOfWorkingHours),
        workingDaysPerWeek: Number(levelForm.workingDaysPerWeek),
      });
      if (res.data.success) {
        setIsLevelModalOpen(false);
        setLevelForm({
          name: '',
          code: '',
          session: '',
          startDate: '',
          endDate: '',
          noOfWorkingDays: 90,
          noOfWorkingHours: 6,
          workingDaysPerWeek: 5,
        });
        fetchInitialCalendarData();
        toast.success('Calendar Level Created', 'Academic calendar tier saved and ready for course mapping.');
      }
    } catch (err: any) {
      toast.error('Calendar Level Error', err.response?.data?.message || 'Failed to create calendar level.');
    }
  };

  // Non-Working Day creation
  const handleCreateNonWorkingDay = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/non-working-days', nonWorkingForm);
      if (res.data.success) {
        setIsNonWorkingModalOpen(false);
        setNonWorkingForm({ date: '', reason: '' });
        fetchInitialCalendarData();
        toast.success('Non-Working Day Mapped', 'Attendance marking will be blocked on this date.');
      }
    } catch (err: any) {
      toast.error('Mapping Error', err.response?.data?.message || 'Failed to map non-working day.');
    }
  };

  // Working Day Split creation
  const handleCreateWorkingSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/working-day-splits', workingSplitForm);
      if (res.data.success) {
        setIsWorkingSplitModalOpen(false);
        setWorkingSplitForm({ date: '', activityId: '', description: '' });
        fetchInitialCalendarData();
        toast.success('Working Day Split Saved', 'Working day mapped to selected institutional activity.');
      }
    } catch (err: any) {
      toast.error('Split Error', err.response?.data?.message || 'Failed to split working day.');
    }
  };

  // Course Calendar Config mapping
  const handleSaveCourseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/calendar/course-configs', courseConfigForm);
      if (res.data.success) {
        setIsCourseConfigModalOpen(false);
        setCourseConfigForm({ programmeId: '', calendarLevelId: '' });
        fetchInitialCalendarData();
        toast.success('Course Configured', res.data.message || 'Programme mapped to calendar level.');
      }
    } catch (err: any) {
      toast.error('Course Configuration Error', err.response?.data?.message || 'Failed to map course calendar.');
    }
  };

  // Calendar month days calculation
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const currentYear = currentCalendarDate.getFullYear();
  const currentMonth = currentCalendarDate.getMonth();
  const daysInCurrentMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();

  const fetchDayOrderAllocations = async () => {
    try {
      const params = new URLSearchParams({
        year: String(currentYear),
        month: String(currentMonth + 1),
      });
      if (selectedSemesterId) params.set('semesterId', selectedSemesterId);
      const res = await api.get(`/calendar/day-orders?${params.toString()}`);
      if (res.data.success) {
        setDayOrderAllocations(res.data.data || []);
      }
    } catch {
      setDayOrderAllocations([]);
    }
  };

  useEffect(() => {
    fetchDayOrderAllocations();
  }, [selectedSemesterId, currentYear, currentMonth]);

  const handlePrevMonth = () => {
    setCurrentCalendarDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentCalendarDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Holidays Table Columns
  const holidayColumns: ColumnDef<any>[] = [
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'date',
      sortable: true,
      cell: (row: any) => (
        <span className="font-mono font-bold text-xs text-[#800021] dark:text-[#C24366]">
          {new Date(row.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        </span>
      ),
    },
    {
      id: 'name',
      header: 'Holiday Name',
      accessorKey: 'name',
      sortable: true,
      cell: (row: any) => <span className="font-bold text-slate-900 dark:text-white">{row.name}</span>,
    },
    {
      id: 'description',
      header: 'Description',
      accessorKey: 'description',
      cell: (row: any) => <span className="text-slate-500 dark:text-slate-400">{row.description || '—'}</span>,
    },
    {
      id: 'type',
      header: 'Type',
      accessorKey: 'isRestricted',
      cell: (row: any) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
            row.isRestricted
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          {row.isRestricted ? 'Restricted Holiday' : 'General Holiday'}
        </span>
      ),
    },
  ];

  // Non-Working Days Columns
  const nonWorkingColumns: ColumnDef<any>[] = [
    {
      id: 'date',
      header: 'Date',
      accessorKey: 'date',
      sortable: true,
      cell: (row: any) => (
        <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100">
          {new Date(row.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        </span>
      ),
    },
    {
      id: 'reason',
      header: 'Reason / Statutory Note',
      accessorKey: 'reason',
      cell: (row: any) => <span className="font-semibold text-slate-700 dark:text-slate-300">{row.reason}</span>,
    },
    {
      id: 'status',
      header: 'Attendance Lock',
      cell: () => (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40">
          <ShieldAlert className="w-3 h-3 text-rose-500" />
          Marking Blocked
        </span>
      ),
    },
  ];

  return (
    <motion.div
      variants={pageTransition}
      initial="initial"
      animate="animate"
      exit="exit"
      className="space-y-6"
    >
      {/* 1. PAGE HEADER */}
      <PageHeader
        breadcrumbs={[
          { label: 'Academic Setup' },
          { label: 'Calendar & Day Orders' },
        ]}
        title="Calendar & Day Order Engine"
        subtitle="Manage semester schedule matrices, sequential Day Order cycles, gazetted holidays, and automated attendance locking rules."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsHolidayModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#382630] text-slate-700 dark:text-slate-200 hover:bg-[#FFF8F6] dark:hover:bg-[#281a24] transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[#800021]" />
              Add Holiday
            </button>
            <button
              onClick={() => setIsHourModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a] shadow-xs transition-colors"
            >
              <Clock className="w-3.5 h-3.5" />
              Configure Hour
            </button>
          </div>
        }
      />

      {/* 2. STATS OVERVIEW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Mapped Holidays"
          value={holidays.length}
          icon={Flag}
          tone="primary"
          description="Institutional & statutory public holidays"
        />
        <StatCard
          label="Non-Working Days"
          value={nonWorkingDays.length}
          icon={CalendarCheck}
          tone="warning"
          description="Locked attendance dates (Rule #3)"
        />
        <StatCard
          label="Timetable Hours"
          value={
            (calendarLevels.find((l) => l.id === selectedLevelId) || calendarLevels[0])?.hourMappings?.length || 0
          }
          icon={Clock}
          tone="accent"
          description="FN & AN class periods configured"
        />
        <StatCard
          label="Calendar Levels"
          value={calendarLevels.length || 1}
          icon={Layers}
          tone="secondary"
          description="Undergraduate & Postgraduate tiers"
        />
      </div>

      {/* 3. SEGMENTED NAVIGATION TABS */}
      <div className="flex border-b border-[#EADDE0] dark:border-[#382630] gap-2 text-sm font-semibold overflow-x-auto pb-0">
        {[
          { id: 'day_orders', label: 'Day Order Schedule', icon: Sun },
          { id: 'holidays', label: `Holidays & Calendar (${holidays.length})`, icon: Flag },
          { id: 'hours', label: 'Hour Mappings', icon: Clock },
          { id: 'activities', label: `Activities (${activities.length})`, icon: ActivityIcon },
          { id: 'non_working', label: `Non-Working Days (${nonWorkingDays.length})`, icon: CalendarIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`relative pb-3 px-3 transition-colors flex items-center gap-2 whitespace-nowrap text-xs font-bold uppercase tracking-wider ${
                isActive
                  ? 'text-[#800021] dark:text-[#FFE4D8]'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {isActive && (
                <motion.div
                  layoutId="calendar_tab_indicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#800021] dark:bg-[#C24366] rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* 4. TAB CONTENTS */}
      <AnimatePresence mode="wait">
        {/* TAB 1: DAY ORDER ALLOCATION */}
        {activeTab === 'day_orders' && (
          <motion.div
            key="day_orders"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Auto-Generator Card */}
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#800021]" />
                    Bulk Day Order Generator
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Iterates across teaching calendar days, bypasses holidays and non-working days, and saves sequential Day Orders.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Target Academic Semester:
                  </label>
                  <select
                    value={selectedSemesterId}
                    onChange={(e) => setSelectedSemesterId(e.target.value)}
                    className="w-full text-xs font-semibold rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3.5 py-2.5 focus:ring-2 focus:ring-[#800021]"
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.academicYear?.name} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Cycle Length (Day Orders):
                  </label>
                  <select
                    value={totalDayOrders}
                    onChange={(e) => setTotalDayOrders(Number(e.target.value))}
                    className="w-full text-xs font-semibold rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3.5 py-2.5 focus:ring-2 focus:ring-[#800021]"
                  >
                    <option value={5}>5 Day Orders (Day Order 1 to 5)</option>
                    <option value={6}>6 Day Orders (Day Order 1 to 6)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Working Days / Week:
                  </label>
                  <select
                    value={workingDaysPerWeek}
                    onChange={(e) => setWorkingDaysPerWeek(Number(e.target.value))}
                    className="w-full text-xs font-semibold rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3.5 py-2.5 focus:ring-2 focus:ring-[#800021]"
                  >
                    <option value={5}>5 Days (Monday - Friday)</option>
                    <option value={6}>6 Days (Monday - Saturday)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleGenerateDayOrders}
                  disabled={isLoading}
                  className="px-6 py-2.5 bg-[#800021] hover:bg-[#66001a] text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Allocating Schedule...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Run Day Order Allocation</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Visual Month Schedule Grid */}
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5 text-[#800021]" />
                  {monthNames[currentMonth]} {currentYear} Schedule Preview
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrevMonth}
                    className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#382630] hover:bg-[#FFF8F6] dark:hover:bg-[#281a24] text-slate-600 dark:text-slate-300"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleNextMonth}
                    className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#382630] hover:bg-[#FFF8F6] dark:hover:bg-[#281a24] text-slate-600 dark:text-slate-300"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2 text-center text-xs">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider py-1.5">
                    {d}
                  </div>
                ))}

                {/* Empty Offset Slots */}
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-16 rounded-xl bg-[#FFF8F6]/40 dark:bg-[#281a24]/20 border border-transparent" />
                ))}

                {/* Days in Month (DB-backed Day Order Allocations + Non-Working Days) */}
                {Array.from({ length: daysInCurrentMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const d = new Date(currentYear, currentMonth, dayNum);
                  const dayOfWeek = d.getDay();
                  const dateKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;

                  const isHoliday = holidays.find((h) => new Date(h.date).toISOString().split('T')[0] === dateKey);
                  const nonWorkingEntry = nonWorkingDays.find((nwd) => new Date(nwd.date).toISOString().split('T')[0] === dateKey);
                  const allocation = dayOrderAllocations.find(
                    (a) => new Date(a.date).toISOString().split('T')[0] === dateKey
                  );

                  const isSunday = dayOfWeek === 0;
                  const isSaturday = dayOfWeek === 6 && workingDaysPerWeek === 5;
                  const isOff = Boolean(isHoliday || nonWorkingEntry || (allocation ? !allocation.isWorking : isSunday || isSaturday));

                  return (
                    <div
                      key={dayNum}
                      className={`h-16 p-2 rounded-xl border flex flex-col justify-between text-left transition-all ${
                        isHoliday || nonWorkingEntry
                          ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40'
                          : isOff
                          ? 'bg-slate-100/60 dark:bg-slate-800/40 border-[#EADDE0] dark:border-[#382630] text-slate-400'
                          : 'bg-white dark:bg-[#1e151b] border-[#EADDE0] dark:border-[#382630] hover:border-[#800021]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-bold ${isSunday ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                          {dayNum}
                        </span>
                        {(isHoliday || nonWorkingEntry) && (
                          <span className="w-2 h-2 rounded-full bg-rose-500" title={isHoliday?.name || nonWorkingEntry?.reason} />
                        )}
                      </div>

                      <div>
                        {isHoliday || nonWorkingEntry ? (
                          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate block">
                            {isHoliday?.name || nonWorkingEntry?.reason}
                          </span>
                        ) : allocation ? (
                          allocation.isWorking ? (
                            <span className="inline-block px-1.5 py-0.5 rounded bg-[#800021]/10 dark:bg-[#800021]/30 text-[#800021] dark:text-[#FFE4D8] font-mono font-bold text-[10px]">
                              DO-{allocation.dayOrder}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-slate-400 truncate block">
                              {allocation.remark || 'Off'}
                            </span>
                          )
                        ) : isOff ? (
                          <span className="text-[10px] font-semibold text-slate-400">
                            {isSunday ? 'Sunday' : 'Saturday'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">
                            Unallocated
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 2: HOLIDAYS */}
        {activeTab === 'holidays' && (
          <motion.div
            key="holidays"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs space-y-4"
          >
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Configured Institutional Holidays
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Holidays are automatically mirrored into the non-working days registry.
                </p>
              </div>
              <button
                onClick={() => setIsHolidayModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Holiday
              </button>
            </div>

            <DataTable
              columns={holidayColumns}
              data={holidays}
              searchPlaceholder="Search holidays..."
              emptyMessage="No holidays configured."
              initialPageSize={10}
            />
          </motion.div>
        )}

        {/* TAB 3: CALENDAR LEVELS & HOUR MAPPINGS */}
        {activeTab === 'hours' && (
          <motion.div
            key="hours"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="space-y-6"
          >
            {/* Levels Card */}
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Calendar Tiers & Levels
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Define session dates, total working days, and daily hours per academic level.
                  </p>
                </div>
                <button
                  onClick={() => setIsLevelModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Calendar Level
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {calendarLevels.map((lvl) => (
                  <div
                    key={lvl.id}
                    onClick={() => {
                      setSelectedLevelId(lvl.id);
                      setHourForm((prev) => ({ ...prev, calendarLevelId: lvl.id }));
                    }}
                    className={`p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                      (selectedLevelId || calendarLevels[0]?.id) === lvl.id
                        ? 'border-[#800021] bg-[#fdf2f4] dark:bg-[#400010]/30'
                        : 'border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">{lvl.name}</h4>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#800021]/10 text-[#800021] dark:text-[#FFE4D8]">
                        {lvl.code}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div>Session Split: <span className="font-bold text-slate-800 dark:text-slate-100">{lvl.session}</span></div>
                      <div>Duration: <span className="font-bold text-slate-800 dark:text-slate-100">{new Date(lvl.startDate).toLocaleDateString()} – {new Date(lvl.endDate).toLocaleDateString()}</span></div>
                      <div>Working Days: <span className="font-bold text-slate-800 dark:text-slate-100">{lvl.noOfWorkingDays} Days ({lvl.workingDaysPerWeek} Days/Week)</span></div>
                      <div>Teaching Hours: <span className="font-bold text-slate-800 dark:text-slate-100">{lvl.noOfWorkingHours} Hours / Day</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Course Calendar Configuration Card */}
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Configure Course to Calendar Level
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bind each Degree Programme / Course to its institutional Calendar Level and Hour Schedule.
                  </p>
                </div>
                <button
                  onClick={() => setIsCourseConfigModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-[#800021] dark:text-[#FFE4D8] hover:border-[#800021] transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Configure Course
                </button>
              </div>
              {courseConfigs.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2">No courses mapped to a calendar level yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {courseConfigs.map((cfg) => (
                    <div key={cfg.id} className="p-3.5 rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24]">
                      <div className="font-bold text-xs text-[#800021] dark:text-[#f0abb9]">
                        {cfg.programme?.code} — {cfg.programme?.name || 'Programme'}
                      </div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1">
                        Level: {cfg.calendarLevel?.name} ({cfg.calendarLevel?.session})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Hours Grid */}
            <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Class Periods & Hour Split
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Defines the schedule slots for classroom attendance marking (Hours 1 to 6).
                  </p>
                </div>
                <button
                  onClick={() => setIsHourModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Hour Mapping
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {(calendarLevels.find((l) => l.id === selectedLevelId) || calendarLevels[0])?.hourMappings?.map((h: any) => (
                  <div
                    key={h.id}
                    className="p-3.5 rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-center space-y-2 hover:border-[#800021] transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">{h.name}</span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          h.sessionType === 'FN'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {h.sessionType}
                      </span>
                    </div>
                    <div className="font-mono text-xs text-slate-600 dark:text-slate-300 font-semibold">
                      {h.startTime} – {h.endTime}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 4: ACTIVITIES */}
        {activeTab === 'activities' && (
          <motion.div
            key="activities"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs space-y-4"
          >
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Institutional Activities & Sub-Activities
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Calendar milestones e.g. Mid-term exams, cultural festivals, and sports meets.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setIsSubActivityModalOpen(true)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl border border-[#EADDE0] dark:border-[#382630] text-slate-700 dark:text-slate-200 hover:bg-[#FFF8F6] dark:hover:bg-[#281a24] transition-colors"
                >
                  Add Sub-Activity
                </button>
                <button
                  onClick={() => setIsActivityModalOpen(true)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a] transition-colors"
                >
                  Add Activity
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activities.map((act) => (
                <div
                  key={act.id}
                  className="p-4 rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] space-y-2"
                >
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">{act.name}</h4>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Sub-Activities:
                    </span>
                    {act.subActivities?.length > 0 ? (
                      <ul className="text-xs text-slate-600 dark:text-slate-300 list-disc list-inside space-y-0.5">
                        {act.subActivities.map((sub: any) => (
                          <li key={sub.id}>{sub.name}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-slate-400 italic">None registered</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Split Working Days by Activity */}
            <div className="pt-4 border-t border-[#EADDE0] dark:border-[#382630] space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h4 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Split Working Days by Activity ({workingDaySplits.length})
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Allocate specific working calendar dates to institutional activities.
                  </p>
                </div>
                <button
                  onClick={() => setIsWorkingSplitModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-[#800021] dark:text-[#FFE4D8] hover:border-[#800021] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Split Working Day
                </button>
              </div>

              {workingDaySplits.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No working days split by activity yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {workingDaySplits.map((sp) => (
                    <div key={sp.id} className="p-3.5 rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#800021] dark:text-[#f0abb9]">
                          {new Date(sp.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                          {sp.activity?.name || 'Activity'}
                        </span>
                      </div>
                      {sp.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300">{sp.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* TAB 5: NON-WORKING DAYS */}
        {activeTab === 'non_working' && (
          <motion.div
            key="non_working"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-white dark:bg-[#1e151b] rounded-2xl border border-[#EADDE0] dark:border-[#382630] p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Mapped Non-Working Days
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Attendance marking is automatically blocked on these dates as required by Core Rule #3.
                </p>
              </div>
              <button
                onClick={() => setIsNonWorkingModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Map Non-Working Day
              </button>
            </div>

            <DataTable
              columns={nonWorkingColumns}
              data={nonWorkingDays}
              searchPlaceholder="Filter non-working days..."
              emptyMessage="No non-working days mapped."
              initialPageSize={10}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 5. MODALS */}
      {/* Add Holiday Modal */}
      <Modal isOpen={isHolidayModalOpen} onClose={() => setIsHolidayModalOpen(false)} title="Create Institutional Holiday">
        <form onSubmit={handleCreateHoliday} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Holiday Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Republic Day"
              value={holidayForm.name}
              onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Date <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={holidayForm.date}
              onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Description / Statutory Note
            </label>
            <input
              type="text"
              placeholder="e.g. National Gazetted Holiday"
              value={holidayForm.description}
              onChange={(e) => setHolidayForm({ ...holidayForm, description: e.target.value })}
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setIsHolidayModalOpen(false)}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]"
            >
              Save Holiday
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Hour Modal */}
      <Modal isOpen={isHourModalOpen} onClose={() => setIsHourModalOpen(false)} title="Configure Hour Slot">
        <form onSubmit={handleCreateHour} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Target Calendar Level
            </label>
            <select
              value={hourForm.calendarLevelId || selectedLevelId || calendarLevels[0]?.id || ''}
              onChange={(e) => setHourForm({ ...hourForm, calendarLevelId: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            >
              <option value="">-- Select Calendar Level --</option>
              {calendarLevels.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.name} ({lvl.code})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Hour Index
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={hourForm.hourNumber}
                onChange={(e) => setHourForm({ ...hourForm, hourNumber: Number(e.target.value) })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Hour Label
              </label>
              <input
                type="text"
                placeholder="e.g. Hour 1"
                value={hourForm.name}
                onChange={(e) => setHourForm({ ...hourForm, name: e.target.value })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={hourForm.startTime}
                onChange={(e) => setHourForm({ ...hourForm, startTime: e.target.value })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                End Time
              </label>
              <input
                type="time"
                value={hourForm.endTime}
                onChange={(e) => setHourForm({ ...hourForm, endTime: e.target.value })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Session Split
            </label>
            <select
              value={hourForm.sessionType}
              onChange={(e) => setHourForm({ ...hourForm, sessionType: e.target.value })}
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            >
              <option value="FN">Forenoon (FN)</option>
              <option value="AN">Afternoon (AN)</option>
              <option value="FULL">Full Day</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setIsHourModalOpen(false)}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]"
            >
              Save Hour
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Activity Modal */}
      <Modal isOpen={isActivityModalOpen} onClose={() => setIsActivityModalOpen(false)} title="Register Academic Activity">
        <form onSubmit={handleCreateActivity} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Activity Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Semester Practical Examinations"
              value={activityForm.name}
              onChange={(e) => setActivityForm({ name: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setIsActivityModalOpen(false)}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]"
            >
              Create Activity
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Sub-Activity Modal */}
      <Modal isOpen={isSubActivityModalOpen} onClose={() => setIsSubActivityModalOpen(false)} title="Add Sub-Activity">
        <form onSubmit={handleCreateSubActivity} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Parent Activity <span className="text-rose-500">*</span>
            </label>
            <select
              value={subActivityForm.activityId}
              onChange={(e) => setSubActivityForm({ ...subActivityForm, activityId: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            >
              <option value="">Select Parent Activity</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Sub-Activity Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Model Practical Examination"
              value={subActivityForm.name}
              onChange={(e) => setSubActivityForm({ ...subActivityForm, name: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold focus:ring-2 focus:ring-[#800021]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={() => setIsSubActivityModalOpen(false)}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]"
            >
              Create Sub-Activity
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Calendar Level Modal */}
      <Modal isOpen={isLevelModalOpen} onClose={() => setIsLevelModalOpen(false)} title="Create & Map Calendar Level">
        <form onSubmit={handleCreateLevel} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Level Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Undergraduate Odd Sem"
                value={levelForm.name}
                onChange={(e) => setLevelForm({ ...levelForm, name: e.target.value })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Level Code *
              </label>
              <input
                type="text"
                placeholder="e.g. UG_ODD_2026"
                value={levelForm.code}
                onChange={(e) => setLevelForm({ ...levelForm, code: e.target.value.toUpperCase() })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-mono font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Academic Session *
            </label>
            <input
              type="text"
              placeholder="e.g. 2026-2027 ODD"
              value={levelForm.session}
              onChange={(e) => setLevelForm({ ...levelForm, session: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                value={levelForm.startDate}
                onChange={(e) => setLevelForm({ ...levelForm, startDate: e.target.value })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                End Date *
              </label>
              <input
                type="date"
                value={levelForm.endDate}
                onChange={(e) => setLevelForm({ ...levelForm, endDate: e.target.value })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Working Days *
              </label>
              <input
                type="number"
                min={1}
                value={levelForm.noOfWorkingDays}
                onChange={(e) => setLevelForm({ ...levelForm, noOfWorkingDays: Number(e.target.value) })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Working Hours *
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={levelForm.noOfWorkingHours}
                onChange={(e) => setLevelForm({ ...levelForm, noOfWorkingHours: Number(e.target.value) })}
                required
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Days / Week *
              </label>
              <select
                value={levelForm.workingDaysPerWeek}
                onChange={(e) => setLevelForm({ ...levelForm, workingDaysPerWeek: Number(e.target.value) })}
                className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
              >
                <option value={5}>5 Days</option>
                <option value={6}>6 Days</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button type="button" onClick={() => setIsLevelModalOpen(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]">
              Save Calendar Level
            </button>
          </div>
        </form>
      </Modal>

      {/* Map Non-Working Day Modal */}
      <Modal isOpen={isNonWorkingModalOpen} onClose={() => setIsNonWorkingModalOpen(false)} title="Map Non-Working Day">
        <form onSubmit={handleCreateNonWorkingDay} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Date *
            </label>
            <input
              type="date"
              value={nonWorkingForm.date}
              onChange={(e) => setNonWorkingForm({ ...nonWorkingForm, date: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Reason *
            </label>
            <input
              type="text"
              placeholder="e.g. Annual Maintenance / Local Holiday"
              value={nonWorkingForm.reason}
              onChange={(e) => setNonWorkingForm({ ...nonWorkingForm, reason: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button type="button" onClick={() => setIsNonWorkingModalOpen(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]">
              Save Non-Working Day
            </button>
          </div>
        </form>
      </Modal>

      {/* Split Working Day Modal */}
      <Modal isOpen={isWorkingSplitModalOpen} onClose={() => setIsWorkingSplitModalOpen(false)} title="Split Working Day by Activity">
        <form onSubmit={handleCreateWorkingSplit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Working Date *
            </label>
            <input
              type="date"
              value={workingSplitForm.date}
              onChange={(e) => setWorkingSplitForm({ ...workingSplitForm, date: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Activity *
            </label>
            <select
              value={workingSplitForm.activityId}
              onChange={(e) => setWorkingSplitForm({ ...workingSplitForm, activityId: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            >
              <option value="">Select Activity</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <input
              type="text"
              placeholder="e.g. Forenoon classes, Afternoon Seminar"
              value={workingSplitForm.description}
              onChange={(e) => setWorkingSplitForm({ ...workingSplitForm, description: e.target.value })}
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            />
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button type="button" onClick={() => setIsWorkingSplitModalOpen(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]">
              Save Working Split
            </button>
          </div>
        </form>
      </Modal>

      {/* Configure Course Calendar Level Modal */}
      <Modal isOpen={isCourseConfigModalOpen} onClose={() => setIsCourseConfigModalOpen(false)} title="Configure Course Calendar Level">
        <form onSubmit={handleSaveCourseConfig} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Course / Programme *
            </label>
            <select
              value={courseConfigForm.programmeId}
              onChange={(e) => setCourseConfigForm({ ...courseConfigForm, programmeId: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            >
              <option value="">Select Course / Programme</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Calendar Level *
            </label>
            <select
              value={courseConfigForm.calendarLevelId}
              onChange={(e) => setCourseConfigForm({ ...courseConfigForm, calendarLevelId: e.target.value })}
              required
              className="w-full text-xs rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] text-slate-900 dark:text-white px-3 py-2 font-semibold"
            >
              <option value="">Select Calendar Level</option>
              {calendarLevels.map((l) => (
                <option key={l.id} value={l.id}>{l.name} ({l.session})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <button type="button" onClick={() => setIsCourseConfigModalOpen(false)} className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-bold rounded-xl bg-[#800021] text-white hover:bg-[#66001a]">
              Map Course Level
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
};

export default CalendarPage;
