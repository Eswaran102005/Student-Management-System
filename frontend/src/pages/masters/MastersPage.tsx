import React, { useState, useEffect } from 'react';
import {
  Calendar,
  BookOpen,
  Users,
  GraduationCap,
  Layers,
  Plus,
  Sparkles,
  Database,
  Edit3,
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import PageHeader from '../../components/common/PageHeader';
import StatCard from '../../components/common/StatCard';
import Tabs from '../../components/common/Tabs';
import DataTable, { Column } from '../../components/data-display/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingButton from '../../components/common/LoadingButton';
import Modal from '../../components/common/Modal';
import FormField from '../../components/forms/FormField';
import SelectField from '../../components/forms/SelectField';

export const MastersPage: React.FC = () => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'years' | 'programmes' | 'batches' | 'semesters' | 'sections'>('years');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit tracking state
  const [editingYear, setEditingYear] = useState<any>(null);
  const [editingProg, setEditingProg] = useState<any>(null);
  const [editingBatch, setEditingBatch] = useState<any>(null);
  const [editingSem, setEditingSem] = useState<any>(null);
  const [editingSection, setEditingSection] = useState<any>(null);

  // Data states
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [programmes, setProgrammes] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);

  // Modals
  const [isYearModalOpen, setIsYearModalOpen] = useState(false);
  const [isProgModalOpen, setIsProgModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isSemModalOpen, setIsSemModalOpen] = useState(false);
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);

  // Form states
  const [yearForm, setYearForm] = useState({ name: '', startDate: '', endDate: '' });
  const [progForm, setProgForm] = useState({ code: '', name: '', department: '' });
  const [batchForm, setBatchForm] = useState({ name: '', programmeId: '' });
  const [semForm, setSemForm] = useState({ academicYearId: '', semesterNumber: 1, name: '', startDate: '', endDate: '' });
  const [sectionForm, setSectionForm] = useState({ batchId: '', name: '' });

  useEffect(() => {
    fetchAllMasters();
  }, []);

  const fetchAllMasters = async () => {
    setIsLoading(true);
    try {
      const [yRes, pRes, bRes, sRes, secRes] = await Promise.all([
        api.get('/masters/academic-years'),
        api.get('/masters/programmes'),
        api.get('/masters/batches'),
        api.get('/masters/semesters'),
        api.get('/masters/sections'),
      ]);

      if (yRes.data.success) setAcademicYears(yRes.data.data);
      if (pRes.data.success) setProgrammes(pRes.data.data);
      if (bRes.data.success) setBatches(bRes.data.data);
      if (sRes.data.success) setSemesters(sRes.data.data);
      if (secRes.data.success) setSections(secRes.data.data);
    } catch (err) {
      console.error('Failed to load masters data:', err);
      toast.error('Data Load Error', 'Could not load institutional master records.');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle Active / Inactive helper
  const handleToggleMasterActive = async (endpoint: string, record: any, label: string) => {
    try {
      const nextActive = record.isActive === false;
      const res = await api.put(`/masters/${endpoint}/${record.id}`, { isActive: nextActive });
      if (res.data.success) {
        toast.success(`${label} ${nextActive ? 'Activated' : 'Deactivated'}`, `${record.name || record.code} updated.`);
        fetchAllMasters();
      }
    } catch (err: any) {
      toast.error('Update Failed', err.response?.data?.message || `Failed to update ${label.toLowerCase()}`);
    }
  };

  // Create / Update Handlers
  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = editingYear
        ? await api.put(`/masters/academic-years/${editingYear.id}`, yearForm)
        : await api.post('/masters/academic-years', yearForm);
      if (res.data.success) {
        setIsYearModalOpen(false);
        setEditingYear(null);
        setYearForm({ name: '', startDate: '', endDate: '' });
        fetchAllMasters();
        toast.success(editingYear ? 'Academic Year Updated' : 'Academic Year Added', 'Academic calendar cycle saved.');
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to save academic year');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateProg = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = editingProg
        ? await api.put(`/masters/programmes/${editingProg.id}`, progForm)
        : await api.post('/masters/programmes', progForm);
      if (res.data.success) {
        setIsProgModalOpen(false);
        setEditingProg(null);
        setProgForm({ code: '', name: '', department: '' });
        fetchAllMasters();
        toast.success(editingProg ? 'Programme Updated' : 'Programme Added', `Programme ${progForm.code} saved.`);
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to save programme');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = editingBatch
        ? await api.put(`/masters/batches/${editingBatch.id}`, batchForm)
        : await api.post('/masters/batches', batchForm);
      if (res.data.success) {
        setIsBatchModalOpen(false);
        setEditingBatch(null);
        setBatchForm({ name: '', programmeId: '' });
        fetchAllMasters();
        toast.success(editingBatch ? 'Batch Updated' : 'Batch Added', `Batch cohort ${batchForm.name} saved.`);
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to save batch');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = editingSem
        ? await api.put(`/masters/semesters/${editingSem.id}`, semForm)
        : await api.post('/masters/semesters', semForm);
      if (res.data.success) {
        setIsSemModalOpen(false);
        setEditingSem(null);
        setSemForm({ academicYearId: '', semesterNumber: 1, name: '', startDate: '', endDate: '' });
        fetchAllMasters();
        toast.success(editingSem ? 'Semester Updated' : 'Semester Configured', `Semester ${semForm.name} saved.`);
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to save semester');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = editingSection
        ? await api.put(`/masters/sections/${editingSection.id}`, sectionForm)
        : await api.post('/masters/sections', sectionForm);
      if (res.data.success) {
        setIsSectionModalOpen(false);
        setEditingSection(null);
        setSectionForm({ batchId: '', name: '' });
        fetchAllMasters();
        toast.success(editingSection ? 'Section Updated' : 'Section Created', `Classroom section ${sectionForm.name} saved.`);
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to save section');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Columns for Academic Years Table
  const yearColumns: Column<any>[] = [
    {
      key: 'name',
      header: 'Academic Year',
      sortable: true,
      render: (y) => (
        <span className="font-bold text-xs text-[#292126] dark:text-white flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-[#800021] dark:text-[#f0abb9]" />
          <span>{y.name}</span>
        </span>
      ),
    },
    {
      key: 'startDate',
      header: 'Start Date',
      render: (y) => <span className="font-mono text-xs">{new Date(y.startDate).toLocaleDateString()}</span>,
    },
    {
      key: 'endDate',
      header: 'End Date',
      render: (y) => <span className="font-mono text-xs">{new Date(y.endDate).toLocaleDateString()}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (y) => <StatusBadge status={y.isActive === false ? 'INACTIVE' : 'ACTIVE'} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (y) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingYear(y);
              setYearForm({
                name: y.name,
                startDate: new Date(y.startDate).toISOString().split('T')[0],
                endDate: new Date(y.endDate).toISOString().split('T')[0],
              });
              setIsYearModalOpen(true);
            }}
            className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[#53434B] dark:text-[#c7b9c1] hover:text-[#800021] cursor-pointer"
            title="Edit Academic Year"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleMasterActive('academic-years', y, 'Academic Year')}
            className="px-2.5 py-1 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[11px] font-bold hover:border-[#800021] text-[#292126] dark:text-white cursor-pointer"
          >
            {y.isActive === false ? 'Activate' : 'Deactivate'}
          </button>
        </div>
      ),
    },
  ];

  // Columns for Programmes Table
  const progColumns: Column<any>[] = [
    {
      key: 'code',
      header: 'Programme Code',
      sortable: true,
      render: (p) => (
        <span className="font-mono font-bold text-xs text-[#800021] dark:text-[#f0abb9]">
          {p.code}
        </span>
      ),
    },
    {
      key: 'name',
      header: 'Degree / Programme Name',
      sortable: true,
      render: (p) => <span className="font-bold text-xs text-[#292126] dark:text-white">{p.name}</span>,
    },
    {
      key: 'department',
      header: 'Department / Faculty',
      render: (p) => <span className="text-xs text-[#81747A] dark:text-[#a89aa1]">{p.department || 'General'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.isActive === false ? 'INACTIVE' : 'ACTIVE'} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (p) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingProg(p);
              setProgForm({ code: p.code, name: p.name, department: p.department || '' });
              setIsProgModalOpen(true);
            }}
            className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[#53434B] dark:text-[#c7b9c1] hover:text-[#800021] cursor-pointer"
            title="Edit Programme"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleMasterActive('programmes', p, 'Programme')}
            className="px-2.5 py-1 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[11px] font-bold hover:border-[#800021] text-[#292126] dark:text-white cursor-pointer"
          >
            {p.isActive === false ? 'Activate' : 'Deactivate'}
          </button>
        </div>
      ),
    },
  ];

  // Columns for Batches Table
  const batchColumns: Column<any>[] = [
    {
      key: 'name',
      header: 'Batch Cohort',
      sortable: true,
      render: (b) => <span className="font-bold text-xs text-[#292126] dark:text-white">{b.name}</span>,
    },
    {
      key: 'programme',
      header: 'Linked Programme',
      render: (b) => (
        <span className="text-xs font-semibold text-[#800021] dark:text-[#f0abb9]">
          {b.programme?.code} — {b.programme?.name}
        </span>
      ),
    },
    {
      key: 'sectionsCount',
      header: 'Sections',
      render: (b) => {
        const count = sections.filter((s) => s.batchId === b.id).length;
        return <span className="font-mono font-bold text-xs">{count} sections</span>;
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (b) => <StatusBadge status={b.isActive === false ? 'INACTIVE' : 'ACTIVE'} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (b) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingBatch(b);
              setBatchForm({ name: b.name, programmeId: b.programmeId });
              setIsBatchModalOpen(true);
            }}
            className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[#53434B] dark:text-[#c7b9c1] hover:text-[#800021] cursor-pointer"
            title="Edit Batch"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleMasterActive('batches', b, 'Batch')}
            className="px-2.5 py-1 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[11px] font-bold hover:border-[#800021] text-[#292126] dark:text-white cursor-pointer"
          >
            {b.isActive === false ? 'Activate' : 'Deactivate'}
          </button>
        </div>
      ),
    },
  ];

  // Columns for Semesters Table
  const semColumns: Column<any>[] = [
    {
      key: 'name',
      header: 'Semester Name',
      sortable: true,
      render: (s) => (
        <div>
          <div className="font-bold text-xs text-[#292126] dark:text-white">{s.name}</div>
          <div className="text-[10px] text-[#81747A]">Semester {s.semesterNumber}</div>
        </div>
      ),
    },
    {
      key: 'academicYear',
      header: 'Academic Year',
      render: (s) => (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fdf2f4] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021]">
          {s.academicYear?.name || '—'}
        </span>
      ),
    },
    {
      key: 'dates',
      header: 'Teaching Duration',
      render: (s) => (
        <span className="font-mono text-[11px] text-[#81747A] dark:text-[#a89aa1]">
          {new Date(s.startDate).toLocaleDateString()} to {new Date(s.endDate).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusBadge status={s.isActive === false ? 'INACTIVE' : 'ACTIVE'} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (s) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingSem(s);
              setSemForm({
                academicYearId: s.academicYearId,
                semesterNumber: s.semesterNumber,
                name: s.name,
                startDate: new Date(s.startDate).toISOString().split('T')[0],
                endDate: new Date(s.endDate).toISOString().split('T')[0],
              });
              setIsSemModalOpen(true);
            }}
            className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[#53434B] dark:text-[#c7b9c1] hover:text-[#800021] cursor-pointer"
            title="Edit Semester"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleMasterActive('semesters', s, 'Semester')}
            className="px-2.5 py-1 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[11px] font-bold hover:border-[#800021] text-[#292126] dark:text-white cursor-pointer"
          >
            {s.isActive === false ? 'Activate' : 'Deactivate'}
          </button>
        </div>
      ),
    },
  ];

  // Columns for Sections Table
  const secColumns: Column<any>[] = [
    {
      key: 'name',
      header: 'Section Name',
      sortable: true,
      render: (s) => (
        <span className="font-bold text-xs text-[#292126] dark:text-white flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-[#800021] dark:text-[#f0abb9]" />
          <span>Section {s.name}</span>
        </span>
      ),
    },
    {
      key: 'batch',
      header: 'Cohort & Programme',
      render: (s) => (
        <span className="text-xs text-[#81747A] dark:text-[#a89aa1]">
          {s.batch?.programme?.code} • {s.batch?.name}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (s) => <StatusBadge status={s.isActive === false ? 'INACTIVE' : 'ACTIVE'} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (s) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingSection(s);
              setSectionForm({ batchId: s.batchId, name: s.name });
              setIsSectionModalOpen(true);
            }}
            className="p-1.5 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[#53434B] dark:text-[#c7b9c1] hover:text-[#800021] cursor-pointer"
            title="Edit Section"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleToggleMasterActive('sections', s, 'Section')}
            className="px-2.5 py-1 rounded-lg border border-[#EADDE0] dark:border-[#38232c] text-[11px] font-bold hover:border-[#800021] text-[#292126] dark:text-white cursor-pointer"
          >
            {s.isActive === false ? 'Activate' : 'Deactivate'}
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* 1. Header with Breadcrumbs & Modal Triggers */}
      <PageHeader
        title="Institutional Academic Masters"
        subtitle="Manage academic years, degree programmes, student cohorts, teaching semesters, and classroom sections."
        breadcrumbs={[{ label: 'Administration' }, { label: 'Academic Masters' }]}
        badge={
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021] flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#881144] dark:text-[#f0abb9]" />
            <span>Master Registry</span>
          </span>
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {activeTab === 'years' && (
              <button
                type="button"
                onClick={() => setIsYearModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Academic Year</span>
              </button>
            )}
            {activeTab === 'programmes' && (
              <button
                type="button"
                onClick={() => setIsProgModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Programme</span>
              </button>
            )}
            {activeTab === 'batches' && (
              <button
                type="button"
                onClick={() => setIsBatchModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Batch</span>
              </button>
            )}
            {activeTab === 'semesters' && (
              <button
                type="button"
                onClick={() => setIsSemModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Semester</span>
              </button>
            )}
            {activeTab === 'sections' && (
              <button
                type="button"
                onClick={() => setIsSectionModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Section</span>
              </button>
            )}
          </div>
        }
      />

      {/* 2. Top Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <StatCard
          title="Academic Years"
          value={academicYears.length}
          icon={Calendar}
          accentColor="burgundy"
        />
        <StatCard
          title="Programmes"
          value={programmes.length}
          icon={BookOpen}
          accentColor="wine"
        />
        <StatCard
          title="Batch Cohorts"
          value={batches.length}
          icon={GraduationCap}
          accentColor="emerald"
        />
        <StatCard
          title="Semesters"
          value={semesters.length}
          icon={Layers}
          accentColor="amber"
        />
        <StatCard
          title="Class Sections"
          value={sections.length}
          icon={Users}
          accentColor="slate"
        />
      </div>

      {/* 3. Navigation Tabs */}
      <Tabs
        tabs={[
          { id: 'years', label: 'Academic Years', icon: Calendar, count: academicYears.length },
          { id: 'programmes', label: 'Programmes', icon: BookOpen, count: programmes.length },
          { id: 'batches', label: 'Batches', icon: GraduationCap, count: batches.length },
          { id: 'semesters', label: 'Semesters', icon: Layers, count: semesters.length },
          { id: 'sections', label: 'Sections', icon: Users, count: sections.length },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as any)}
      />

      {/* 4. Tab DataTables */}
      {activeTab === 'years' && (
        <DataTable
          columns={yearColumns}
          data={academicYears}
          keyField="id"
          searchPlaceholder="Search academic years..."
        />
      )}

      {activeTab === 'programmes' && (
        <DataTable
          columns={progColumns}
          data={programmes}
          keyField="id"
          searchPlaceholder="Search programmes by code or name..."
          searchField={(p) => `${p.code} ${p.name} ${p.department || ''}`}
        />
      )}

      {activeTab === 'batches' && (
        <DataTable
          columns={batchColumns}
          data={batches}
          keyField="id"
          searchPlaceholder="Search batch cohorts..."
          searchField={(b) => `${b.name} ${b.programme?.code || ''} ${b.programme?.name || ''}`}
        />
      )}

      {activeTab === 'semesters' && (
        <DataTable
          columns={semColumns}
          data={semesters}
          keyField="id"
          searchPlaceholder="Search semesters..."
          searchField={(s) => `${s.name} ${s.academicYear?.name || ''}`}
        />
      )}

      {activeTab === 'sections' && (
        <DataTable
          columns={secColumns}
          data={sections}
          keyField="id"
          searchPlaceholder="Search sections..."
          searchField={(s) => `${s.name} ${s.batch?.name || ''} ${s.batch?.programme?.code || ''}`}
        />
      )}

      {/* Modal 1: Academic Year */}
      <Modal
        isOpen={isYearModalOpen}
        onClose={() => {
          setIsYearModalOpen(false);
          setEditingYear(null);
        }}
        title={editingYear ? 'Edit Academic Year' : 'Create Academic Year'}
      >
        <form onSubmit={handleCreateYear} className="space-y-4">
          <FormField
            label="Academic Year Label"
            required
            value={yearForm.name}
            onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
            placeholder="e.g. 2026–2027"
          />
          <FormField
            label="Cycle Start Date"
            type="date"
            required
            value={yearForm.startDate}
            onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
          />
          <FormField
            label="Cycle End Date"
            type="date"
            required
            value={yearForm.endDate}
            onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsYearModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit" isLoading={isSubmitting}>
              {editingYear ? 'Update Academic Year' : 'Create Academic Year'}
            </LoadingButton>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Programme */}
      <Modal
        isOpen={isProgModalOpen}
        onClose={() => {
          setIsProgModalOpen(false);
          setEditingProg(null);
        }}
        title={editingProg ? 'Edit Degree Programme' : 'Add Degree Programme'}
      >
        <form onSubmit={handleCreateProg} className="space-y-4">
          <FormField
            label="Programme Code"
            required
            value={progForm.code}
            onChange={(e) => setProgForm({ ...progForm, code: e.target.value.toUpperCase() })}
            placeholder="e.g. BCA, B.Sc CS"
          />
          <FormField
            label="Full Degree Name"
            required
            value={progForm.name}
            onChange={(e) => setProgForm({ ...progForm, name: e.target.value })}
            placeholder="e.g. Bachelor of Computer Applications"
          />
          <FormField
            label="Department / Faculty"
            value={progForm.department}
            onChange={(e) => setProgForm({ ...progForm, department: e.target.value })}
            placeholder="e.g. School of Computing & IT"
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsProgModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit" isLoading={isSubmitting}>
              {editingProg ? 'Update Programme' : 'Save Programme'}
            </LoadingButton>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Batch */}
      <Modal
        isOpen={isBatchModalOpen}
        onClose={() => {
          setIsBatchModalOpen(false);
          setEditingBatch(null);
        }}
        title={editingBatch ? 'Edit Batch Cohort' : 'Configure Batch Cohort'}
      >
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <SelectField
            label="Parent Degree Programme"
            required
            value={batchForm.programmeId}
            onChange={(e) => setBatchForm({ ...batchForm, programmeId: e.target.value })}
            options={programmes.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
            placeholder="-- Select Programme --"
          />
          <FormField
            label="Batch Cohort Range"
            required
            value={batchForm.name}
            onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
            placeholder="e.g. 2026–2029"
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsBatchModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit" isLoading={isSubmitting}>
              {editingBatch ? 'Update Batch' : 'Create Batch'}
            </LoadingButton>
          </div>
        </form>
      </Modal>

      {/* Modal 4: Semester */}
      <Modal
        isOpen={isSemModalOpen}
        onClose={() => {
          setIsSemModalOpen(false);
          setEditingSem(null);
        }}
        title={editingSem ? 'Edit Teaching Semester' : 'Configure Teaching Semester'}
      >
        <form onSubmit={handleCreateSemester} className="space-y-4">
          <SelectField
            label="Target Academic Year"
            required
            value={semForm.academicYearId}
            onChange={(e) => setSemForm({ ...semForm, academicYearId: e.target.value })}
            options={academicYears.map((y) => ({ value: y.id, label: y.name }))}
            placeholder="-- Select Academic Year --"
          />
          <SelectField
            label="Semester Number"
            required
            value={semForm.semesterNumber}
            onChange={(e) => setSemForm({ ...semForm, semesterNumber: Number(e.target.value) })}
            options={[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: `Semester ${n}` }))}
          />
          <FormField
            label="Semester Label"
            required
            value={semForm.name}
            onChange={(e) => setSemForm({ ...semForm, name: e.target.value })}
            placeholder="e.g. Semester 1 (Odd 2026)"
          />
          <FormField
            label="Instruction Start Date"
            type="date"
            required
            value={semForm.startDate}
            onChange={(e) => setSemForm({ ...semForm, startDate: e.target.value })}
          />
          <FormField
            label="Instruction End Date"
            type="date"
            required
            value={semForm.endDate}
            onChange={(e) => setSemForm({ ...semForm, endDate: e.target.value })}
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsSemModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit" isLoading={isSubmitting}>
              {editingSem ? 'Update Semester' : 'Save Semester'}
            </LoadingButton>
          </div>
        </form>
      </Modal>

      {/* Modal 5: Section */}
      <Modal
        isOpen={isSectionModalOpen}
        onClose={() => {
          setIsSectionModalOpen(false);
          setEditingSection(null);
        }}
        title={editingSection ? 'Edit Classroom Section' : 'Add Classroom Section'}
      >
        <form onSubmit={handleCreateSection} className="space-y-4">
          <SelectField
            label="Target Batch Cohort"
            required
            value={sectionForm.batchId}
            onChange={(e) => setSectionForm({ ...sectionForm, batchId: e.target.value })}
            options={batches.map((b) => ({
              value: b.id,
              label: `${b.programme?.code || 'Degree'} — ${b.name}`,
            }))}
            placeholder="-- Select Batch --"
          />
          <FormField
            label="Section Identifier"
            required
            value={sectionForm.name}
            onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
            placeholder="e.g. A, B, Section C"
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsSectionModalOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit" isLoading={isSubmitting}>
              {editingSection ? 'Update Section' : 'Create Section'}
            </LoadingButton>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default MastersPage;
