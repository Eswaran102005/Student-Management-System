import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Circle,
  ArrowRight,
  Database,
  Calendar,
  Clock,
  UserPlus,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import api from '../../services/api';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';

interface Step {
  id: string;
  title: string;
  desc: string;
  path: string;
  icon: React.ReactNode;
  isComplete: boolean;
  countLabel?: string;
}

export const AdminOnboardingChecklistPage: React.FC = () => {
  const navigate = useNavigate();

  // Fetch counts from masters and system
  const { data: stats } = useQuery({
    queryKey: ['onboarding-checklist-stats'],
    queryFn: async () => {
      try {
        const [progRes, calRes, stuRes, rolesRes, featRes] = await Promise.all([
          api.get('/masters/programmes'),
          api.get('/calendar/levels'),
          api.get('/students?limit=1').catch(() => null),
          api.get('/rbac/roles').catch(() => null),
          api.get('/settings/features').catch(() => null),
        ]);
        return {
          programmes: progRes.data.data?.length || 0,
          calendars: calRes.data.data?.length || 0,
          studentsTotal: stuRes?.data?.data?.pagination?.total ?? stuRes?.data?.data?.total ?? 0,
          rolesTotal: rolesRes?.data?.data?.length || 0,
          featuresTotal: featRes?.data?.data?.length || 0,
        };
      } catch {
        return { programmes: 0, calendars: 0, studentsTotal: 0, rolesTotal: 0, featuresTotal: 0 };
      }
    },
  });

  const steps: Step[] = [
    {
      id: 'step-1',
      title: '1. Academic Year & Programmes',
      desc: 'Set up Academic Years, Courses / Programmes, Batches and Sections.',
      path: '/masters',
      icon: <Database className="w-5 h-5 text-indigo-600" />,
      isComplete: (stats?.programmes || 0) > 0,
      countLabel: stats ? `${stats.programmes} Programmes configured` : undefined,
    },
    {
      id: 'step-2',
      title: '2. Calendar Level & Holiday Mapping',
      desc: 'Define working days per week, session hours, and map institutional holidays.',
      path: '/calendar',
      icon: <Calendar className="w-5 h-5 text-teal-600" />,
      isComplete: (stats?.calendars || 0) > 0,
      countLabel: stats ? `${stats.calendars} Calendar Levels configured` : undefined,
    },
    {
      id: 'step-3',
      title: '3. Map Hours & Split Working Days',
      desc: 'Configure timetable hours and activity splits for day orders.',
      path: '/calendar',
      icon: <Clock className="w-5 h-5 text-amber-600" />,
      isComplete: (stats?.calendars || 0) > 0,
    },
    {
      id: 'step-4',
      title: '4. Day Order Allocation',
      desc: 'Generate Day Orders (Day 1..6) automatically for working semester days.',
      path: '/calendar',
      icon: <Sparkles className="w-5 h-5 text-purple-600" />,
      isComplete: (stats?.calendars || 0) > 0,
    },
    {
      id: 'step-5',
      title: '5. Student Registration & Bulk CSV Import',
      desc: 'Register students with auto-generated sequential Register Numbers (PRG-BATCH-SEC-0001).',
      path: '/students/registration',
      icon: <UserPlus className="w-5 h-5 text-emerald-600" />,
      isComplete: (stats?.studentsTotal || 0) > 0,
      countLabel: stats ? `${stats.studentsTotal} Students enrolled` : undefined,
    },
    {
      id: 'step-6',
      title: '6. RBAC & Faculty Permissions',
      desc: 'Assign roles to staff, set up menu permissions and custom rights.',
      path: '/admin/user-rights',
      icon: <ShieldCheck className="w-5 h-5 text-blue-600" />,
      isComplete: (stats?.rolesTotal || 0) > 0,
      countLabel: stats ? `${stats.rolesTotal} Institutional roles configured` : undefined,
    },
    {
      id: 'step-7',
      title: '7. Advanced Features & Notification Settings',
      desc: 'Enable or disable differentiator features (QR, Biometric, Smart Analytics, Lock Hours).',
      path: '/admin/features',
      icon: <Settings className="w-5 h-5 text-slate-600" />,
      isComplete: (stats?.featuresTotal || 0) > 0,
      countLabel: stats ? `${stats.featuresTotal} Feature switches registered` : undefined,
    },
  ];

  const completedSteps = steps.filter((s) => s.isComplete).length;
  const progressPercent = Math.round((completedSteps / steps.length) * 100);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Card */}
      <div className="glass-card p-6 sm:p-8 bg-gradient-to-r from-primary-900 via-primary-800 to-indigo-900 text-white rounded-3xl relative overflow-hidden shadow-layered">
        <div className="relative z-10">
          <Badge variant="warning" size="sm" className="mb-3">
            Institutional Setup Guide
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Administrator Onboarding Checklist
          </h1>
          <p className="text-indigo-200 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
            Follow this step-by-step master checklist to initialize your campus database. Complete all
            phases to enable seamless daily hour attendance marking.
          </p>

          {/* Progress Bar */}
          <div className="mt-6 max-w-md bg-white/10 rounded-full p-1 backdrop-blur-sm border border-white/15">
            <div className="flex items-center justify-between px-3 py-1 text-xs font-semibold">
              <span>Setup Progress</span>
              <span className="tnum font-bold">{progressPercent}%</span>
            </div>
            <div className="w-full bg-black/20 h-2.5 rounded-full overflow-hidden mt-1">
              <div
                className="bg-gradient-to-r from-teal-400 to-emerald-400 h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Checklist Steps */}
      <div className="space-y-3">
        {steps.map((step) => (
          <div
            key={step.id}
            onClick={() => navigate(step.path)}
            className="glass-card p-4 sm:p-5 flex items-center justify-between cursor-pointer hover:border-primary-400 transition-all duration-200 group"
          >
            <div className="flex items-center gap-4">
              <div className="shrink-0">
                {step.isComplete ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                ) : (
                  <Circle className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                )}
              </div>
              <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 shrink-0">
                {step.icon}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-primary-700 dark:group-hover:text-indigo-400 transition-colors">
                    {step.title}
                  </h3>
                  {step.countLabel && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {step.countLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{step.desc}</p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="hidden sm:flex items-center gap-1.5 text-xs group-hover:bg-primary-50 dark:group-hover:bg-primary-950/30 group-hover:border-primary-300"
            >
              <span>Configure</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-primary-600 group-hover:translate-x-0.5 transition-all" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminOnboardingChecklistPage;

