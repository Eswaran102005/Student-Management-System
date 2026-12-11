import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Search,
  Filter,
  Send,
  TrendingUp,
  User,
  Calculator,
  CheckCircle2,
  Clock,
  Phone,
  Mail,
  ChevronRight,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import AttendanceCalculatorModal from '../../components/analytics/AttendanceCalculatorModal';

export const AtRiskStudentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [threshold, setThreshold] = useState<number>(75);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');

  // Calculator modal state
  const [selectedStudentForCalc, setSelectedStudentForCalc] = useState<{ id: string; name: string } | null>(null);

  // Notification action feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Fetch At-Risk Students
  const { data, isLoading } = useQuery({
    queryKey: ['at-risk-students', threshold],
    queryFn: async () => {
      const res = await api.get('/analytics/at-risk', {
        params: { threshold },
      });
      return res.data.data;
    },
  });

  const students = data?.students || [];

  const filteredStudents = students.filter((s: any) => {
    const matchesSearch =
      s.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.registerNo.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRisk = riskFilter === 'ALL' || s.riskLevel === riskFilter;
    return matchesSearch && matchesRisk;
  });

  const handleNotifyParent = (student: any) => {
    setToastMessage(`Opening Messaging Hub to dispatch an official attendance warning for ${student.fullName}.`);
    setTimeout(() => {
      setToastMessage(null);
      navigate('/messages');
    }, 900);
  };

  const getRiskBadgeVariant = (level: string) => {
    switch (level) {
      case 'HIGH':
        return 'danger';
      case 'MEDIUM':
        return 'warning';
      case 'LOW':
        return 'info';
      default:
        return 'neutral';
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-xl">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">At-Risk Student Early Warning</h1>
            <p className="text-xs text-[#53434B] dark:text-[#d1c3cb] mt-0.5">
              Automated early detection for students below regular attendance thresholds or exhibiting severe absence trends
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-[#140D11] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#38232c]">
            <span className="text-xs font-semibold text-[#53434B] dark:text-[#d1c3cb]">Threshold:</span>
            <select
              value={threshold}
              onChange={(e) => setThreshold(parseInt(e.target.value, 10))}
              className="bg-transparent text-xs font-bold text-indigo-600 dark:text-indigo-400 focus:outline-none cursor-pointer"
            >
              <option value={75} className="bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white">75% Regular</option>
              <option value={80} className="bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white">80% Standard</option>
              <option value={85} className="bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white">85% Strict</option>
            </select>
          </div>
        </div>
      </div>

      {/* Toast Alert */}
      {toastMessage && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm flex items-center gap-3 shadow-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#1e151b] p-4 rounded-xl border border-slate-200 dark:border-[#38232c] shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#53434B] dark:text-[#d1c3cb] absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by student or Reg No..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-slate-900 dark:text-white rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {/* Risk Level Pills */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRiskFilter(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                riskFilter === r
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 dark:bg-[#140D11] text-[#53434B] dark:text-[#d1c3cb] border-slate-200 dark:border-[#38232c] hover:bg-slate-100 dark:hover:bg-[#271a21]'
              }`}
            >
              {r === 'ALL' ? 'All Risks' : `${r} Risk`}
            </button>
          ))}
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white dark:bg-[#1e151b] rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#140D11] text-[#53434B] dark:text-[#d1c3cb] font-semibold border-b border-slate-200 dark:border-[#38232c]">
              <tr>
                <th className="py-3 px-4">Student Details</th>
                <th className="py-3 px-4">Programme & Section</th>
                <th className="py-3 px-4">Attendance %</th>
                <th className="py-3 px-4">Risk Severity</th>
                <th className="py-3 px-4">Consecutive Absence</th>
                <th className="py-3 px-4 text-right">Intervention Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#2d1e26] text-slate-700 dark:text-slate-200">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#53434B] dark:text-[#a89aa1]">
                    No students currently at risk under the {threshold}% threshold.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s: any) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-[#271a21]/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{s.fullName}</div>
                      <div className="text-[11px] text-[#53434B] dark:text-[#a89aa1] font-mono">{s.registerNo}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 dark:text-slate-200">{s.programme}</div>
                      <div className="text-[10px] text-[#53434B] dark:text-[#a89aa1]">{s.section}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">{s.attendancePercentage}%</span>
                        <div className="w-20 bg-slate-100 dark:bg-[#2d1e26] rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              s.attendancePercentage >= 75
                                ? 'bg-emerald-500'
                                : s.attendancePercentage >= 65
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, s.attendancePercentage)}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-[10px] text-[#53434B] dark:text-[#a89aa1]">
                        {s.presentHours} / {s.totalHours} hrs attended
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={getRiskBadgeVariant(s.riskLevel)} size="sm">
                        {s.riskLevel} RISK
                      </Badge>
                      <div className="text-[10px] text-[#53434B] dark:text-[#a89aa1] mt-0.5 line-clamp-1" title={s.reason}>
                        {s.reason}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          s.consecutiveAbsentDays >= 3 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-[#53434B] dark:text-[#d1c3cb]'
                        }`}
                      >
                        {s.consecutiveAbsentDays} Days
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Calculate Advice */}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedStudentForCalc({ id: s.id, name: s.fullName })
                          }
                          className="p-1.5 text-[#53434B] dark:text-[#d1c3cb] hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-[#271a21] rounded-lg transition-colors cursor-pointer"
                          title="Attendance Leave Calculator"
                        >
                          <Calculator className="w-4 h-4" />
                        </button>

                        {/* Notify Parent */}
                        <button
                          type="button"
                          onClick={() => handleNotifyParent(s)}
                          className="p-1.5 text-[#53434B] dark:text-[#d1c3cb] hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-[#271a21] rounded-lg transition-colors cursor-pointer"
                          title="Send automated guardian notification"
                        >
                          <Send className="w-4 h-4" />
                        </button>

                        {/* Add to Boost Up */}
                        <button
                          type="button"
                          onClick={() => navigate('/approvals/boost-up')}
                          className="p-1.5 text-[#53434B] dark:text-[#d1c3cb] hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-[#271a21] rounded-lg transition-colors cursor-pointer"
                          title="Request Attendance Boost Up"
                        >
                          <TrendingUp className="w-4 h-4" />
                        </button>

                        {/* View 360 Profile */}
                        <button
                          type="button"
                          onClick={() => navigate(`/students/profile-360/${s.id}`)}
                          className="p-1.5 text-[#53434B] dark:text-[#d1c3cb] hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-[#271a21] rounded-lg transition-colors cursor-pointer"
                          title="Open 360 Student Profile"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Leave Calculator Modal */}
      {selectedStudentForCalc && (
        <AttendanceCalculatorModal
          isOpen={Boolean(selectedStudentForCalc)}
          onClose={() => setSelectedStudentForCalc(null)}
          studentId={selectedStudentForCalc.id}
          studentName={selectedStudentForCalc.name}
        />
      )}
    </div>
  );
};

export default AtRiskStudentsPage;
