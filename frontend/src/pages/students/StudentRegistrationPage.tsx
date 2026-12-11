import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  UserPlus,
  Users,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Hash,
  School,
  GraduationCap,
  Phone,
  Mail,
  User,
  Sparkles,
  ChevronRight,
  RefreshCw,
  ExternalLink,
  SlidersHorizontal,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import PageHeader from '../../components/common/PageHeader';
import DataTable, { Column } from '../../components/data-display/DataTable';
import StatusBadge from '../../components/common/StatusBadge';

interface StudentRecord {
  id: string;
  applicationId: string;
  registerNo: string;
  fullName: string;
  gender?: string;
  contactNo: string;
  parentEmail?: string;
  parentContactNo?: string;
  institutionName: string;
  courseName: string;
  schoolLastStudied?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'LONG_ABSENT' | 'DISCONTINUED';
  programme: { id: string; name: string; code: string };
  batch: { id: string; name: string };
  section: { id: string; name: string };
}

export const StudentRegistrationPage: React.FC = () => {
  const queryClient = useQueryClient();
  const toast = useToast();

  // Tab: 'directory' | 'new-student'
  const [activeTab, setActiveTab] = useState<'directory' | 'new-student'>('directory');
  const [showPortalPassword, setShowPortalPassword] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    applicationId: '',
    registerNo: '',
    fullName: '',
    gender: 'Male',
    contactNo: '',
    parentEmail: '',
    parentContactNo: '',
    password: '',
    institutionName: 'Apex College of Higher Education',
    courseName: '',
    schoolLastStudied: '',
    status: 'ACTIVE' as const,
    programmeId: '',
    batchId: '',
    sectionId: '',
  });

  // Directory Filter State
  const [filterProg, setFilterProg] = useState('');
  const [filterBatch, setFilterBatch] = useState('');
  const [filterSec, setFilterSec] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Form Cascading Dropdowns Query
  const { data: formCascade } = useQuery({
    queryKey: ['masters-cascade-form', formData.programmeId, formData.batchId],
    queryFn: async () => {
      const res = await api.get('/masters/cascade', {
        params: {
          programmeId: formData.programmeId || undefined,
          batchId: formData.batchId || undefined,
        },
      });
      return res.data.data as {
        programmes: Array<{ id: string; code: string; name: string }>;
        batches: Array<{ id: string; name: string }>;
        sections: Array<{ id: string; name: string }>;
      };
    },
  });

  // Directory Filters Cascading Dropdowns Query
  const { data: filterCascade } = useQuery({
    queryKey: ['masters-cascade-filter', filterProg, filterBatch],
    queryFn: async () => {
      const res = await api.get('/masters/cascade', {
        params: {
          programmeId: filterProg || undefined,
          batchId: filterBatch || undefined,
        },
      });
      return res.data.data as {
        programmes: Array<{ id: string; code: string; name: string }>;
        batches: Array<{ id: string; name: string }>;
        sections: Array<{ id: string; name: string }>;
      };
    },
  });

  const availableProgrammes = formCascade?.programmes || [];
  const availableBatches = formCascade?.batches || [];
  const availableSections = formCascade?.sections || [];

  // When programme changes, update courseName default
  useEffect(() => {
    if (formData.programmeId) {
      const prog = availableProgrammes.find((p) => p.id === formData.programmeId);
      if (prog) {
        setFormData((prev) => ({ ...prev, courseName: prog.name }));
      }
    }
  }, [formData.programmeId, availableProgrammes]);

  // Query next sequential Register Number preview
  const { data: regNoPreview, isFetching: isPreviewLoading } = useQuery({
    queryKey: ['regNoPreview', formData.programmeId, formData.batchId, formData.sectionId],
    queryFn: async () => {
      if (!formData.programmeId || !formData.batchId || !formData.sectionId) return null;
      const res = await api.get('/students/next-reg-no', {
        params: {
          programmeId: formData.programmeId,
          batchId: formData.batchId,
          sectionId: formData.sectionId,
        },
      });
      return res.data.data?.nextRegisterNo;
    },
    enabled: Boolean(formData.programmeId && formData.batchId && formData.sectionId),
  });

  // Query student directory list
  const { data: studentsData, isLoading: isStudentsLoading } = useQuery({
    queryKey: ['students-list', filterProg, filterBatch, filterSec, filterStatus],
    queryFn: async () => {
      const res = await api.get('/students', {
        params: {
          programmeId: filterProg || undefined,
          batchId: filterBatch || undefined,
          sectionId: filterSec || undefined,
          status: filterStatus || undefined,
          limit: 200,
        },
      });
      return res.data.data;
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async (payload: typeof formData) => {
      const res = await api.post('/students', payload);
      return res.data;
    },
    onSuccess: (data) => {
      toast.success(
        'Student Registered!',
        data.message || `Assigned Reg No: ${data.data?.registerNo}`
      );
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
      queryClient.invalidateQueries({ queryKey: ['regNoPreview'] });

      // Reset form
      setFormData({
        applicationId: '',
        registerNo: '',
        fullName: '',
        gender: 'Male',
        contactNo: '',
        parentEmail: '',
        parentContactNo: '',
        password: '',
        institutionName: 'Apex College of Higher Education',
        courseName: '',
        schoolLastStudied: '',
        status: 'ACTIVE',
        programmeId: formData.programmeId,
        batchId: formData.batchId,
        sectionId: formData.sectionId,
      });

      // Switch back to directory
      setTimeout(() => setActiveTab('directory'), 600);
    },
    onError: (err: any) => {
      toast.error(
        'Registration Failed',
        err.response?.data?.message || 'Please check input fields and try again.'
      );
    },
  });

  // Update status mutation
  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const res = await api.put(`/students/${id}/status`, { status });
      return res.data;
    },
    onSuccess: (data) => {
      toast.success('Status Updated', 'Student status updated successfully.');
      queryClient.invalidateQueries({ queryKey: ['students-list'] });
    },
    onError: (err: any) => {
      toast.error('Update Failed', err.response?.data?.message || 'Failed to update status.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.programmeId || !formData.batchId || !formData.sectionId) {
      toast.warning('Incomplete Details', 'Please select Programme, Batch, and Section.');
      return;
    }
    registerMutation.mutate(formData);
  };

  const studentsList: StudentRecord[] = studentsData?.students || [];

  // DataTable Columns definition
  const columns: Column<StudentRecord>[] = [
    {
      key: 'registerNo',
      header: 'Register No',
      sortable: true,
      render: (s) => (
        <span className="font-mono font-bold text-xs text-[#800021] dark:text-[#f0abb9]">
          {s.registerNo}
        </span>
      ),
    },
    {
      key: 'fullName',
      header: 'Student Name',
      sortable: true,
      render: (s) => (
        <div>
          <div className="font-extrabold text-xs text-[#292126] dark:text-white">
            {s.fullName}
          </div>
          <div className="text-[10px] text-[#81747A] dark:text-[#a89aa1]">
            App: {s.applicationId} • {s.gender || 'Not specified'}
          </div>
        </div>
      ),
    },
    {
      key: 'programme',
      header: 'Programme & Section',
      render: (s) => (
        <div>
          <span className="font-semibold text-xs text-[#292126] dark:text-white">
            {s.programme?.code}
          </span>
          <span className="text-[11px] text-[#81747A] dark:text-[#a89aa1] ml-1.5">
            Sec {s.section?.name} ({s.batch?.name})
          </span>
        </div>
      ),
    },
    {
      key: 'contactNo',
      header: 'Contact',
      render: (s) => (
        <div>
          <span className="text-xs font-mono">{s.contactNo}</span>
          {s.parentEmail && (
            <span className="block text-[10px] text-[#81747A] dark:text-[#a89aa1] truncate max-w-[140px]">
              {s.parentEmail}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (s) => <StatusBadge status={s.status} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (s) => (
        <div className="flex items-center justify-end gap-1.5">
          <select
            value={s.status}
            onChange={(e) => statusMutation.mutate({ id: s.id, status: e.target.value })}
            className="text-[11px] font-bold py-1 px-2 rounded-lg border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#140D11] text-[#292126] dark:text-white focus:outline-none"
          >
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="LONG_ABSENT">Long Absent</option>
            <option value="DISCONTINUED">Discontinued</option>
          </select>
          <Link
            to={`/students/profile-360/${s.id}`}
            className="p-1 text-[#81747A] hover:text-[#800021] dark:hover:text-[#f0abb9] transition-colors"
            title="View Student 360"
          >
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* Header */}
      <PageHeader
        title="Student Management & Registration"
        subtitle="Manage student enrolment with sequential register numbers and institutional profiles."
        breadcrumbs={[{ label: 'Students', href: '/students/registration' }, { label: activeTab === 'directory' ? 'Directory' : 'New Registration' }]}
        actions={
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#FFF8F6] dark:bg-[#140D11] border border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'directory'
                  ? 'bg-white dark:bg-[#1e151b] text-[#800021] dark:text-[#f0abb9] shadow-xs'
                  : 'text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Student Directory</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#fbe6e9] text-[#800021] font-bold">
                {studentsList.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('new-student')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'new-student'
                  ? 'bg-white dark:bg-[#1e151b] text-[#800021] dark:text-[#f0abb9] shadow-xs'
                  : 'text-[#81747A] dark:text-[#a89aa1] hover:text-[#292126]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Register Student</span>
            </button>
          </div>
        }
      />

      {/* Tab 1: Student Directory */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={studentsList}
            isLoading={isStudentsLoading}
            searchPlaceholder="Search by name, Reg No, or Application ID..."
            searchField={(s) => `${s.fullName} ${s.registerNo} ${s.applicationId}`}
            selectable
            exportFileName="students-roster"
            extraFilters={
              <div className="flex items-center gap-2">
                <select
                  value={filterProg}
                  onChange={(e) => {
                    setFilterProg(e.target.value);
                    setFilterBatch('');
                    setFilterSec('');
                  }}
                  className="py-2 px-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#140D11] text-xs font-bold text-[#292126] dark:text-white"
                >
                  <option value="">All Programmes</option>
                  {filterCascade?.programmes?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code}
                    </option>
                  ))}
                </select>

                <select
                  value={filterBatch}
                  disabled={!filterProg}
                  onChange={(e) => {
                    setFilterBatch(e.target.value);
                    setFilterSec('');
                  }}
                  className="py-2 px-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#140D11] text-xs font-bold text-[#292126] dark:text-white disabled:opacity-50"
                >
                  <option value="">All Batches</option>
                  {filterCascade?.batches?.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterSec}
                  disabled={!filterBatch}
                  onChange={(e) => setFilterSec(e.target.value)}
                  className="py-2 px-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#140D11] text-xs font-bold text-[#292126] dark:text-white disabled:opacity-50"
                >
                  <option value="">All Sections</option>
                  {filterCascade?.sections?.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      Section {sec.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="py-2 px-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#140D11] text-xs font-bold text-[#292126] dark:text-white"
                >
                  <option value="">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="LONG_ABSENT">Long Absent</option>
                  <option value="DISCONTINUED">Discontinued</option>
                </select>
              </div>
            }
          />
        </div>
      )}

      {/* Tab 2: Register New Student Form */}
      {activeTab === 'new-student' && (
        <div className="max-w-4xl mx-auto">
          <form
            onSubmit={handleSubmit}
            className="p-6 sm:p-8 rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] shadow-xs space-y-6"
          >
            {/* Live Sequential Register Number Banner */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-[#fbe6e9] via-[#fdf2f4] to-white dark:from-[#400010]/50 dark:to-[#1e151b] border border-[#f0abb9] dark:border-[#800021] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#800021] text-white flex items-center justify-center font-bold">
                  <Hash className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#800021] dark:text-[#f0abb9] block">
                    Sequential Register Number Generator
                  </span>
                  <div className="text-sm font-extrabold text-[#292126] dark:text-white font-mono">
                    {isPreviewLoading ? (
                      <span className="text-[#81747A] animate-pulse">Calculating sequence...</span>
                    ) : regNoPreview ? (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        {regNoPreview}
                      </span>
                    ) : (
                      <span className="text-[#81747A] text-xs font-normal">
                        Select Programme, Batch, and Section below to preview auto-generated number
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {regNoPreview && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 self-start sm:self-auto">
                  Auto-Assigned on Submit
                </span>
              )}
            </div>

            {/* Section 1: Academic Enrollment */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-[#EADDE0] dark:border-[#38232c]">
                <GraduationCap className="w-4 h-4 text-[#800021] dark:text-[#f0abb9]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                  1. Academic Allocation
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Programme <span className="text-[#800021]">*</span>
                  </label>
                  <select
                    value={formData.programmeId}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        programmeId: e.target.value,
                        batchId: '',
                        sectionId: '',
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold"
                    required
                  >
                    <option value="">-- Choose Programme --</option>
                    {availableProgrammes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Batch <span className="text-[#800021]">*</span>
                  </label>
                  <select
                    value={formData.batchId}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, batchId: e.target.value, sectionId: '' }))
                    }
                    disabled={!formData.programmeId}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold disabled:opacity-40"
                    required
                  >
                    <option value="">-- Choose Batch --</option>
                    {availableBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Section <span className="text-[#800021]">*</span>
                  </label>
                  <select
                    value={formData.sectionId}
                    onChange={(e) => setFormData((p) => ({ ...p, sectionId: e.target.value }))}
                    disabled={!formData.batchId}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold disabled:opacity-40"
                    required
                  >
                    <option value="">-- Choose Section --</option>
                    {availableSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name.toLowerCase().startsWith('section') ? s.name : `Section ${s.name}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Student Details */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-[#EADDE0] dark:border-[#38232c]">
                <User className="w-4 h-4 text-[#800021] dark:text-[#f0abb9]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                  2. Student Personal Information
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Register Number
                  </label>
                  <input
                    type="text"
                    value={formData.registerNo}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, registerNo: e.target.value.toUpperCase() }))
                    }
                    placeholder={regNoPreview ? `Auto: ${regNoPreview}` : 'e.g. 1P25MC011 (optional)'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Application ID <span className="text-[#800021]">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.applicationId}
                    onChange={(e) => setFormData((p) => ({ ...p, applicationId: e.target.value }))}
                    placeholder="e.g. APP-2026-0042"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Full Name <span className="text-[#800021]">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="e.g. Aarav Sundaram"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Gender
                  </label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData((p) => ({ ...p, gender: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Student Mobile <span className="text-[#800021]">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.contactNo}
                    onChange={(e) => setFormData((p) => ({ ...p, contactNo: e.target.value }))}
                    placeholder="+91 9876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    School Last Studied
                  </label>
                  <input
                    type="text"
                    value={formData.schoolLastStudied}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, schoolLastStudied: e.target.value }))
                    }
                    placeholder="e.g. Apex High School"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Initial Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value as any }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white font-bold"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 3: Parent & Contact Details */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-[#EADDE0] dark:border-[#38232c]">
                <Phone className="w-4 h-4 text-[#800021] dark:text-[#f0abb9]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#292126] dark:text-white">
                  3. Guardian Communication
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Student / Guardian Email
                  </label>
                  <input
                    type="email"
                    value={formData.parentEmail}
                    onChange={(e) => setFormData((p) => ({ ...p, parentEmail: e.target.value }))}
                    placeholder="student@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Portal Login Password (Optional)
                  </label>
                  <div className="relative">
                    <input
                      type={showPortalPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => setFormData((p) => ({ ...p, password: e.target.value }))}
                      placeholder="Min 8 chars (1 uppercase, 1 number)"
                      className="w-full px-3.5 py-2.5 pr-9 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPortalPassword(!showPortalPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#81747A]"
                    >
                      {showPortalPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#81747A] dark:text-[#a89aa1] mb-1">
                    Parent / Guardian Mobile
                  </label>
                  <input
                    type="text"
                    value={formData.parentContactNo}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, parentContactNo: e.target.value }))
                    }
                    placeholder="+91 9988776655"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] text-[#292126] dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Submit Bar */}
            <div className="pt-4 border-t border-[#EADDE0] dark:border-[#38232c] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('directory')}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#81747A] hover:text-[#292126] dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={registerMutation.isPending}
                className="px-6 py-2.5 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-lg transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {registerMutation.isPending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Enrolling Student...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Complete Enrolment</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default StudentRegistrationPage;
