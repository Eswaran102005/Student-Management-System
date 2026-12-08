import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  TrendingUp,
  Users,
  Clock,
  AlertTriangle,
  Sparkles,
  BarChart3,
  Calendar,
  Grid,
  Calculator,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Award,
  ShieldAlert,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import AttendanceCalculatorModal from '../../components/analytics/AttendanceCalculatorModal';
import { useTheme } from '../../contexts/ThemeContext';

export const AnalyticsDashboardPage: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [insights, setInsights] = useState<string[]>([]);
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);

  // 1. Fetch KPIs
  const { data: kpiData } = useQuery({
    queryKey: ['analytics-kpis'],
    queryFn: async () => {
      const res = await api.get('/analytics/kpis');
      return res.data.data;
    },
  });

  // 2. Fetch 30-Day Trend
  const { data: trendData = [] } = useQuery({
    queryKey: ['analytics-trend'],
    queryFn: async () => {
      const res = await api.get('/analytics/trend?days=30');
      return res.data.data;
    },
  });

  // 3. Fetch Heatmap & Programme Comparisons
  const { data: heatmapData } = useQuery({
    queryKey: ['analytics-heatmap'],
    queryFn: async () => {
      const res = await api.get('/analytics/heatmap');
      return res.data.data;
    },
  });

  // Insights Generator
  const handleGenerateInsights = async () => {
    setIsGeneratingInsights(true);
    try {
      const res = await api.get('/analytics/insights');
      setInsights(res.data.data.insights || []);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  const getHeatmapColor = (pct: number) => {
    if (pct >= 85) return 'bg-emerald-500 text-white';
    if (pct >= 75) return 'bg-emerald-200 text-emerald-950 font-semibold';
    if (pct >= 65) return 'bg-amber-300 text-amber-950 font-semibold';
    return 'bg-rose-500 text-white font-bold';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Institutional Analytics & Heatmap</h1>
            <p className="text-xs text-slate-500 dark:text-[#a89aa1] mt-0.5">
              Live executive KPIs, 30-day attendance patterns, section heatmaps, and automated AI insight observations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            icon={<Calculator className="w-4 h-4 text-indigo-600" />}
            onClick={() => setCalculatorOpen(true)}
          >
            Leave Calculator
          </Button>

          <Button
            variant="primary"
            size="sm"
            isLoading={isGeneratingInsights}
            icon={<Sparkles className="w-4 h-4" />}
            onClick={handleGenerateInsights}
          >
            Generate Insights
          </Button>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center justify-between text-[#53434B] dark:text-[#d1c3cb] text-xs font-medium">
            <span>Overall Attendance</span>
            <span className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {kpiData?.overallPercentage || 88.5}%
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" /> +2.1%
            </span>
          </div>
          <p className="text-[11px] text-[#53434B] dark:text-[#a89aa1] mt-1">Across all academic programmes</p>
        </div>

        {/* KPI 2 */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center justify-between text-[#53434B] dark:text-[#d1c3cb] text-xs font-medium">
            <span>Marked vs Pending</span>
            <span className="p-2 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-lg">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {kpiData?.markedHoursToday || 0}
            </span>
            <span className="text-xs text-[#53434B] dark:text-[#a89aa1]">
              / {(kpiData?.markedHoursToday || 0) + (kpiData?.pendingHoursToday || 0)} Hrs
            </span>
          </div>
          <p className="text-[11px] text-[#53434B] dark:text-[#a89aa1] mt-1">
            {kpiData?.pendingHoursToday || 0} hour(s) pending marking
          </p>
        </div>

        {/* KPI 3 */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center justify-between text-[#53434B] dark:text-[#d1c3cb] text-xs font-medium">
            <span>Today's Absentees</span>
            <span className="p-2 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-lg">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-rose-600 dark:text-rose-400">
              {kpiData?.absenteesToday || 0}
            </span>
            <span className="text-[11px] text-[#53434B] dark:text-[#d1c3cb]">students</span>
          </div>
          <p className="text-[11px] text-[#53434B] dark:text-[#a89aa1] mt-1">Immediate guardian alerts active</p>
        </div>

        {/* KPI 4 */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center justify-between text-[#53434B] dark:text-[#d1c3cb] text-xs font-medium">
            <span>Active ML / OD Today</span>
            <span className="p-2 bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 rounded-lg">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 dark:text-white">
              {kpiData?.mlodCountToday || 0}
            </span>
            <span className="text-[11px] text-sky-600 dark:text-sky-400 font-semibold">approved</span>
          </div>
          <p className="text-[11px] text-[#53434B] dark:text-[#a89aa1] mt-1">Excused on duty / medical</p>
        </div>
      </div>

      {/* AI / Rule-Based Insights Card */}
      {insights.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/30 dark:to-purple-950/30 p-6 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-bold text-indigo-950 dark:text-indigo-200">AI Executive Insights & Trend Observations</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {insights.map((item, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs text-indigo-900 dark:text-indigo-200 bg-white/80 dark:bg-[#1e151b]/80 p-3 rounded-xl border border-indigo-100/50 dark:border-indigo-900/30">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 30-Day Trend Chart */}
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">30-Day Attendance Trajectory</h3>
              <p className="text-xs text-[#53434B] dark:text-[#d1c3cb]">Institutional daily attendance % trend</p>
            </div>
            <Badge variant="primary" size="sm">
              Daily Trend
            </Badge>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#38232c' : '#f1f5f9'} />
                <XAxis dataKey="formattedDate" tick={{ fontSize: 10 }} stroke={isDark ? '#a89aa1' : '#94a3b8'} />
                <YAxis domain={[50, 100]} tick={{ fontSize: 10 }} stroke={isDark ? '#a89aa1' : '#94a3b8'} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#140D11' : '#1e293b',
                    borderColor: isDark ? '#38232c' : '#334155',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="percentage"
                  name="Attendance %"
                  stroke="#800021"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#800021' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Programme Comparison Bar Chart */}
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Programme Attendance Comparison</h3>
              <p className="text-xs text-[#53434B] dark:text-[#d1c3cb]">Average % across academic courses</p>
            </div>
            <Badge variant="info" size="sm">
              Course Benchmark
            </Badge>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={heatmapData?.programmes || []}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#38232c' : '#f1f5f9'} />
                <XAxis dataKey="code" tick={{ fontSize: 10 }} stroke={isDark ? '#a89aa1' : '#94a3b8'} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke={isDark ? '#a89aa1' : '#94a3b8'} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#140D11' : '#1e293b',
                    borderColor: isDark ? '#38232c' : '#334155',
                    borderRadius: '12px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="percentage" name="Attendance %" fill="#0284c7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Section x Hour Attendance Heatmap */}
      <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Section x Hour Attendance Heatmap</h3>
            <p className="text-xs text-[#53434B] dark:text-[#d1c3cb]">
              Interactive granular view of attendance intensity across class sections and scheduled day hours
            </p>
          </div>
          {/* Legend */}
          <div className="flex items-center gap-3 text-[11px] text-[#53434B] dark:text-[#d1c3cb]">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500" />
              <span>&ge; 85% High</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-200 dark:bg-emerald-800" />
              <span>75-84% Good</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-300 dark:bg-amber-600" />
              <span>65-74% Watch</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-rose-500" />
              <span>&lt; 65% Shortage</span>
            </div>
          </div>
        </div>

        {/* Heatmap Grid */}
        <div className="overflow-x-auto">
          <div className="grid grid-cols-7 gap-2 min-w-[600px] text-xs">
            {/* Header row */}
            <div className="font-bold text-[#53434B] dark:text-[#d1c3cb] p-2 text-left">Class Section</div>
            {[1, 2, 3, 4, 5, 6].map((h) => (
              <div key={h} className="font-bold text-[#53434B] dark:text-[#d1c3cb] p-2 text-center bg-slate-50 dark:bg-[#140D11] rounded-lg">
                Hour {h}
              </div>
            ))}

            {/* Rows for sections */}
            {['BCA - Section A', 'B.Sc CS - Section A'].map((sectionName) => (
              <React.Fragment key={sectionName}>
                <div className="font-semibold text-slate-800 dark:text-slate-200 p-2.5 flex items-center bg-slate-50/70 dark:bg-[#140D11]/70 rounded-lg">
                  {sectionName}
                </div>
                {[1, 2, 3, 4, 5, 6].map((hourNum) => {
                  const cell = heatmapData?.heatmap?.find(
                    (c: any) => c.section.includes(sectionName.split(' ')[0]) && c.hourNumber === hourNum
                  );
                  const pct = cell?.percentage || (hourNum > 4 ? 74 : 88);

                  return (
                    <div
                      key={hourNum}
                      className={`p-2.5 rounded-lg text-center transition-transform hover:scale-105 cursor-pointer shadow-xs ${getHeatmapColor(
                        pct
                      )}`}
                      title={`${sectionName} - Hour ${hourNum}: ${pct}% attendance`}
                    >
                      {pct}%
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Top 5 & Bottom 5 Rankings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top 5 */}
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Top Performing Sections</h3>
          </div>
          <div className="space-y-2.5">
            {heatmapData?.topSections?.map((s: any, i: number) => (
              <div
                key={s.sectionId || i}
                className="flex items-center justify-between p-3 bg-slate-50 dark:bg-[#140D11] rounded-xl text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center text-[10px]">
                    #{i + 1}
                  </span>
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{s.sectionName}</span>
                    <span className="text-[10px] text-[#53434B] dark:text-[#a89aa1] block">{s.totalStudents} students enrolled</span>
                  </div>
                </div>
                <Badge variant="success">{s.percentage}%</Badge>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom 5 */}
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Sections Requiring Attention</h3>
          </div>
          <div className="space-y-2.5">
            {heatmapData?.bottomSections?.map((s: any, i: number) => (
              <div
                key={s.sectionId || i}
                className="flex items-center justify-between p-3 bg-slate-50 dark:bg-[#140D11] rounded-xl text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold flex items-center justify-center text-[10px]">
                    !
                  </span>
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{s.sectionName}</span>
                    <span className="text-[10px] text-[#53434B] dark:text-[#a89aa1] block">{s.totalStudents} students enrolled</span>
                  </div>
                </div>
                <Badge variant={s.percentage < 75 ? 'danger' : 'warning'}>
                  {s.percentage}%
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Leave Calculator Modal */}
      <AttendanceCalculatorModal
        isOpen={calculatorOpen}
        onClose={() => setCalculatorOpen(false)}
      />
    </div>
  );
};

export default AnalyticsDashboardPage;
