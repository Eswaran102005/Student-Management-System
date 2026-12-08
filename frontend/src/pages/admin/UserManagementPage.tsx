import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  UserPlus,
  Shield,
  ShieldCheck,
  Search,
  Filter,
  RefreshCw,
  Mail,
  Phone,
  Building,
  GraduationCap,
  Briefcase,
  Calendar,
  Lock,
  MoreVertical,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RotateCcw,
  KeyRound,
  Edit3,
  UserX,
  UserCheck,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import Modal from '../../components/common/Modal';
import LoadingButton from '../../components/common/LoadingButton';

interface UserRecord {
  id: string;
  email: string;
  fullName: string;
  contactNo?: string;
  department?: string;
  designation?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'INVITATION_PENDING';
  twoFactorEnabled?: boolean;
  role: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

interface PendingInvitation {
  id: string;
  email: string;
  roleName: string;
  department?: string;
  designation?: string;
  academicScope?: string;
  expiresAt: string;
  createdAt: string;
  status: string;
}

export const UserManagementPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  // Navigation & Filter state
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Data state
  const [isLoading, setIsLoading] = useState(false);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [pendingInvitations, setPendingInvitations] = useState<PendingInvitation[]>([]);
  const [stats, setStats] = useState({ total: 0, active: 0, suspended: 0, pending: 0 });

  // Academic Masters & Cascading State (for user & student provisioning)
  const [departmentsList, setDepartmentsList] = useState<string[]>([]);
  const [cascadingProgrammes, setCascadingProgrammes] = useState<any[]>([]);
  const [cascadingBatches, setCascadingBatches] = useState<any[]>([]);
  const [cascadingSections, setCascadingSections] = useState<any[]>([]);
  const [isMastersLoading, setIsMastersLoading] = useState(false);

  // Modals state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteRoleTab, setInviteRoleTab] = useState<'HOD' | 'Faculty' | 'Staff' | 'Student' | 'Admin'>('Faculty');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [statusActionUser, setStatusActionUser] = useState<UserRecord | null>(null);
  const [targetStatus, setTargetStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'>('SUSPENDED');
  const [statusReason, setStatusReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Invitation Form State
  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    email: '',
    contactNo: '',
    department: '',
    designation: '',
    employeeId: '',
    joiningDate: '',
    assignedSubjects: '',
    assignedClasses: '',
    registerNo: '',
    programmeId: '',
    batchId: '',
    sectionId: '',
    academicYear: '2026-2027',
    gender: 'Male',
  });

  // Edit Form State
  const [editForm, setEditForm] = useState({
    fullName: '',
    contactNo: '',
    department: '',
    designation: '',
  });

