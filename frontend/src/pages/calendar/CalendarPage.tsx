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

  // Form states
  const [holidayForm, setHolidayForm] = useState({ name: '', date: '', description: '', isRestricted: false });
  const [hourForm, setHourForm] = useState({ calendarLevelId: '', hourNumber: 1, name: '', startTime: '09:00', endTime: '10:00', sessionType: 'FN' });
  const [activityForm, setActivityForm] = useState({ name: '' });
  const [subActivityForm, setSubActivityForm] = useState({ activityId: '', name: '' });

  useEffect(() => {
    fetchInitialCalendarData();
  }, []);

  const fetchInitialCalendarData = async () => {
    try {
      const [semRes, holRes, levRes, actRes, nwdRes] = await Promise.all([
        api.get('/masters/semesters'),
        api.get('/calendar/holidays'),
        api.get('/calendar/levels'),
        api.get('/calendar/activities'),
        api.get('/calendar/non-working-days'),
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
          setHourForm((prev) => ({ ...prev, calendarLevelId: levRes.data.data[0].id }));
        }
      }
      if (actRes.data.success) setActivities(actRes.data.data);
      if (nwdRes.data.success) setNonWorkingDays(nwdRes.data.data);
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

  // Calendar month days calculation
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const currentYear = currentCalendarDate.getFullYear();
  const currentMonth = currentCalendarDate.getMonth();
  const daysInCurrentMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();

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
          value={calendarLevels[0]?.hourMappings?.length || 6}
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

                {/* Days in Month */}
                {Array.from({ length: daysInCurrentMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const d = new Date(currentYear, currentMonth, dayNum);
                  const dayOfWeek = d.getDay();
                  const isSunday = dayOfWeek === 0;
                  const isSaturday = dayOfWeek === 6 && workingDaysPerWeek === 5;
                  const dateKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;

                  const isHoliday = holidays.find((h) => new Date(h.date).toISOString().split('T')[0] === dateKey);

                  return (
                    <div
                      key={dayNum}
                      className={`h-16 p-2 rounded-xl border flex flex-col justify-between text-left transition-all ${
                        isHoliday
                          ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40'
                          : isSunday || isSaturday
                          ? 'bg-slate-100/60 dark:bg-slate-800/40 border-[#EADDE0] dark:border-[#382630] text-slate-400'
                          : 'bg-white dark:bg-[#1e151b] border-[#EADDE0] dark:border-[#382630] hover:border-[#800021]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-bold ${isSunday ? 'text-rose-500' : 'text-slate-900 dark:text-white'}`}>
                          {dayNum}
                        </span>
                        {isHoliday && (
                          <span className="w-2 h-2 rounded-full bg-rose-500" title={isHoliday.name} />
                        )}
                      </div>

                      <div>
                        {isHoliday ? (
                          <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 truncate block">
                            {isHoliday.name}
                          </span>
                        ) : isSunday || isSaturday ? (
                          <span className="text-[10px] font-semibold text-slate-400">
                            {isSunday ? 'Sunday' : 'Saturday'}
                          </span>
                        ) : (
                          <span className="inline-block px-1.5 py-0.5 rounded bg-[#800021]/10 dark:bg-[#800021]/30 text-[#800021] dark:text-[#FFE4D8] font-mono font-bold text-[10px]">
                            DO-{((dayOfWeek - 1) % totalDayOrders) + 1}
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
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Calendar Tiers & Levels
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {calendarLevels.map((lvl) => (
                  <div
                    key={lvl.id}
                    className="p-4 rounded-xl border border-[#EADDE0] dark:border-[#382630] bg-[#FFF8F6] dark:bg-[#281a24] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">{lvl.name}</h4>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#800021]/10 text-[#800021] dark:text-[#FFE4D8]">
                        {lvl.code}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div>Session Split: <span className="font-bold text-slate-800 dark:text-slate-100">{lvl.session}</span></div>
                      <div>Teaching Hours: <span className="font-bold text-slate-800 dark:text-slate-100">{lvl.noOfWorkingHours} Hours / Day</span></div>
                      <div>Working Days: <span className="font-bold text-slate-800 dark:text-slate-100">{lvl.workingDaysPerWeek} Days / Week</span></div>
                    </div>
                  </div>
                ))}
              </div>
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
                {calendarLevels[0]?.hourMappings?.map((h: any) => (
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
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Mapped Non-Working Days
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Attendance marking is automatically blocked on these dates as required by Core Rule #3.
              </p>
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
    </motion.div>
  );
};

export default CalendarPage;
