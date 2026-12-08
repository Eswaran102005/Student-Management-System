import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calculator, X, Sparkles, CheckCircle2, AlertTriangle } from 'lucide-react';
import api from '../../services/api';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Badge from '../common/Badge';

interface AttendanceCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId?: string;
  studentName?: string;
}

export const AttendanceCalculatorModal: React.FC<AttendanceCalculatorModalProps> = ({
  isOpen,
  onClose,
  studentId,
  studentName,
}) => {
  const [simulatedHours, setSimulatedHours] = useState<number>(0);
  const [targetThreshold, setTargetThreshold] = useState<number>(75);

  const { data, isLoading } = useQuery({
    queryKey: ['attendance-calculator', studentId, targetThreshold, simulatedHours],
    queryFn: async () => {
      if (!studentId) return null;
      const res = await api.get('/analytics/calculator', {
        params: {
          studentId,
          targetThreshold,
          simulatedLeaveHours: simulatedHours,
        },
      });
      return res.data.data;
    },
    enabled: isOpen && Boolean(studentId),
  });

  if (!isOpen) return null;

  const currentPct = data?.currentPercentage || 0;
  const projectedPct = data?.projectedPercentage || currentPct;
  const isEligible = projectedPct >= targetThreshold;

  // SVG Ring values
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (projectedPct / 100) * circumference;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Attendance Leave Calculator" maxWidth="md">
      <div className="space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-[#38232c]">
          <div>
            <h4 className="text-sm font-semibold text-slate-800 dark:text-white">
              {studentName || data?.student?.fullName || 'Student Attendance Advice'}
            </h4>
            <p className="text-xs text-slate-500 dark:text-[#a89aa1]">Calculate eligibility and simulate leaves</p>
          </div>
          <Badge variant={isEligible ? 'success' : 'danger'}>
            {isEligible ? 'Eligible' : 'Shortage Risk'}
          </Badge>
        </div>

        {/* Circular Progress & Metrics */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 p-4 bg-slate-50 dark:bg-[#140D11] border border-transparent dark:border-[#38232c] rounded-xl">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
              {/* Background Ring */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                className="text-slate-200 dark:text-[#38232c] stroke-current"
                strokeWidth="10"
                fill="transparent"
              />
              {/* Progress Ring */}
              <circle
                cx="64"
                cy="64"
                r={radius}
                className={`transition-all duration-500 stroke-current ${
                  isEligible ? 'text-indigo-600 dark:text-[#f0abb9]' : 'text-rose-500'
                }`}
                strokeWidth="10"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-bold text-slate-900 dark:text-white">{projectedPct}%</span>
              <span className="text-[10px] text-slate-500 dark:text-[#a89aa1] uppercase tracking-wider font-semibold">
                Projected
              </span>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-600 dark:text-[#d1c3cb] sm:w-48">
            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-[#38232c]">
              <span>Current Attendance:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{currentPct}%</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-[#38232c]">
              <span>Required Threshold:</span>
              <span className="font-semibold text-indigo-700 dark:text-[#f0abb9]">{targetThreshold}%</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-[#38232c]">
              <span>Hours Attended:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{data?.effectivePresentHours || 0} hrs</span>
            </div>
            <div className="flex justify-between py-1">
              <span>Total Scheduled:</span>
              <span className="font-semibold text-slate-900 dark:text-white">{data?.totalWorkingHours || 0} hrs</span>
            </div>
          </div>
        </div>

        {/* Dynamic Advice Alert */}
        <div
          className={`p-3.5 rounded-lg text-xs leading-relaxed flex items-start gap-3 border ${
            isEligible
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800/50'
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800/50'
          }`}
        >
          {isEligible ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <div>
            <span className="font-semibold">
              {isEligible ? 'Safe Leave Margin' : 'Attendance Deficit'}
            </span>
            <p className="mt-0.5 text-xs">
              {data?.adviceText ||
                (isEligible
                  ? `You can take up to ${data?.hoursCanBeMissed || 0} more hour(s) of leave without dropping below ${targetThreshold}%.`
                  : `You must attend the next ${data?.hoursNeeded || 0} hour(s) continuously to attain ${targetThreshold}%.`)}
            </p>
          </div>
        </div>

        {/* Interactive Sliders */}
        <div className="space-y-4 pt-1">
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-[#d1c3cb] mb-1">
              <span>Simulate Absence:</span>
              <span className="text-indigo-600 dark:text-[#f0abb9] font-bold">{simulatedHours} Hour(s)</span>
            </div>
            <input
              type="range"
              min="0"
              max="24"
              step="1"
              value={simulatedHours}
              onChange={(e) => setSimulatedHours(parseInt(e.target.value, 10))}
              className="w-full accent-indigo-600 h-2 bg-slate-200 dark:bg-[#38232c] rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
              <span>0 hrs (No leave)</span>
              <span>12 hrs (2 days)</span>
              <span>24 hrs (4 days)</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-[#d1c3cb] mb-1">
              <span>Target Eligibility Threshold:</span>
              <span className="text-indigo-600 dark:text-[#f0abb9] font-bold">{targetThreshold}%</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[75, 80, 85].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTargetThreshold(t)}
                  className={`py-1.5 text-xs rounded-lg font-medium border transition-colors ${
                    targetThreshold === t
                      ? 'bg-[#800021] text-white border-[#800021] shadow-sm'
                      : 'bg-white dark:bg-[#140D11] text-slate-700 dark:text-[#d1c3cb] border-slate-300 dark:border-[#38232c] hover:bg-slate-50 dark:hover:bg-[#291b24]'
                  }`}
                >
                  {t}% Regular
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-[#38232c]">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default AttendanceCalculatorModal;