  // Initial Fetch
  useEffect(() => {
    fetchUsers();
    fetchAcademicMasters();
  }, [activeTab, departmentFilter, statusFilter]);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/admin/users', {
        params: {
          tab: activeTab,
          search: searchQuery.trim() || undefined,
          department: departmentFilter !== 'ALL' ? departmentFilter : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
          limit: 100,
        },
      });

      if (res.data?.success) {
        setUsers(res.data.data.users || []);
        setPendingInvitations(res.data.data.pendingInvitations || []);
        setStats(res.data.data.stats || { total: 0, active: 0, suspended: 0, pending: 0 });
      }
    } catch (err: any) {
      console.error('Failed to fetch users:', err);
      toast.error('Load Error', err.response?.data?.message || 'Failed to fetch institutional users.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAcademicMasters = async () => {
    try {
      const res = await api.get('/masters/cascade');
      if (res.data?.success) {
        const { departments, programmes } = res.data.data;
        if (departments && departments.length > 0) {
          setDepartmentsList(departments);
          setInviteForm((prev) => ({
            ...prev,
            department: prev.department || departments[0],
          }));
        }
        if (programmes) {
          setCascadingProgrammes(programmes);
        }
      }
    } catch (err) {
      console.error('Failed to load masters cascade:', err);
    }
  };

  // Cascading Selection Handlers for Student & Institutional User Provisioning
  const handleDepartmentChange = async (dept: string) => {
    setInviteForm((prev) => ({
      ...prev,
      department: dept,
      programmeId: '',
      batchId: '',
      sectionId: '',
    }));
    setCascadingBatches([]);
    setCascadingSections([]);

    if (!dept) {
      setCascadingProgrammes([]);
      return;
    }

    setIsMastersLoading(true);
    try {
      const res = await api.get('/masters/cascade', { params: { department: dept } });
      if (res.data?.success) {
        setCascadingProgrammes(res.data.data.programmes || []);
      }
    } catch (err) {
      console.error('Failed to load programmes for department:', err);
    } finally {
      setIsMastersLoading(false);
    }
  };

  const handleProgrammeChange = async (progId: string) => {
    setInviteForm((prev) => ({
      ...prev,
      programmeId: progId,
      batchId: '',
      sectionId: '',
    }));
    setCascadingSections([]);

    if (!progId) {
      setCascadingBatches([]);
      return;
    }

    setIsMastersLoading(true);
    try {
      const res = await api.get('/masters/cascade', {
        params: { department: inviteForm.department, programmeId: progId },
      });
      if (res.data?.success) {
        setCascadingBatches(res.data.data.batches || []);
      }
    } catch (err) {
      console.error('Failed to load batches for programme:', err);
    } finally {
      setIsMastersLoading(false);
    }
  };

  const handleBatchChange = async (batchId: string) => {
    setInviteForm((prev) => ({
      ...prev,
      batchId,
      sectionId: '',
    }));

    if (!batchId) {
      setCascadingSections([]);
      return;
    }

    setIsMastersLoading(true);
    try {
      const res = await api.get('/masters/cascade', { params: { batchId } });
      if (res.data?.success) {
        setCascadingSections(res.data.data.sections || []);
      }
    } catch (err) {
      console.error('Failed to load sections for batch:', err);
    } finally {
      setIsMastersLoading(false);
    }
  };

  // Reset invitation form when changing role tab
  const handleRoleTabChange = async (role: 'HOD' | 'Faculty' | 'Staff' | 'Student' | 'Admin') => {
    setInviteRoleTab(role);
    const defaultDept = inviteForm.department || departmentsList[0] || 'School of Computing Sciences';

    setInviteForm((prev) => ({
      ...prev,
      department: defaultDept,
      designation:
        role === 'HOD'
          ? 'Head of Department'
          : role === 'Faculty'
          ? 'Assistant Professor'
          : role === 'Staff'
          ? 'Office Executive'
          : '',
      programmeId: '',
      batchId: '',
      sectionId: '',
    }));
    setCascadingBatches([]);
    setCascadingSections([]);

    if (role === 'Student' && defaultDept) {
      setIsMastersLoading(true);
      try {
        const res = await api.get('/masters/cascade', { params: { department: defaultDept } });
        if (res.data?.success) {
          setCascadingProgrammes(res.data.data.programmes || []);
        }
      } catch (err) {
        console.error('Failed to load initial student programmes:', err);
      } finally {
        setIsMastersLoading(false);
      }
    }
  };

  // Submit User Invitation
  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload: Record<string, any> = {
        roleName: inviteRoleTab,
        fullName: inviteForm.fullName.trim(),
        email: inviteForm.email.toLowerCase().trim(),
        contactNo: inviteForm.contactNo.trim(),
        department: inviteForm.department.trim(),
        designation: inviteForm.designation.trim(),
      };

      if (['HOD', 'Faculty', 'Staff'].includes(inviteRoleTab)) {
        payload.employeeId = inviteForm.employeeId.trim();
        payload.joiningDate = inviteForm.joiningDate || undefined;
      }

      if (inviteRoleTab === 'Faculty') {
        payload.assignedSubjects = inviteForm.assignedSubjects.split(',').map((s) => s.trim()).filter(Boolean);
        payload.assignedClasses = inviteForm.assignedClasses.split(',').map((s) => s.trim()).filter(Boolean);
      }

      if (inviteRoleTab === 'Student') {
        if (!inviteForm.registerNo.trim() || !inviteForm.programmeId || !inviteForm.batchId || !inviteForm.sectionId) {
          toast.error(
            'Incomplete Form',
            'Register Number, Department, Academic Programme, Batch, and Section are mandatory for Student registration.'
          );
          setIsSubmitting(false);
          return;
        }
        payload.registerNo = inviteForm.registerNo.trim();
        payload.programmeId = inviteForm.programmeId;
        payload.batchId = inviteForm.batchId;
        payload.sectionId = inviteForm.sectionId;
        payload.academicYear = inviteForm.academicYear;
        payload.gender = inviteForm.gender;
      }

      const res = await api.post('/admin/users/invite', payload);

      if (res.data?.success) {
        toast.success(
          'Invitation Sent!',
          `Official invitation successfully dispatched to ${inviteForm.email}. User can now activate their account.`
        );
        setIsInviteModalOpen(false);
        // Reset form
        setInviteForm({
          fullName: '',
          email: '',
          contactNo: '',
          department: departmentsList[0] || 'School of Computing Sciences',
          designation: '',
          employeeId: '',
          joiningDate: '',
          assignedSubjects: '',
          assignedClasses: '',
          registerNo: '',
          programmeId: '',
          batchId: '',
          sectionId: '',
          academicYear: '2026-2027',
          gender: 'Male',
        });
        setCascadingBatches([]);
        setCascadingSections([]);
        fetchUsers();
      }
    } catch (err: any) {
      console.error('Invitation error:', err);
      toast.error('Invitation Failed', err.response?.data?.message || 'Could not dispatch user invitation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Status Change Modal
  const openStatusModal = (user: UserRecord, nextStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED') => {
    setStatusActionUser(user);
    setTargetStatus(nextStatus);
    setStatusReason('');
    setIsStatusModalOpen(true);
  };

  // Execute Status Change
  const handleStatusChangeSubmit = async () => {
    if (!statusActionUser) return;
    setIsSubmitting(true);

    try {
      const res = await api.patch(`/admin/users/${statusActionUser.id}/status`, {
        status: targetStatus,
        reason: statusReason.trim() || undefined,
      });

      if (res.data?.success) {
        toast.success(
          'Status Updated',
          `Account for ${statusActionUser.fullName} is now ${targetStatus}.`
        );
        setIsStatusModalOpen(false);
        fetchUsers();
      }
    } catch (err: any) {
      console.error('Status update failed:', err);
      toast.error('Update Failed', err.response?.data?.message || 'Could not update user status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Edit User Modal
  const openEditModal = (u: UserRecord) => {
    setEditingUser(u);
    setEditForm({
      fullName: u.fullName,
      contactNo: u.contactNo || '',
      department: u.department || '',
      designation: u.designation || '',
    });
    setIsEditModalOpen(true);
  };

  // Execute Edit User
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsSubmitting(true);

    try {
      const res = await api.patch(`/admin/users/${editingUser.id}`, {
        fullName: editForm.fullName.trim(),
        contactNo: editForm.contactNo.trim() || undefined,
        department: editForm.department.trim() || undefined,
        designation: editForm.designation.trim() || undefined,
      });

      if (res.data?.success) {
        toast.success('User Updated', `Updated profile information for ${editForm.fullName}.`);
        setIsEditModalOpen(false);
        fetchUsers();
      }
    } catch (err: any) {
      console.error('Edit failed:', err);
      toast.error('Update Failed', err.response?.data?.message || 'Could not update user profile.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resend Invitation
  const handleResendInvitation = async (id: string, email: string) => {
    try {
      const res = await api.post(`/admin/users/${id}/resend-invitation`);
      if (res.data?.success) {
        toast.success('Invitation Resent', `A refreshed activation invitation was dispatched to ${email}.`);
        fetchUsers();
      }
    } catch (err: any) {
      console.error('Resend failed:', err);
      toast.error('Resend Error', err.response?.data?.message || 'Failed to resend invitation.');
    }
  };

  // Reset Password
  const handleAdminResetPassword = async (id: string, email: string) => {
    if (!confirm(`Are you sure you want to trigger a password reset for ${email}?`)) return;

    try {
      const res = await api.post(`/admin/users/${id}/reset-password`);
      if (res.data?.success) {
        toast.success('Password Reset Dispatched', `A secure password reset link has been dispatched to ${email}.`);
      }
    } catch (err: any) {
      console.error('Reset failed:', err);
      toast.error('Reset Error', err.response?.data?.message || 'Failed to dispatch password reset link.');
    }
  };

  // Tab Definitions
  const tabs = [
    { key: 'all', label: 'All Users', icon: Users, count: stats.total },
    { key: 'admin', label: 'Admins', icon: ShieldCheck },
    { key: 'principal', label: 'Principal', icon: Shield },
    { key: 'hod', label: 'HODs', icon: Building },
    { key: 'faculty', label: 'Faculty', icon: Briefcase },
    { key: 'staff', label: 'Staff', icon: UserCheck },
    { key: 'students', label: 'Students', icon: GraduationCap },
    { key: 'pending', label: 'Pending Invitations', icon: Clock, count: stats.pending },
    { key: 'inactive', label: 'Suspended / Inactive', icon: UserX, count: stats.suspended },
  ];

  // Unique departments for filter dropdown
  const departments = useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => {
      if (u.department) set.add(u.department);
    });
    return Array.from(set).sort();
  }, [users]);

  // Combined display list: When on "pending" tab, also display pending invitations from StaffInvitation
  const displayedRows = useMemo(() => {
    if (activeTab === 'pending') {
      const pendingUsers = users.filter((u) => u.status === 'INVITATION_PENDING');
      return { users: pendingUsers, invitations: pendingInvitations };
    }
    return { users, invitations: [] };
  }, [users, pendingInvitations, activeTab]);

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* 1. Header with Breadcrumbs & Action Button */}
      <PageHeader
        title="Institutional User Management"
        subtitle="Admin & Principal centralized user lifecycle management: role-specific invitations, single-use token activation, and status governance."
        breadcrumbs={[{ label: 'Administration' }, { label: 'User Management' }]}
        badge={
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FF69B4]" />
            <span>Enterprise RBAC</span>
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchUsers}
              className="px-3.5 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-xs font-bold text-[#81747A] dark:text-[#c7b9c1] hover:text-[#800021] dark:hover:text-[#f0abb9] hover:border-[#800021] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleRoleTabChange('Faculty');
                setIsInviteModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create / Invite User</span>
            </button>
          </div>
        }
      />

      {/* 2. Real-Time Telemetry KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          title="Total Institutional Users"
          value={stats.total}
          subtitle="System-wide registered accounts"
          icon={Users}
          accentColor="burgundy"
        />
        <StatCard
          title="Active Accounts"
          value={stats.active}
          subtitle="Verified & authorized logins"
          icon={UserCheck}
          accentColor="emerald"
        />
        <StatCard
          title="Pending Invitations"
          value={stats.pending}
          subtitle="Awaiting user token activation"
          icon={Clock}
          accentColor="amber"
        />
        <StatCard
          title="Suspended / Inactive"
          value={stats.suspended}
          subtitle="Access temporarily locked"
          icon={UserX}
          accentColor="rose"
        />
      </div>

      {/* 3. Role Filter Tabs */}
      <div className="border-b border-[#EADDE0] dark:border-[#38232c] overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-2 sm:gap-3 min-w-max pb-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#800021] text-white shadow-xs'
                    : 'bg-white dark:bg-[#1e151b] text-[#53434B] dark:text-[#c7b9c1] hover:bg-[#FFF8F6] dark:hover:bg-[#271a21] border border-[#EADDE0] dark:border-[#38232c]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-[#FFF0F3] dark:bg-[#38232c] text-[#800021] dark:text-[#f0abb9]'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Search and Filters Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#1e151b] p-3.5 rounded-2xl border border-[#EADDE0] dark:border-[#38232c]">
        {/* Quick Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#81747A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
            placeholder="Search by user name, official email, or contact number..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
          />
        </div>

        {/* Department Filter */}
        <div className="flex items-center gap-2">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white focus:outline-none"
          >
            <option value="ALL">All Departments</option>
            {departmentsList.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INVITATION_PENDING">Invitation Pending</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DEACTIVATED">Deactivated</option>
          </select>
        </div>
      </div>

      {/* 5. User Roster Table */}
      <div className="bg-white dark:bg-[#1e151b] border border-[#EADDE0] dark:border-[#38232c] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FFF8F6] dark:bg-[#140D11] border-b border-[#EADDE0] dark:border-[#38232c] text-[#81747A] dark:text-[#a89aa1] font-bold">
              <tr>
                <th className="py-3.5 px-4">User Identity</th>
                <th className="py-3.5 px-4">Institutional Role</th>
                <th className="py-3.5 px-4">Department / Placement</th>
                <th className="py-3.5 px-4">Account Status</th>
                <th className="py-3.5 px-4">MFA Security</th>
                <th className="py-3.5 px-4">Joined Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4eaec] dark:divide-[#2d1e26]">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#81747A]">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-[#800021]" />
                      <span>Loading institutional user roster...</span>
                    </div>
                  </td>
                </tr>
              ) : displayedRows.users.length === 0 && displayedRows.invitations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#81747A] dark:text-[#a89aa1]">
                    <Users className="w-8 h-8 text-[#800021]/30 mx-auto mb-2" />
                    <p className="font-bold text-[#292126] dark:text-white">No users found</p>
                    <p className="text-[11px] mt-0.5">Try adjusting your role tab or search filters.</p>
                  </td>
                </tr>
              ) : (
                <>
                  {/* Standard Registered Users */}
                  {displayedRows.users.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    const isSuperAdmin = u.role.name === 'Super Admin';

                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-[#FFF8F6]/50 dark:hover:bg-[#271a21]/50 transition-colors"
                      >
                        {/* User Identity */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#800021] to-[#881144] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                              {u.fullName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-extrabold text-[#292126] dark:text-white truncate flex items-center gap-1.5">
                                <span>{u.fullName}</span>
                                {isSelf && (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#800021]/10 text-[#800021] dark:text-[#f0abb9]">
                                    You
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[#81747A] dark:text-[#a89aa1] truncate font-mono">
                                {u.email}
                              </p>
                              {u.contactNo && (
                                <p className="text-[10px] text-[#81747A] dark:text-[#a89aa1] flex items-center gap-1 mt-0.5">
                                  <Phone className="w-3 h-3 text-[#800021]/60" />
                                  <span>{u.contactNo}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Role */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 ${
                              u.role.name === 'Admin' || u.role.name === 'Super Admin'
                                ? 'bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/40 dark:text-purple-300'
                                : u.role.name === 'Principal'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300'
                                : u.role.name === 'HOD'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300'
                                : u.role.name === 'Faculty'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/40 dark:text-blue-300'
                                : u.role.name === 'Staff'
                                ? 'bg-cyan-50 text-cyan-700 border border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                            }`}
                          >
                            <span>{u.role.name}</span>
                          </span>
                        </td>

                        {/* Department / Placement */}
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#292126] dark:text-white truncate">
                            {u.department || 'Institutional Faculty'}
                          </p>
                          {u.designation && (
                            <p className="text-[11px] text-[#81747A] dark:text-[#a89aa1] truncate">
                              {u.designation}
                            </p>
                          )}
                        </td>

                        {/* Account Status */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${
                              u.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : u.status === 'INVITATION_PENDING'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 animate-pulse'
                                : u.status === 'SUSPENDED'
                                ? 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                                : 'bg-gray-100 text-gray-700 border border-gray-300 dark:bg-gray-800 dark:text-gray-300'
                            }`}
                          >
                            {u.status === 'ACTIVE' ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            ) : u.status === 'INVITATION_PENDING' ? (
                              <Clock className="w-3 h-3 text-amber-600" />
                            ) : (
                              <XCircle className="w-3 h-3 text-rose-600" />
                            )}
                            <span>{u.status.replace('_', ' ')}</span>
                          </span>
                        </td>

                        {/* MFA Security */}
                        <td className="py-3.5 px-4">
                          {u.twoFactorEnabled ? (
                            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Enrolled</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#81747A] flex items-center gap-1">
                              <Shield className="w-3.5 h-3.5 text-[#81747A]/50" />
                              <span>Standard</span>
                            </span>
                          )}
                        </td>

                        {/* Joined Date */}
                        <td className="py-3.5 px-4 text-[#81747A] dark:text-[#a89aa1] text-[11px]">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Resend Invite (if pending) */}
                            {u.status === 'INVITATION_PENDING' && (
                              <button
                                type="button"
                                onClick={() => handleResendInvitation(u.id, u.email)}
                                title="Resend single-use activation invitation"
                                className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-bold transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {/* Reset Password */}
                            <button
                              type="button"
                              onClick={() => handleAdminResetPassword(u.id, u.email)}
                              title="Initiate password reset"
                              className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#38232c] hover:border-[#800021] text-[#81747A] hover:text-[#800021] transition-colors cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>

                            {/* Edit Profile */}
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              title="Edit user details"
                              className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#38232c] hover:border-[#800021] text-[#81747A] hover:text-[#800021] transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Suspend or Activate (if not self and not super admin) */}
                            {!isSelf && !isSuperAdmin && (
                              u.status === 'ACTIVE' ? (
                                <button
                                  type="button"
                                  onClick={() => openStatusModal(u, 'SUSPENDED')}
                                  title="Suspend account"
                                  className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openStatusModal(u, 'ACTIVE')}
                                  title="Reactivate account"
                                  className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Pending Invitations list (when pending tab is selected) */}
                  {displayedRows.invitations.map((inv) => (
                    <tr
                      key={inv.id}
                      className="bg-amber-50/20 hover:bg-amber-50/40 dark:bg-amber-950/10 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold text-xs shrink-0">
                            <Clock className="w-4 h-4 text-amber-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-extrabold text-[#292126] dark:text-white truncate">
                              Invited User
                            </p>
                            <p className="text-[11px] text-[#81747A] font-mono truncate">
                              {inv.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
                          {inv.roleName}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-[#292126] dark:text-white truncate">
                          {inv.department || 'Department Unassigned'}
                        </p>
                        <p className="text-[11px] text-[#81747A]">
                          {inv.designation || 'Pending Setup'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Invitation Dispatched</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-[#81747A]">
                        Setup on Accept
                      </td>
                      <td className="py-3.5 px-4 text-[11px] text-[#81747A]">
                        Expires {new Date(inv.expiresAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleResendInvitation(inv.id, inv.email)}
                          className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Resend</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. CREATE / INVITE USER MODAL */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        title="Institutional Account Provisioning"
        maxWidth="2xl"
      >
        <div className="space-y-5">
          <p className="text-xs text-[#53434B] dark:text-[#c7b9c1]">
            Create and dispatch a cryptographically secure single-use invitation. Only Admin and Principal can provision institutional roles.
          </p>

          {/* Role Selection Tabs */}
          <div className="flex border border-[#EADDE0] dark:border-[#38232c] rounded-xl p-1 bg-[#FFF8F6] dark:bg-[#140D11] gap-1 overflow-x-auto">
            {(currentUser?.role === 'Super Admin'
              ? (['Faculty', 'HOD', 'Staff', 'Student', 'Admin'] as const)
              : (['Faculty', 'HOD', 'Staff', 'Student'] as const)
            ).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleRoleTabChange(r)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                  inviteRoleTab === r
                    ? 'bg-[#800021] text-white shadow-xs'
                    : 'text-[#53434B] dark:text-[#c7b9c1] hover:text-[#800021]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <form onSubmit={handleInviteSubmit} className="space-y-4">
            {/* Common Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={inviteForm.fullName}
                  onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })}
                  placeholder="e.g. Dr. Rajesh Kumar"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                  Official Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  placeholder="name@eduattend.edu"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={inviteForm.contactNo}
                  onChange={(e) => setInviteForm({ ...inviteForm, contactNo: e.target.value })}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
                />
              </div>

              {/* Role Specific: HOD, Faculty, Staff Employee ID */}
              {inviteRoleTab !== 'Student' && (
                <div>
                  <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                    Employee ID
                  </label>
                  <input
                    type="text"
                    value={inviteForm.employeeId}
                    onChange={(e) => setInviteForm({ ...inviteForm, employeeId: e.target.value })}
                    placeholder="EMP-2026-0042"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
                  />
                </div>
              )}

              {/* Department Selector */}
              <div>
                <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                  Department <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={inviteForm.department}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20 font-medium"
                >
                  <option value="">-- Select Department --</option>
                  {departmentsList.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {/* Designation */}
              {inviteRoleTab !== 'Student' && (
                <div>
                  <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={inviteForm.designation}
                    onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })}
                    placeholder="e.g. Assistant Professor / Head of Department"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
                  />
                </div>
              )}
            </div>

            {/* ROLE SPECIFIC SECTIONS */}

            {/* A. Faculty Specifics */}
            {inviteRoleTab === 'Faculty' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#EADDE0] dark:border-[#38232c]">
                <div>
                  <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                    Assigned Subjects (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={inviteForm.assignedSubjects}
                    onChange={(e) => setInviteForm({ ...inviteForm, assignedSubjects: e.target.value })}
                    placeholder="e.g. Data Structures, Cloud Computing"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                    Assigned Classes (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={inviteForm.assignedClasses}
                    onChange={(e) => setInviteForm({ ...inviteForm, assignedClasses: e.target.value })}
                    placeholder="e.g. BCA Sec A, BSC_CS Sec B"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* B. HOD / Staff Joining Date */}
            {(inviteRoleTab === 'HOD' || inviteRoleTab === 'Staff') && (
              <div className="pt-2 border-t border-[#EADDE0] dark:border-[#38232c]">
                <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                  Joining Date
                </label>
                <input
                  type="date"
                  value={inviteForm.joiningDate}
                  onChange={(e) => setInviteForm({ ...inviteForm, joiningDate: e.target.value })}
                  className="w-full sm:w-1/2 px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none"
                />
              </div>
            )}

            {/* C. Student Specifics (Cascading Flow: Department -> Programme -> Batch -> Section) */}
            {inviteRoleTab === 'Student' && (
              <div className="space-y-3.5 pt-2 border-t border-[#EADDE0] dark:border-[#38232c]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                      Register Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={inviteForm.registerNo}
                      onChange={(e) => setInviteForm({ ...inviteForm, registerNo: e.target.value.toUpperCase() })}
                      placeholder="e.g. 2024-BCA-0042"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                      Academic Programme (Course) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      disabled={!inviteForm.department || isMastersLoading}
                      value={inviteForm.programmeId}
                      onChange={(e) => handleProgrammeChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20 font-medium disabled:opacity-50"
                    >
                      {!inviteForm.department ? (
                        <option value="">-- First Select Department Above --</option>
                      ) : cascadingProgrammes.length === 0 ? (
                        <option value="">No academic programmes available for this department</option>
                      ) : (
                        <>
                          <option value="">-- Select Academic Programme --</option>
                          {cascadingProgrammes.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.code})
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                      Batch <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      disabled={!inviteForm.programmeId || isMastersLoading}
                      value={inviteForm.batchId}
                      onChange={(e) => handleBatchChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20 font-medium disabled:opacity-50"
                    >
                      {!inviteForm.programmeId ? (
                        <option value="">-- First Select Academic Programme --</option>
                      ) : cascadingBatches.length === 0 ? (
                        <option value="">No active batches for this programme</option>
                      ) : (
                        <>
                          <option value="">-- Select Batch --</option>
                          {cascadingBatches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} {b._count?.students !== undefined ? `(${b._count.students} students)` : ''}
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
                      Section <span className="text-rose-500">*</span>
                    </label>
                    <select
                      required
                      disabled={!inviteForm.batchId || isMastersLoading}
                      value={inviteForm.sectionId}
                      onChange={(e) => setInviteForm({ ...inviteForm, sectionId: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20 font-medium disabled:opacity-50"
                    >
                      {!inviteForm.batchId ? (
                        <option value="">-- First Select Batch --</option>
                      ) : cascadingSections.length === 0 ? (
                        <option value="">No sections available for this batch</option>
                      ) : (
                        <>
                          <option value="">-- Select Section --</option>
                          {cascadingSections.map((s) => {
                            const label = s.name.toLowerCase().startsWith('section') ? s.name : `Section ${s.name}`;
                            return (
                              <option key={s.id} value={s.id}>
                                {label} {s._count?.students !== undefined ? `(${s._count.students} students)` : ''}
                              </option>
                            );
                          })}
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#EADDE0] dark:border-[#38232c]">
              <button
                type="button"
                onClick={() => setIsInviteModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-[#81747A] hover:text-[#292126] dark:hover:text-white"
              >
                Cancel
              </button>
              <LoadingButton
                type="submit"
                isLoading={isSubmitting}
                className="px-5 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-md cursor-pointer"
              >
                Dispatch Invitation Email
              </LoadingButton>
            </div>
          </form>
        </div>
      </Modal>

      {/* 7. EDIT USER MODAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Institutional User Profile"
        maxWidth="md"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={editForm.fullName}
              onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
              Contact Number
            </label>
            <input
              type="tel"
              value={editForm.contactNo}
              onChange={(e) => setEditForm({ ...editForm, contactNo: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
              Department
            </label>
            <select
              value={editForm.department}
              onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20 font-medium"
            >
              <option value="">-- Select Department --</option>
              {departmentsList.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
              Designation
            </label>
            <input
              type="text"
              value={editForm.designation}
              onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsEditModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton
              type="submit"
              isLoading={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#800021] text-white text-xs font-bold cursor-pointer"
            >
              Save Changes
            </LoadingButton>
          </div>
        </form>
      </Modal>

      {/* 8. STATUS SUSPENSION / REACTIVATION MODAL */}
      <Modal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        title={`Confirm Account ${targetStatus}`}
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#53434B] dark:text-[#c7b9c1]">
            Are you sure you want to change the status of <strong>{statusActionUser?.fullName}</strong> ({statusActionUser?.email}) to <strong className="text-[#800021]">{targetStatus}</strong>?
          </p>

          {targetStatus === 'SUSPENDED' && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <p className="font-bold flex items-center gap-1.5 mb-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Access Revocation
              </p>
              <p className="text-[11px]">
                Suspending this user will immediately terminate all active sessions and block login to the portal. Historical attendance records will remain preserved.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#292126] dark:text-white mb-1">
              Reason for Status Change (Recorded in Audit Log)
            </label>
            <textarea
              rows={2}
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              placeholder="e.g. Sabbatical leave, policy violation, or reinstatement"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-[#292126] dark:text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsStatusModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton
              type="button"
              onClick={handleStatusChangeSubmit}
              isLoading={isSubmitting}
              className={`px-5 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
                targetStatus === 'ACTIVE' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              Confirm {targetStatus}
            </LoadingButton>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default UserManagementPage;
