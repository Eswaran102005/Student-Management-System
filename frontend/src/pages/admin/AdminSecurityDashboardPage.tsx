import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Users,
  UserCheck,
  Mail,
  Send,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  Filter,
  Trash2,
  Lock,
  Unlock,
  KeyRound,
  FileText,
  UserPlus,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export const AdminSecurityDashboardPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const validTabs = ['metrics', 'students', 'invitations', 'audit'] as const;
  const [activeTab, setActiveTab] = useState<'metrics' | 'students' | 'invitations' | 'audit'>(
    validTabs.includes(initialTab as any) ? (initialTab as any) : 'metrics'
  );

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && validTabs.includes(tabParam as any)) {
      setActiveTab(tabParam as any);
    }
  }, [searchParams]);

  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Invitation Form Modal state
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Faculty');
  const [inviteDept, setInviteDept] = useState('');
  const [inviteDesignation, setInviteDesignation] = useState('');

  // Audit search filter
  const [auditSearch, setAuditSearch] = useState('');

  // Fetch database-driven departments for invite dropdown
  const { data: departmentsList = [] } = useQuery({
    queryKey: ['security-departments'],
    queryFn: async () => {
      const res = await api.get('/masters/departments');
      return (res.data?.data || []) as string[];
    },
    enabled: isInviteOpen,
  });

  // 1. Fetch Security Metrics
  const { data: metricsData, isLoading: isMetricsLoading, refetch: refetchMetrics } = useQuery({
    queryKey: ['admin-security-metrics'],
    queryFn: async () => {
      const res = await api.get('/admin/security/metrics');
      return res.data.data;
    },
    refetchInterval: 30000,
  });

  // 2. Fetch Pending Student Registrations
  const { data: pendingStudentsData, refetch: refetchStudents } = useQuery({
    queryKey: ['admin-pending-students'],
    queryFn: async () => {
      const res = await api.get('/admin/students/registrations/pending');
      return res.data.data?.items || [];
    },
    enabled: activeTab === 'students' || activeTab === 'metrics',
  });

  // 3. Fetch Staff Invitations
  const { data: invitationsData, refetch: refetchInvitations } = useQuery({
    queryKey: ['admin-staff-invitations'],
    queryFn: async () => {
      const res = await api.get('/admin/invitations');
      return res.data.data?.invitations || [];
    },
    enabled: activeTab === 'invitations' || activeTab === 'metrics',
  });

  // 4. Fetch Audit Logs
  const { data: auditData, refetch: refetchAudit } = useQuery({
    queryKey: ['admin-security-audit-logs', auditSearch],
    queryFn: async () => {
      const res = await api.get(`/admin/security/audit-logs?search=${encodeURIComponent(auditSearch)}`);
      return res.data.data?.logs || [];
    },
    enabled: activeTab === 'audit',
  });

  // Student Review Mutation
  const reviewStudentMutation = useMutation({
    mutationFn: async ({ id, action, remarks }: { id: string; action: 'APPROVE' | 'REJECT'; remarks?: string }) => {
      await api.post(`/admin/students/registrations/${id}/review`, { action, remarks });
    },
    onSuccess: (_, variables) => {
      setMessage({
        text: `Student registration ${variables.action === 'APPROVE' ? 'approved and activated' : 'rejected'}`,
        type: 'success',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-students'] });
      queryClient.invalidateQueries({ queryKey: ['admin-security-metrics'] });
    },
    onError: (err: any) => {
      setMessage({ text: err.response?.data?.message || 'Review action failed', type: 'error' });
    },
  });

  // Create Staff Invitation Mutation
  const inviteStaffMutation = useMutation({
    mutationFn: async () => {
      await api.post('/admin/invitations', {
        email: inviteEmail.trim().toLowerCase(),
        roleName: inviteRole,
        department: inviteDept.trim() || undefined,
        designation: inviteDesignation.trim() || undefined,
      });
    },
    onSuccess: () => {
      setMessage({ text: `Official invitation dispatched to ${inviteEmail}`, type: 'success' });
      setIsInviteOpen(false);
      setInviteEmail('');
      setInviteDept('');
      setInviteDesignation('');
      queryClient.invalidateQueries({ queryKey: ['admin-staff-invitations'] });
      queryClient.invalidateQueries({ queryKey: ['admin-security-metrics'] });
    },
    onError: (err: any) => {
      setMessage({ text: err.response?.data?.message || 'Failed to dispatch invitation', type: 'error' });
    },
  });

  // Revoke Invitation Mutation
  const revokeInvitationMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/admin/invitations/${id}/revoke`);
    },
    onSuccess: () => {
      setMessage({ text: 'Invitation revoked', type: 'success' });
      queryClient.invalidateQueries({ queryKey: ['admin-staff-invitations'] });
      queryClient.invalidateQueries({ queryKey: ['admin-security-metrics'] });
    },
  });

  const m = metricsData?.metrics;

  return (
    <div className="space-y-6 text-left">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EADDE0] dark:border-[#38232c]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#292126] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#800021] dark:text-[#f0abb9]" /> Security & Enrolment Center
          </h1>
          <p className="text-xs text-[#81747A] dark:text-[#a89aa1] mt-1">
            Enterprise identity governance, registration approval queues, staff invitations, and security audit logs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              refetchMetrics();
              refetchStudents();
              refetchInvitations();
            }}
            className="p-2 border border-[#EADDE0] dark:border-[#38232c] rounded-xl hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] text-[#81747A] cursor-pointer"
            title="Refresh dashboard"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setIsInviteOpen(true)}
            className="px-4 py-2 bg-[#800021] text-white font-bold text-xs rounded-xl hover:bg-[#6d0722] transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" /> Invite Staff Member
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#EADDE0] dark:border-[#38232c] pb-2 text-xs overflow-x-auto">
        {[
          { key: 'metrics', label: 'Security Overview' },
          { key: 'students', label: `Pending Students (${m?.pendingStudents || 0})` },
          { key: 'invitations', label: `Staff Invitations (${m?.pendingStaffInvitations || 0})` },
          { key: 'audit', label: 'Audit Trail & Events' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-3.5 py-1.5 rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-[#800021] text-white shadow-sm'
                : 'text-[#81747A] hover:text-[#292126] dark:hover:text-white hover:bg-[#FFF8F6] dark:hover:bg-[#20141b]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Security Overview */}
      {activeTab === 'metrics' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c]">
              <span className="text-[11px] font-bold text-[#81747A] uppercase">Total Users</span>
              <div className="text-2xl font-extrabold text-[#292126] dark:text-white mt-1">{m?.totalUsers || 0}</div>
              <div className="text-[11px] text-emerald-600 font-bold mt-1">
                {m?.mfaCompliancePercent || '100%'} MFA Enrolled
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c]">
              <span className="text-[11px] font-bold text-[#81747A] uppercase">Pending Students</span>
              <div className="text-2xl font-extrabold text-[#800021] dark:text-[#f0abb9] mt-1">
                {m?.pendingStudents || 0}
              </div>
              <div className="text-[11px] text-[#81747A] mt-1">Awaiting approval</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c]">
              <span className="text-[11px] font-bold text-[#81747A] uppercase">Active Sessions</span>
              <div className="text-2xl font-extrabold text-[#292126] dark:text-white mt-1">
                {m?.activeSessions || 0}
              </div>
              <div className="text-[11px] text-blue-600 font-bold mt-1">Live connected devices</div>
            </div>

            <div className="p-4 rounded-2xl bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c]">
              <span className="text-[11px] font-bold text-[#81747A] uppercase">Notification Rate</span>
              <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                {m?.notificationDeliveryRate || '100%'}
              </div>
              <div className="text-[11px] text-[#81747A] mt-1">{m?.deliveryFailures24h || 0} failed in 24h</div>
            </div>
          </div>

          {/* Recent Failed Logins & Audit Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Failed Logins */}
            <div className="bg-white dark:bg-[#1e151b] p-5 rounded-3xl border border-[#EADDE0] dark:border-[#38232c]">
              <h3 className="font-extrabold text-sm text-[#292126] dark:text-white flex items-center gap-2 mb-3">
                <ShieldAlert className="w-4 h-4 text-rose-600" /> Recent Failed Logins (24h)
              </h3>
              <div className="divide-y divide-[#EADDE0] dark:divide-[#38232c] text-xs">
                {metricsData?.recentFailedLogins?.length === 0 ? (
                  <p className="text-xs text-[#81747A] py-4 text-center">No failed login attempts detected.</p>
                ) : (
                  metricsData?.recentFailedLogins?.map((l: any) => (
                    <div key={l.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-[#292126] dark:text-white block">{l.user?.email || 'Unknown User'}</span>
                        <span className="text-[10px] text-[#81747A]">{l.ipAddress} &bull; {l.userAgent?.slice(0, 40)}</span>
                      </div>
                      <span className="text-[10px] font-mono text-rose-600 font-bold">
                        {new Date(l.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Recent Audit Events */}
            <div className="bg-white dark:bg-[#1e151b] p-5 rounded-3xl border border-[#EADDE0] dark:border-[#38232c]">
              <h3 className="font-extrabold text-sm text-[#292126] dark:text-white flex items-center gap-2 mb-3">
                <FileText className="w-4 h-4 text-[#800021] dark:text-[#f0abb9]" /> Critical Audit Log Events
              </h3>
              <div className="divide-y divide-[#EADDE0] dark:divide-[#38232c] text-xs">
                {metricsData?.recentAuditLogs?.length === 0 ? (
                  <p className="text-xs text-[#81747A] py-4 text-center">No recent security events.</p>
                ) : (
                  metricsData?.recentAuditLogs?.map((a: any) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-[#292126] dark:text-white block">{a.action}</span>
                        <span className="text-[10px] text-[#81747A]">{a.user?.email || a.actorRole || 'System'} &bull; {a.reason || a.module}</span>
                      </div>
                      <span className="text-[10px] text-[#81747A]">
                        {new Date(a.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Pending Student Registrations */}
      {activeTab === 'students' && (
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-3xl border border-[#EADDE0] dark:border-[#38232c]">
          <h3 className="font-extrabold text-sm text-[#292126] dark:text-white mb-4">
            Pending Student Admission Applications
          </h3>

          {pendingStudentsData?.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#81747A]">
              No pending student registration applications awaiting review.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-3">Applicant Name</th>
                    <th className="p-3">App ID / Reg No</th>
                    <th className="p-3">Email & Contact</th>
                    <th className="p-3">Submitted At</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EADDE0] dark:divide-[#38232c]">
                  {pendingStudentsData?.map((s: any) => (
                    <tr key={s.id} className="hover:bg-[#FFF8F6] dark:hover:bg-[#20141b]/50">
                      <td className="p-3 font-bold text-[#292126] dark:text-white">{s.fullName}</td>
                      <td className="p-3">
                        <div className="font-mono font-bold text-[#800021] dark:text-[#f0abb9]">{s.applicationId}</div>
                        {s.registerNo && (
                          <div className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            Reg: {s.registerNo}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <div>{s.email}</div>
                        <div className="text-[10px] text-[#81747A]">{s.contactNo}</div>
                      </td>
                      <td className="p-3 text-[#81747A]">{new Date(s.createdAt).toLocaleDateString()}</td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          onClick={() => reviewStudentMutation.mutate({ id: s.id, action: 'APPROVE' })}
                          disabled={reviewStudentMutation.isPending}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg cursor-pointer"
                        >
                          {s.registerNo ? `Approve (${s.registerNo})` : 'Approve & Allocate Reg No'}
                        </button>
                        <button
                          onClick={() => reviewStudentMutation.mutate({ id: s.id, action: 'REJECT' })}
                          disabled={reviewStudentMutation.isPending}
                          className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Staff Invitations */}
      {activeTab === 'invitations' && (
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-3xl border border-[#EADDE0] dark:border-[#38232c]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-extrabold text-sm text-[#292126] dark:text-white">Authorized Staff Invitations</h3>
            <button
              onClick={() => setIsInviteOpen(true)}
              className="px-3 py-1.5 bg-[#800021] text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              + Create Invitation
            </button>
          </div>

          {invitationsData?.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#81747A]">No invitations recorded.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] uppercase text-[10px] font-bold">
                  <tr>
                    <th className="p-3">Recipient Email</th>
                    <th className="p-3">Assigned Role</th>
                    <th className="p-3">Department</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Expires At</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EADDE0] dark:divide-[#38232c]">
                  {invitationsData?.map((inv: any) => (
                    <tr key={inv.id} className="hover:bg-[#FFF8F6] dark:hover:bg-[#20141b]/50">
                      <td className="p-3 font-bold text-[#292126] dark:text-white">{inv.email}</td>
                      <td className="p-3 font-bold text-[#800021] dark:text-[#f0abb9]">{inv.roleName}</td>
                      <td className="p-3">{inv.department || '-'}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            inv.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : inv.status === 'ACCEPTED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="p-3 text-[#81747A]">{new Date(inv.expiresAt).toLocaleDateString()}</td>
                      <td className="p-3 text-right">
                        {inv.status === 'PENDING' && (
                          <button
                            onClick={() => revokeInvitationMutation.mutate(inv.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Revoke invitation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Audit Logs */}
      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-[#1e151b] p-5 rounded-3xl border border-[#EADDE0] dark:border-[#38232c]">
          <div className="flex items-center justify-between mb-4 gap-4">
            <h3 className="font-extrabold text-sm text-[#292126] dark:text-white">Security Event Audit Trail</h3>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-[#81747A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search audit trail..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Actor</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Module</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Reason / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EADDE0] dark:divide-[#38232c]">
                {auditData?.map((a: any) => (
                  <tr key={a.id} className="hover:bg-[#FFF8F6] dark:hover:bg-[#20141b]/50">
                    <td className="p-3 text-[#81747A]">{new Date(a.timestamp).toLocaleString()}</td>
                    <td className="p-3 font-bold">{a.user?.email || a.actorRole || 'System'}</td>
                    <td className="p-3 font-mono font-bold text-[#800021] dark:text-[#f0abb9]">{a.action}</td>
                    <td className="p-3">{a.module}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${a.status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="p-3 text-[#53434B] dark:text-[#d1c2c9] max-w-xs truncate">{a.reason || a.newValue || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#1e151b] p-6 rounded-3xl border border-[#EADDE0] dark:border-[#38232c] shadow-2xl">
            <h3 className="font-extrabold text-base text-[#292126] dark:text-white mb-4">
              Dispatch Authorized Staff Invitation
            </h3>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                inviteStaffMutation.mutate();
              }}
              className="space-y-3.5 text-xs text-left"
            >
              <div>
                <label className="block font-bold mb-1">Official Email *</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="faculty@eduattend.edu"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11]"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Assigned Role *</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                >
                  <option value="Faculty">Faculty</option>
                  <option value="Staff">Staff</option>
                  <option value="HOD">HOD (Head of Department)</option>
                  <option value="Principal">Principal</option>
                  {currentUser?.role === 'Super Admin' && <option value="Admin">Administrator</option>}
                  <option value="Exam Cell">Exam Cell</option>
                  <option value="Accountant">Accountant</option>
                  <option value="Class Advisor">Class Advisor</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Department</label>
                <select
                  value={inviteDept}
                  onChange={(e) => setInviteDept(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                >
                  <option value="">-- Select Department --</option>
                  {departmentsList.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Designation</label>
                <input
                  type="text"
                  value={inviteDesignation}
                  onChange={(e) => setInviteDesignation(e.target.value)}
                  placeholder="e.g. Assistant Professor"
                  className="w-full px-3 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsInviteOpen(false)}
                  className="px-4 py-2 border border-[#EADDE0] dark:border-[#38232c] rounded-xl hover:bg-[#FFF8F6] text-[#81747A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviteStaffMutation.isPending}
                  className="px-4 py-2 bg-[#800021] text-white font-bold rounded-xl hover:bg-[#6d0722] cursor-pointer"
                >
                  {inviteStaffMutation.isPending ? 'Sending...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSecurityDashboardPage;

