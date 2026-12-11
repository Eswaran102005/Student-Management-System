import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  User,
  ArrowLeft,
  Mail,
  Phone,
  BookOpen,
  Calendar,
  Award,
  Download,
  Clock,
  AlertCircle,
  FileText,
  TrendingUp,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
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

export const StudentProfile360Page: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isDownloading, setIsDownloading] = useState(false);

  // Fetch Student 360
  const { data, isLoading } = useQuery({
    queryKey: ['student-profile-360', id],
    queryFn: async () => {
      const res = await api.get(`/analytics/student-360/${id}`);
      return res.data.data;
    },
    enabled: Boolean(id),
  });

  const student = data?.student;
  const metrics = data?.metrics;
  const monthlyBreakdown = data?.monthlyBreakdown || [];
  const timeline = data?.timeline || [];
  const notes = data?.notes || [];

  const handleDownloadCertificate = async () => {
    if (!id || !student) return;
    setIsDownloading(true);
    try {
      const res = await api.get(`/analytics/student-360/${id}/certificate`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Attendance_Certificate_${student.registerNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (e) {
      console.error('Error downloading certificate:', e);
    } finally {
      setIsDownloading(false);
    }
  };

  const getTimelineIcon = (type: string) => {
    switch (type) {
      case 'ML':
      case 'OD':
        return <Clock className="w-4 h-4 text-sky-600" />;
      case 'ABSENT':
        return <AlertCircle className="w-4 h-4 text-rose-600" />;
      case 'LONG_ABSENT':
        return <AlertCircle className="w-4 h-4 text-rose-700" />;
      case 'BOOST_UP':
        return <TrendingUp className="w-4 h-4 text-emerald-600" />;
      default:
        return <FileText className="w-4 h-4 text-slate-500" />;
    }
  };

  if (isLoading) {
    return (
      <div className="p-12 text-center text-slate-400">
        Loading Student 360 Profile...
      </div>
    );
  }

  if (!student) {
    return (
      <div className="p-12 text-center text-slate-500">
        Student not found.
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Back button */}
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#a89aa1] hover:text-slate-800 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to List
        </button>
      </div>

      {/* Header Profile Card */}
      <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#800021] to-[#881144] text-white font-bold text-2xl flex items-center justify-center shadow-md">
            {student.fullName.charAt(0)}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">{student.fullName}</h1>
              <Badge variant={student.status === 'ACTIVE' ? 'success' : 'danger'}>
                {student.status}
              </Badge>
            </div>
            <p className="text-xs font-mono text-slate-500 dark:text-[#a89aa1] mt-0.5">{student.registerNo}</p>
            <p className="text-xs text-slate-600 dark:text-[#d1c3cb] mt-1">
              {student.programme} &bull; {student.batch} (Section {student.section})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            isLoading={isDownloading}
            icon={<Download className="w-4 h-4" />}
            onClick={handleDownloadCertificate}
          >
            Download Certificate
          </Button>
        </div>
      </div>

      {/* Metrics & Ring Cards Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Attendance Percentage Ring */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm flex flex-col items-center justify-center text-center">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="40"
                className="text-slate-100 dark:text-[#38232c] stroke-current"
                strokeWidth="8"
                fill="transparent"
              />
              <circle
                cx="50"
                cy="50"
                r="40"
                className={`stroke-current ${
                  (metrics?.attendancePercentage || 0) >= 75
                    ? 'text-emerald-500'
                    : (metrics?.attendancePercentage || 0) >= 65
                    ? 'text-amber-500'
                    : 'text-rose-500'
                }`}
                strokeWidth="8"
                strokeDasharray={2 * Math.PI * 40}
                strokeDashoffset={2 * Math.PI * 40 * (1 - (metrics?.attendancePercentage || 0) / 100)}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-xl font-bold text-slate-900 dark:text-white">{metrics?.attendancePercentage}%</span>
              <span className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Overall</span>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-700 dark:text-[#d1c3cb] mt-2">
            {metrics?.eligibilityStatus === 'REGULAR_ELIGIBLE' ? 'Regular Exam Eligible' : 'Condonation Required'}
          </span>
        </div>

        {/* Attended Hours */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-[#a89aa1]">Present Hours</span>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{metrics?.presentHours || 0}</div>
            <span className="text-[11px] text-slate-400">of {metrics?.totalHours || 0} scheduled</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-[#140D11] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full"
              style={{ width: `${Math.min(100, ((metrics?.presentHours || 0) / (metrics?.totalHours || 1)) * 100)}%` }}
            />
          </div>
        </div>

        {/* ML / OD Hours */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-[#a89aa1]">Approved ML / OD</span>
          <div>
            <div className="text-2xl font-bold text-sky-600 dark:text-sky-400">{metrics?.mlodHours || 0}</div>
            <span className="text-[11px] text-slate-400">hours credited</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-[#140D11] h-1.5 rounded-full overflow-hidden">
            <div className="bg-sky-500 h-full rounded-full" style={{ width: '35%' }} />
          </div>
        </div>

        {/* Absent Hours */}
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm flex flex-col justify-between">
          <span className="text-xs font-medium text-slate-500 dark:text-[#a89aa1]">Absences</span>
          <div>
            <div className="text-2xl font-bold text-rose-600 dark:text-rose-400">{metrics?.absentHours || 0}</div>
            <span className="text-[11px] text-slate-400">unexcused hours</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-[#140D11] h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-rose-500 h-full rounded-full"
              style={{ width: `${Math.min(100, ((metrics?.absentHours || 0) / (metrics?.totalHours || 1)) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Middle Grid: Monthly Breakdown & Contact Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Progress Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Monthly Attendance Progress</h3>
          <p className="text-xs text-slate-500 dark:text-[#a89aa1] mb-4">Historical monthly performance</p>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" opacity={0.2} />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="#94a3b8" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e151b',
                    borderColor: '#38232c',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="percentage" name="Attendance %" fill="#800021" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Contact & Student Info Card */}
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-[#38232c] pb-2">Student & Guardian Details</h3>
          
          <div className="space-y-3 text-xs">
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#d1c3cb]">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Student: <b className="text-slate-900 dark:text-white">{student.contactNo}</b></span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#d1c3cb]">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Parent: <b className="text-slate-900 dark:text-white">{student.parentContactNo || 'N/A'}</b></span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#d1c3cb]">
              <Mail className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Parent Email: <b className="text-slate-900 dark:text-white">{student.parentEmail || 'N/A'}</b></span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#d1c3cb]">
              <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
              <span>App ID: <b className="text-slate-900 dark:text-white">{student.applicationId}</b></span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-[#d1c3cb]">
              <Award className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Institution: <b className="text-slate-900 dark:text-white">{student.institutionName}</b></span>
            </div>
          </div>
        </div>
      </div>

      {/* Unified Timeline & Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timeline */}
        <div className="lg:col-span-2 bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Unified Attendance Timeline</h3>
          <p className="text-xs text-slate-500 dark:text-[#a89aa1] mb-6">Chronological log of absences, leaves, and approvals</p>

          <div className="space-y-4 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200 dark:before:bg-[#38232c]">
            {timeline.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No attendance events recorded.</p>
            ) : (
              timeline.map((event: any, idx: number) => (
                <div key={idx} className="relative flex items-start gap-4 text-xs pl-8">
                  <div className="absolute left-1.5 -translate-x-1/2 p-1.5 bg-white dark:bg-[#1e151b] border-2 border-slate-300 dark:border-[#38232c] rounded-full">
                    {getTimelineIcon(event.type)}
                  </div>
                  <div className="bg-slate-50 dark:bg-[#140D11] p-3 rounded-xl border border-slate-200 dark:border-[#38232c] w-full">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 dark:text-white">{event.title}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(event.date).toLocaleDateString()}
                      </span>
                    </div>
                    {event.description && (
                      <p className="text-slate-600 dark:text-[#c7b9c1] text-[11px] mt-1">{event.description}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Faculty Notes */}
        <div className="bg-white dark:bg-[#1e151b] p-6 rounded-2xl border border-slate-200 dark:border-[#38232c] shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-[#38232c] pb-2">Faculty Notes</h3>
          <div className="space-y-3">
            {notes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-[#a89aa1] py-2">
                No faculty notes recorded for this student yet.
              </p>
            ) : (
              notes.map((n: any, idx: number) => (
                <div
                  key={n.id || idx}
                  className="p-3 bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-xl text-xs text-amber-900 dark:text-amber-200"
                >
                  <span className="font-semibold block mb-0.5">{n.category || n.title || 'Faculty Remark'}</span>
                  {n.note || n.content || n.description}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentProfile360Page;
