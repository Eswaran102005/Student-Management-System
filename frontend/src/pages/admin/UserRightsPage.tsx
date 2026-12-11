import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Plus,
  Users,
  Grid,
  Layers,
  Check,
  X,
  Search,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Shield,
  UserCheck,
  Sliders,
  CheckSquare,
  Square,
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

export const UserRightsPage: React.FC = () => {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<'matrix' | 'users' | 'roles' | 'modules'>('matrix');
  const [isLoading, setIsLoading] = useState(false);

  // Data states
  const [modules, setModules] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [permissions, setPermissions] = useState<any[]>([]);

  // Modals
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [isAddRoleOpen, setIsAddRoleOpen] = useState(false);
  const [isAddModuleOpen, setIsAddModuleOpen] = useState(false);

  // New User Form State
  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    password: '',
    roleId: '',
    contactNo: '',
  });

  // New Role Form State
  const [newRole, setNewRole] = useState({ name: '', description: '' });

  // New Module Form State
  const [newModule, setNewModule] = useState({ name: '', code: '', menuOrder: 0, icon: 'LayoutDashboard' });

  // Fetch initial data
  useEffect(() => {
    fetchModulesAndRoles();
    fetchUsers();
  }, []);

  const fetchModulesAndRoles = async () => {
    try {
      const [modRes, roleRes] = await Promise.all([
        api.get('/rbac/modules'),
        api.get('/rbac/roles'),
      ]);
      if (modRes.data.success) setModules(modRes.data.data);
      if (roleRes.data.success) {
        setRoles(roleRes.data.data);
        if (roleRes.data.data.length > 0 && !selectedRoleId) {
          setSelectedRoleId(roleRes.data.data[0].id);
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch RBAC data:', err);
      toast.error('Data Load Error', 'Could not fetch modules and roles.');
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get('/rbac/users');
      if (res.data.success) setUsers(res.data.data.users);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  };

  // Fetch role permissions when role changes
  useEffect(() => {
    if (!selectedRoleId || modules.length === 0) return;
    const fetchPerms = async () => {
      setIsLoading(true);
      try {
        const res = await api.get(`/rbac/permissions/${selectedRoleId}`);
        if (res.data.success) {
          const rolePerms = res.data.data.permissions || [];
          const merged = modules.map((m) => {
            const existing = rolePerms.find((p: any) => p.moduleId === m.id);
            return {
              moduleId: m.id,
              moduleName: m.name,
              moduleCode: m.code,
              canView: existing?.canView ?? false,
              canCreate: existing?.canCreate ?? false,
              canEdit: existing?.canEdit ?? false,
              canDelete: existing?.canDelete ?? false,
              canExport: existing?.canExport ?? false,
              canApprove: existing?.canApprove ?? false,
              otherRights: existing?.otherRights ?? '',
            };
          });
          setPermissions(merged);
        }
      } catch (err) {
        console.error('Failed to load permissions:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPerms();
  }, [selectedRoleId, modules]);

  const handlePermissionToggle = (index: number, field: string) => {
    setPermissions((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        [field]: !updated[index][field],
      };
      return updated;
    });
  };

  const handleToggleAllForAction = (field: string) => {
    const allChecked = permissions.every((p) => p[field]);
    setPermissions((prev) =>
      prev.map((p) => ({
        ...p,
        [field]: !allChecked,
      }))
    );
  };

  const handleSavePermissions = async () => {
    setIsLoading(true);
    try {
      const payload = permissions.map((p) => ({
        moduleId: p.moduleId,
        canView: p.canView,
        canCreate: p.canCreate,
        canEdit: p.canEdit,
        canDelete: p.canDelete,
        canExport: p.canExport,
        canApprove: p.canApprove,
        otherRights: p.otherRights,
      }));

      const res = await api.put(`/rbac/permissions/${selectedRoleId}`, { permissions: payload });
      if (res.data.success) {
        toast.success('Matrix Saved', 'Permissions matrix updated and propagated.');
      }
    } catch (err: any) {
      toast.error('Save Failed', err.response?.data?.message || 'Failed to save permissions');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/rbac/users', newUser);
      if (res.data.success) {
        setIsAddUserOpen(false);
        setNewUser({ fullName: '', email: '', password: '', roleId: '', contactNo: '' });
        fetchUsers();
        toast.success('User Created', `User ${newUser.fullName} added successfully.`);
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to create user');
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/rbac/roles', newRole);
      if (res.data.success) {
        setIsAddRoleOpen(false);
        setNewRole({ name: '', description: '' });
        fetchModulesAndRoles();
        toast.success('Role Created', `Role ${newRole.name} successfully created.`);
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to create role');
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/rbac/modules', newModule);
      if (res.data.success) {
        setIsAddModuleOpen(false);
        setNewModule({ name: '', code: '', menuOrder: 0, icon: 'LayoutDashboard' });
        fetchModulesAndRoles();
        toast.success('Module Created', `Module ${newModule.name} added to catalog.`);
      }
    } catch (err: any) {
      toast.error('Error', err.response?.data?.message || 'Failed to create module');
    }
  };

  // Columns for Users Table
  const userColumns: Column<any>[] = [
    {
      key: 'fullName',
      header: 'User Name',
      sortable: true,
      render: (u) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] font-bold text-xs flex items-center justify-center shrink-0">
            {u.fullName?.charAt(0) || 'U'}
          </div>
          <div>
            <div className="font-extrabold text-xs text-[#292126] dark:text-white">{u.fullName}</div>
            <div className="text-[10px] text-[#81747A] dark:text-[#a89aa1]">{u.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Assigned Role',
      sortable: true,
      render: (u) => (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fdf2f4] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021]">
          {u.role?.name || 'Staff'}
        </span>
      ),
    },
    {
      key: 'contactNo',
      header: 'Contact Number',
      render: (u) => <span className="font-mono text-xs">{u.contactNo || '—'}</span>,
    },
    {
      key: 'status',
      header: 'Account Status',
      render: (u) => <StatusBadge status={u.status || 'ACTIVE'} size="sm" />,
    },
  ];

  // Columns for Roles Table
  const roleColumns: Column<any>[] = [
    {
      key: 'name',
      header: 'Role Name',
      sortable: true,
      render: (r) => (
        <div className="font-bold text-xs text-[#292126] dark:text-white flex items-center gap-2">
          <Shield className="w-3.5 h-3.5 text-[#800021] dark:text-[#f0abb9]" />
          <span>{r.name}</span>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Role Scope & Description',
      render: (r) => <span className="text-xs text-[#81747A] dark:text-[#a89aa1]">{r.description || 'Institutional access role'}</span>,
    },
    {
      key: 'usersCount',
      header: 'Assigned Users',
      render: (r) => {
        const count = users.filter((u) => u.roleId === r.id || u.role?.id === r.id).length;
        return (
          <span className="font-bold text-xs tnum text-[#800021] dark:text-[#f0abb9]">
            {count} {count === 1 ? 'user' : 'users'}
          </span>
        );
      },
    },
  ];

  // Columns for Modules Table
  const moduleColumns: Column<any>[] = [
    {
      key: 'name',
      header: 'Module Name',
      sortable: true,
      render: (m) => (
        <div>
          <div className="font-bold text-xs text-[#292126] dark:text-white">{m.name}</div>
          <div className="text-[10px] font-mono text-[#81747A]">{m.code}</div>
        </div>
      ),
    },
    {
      key: 'menuOrder',
      header: 'Menu Order',
      sortable: true,
      render: (m) => <span className="font-bold font-mono text-xs">{m.menuOrder ?? 1}</span>,
    },
    {
      key: 'icon',
      header: 'Icon Code',
      render: (m) => <span className="font-mono text-[11px] text-[#81747A]">{m.icon || 'LayoutDashboard'}</span>,
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 text-left">
      {/* 1. Header with Breadcrumbs & Action Buttons */}
      <PageHeader
        title="User Rights & Access Control"
        subtitle="Configure system modules, custom institutional roles, user credentials, and fine-grained RBAC matrix permissions."
        breadcrumbs={[{ label: 'Administration' }, { label: 'User Rights Matrix' }]}
        badge={
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#fbe6e9] dark:bg-[#400010] text-[#800021] dark:text-[#f0abb9] border border-[#f0abb9] dark:border-[#800021] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#881144] dark:text-[#f0abb9]" />
            <span>RBAC Protected</span>
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddUserOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#800021] hover:bg-[#6d0722] text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add User</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddRoleOpen(true)}
              className="px-3.5 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-xs font-bold text-[#81747A] dark:text-[#c7b9c1] hover:text-[#800021] dark:hover:text-[#f0abb9] hover:border-[#800021] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Role</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddModuleOpen(true)}
              className="px-3.5 py-2 rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] text-xs font-bold text-[#81747A] dark:text-[#c7b9c1] hover:text-[#800021] dark:hover:text-[#f0abb9] hover:border-[#800021] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Add Module</span>
            </button>
          </div>
        }
      />

      {/* 2. Top Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Users"
          value={users.length}
          subtitle="Staff & administrators"
          icon={Users}
          accentColor="burgundy"
        />
        <StatCard
          title="System Roles"
          value={roles.length}
          subtitle="RBAC security tiers"
          icon={Shield}
          accentColor="wine"
        />
        <StatCard
          title="Registered Modules"
          value={modules.length}
          subtitle="Protected feature routes"
          icon={Layers}
          accentColor="emerald"
        />
        <StatCard
          title="Active Target Role"
          value={roles.find((r) => r.id === selectedRoleId)?.name || 'Admin'}
          subtitle="Matrix currently loaded"
          icon={UserCheck}
          accentColor="slate"
        />
      </div>

      {/* 3. Navigation Tabs */}
      <Tabs
        tabs={[
          { id: 'matrix', label: 'Permission Matrix', icon: Grid },
          { id: 'users', label: `Users Directory`, icon: Users, count: users.length },
          { id: 'roles', label: `Roles`, icon: ShieldCheck, count: roles.length },
          { id: 'modules', label: `Modules`, icon: Layers, count: modules.length },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as any)}
      />

      {/* 4. Tab Contents */}
      {/* TAB 1: PERMISSION MATRIX */}
      {activeTab === 'matrix' && (
        <div className="p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EADDE0] dark:border-[#38232c]">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold uppercase tracking-wider text-[#81747A] dark:text-[#a89aa1]">
                Target Role:
              </label>
              <select
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
                className="rounded-xl border border-[#EADDE0] dark:border-[#38232c] bg-[#FFF8F6] dark:bg-[#140D11] px-3.5 py-2 text-xs font-bold text-[#292126] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#800021]/20"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <LoadingButton
              variant="primary"
              size="sm"
              icon={<Save className="w-4 h-4" />}
              onClick={handleSavePermissions}
              isLoading={isLoading}
            >
              Save Permission Matrix
            </LoadingButton>
          </div>

          <div className="overflow-x-auto border border-[#EADDE0] dark:border-[#38232c] rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF8F6] dark:bg-[#140D11] text-[#81747A] dark:text-[#a89aa1] font-bold uppercase tracking-wider border-b border-[#EADDE0] dark:border-[#38232c]">
                <tr>
                  <th className="py-3.5 px-4">Module Name</th>
                  {['canView', 'canCreate', 'canEdit', 'canDelete', 'canExport', 'canApprove'].map((action) => {
                    const label = action.replace('can', '');
                    return (
                      <th
                        key={action}
                        onClick={() => handleToggleAllForAction(action)}
                        className="py-3.5 px-4 text-center cursor-pointer hover:text-[#800021] dark:hover:text-[#f0abb9] transition-colors"
                        title={`Click to toggle all ${label}`}
                      >
                        {label}
                      </th>
                    );
                  })}
                  <th className="py-3.5 px-4">Other Rights</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EADDE0]/60 dark:divide-[#38232c]/60 text-[#292126] dark:text-white">
                {permissions.map((p, idx) => (
                  <tr key={p.moduleId} className="hover:bg-[#FFF8F6]/60 dark:hover:bg-[#271a21]/50 transition-colors">
                    <td className="py-3.5 px-4 font-bold">
                      <div>{p.moduleName}</div>
                      <span className="text-[10px] text-[#81747A] dark:text-[#a89aa1] font-mono">{p.moduleCode}</span>
                    </td>
                    {['canView', 'canCreate', 'canEdit', 'canDelete', 'canExport', 'canApprove'].map((action) => (
                      <td key={action} className="py-3.5 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={!!p[action]}
                          onChange={() => handlePermissionToggle(idx, action)}
                          className="w-4 h-4 text-[#800021] rounded border-[#EADDE0] focus:ring-[#800021] cursor-pointer"
                        />
                      </td>
                    ))}
                    <td className="py-3.5 px-4">
                      <input
                        type="text"
                        value={p.otherRights || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPermissions((prev) => {
                            const updated = [...prev];
                            updated[idx].otherRights = val;
                            return updated;
                          });
                        }}
                        placeholder="e.g. override_lock"
                        className="px-2.5 py-1 text-xs rounded-lg border border-[#EADDE0] dark:border-[#38232c] bg-white dark:bg-[#1e151b] focus:outline-none focus:ring-1 focus:ring-[#800021]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: USERS DIRECTORY */}
      {activeTab === 'users' && (
        <DataTable
          columns={userColumns}
          data={users}
          keyField="id"
          searchPlaceholder="Search users by name, email, or role..."
          searchField={(u) => `${u.fullName} ${u.email} ${u.role?.name || ''}`}
        />
      )}

      {/* TAB 3: ROLES */}
      {activeTab === 'roles' && (
        <DataTable
          columns={roleColumns}
          data={roles}
          keyField="id"
          searchPlaceholder="Search roles..."
        />
      )}

      {/* TAB 4: MODULES */}
      {activeTab === 'modules' && (
        <DataTable
          columns={moduleColumns}
          data={modules}
          keyField="id"
          searchPlaceholder="Search modules..."
        />
      )}

      {/* Add User Modal */}
      <Modal isOpen={isAddUserOpen} onClose={() => setIsAddUserOpen(false)} title="Create New System User">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <FormField
            label="Full Name"
            required
            value={newUser.fullName}
            onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
            placeholder="Dr. John Smith"
          />
          <FormField
            label="Institutional Email"
            type="email"
            required
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            placeholder="john.smith@eduattend.edu"
          />
          <FormField
            label="Initial Password"
            type="password"
            required
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            placeholder="••••••••"
          />
          <SelectField
            label="Assign Security Role"
            required
            value={newUser.roleId}
            onChange={(e) => setNewUser({ ...newUser, roleId: e.target.value })}
            options={roles.map((r) => ({ value: r.id, label: r.name }))}
            placeholder="-- Select Role --"
          />
          <FormField
            label="Contact Number"
            value={newUser.contactNo}
            onChange={(e) => setNewUser({ ...newUser, contactNo: e.target.value })}
            placeholder="+91 98765 43210"
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsAddUserOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit">Create User</LoadingButton>
          </div>
        </form>
      </Modal>

      {/* Add Role Modal */}
      <Modal isOpen={isAddRoleOpen} onClose={() => setIsAddRoleOpen(false)} title="Add Custom Security Role">
        <form onSubmit={handleCreateRole} className="space-y-4">
          <FormField
            label="Role Name"
            required
            value={newRole.name}
            onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
            placeholder="e.g. Department Head"
          />
          <FormField
            label="Description / Scope"
            value={newRole.description}
            onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
            placeholder="Full view & edit access for department roster"
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsAddRoleOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit">Add Role</LoadingButton>
          </div>
        </form>
      </Modal>

      {/* Add Module Modal */}
      <Modal isOpen={isAddModuleOpen} onClose={() => setIsAddModuleOpen(false)} title="Register System Module">
        <form onSubmit={handleCreateModule} className="space-y-4">
          <FormField
            label="Module Name"
            required
            value={newModule.name}
            onChange={(e) => setNewModule({ ...newModule, name: e.target.value })}
            placeholder="e.g. Hostel Gate Pass"
          />
          <FormField
            label="Unique Code"
            required
            value={newModule.code}
            onChange={(e) => setNewModule({ ...newModule, code: e.target.value.toUpperCase() })}
            placeholder="HOSTEL_PASS"
          />
          <FormField
            label="Menu Order"
            type="number"
            value={newModule.menuOrder}
            onChange={(e) => setNewModule({ ...newModule, menuOrder: Number(e.target.value) })}
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
            <button
              type="button"
              onClick={() => setIsAddModuleOpen(false)}
              className="px-4 py-2 text-xs font-bold text-[#81747A]"
            >
              Cancel
            </button>
            <LoadingButton type="submit">Register Module</LoadingButton>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default UserRightsPage;
