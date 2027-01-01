'use client';

import { DateInput } from '@/components/ui/DateInput';
import { isCompanyAdmin } from '@/lib/companyAdmin';
import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { toast } from '../../../context/ToastContext';
import {
  Users,
  Search,
  Filter,
  Plus,
  Eye,
  EyeOff,
  FileText,
  Building,
  ShieldCheck,
  Briefcase,
  DollarSign,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Lock,
  Download,
  CheckCircle2,
  AlertCircle,
  X,
  Edit2,
  Trash2,
} from 'lucide-react';
import { Employee } from '../../../types/crm';
import { cn } from '../../../lib/utils';
import { UmaLoader } from '@/components/common/UmaLoader';

const COUNTRY_CODES = [
  { code: '+91', name: 'India (+91)', short: 'India', flag: '🇮🇳', digits: 10 },
  { code: '+1', name: 'United States (+1)', short: 'USA', flag: '🇺🇸', digits: 10 },
  { code: '+44', name: 'United Kingdom (+44)', short: 'UK', flag: '🇬🇧', digits: 10 },
  { code: '+971', name: 'United Arab Emirates (+971)', short: 'UAE', flag: '🇦🇪', digits: 9 },
  { code: '+966', name: 'Saudi Arabia (+966)', short: 'Saudi', flag: '🇸🇦', digits: 9 },
  { code: '+65', name: 'Singapore (+65)', short: 'Singapore', flag: '🇸🇬', digits: 8 },
  { code: '+49', name: 'Germany (+49)', short: 'Germany', flag: '🇩🇪', digits: 10 },
  { code: '+61', name: 'Australia (+61)', short: 'Australia', flag: '🇦🇺', digits: 9 },
  { code: '+1', name: 'Canada (+1)', short: 'Canada', flag: '🇨🇦', digits: 10 },
];

function EmployeeMasterContent() {
  const { availableEmployees, currentUser, departments, designations, salaryStructures, addEmployee, updateEmployee, updateEmployeePermissions, deleteEmployee, roles, employeeDocuments = [], employeeAppraisals = [], trainingPrograms = [], employeeAdvanceLoans = [], reimbursementExpenses = [] } = useERP();
  const searchParams = useSearchParams();

  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [activeTab, setActiveTab] = useState<'Overview' | 'Employment' | 'Attendance' | 'Leave' | 'Payroll' | 'Documents' | 'Performance' | 'Training' | 'Advances' | 'Expenses' | 'Activity'>('Overview');
  const [showAddModal, setShowAddModal] = useState(false);
  const [addSaving, setAddSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (searchParams?.get('add') === 'true' || searchParams?.get('openAdd') === 'true') {
      setShowAddModal(true);
    }
  }, [searchParams]);

  const todayStr = new Date().toISOString().split('T')[0];
  const now = new Date();
  const maxDobDate = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate());
  const maxDob = maxDobDate.toISOString().split('T')[0];

  const ALL_ERP_MODULES = [
    { id: 'crm', label: 'CRM & Sales' },
    { id: 'projects', label: 'Projects & Planning' },
    { id: 'design', label: 'Designer & BOM' },
    { id: 'purchase', label: 'Purchase & RFQ' },
    { id: 'store', label: 'Store & Inventory' },
    { id: 'production', label: 'Production & Shop Floor' },
    { id: 'quality', label: 'Quality Inspection' },
    { id: 'maintenance', label: 'Plant Maintenance' },
    { id: 'hr', label: 'HR & Payroll' },
    { id: 'accounting', label: 'Accounts & Finance' },
  ];

  const getDepartmentDefaultModules = (deptId: string): string[] => {
    const dept = departments.find(d => d.id === deptId || (d.departmentName || d.name || '').toLowerCase() === deptId?.toLowerCase());
    if (dept?.assignedModules && Array.isArray(dept.assignedModules) && dept.assignedModules.length > 0) {
      return [...dept.assignedModules];
    }
    const name = (dept?.departmentName || dept?.name || deptId || '').toLowerCase();
    if (name.includes('crm') || name.includes('sales')) return ['crm'];
    if (name.includes('project')) return ['projects'];
    if (name.includes('design') || name.includes('eng')) return ['design'];
    if (name.includes('purch') || name.includes('procure')) return ['purchase'];
    if (name.includes('store') || name.includes('wareh') || name.includes('inven')) return ['store'];
    if (name.includes('prod') || name.includes('mfg') || name.includes('fabric')) return ['production'];
    if (name.includes('qual') || name.includes('qc') || name.includes('qa')) return ['quality'];
    if (name.includes('maint')) return ['maintenance'];
    if (name.includes('hr') || name.includes('personnel') || name.includes('admin')) return ['hr'];
    if (name.includes('account') || name.includes('fin')) return ['accounting'];
    return ['production'];
  };

  const defaultForm = {
    firstName: '',
    lastName: '',
    gender: 'male' as 'male' | 'female' | 'other',
    dob: '',
    countryCode: '+91',
    mobile: '',
    email: '',
    address: '',
    departmentId: departments[0]?.id || '',
    departmentName: departments[0]?.departmentName || '',
    designation: '',
    roleId: '',
    roleName: '',
    roleType: 'employee' as 'super_admin' | 'admin' | 'department_manager' | 'employee',
    dataScope: 'department' as 'own' | 'assigned' | 'department' | 'all',
    assignedModules: ['production'] as string[],
    canAssignTasks: false,
    canApproveLeaves: false,
    canManageAttendance: false,
    canExportData: false,
    joiningDate: todayStr,
    employmentType: 'full_time' as 'full_time' | 'contract' | 'probation',
    status: 'Active',
    username: '',
    password: '',
  };
  const [addForm, setAddForm] = useState(defaultForm);
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [isEditSaving, setIsEditSaving] = useState(false);

  const [attMonth, setAttMonth] = useState('09');
  const [attYear, setAttYear] = useState('2026');
  const [attPage, setAttPage] = useState(1);

  const nameRegex = new RegExp("^[\\p{L}\\p{M}\\s.'-]+$", 'u');
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  const getDeptDesignations = (deptIdOrName: string): string[] => {
    const dept = departments.find(d => d.id === deptIdOrName || (d.departmentName || d.name || '').toLowerCase() === deptIdOrName?.toLowerCase());
    const deptName = dept?.departmentName || dept?.name || deptIdOrName;
    const list = designations.filter(d =>
      d.department?.toLowerCase() === deptName?.toLowerCase() ||
      (dept && d.department?.toLowerCase() === dept.name?.toLowerCase()) ||
      (dept && d.department?.toLowerCase() === dept.code?.toLowerCase())
    );
    if (list.length > 0) return Array.from(new Set(list.map(d => d.designationName)));

    const fallbackMap: Record<string, string[]> = {
      'Production': ['Production Manager', 'Shop Floor Supervisor', 'Senior CNC Operator', 'Fabricator & Welder', 'Assembly Technician'],
      'Accounting': ['Chief Accountant', 'Senior Financial Analyst', 'Accounts Executive', 'Billing & GST Officer', 'Auditor'],
      'Finance': ['Chief Accountant', 'Senior Financial Analyst', 'Accounts Executive', 'Billing & GST Officer'],
      'HR': ['HR Manager', 'Talent Acquisition Executive', 'Payroll Specialist', 'HR Operations Officer'],
      'Payroll': ['HR Manager', 'Payroll Specialist', 'HR Operations Officer'],
      'Design': ['Lead Design Engineer', 'SolidWorks CAD Modeler', 'BOM & Drafting Engineer', 'R&D Specialist'],
      'Engineering': ['Lead Design Engineer', 'SolidWorks CAD Modeler', 'BOM & Drafting Engineer'],
      'Store': ['Warehouse Manager', 'Inventory Controller', 'Store Supervisor', 'Material Handler'],
      'Warehouse': ['Warehouse Manager', 'Inventory Controller', 'Store Supervisor'],
      'Purchase': ['Purchase Manager', 'Procurement Executive', 'Vendor Coordinator', 'Sourcing Lead'],
      'Maintenance': ['Maintenance Head', 'Plant Electrician', 'Mechanical Fitter', 'Field Service Engineer'],
      'Quality': ['Quality Assurance Manager', 'QC Inspector', 'NDT Testing Specialist'],
      'CRM': ['Sales Manager', 'Business Development Executive', 'Client Relationship Officer'],
      'Sales': ['Sales Manager', 'Business Development Executive', 'Client Relationship Officer'],
    };

    for (const [k, v] of Object.entries(fallbackMap)) {
      if (deptName?.toLowerCase().includes(k.toLowerCase())) return v;
    }
    return ['Department Executive', 'Senior Associate', 'Staff Specialist', 'Officer'];
  };

  const validateAddEmployee = () => {
    const errs: Record<string, string> = {};
    const firstNameTrim = addForm.firstName.trim();
    if (!firstNameTrim) {
      errs.firstName = 'First name is required.';
    } else if (!nameRegex.test(firstNameTrim)) {
      errs.firstName = 'First name can only contain letters.';
    } else if (firstNameTrim.length < 2) {
      errs.firstName = 'First name must be at least 2 characters.';
    } else if (firstNameTrim.length > 50) {
      errs.firstName = 'First name cannot exceed 50 characters.';
    }

    const lastNameTrim = addForm.lastName.trim();
    if (!lastNameTrim) {
      errs.lastName = 'Last name is required.';
    } else if (!nameRegex.test(lastNameTrim)) {
      errs.lastName = 'Last name can only contain letters.';
    } else if (lastNameTrim.length < 2) {
      errs.lastName = 'Last name must be at least 2 characters.';
    } else if (lastNameTrim.length > 50) {
      errs.lastName = 'Last name cannot exceed 50 characters.';
    }

    // Date of Birth validations (Exact requirement messages)
    if (!addForm.dob) {
      errs.dob = 'Please select the date of birth.';
    } else {
      const dobTime = new Date(addForm.dob).getTime();
      if (isNaN(dobTime)) {
        errs.dob = 'Please enter a valid date of birth.';
      } else {
        const dobDate = new Date(addForm.dob);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (dobDate > today) {
          errs.dob = 'The date of birth cannot be a future date.';
        } else {
          let age = today.getFullYear() - dobDate.getFullYear();
          const m = today.getMonth() - dobDate.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) {
            age--;
          }

          if (age < 18) {
            errs.dob = 'The employee must be at least 18 years old to be hired.';
          } else if (age > 60) {
            errs.dob = 'The employee cannot be older than 60 years at the time of hiring.';
          }
        }
      }
    }

    // Country code & Mobile validation
    if (!addForm.countryCode) {
      errs.mobile = 'Please select a country code.';
    } else if (!addForm.mobile || !addForm.mobile.trim()) {
      errs.mobile = 'Please enter the mobile number.';
    } else if (!/^\d+$/.test(addForm.mobile.trim())) {
      errs.mobile = 'The mobile number must contain digits only.';
    } else {
      const cleanMobile = addForm.mobile.trim();
      if (addForm.countryCode === '+91') {
        if (cleanMobile.length !== 10) {
          errs.mobile = 'The mobile number must be exactly 10 digits for the selected country.';
        } else if (!/^[6-9]/.test(cleanMobile)) {
          errs.mobile = 'Please enter a valid mobile number that starts with 6, 7, 8, or 9.';
        }
      } else {
        const expectedCountry = COUNTRY_CODES.find(c => c.code === addForm.countryCode);
        if (expectedCountry && cleanMobile.length !== expectedCountry.digits) {
          errs.mobile = `The mobile number must be exactly ${expectedCountry.digits} digits for the selected country.`;
        }
      }
    }

    const emailTrim = addForm.email.trim();
    if (!emailTrim) {
      errs.email = 'Email address is required.';
    } else if (!emailRegex.test(emailTrim)) {
      errs.email = 'Enter a valid email with a domain (e.g. employee@uma.com).';
    }

    // Department & Designation / Vacancy validation
    if (!addForm.departmentId) {
      errs.departmentId = 'Please select a department before choosing a designation.';
    }

    const deptDesignationList = addForm.departmentId ? getDeptDesignations(addForm.departmentId) : [];

    if (!addForm.designation.trim()) {
      if (!addForm.departmentId) {
        errs.designation = 'Please select a department before choosing a designation.';
      } else if (deptDesignationList.length === 0) {
        errs.designation = 'There are no open vacancies in the selected department.';
      } else {
        errs.designation = 'Please select a designation from the list.';
      }
    } else if (deptDesignationList.length > 0 && !deptDesignationList.includes(addForm.designation.trim())) {
      errs.designation = 'The selected designation is not valid. Please choose an open vacancy from the list.';
    }

    // Residential Address validation
    const addressTrim = addForm.address.trim();
    if (!addressTrim) {
      errs.address = 'Please enter the residential address.';
    } else if (addressTrim.length < 10) {
      errs.address = 'The address must be at least 10 characters long.';
    } else if (addressTrim.length > 250) {
      errs.address = 'The address cannot be more than 250 characters.';
    } else if (!/[a-zA-Z0-9]/.test(addressTrim) || !/[a-zA-Z]/.test(addressTrim)) {
      errs.address = 'Please enter a valid address.';
    }

    // Joining Date validation rules
    if (!addForm.joiningDate) {
      errs.joiningDate = 'Please select the joining date.';
    } else {
      const joinTime = new Date(addForm.joiningDate).getTime();
      if (isNaN(joinTime)) {
        errs.joiningDate = 'Please enter a valid date.';
      } else if (!addForm.dob) {
        errs.joiningDate = 'Please enter the date of birth before selecting the joining date.';
      } else {
        const dobDate = new Date(addForm.dob);
        const eighteenYearsAfterDob = new Date(dobDate.getFullYear() + 18, dobDate.getMonth(), dobDate.getDate());
        const joinDateObj = new Date(addForm.joiningDate);
        if (joinDateObj < eighteenYearsAfterDob) {
          errs.joiningDate = 'The employee must be at least 18 years old on the joining date.';
        } else {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const thirtyDaysAgo = new Date(today);
          thirtyDaysAgo.setDate(today.getDate() - 30);
          const thirtyDaysFuture = new Date(today);
          thirtyDaysFuture.setDate(today.getDate() + 30);

          if (joinDateObj < thirtyDaysAgo) {
            errs.joiningDate = 'The joining date cannot be more than 30 days in the past.';
          } else if (joinDateObj > thirtyDaysFuture) {
            errs.joiningDate = 'The joining date cannot be more than 30 days in the future.';
          }
        }
      }
    }

    if (!addForm.username.trim()) errs.username = 'Username is required.';
    if (!addForm.password) {
      errs.password = 'Password is required.';
    } else if (addForm.password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    }

    setAddErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateEditEmployee = () => {
    if (!editingEmployee) return false;
    const errs: Record<string, string> = {};
    const firstNameTrim = (editingEmployee.firstName || '').trim();
    if (!firstNameTrim) {
      errs.firstName = 'First name is required.';
    } else if (!nameRegex.test(firstNameTrim)) {
      errs.firstName = 'First name can only contain letters.';
    } else if (firstNameTrim.length < 2) {
      errs.firstName = 'First name must be at least 2 characters.';
    } else if (firstNameTrim.length > 50) {
      errs.firstName = 'First name cannot exceed 50 characters.';
    }

    const lastNameTrim = (editingEmployee.lastName || '').trim();
    if (!lastNameTrim) {
      errs.lastName = 'Last name is required.';
    } else if (!nameRegex.test(lastNameTrim)) {
      errs.lastName = 'Last name can only contain letters.';
    } else if (lastNameTrim.length < 2) {
      errs.lastName = 'Last name must be at least 2 characters.';
    } else if (lastNameTrim.length > 50) {
      errs.lastName = 'Last name cannot exceed 50 characters.';
    }

    const cleanMobile = (editingEmployee.mobile || editingEmployee.phone || '').replace(/\D/g, '');
    if (!cleanMobile) {
      errs.mobile = 'Mobile number is required.';
    } else if (cleanMobile.length !== 10) {
      errs.mobile = 'Mobile number must be exactly 10 digits.';
    } else if (availableEmployees.some((e) => e.id !== editingEmployee.id && (e.mobile || e.phone || '').replace(/\D/g, '') === cleanMobile)) {
      errs.mobile = 'An employee with this mobile number already exists.';
    }

    const emailTrim = (editingEmployee.email || '').trim();
    if (!emailTrim) {
      errs.email = 'Email address is required.';
    } else if (!emailRegex.test(emailTrim)) {
      errs.email = 'Enter a valid email with a domain (e.g. employee@uma.com).';
    } else if (availableEmployees.some((e) => e.id !== editingEmployee.id && (e.email || '').trim().toLowerCase() === emailTrim.toLowerCase())) {
      errs.email = 'An employee with this email address already exists.';
    }

    setEditErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateAddEmployee()) return;

    setAddSaving(true);
    try {
      const selectedDept = departments.find((d) => d.id === addForm.departmentId);
      const ok = await addEmployee({
        ...addForm,
        erpLogin: true,
        status: String(addForm.status || 'active').toLowerCase(),
        mobile: addForm.mobile.replace(/\D/g, '').slice(0, 10),
        email: addForm.email.trim(),
        name: `${addForm.firstName} ${addForm.lastName}`.trim(),
        departmentName: selectedDept?.departmentName || addForm.departmentId,
        department: selectedDept?.departmentName || addForm.departmentId,
        phone: addForm.mobile.replace(/\D/g, '').slice(0, 10),
        joinedDate: addForm.joiningDate,
        roleName: addForm.roleName || addForm.designation,
        role: addForm.roleName || addForm.designation,
      } as Omit<Employee, 'id'>);
      if (!ok) return;
      setAddForm(defaultForm);
      setAddErrors({});
      setShowAddModal(false);
      toast.success('Employee profile & login created successfully!');
    } finally {
      setAddSaving(false);
    }
  };

  const canViewSensitiveData = currentUser?.role === 'Super Admin' || currentUser?.role === 'HR Manager' || currentUser?.role === 'Admin';

  const getEmpName = (emp: Employee) => emp.name || `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || 'Staff';
  const getEmpDept = (emp: Employee) => emp.department || emp.departmentName || 'Production';

  const normalizeStr = (s?: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const deduplicatedEmployees = React.useMemo(() => {
    const map = new Map<string, Employee>();
    for (const emp of availableEmployees) {
      if (!emp || isCompanyAdmin(emp)) continue; // admins are not staff
      const key = (emp.id && emp.id.trim() && emp.id.trim() !== '-') ? emp.id.trim() : (emp.username || emp.email || emp.name || 'emp');
      if (!map.has(key)) {
        map.set(key, emp);
      }
    }
    return Array.from(map.values());
  }, [availableEmployees]);

  const filteredEmployees = deduplicatedEmployees.filter((emp) => {
    const name = getEmpName(emp);
    const dept = getEmpDept(emp);
    const matchesSearch =
      !searchTerm?.trim() || (
        name?.toLowerCase().includes(searchTerm?.toLowerCase()) ||
        emp.email?.toLowerCase().includes(searchTerm?.toLowerCase()) ||
        (emp.phone || emp.mobile || '').includes(searchTerm) ||
        dept?.toLowerCase().includes(searchTerm?.toLowerCase()) ||
        (emp.id || '').toLowerCase().includes(searchTerm?.toLowerCase())
      );

    let matchesDept = true;
    if (departmentFilter && departmentFilter !== 'ALL' && departmentFilter !== 'All Departments') {
      const normFilter = normalizeStr(departmentFilter);
      const normEmpDept = normalizeStr(dept);
      const normDeptId = normalizeStr(emp.departmentId);
      matchesDept =
        normEmpDept === normFilter ||
        normEmpDept.includes(normFilter) ||
        normFilter.includes(normEmpDept) ||
        normDeptId === normFilter ||
        normDeptId.includes(normFilter);
    }

    return matchesSearch && matchesDept;
  });

  const router = useRouter();

  const columns: ERPColumn<Employee>[] = [
    {
      key: 'id',
      header: 'EMP ID',
      isCodeLink: true,
      onCodeClick: (emp) => {
        setSelectedEmployee(emp);
        setActiveTab('Overview');
      },
    },
    {
      key: 'name',
      header: 'EMPLOYEE NAME',
      cell: (emp) => {
        const empName = getEmpName(emp);
        return (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-crm-brand-50 text-crm-brand-700 font-bold text-xs flex items-center justify-center shrink-0">
              {empName.charAt(0)}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-slate-800 truncate">{empName}</div>
              <div className="text-[11px] text-slate-400">@{emp.username || emp.id}</div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'department',
      header: 'DEPARTMENT & DESIGNATION',
      cell: (emp) => {
        const empDept = getEmpDept(emp);
        return (
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-medium text-slate-800 text-xs">{empDept}</span>
              {emp.roleType === 'super_admin' ? (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700">Super Admin</span>
              ) : emp.roleType === 'admin' ? (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700">Admin</span>
              ) : emp.roleType === 'department_manager' ? (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-700">Dept Mgr</span>
              ) : (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">Staff</span>
              )}
            </div>
            <div className="text-[11px] text-purple-600 font-semibold">{emp.role || emp.roleName || emp.designation || 'Staff'}</div>
          </div>
        );
      },
    },
    {
      key: 'contact',
      header: 'CONTACT INFO',
      cell: (emp) => (
        <div className="text-xs text-slate-600 space-y-0.5">
          <div className="truncate">{emp.email}</div>
          <div className="text-slate-400">{emp.phone || emp.mobile || '-'}</div>
        </div>
      ),
    },
    {
      key: 'joiningDate',
      header: 'JOINING DATE',
      cell: (emp) => (
        <span className="text-xs text-slate-600 font-mono">
          {emp.joinedDate || emp.joiningDate || '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'STATUS',
      cell: (emp) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            emp.status === 'Active'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {emp.status || 'Active'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Department Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Filter className="w-4 h-4 text-purple-600" />
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Department Scope:</span>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:border-purple-500 cursor-pointer"
          >
            <option value="ALL">All Departments ({deduplicatedEmployees.length})</option>
            {departments.map((d) => (
              <option key={d.id} value={d.departmentName || d.name}>
                {d.departmentName || d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="text-xs text-slate-500">
          Showing <span className="font-bold text-slate-800">{filteredEmployees.length}</span> staff records
        </div>
      </div>

      <ERPListPageLayout<Employee>
        breadcrumbs={['DASHBOARD', 'HR & PAYROLL', 'EMPLOYEE MASTER']}
        title="Employee Master"
        columns={columns}
        data={filteredEmployees}
        searchPlaceholder="Search employee by name, email, phone, ID..."
        addNewLabel="Add Employee Profile"
        addNewHref="/hr/employees/add"
        onExport={() => {
          const csv = [
            'ID,Name,Department,Designation,Email,Mobile,Status,Joining Date',
            ...filteredEmployees.map(
              e => `"${e.id}","${getEmpName(e)}","${getEmpDept(e)}","${e.designation || e.role || ''}","${e.email}","${e.mobile || e.phone || ''}","${e.status || 'Active'}","${e.joinedDate || e.joiningDate || ''}"`
            )
          ].join('\n');
          const blob = new Blob([csv], { type: 'text/csv' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `employee_master_${new Date().toISOString().slice(0, 10)}.csv`;
          a.click();
        }}
        onEdit={(emp: Employee) => router.push(`/hr/employees/${emp.id}/edit`)}
        onDelete={(emp: Employee) => {
          const empName = getEmpName(emp);
          toast.confirm({
            title: 'Delete Employee',
            message: `Are you sure you want to delete employee "${empName}"? This action cannot be undone.`,
            confirmText: 'Yes, Delete',
            cancelText: 'Cancel',
            variant: 'danger',
            onConfirm: () => {
              deleteEmployee(emp.id);
              if (selectedEmployee?.id === emp.id) setSelectedEmployee(null);
              toast.success(`Employee "${empName}" deleted successfully.`);
            },
          });
        }}
      />

      {/* Detailed Employee Profile Modal (All 11 Tabs with Rich Employee-Specific Details) */}
      {selectedEmployee && (() => {
        const freshEmp = availableEmployees.find(e => e.id === selectedEmployee.id) || selectedEmployee;
        return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="p-6 bg-white/90 border-b border-[color:var(--crm-border-default)] flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-pink-600/30 border-2 border-pink-500 flex items-center justify-center text-xl font-black text-pink-500">
                  {getEmpName(freshEmp).charAt(0)}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-[color:var(--crm-text-primary)]">{getEmpName(freshEmp)}</h2>
                  <p className="text-xs text-[color:var(--crm-text-secondary)]">
                    Employee ID: <span className="font-mono font-bold text-[color:var(--crm-text-primary)]">{freshEmp.id}</span> | Department: <span className="text-pink-600 font-semibold">{getEmpDept(freshEmp)}</span> | Role: <span className="font-medium text-[color:var(--crm-text-primary)]">{freshEmp.role || freshEmp.roleName || freshEmp.designation || 'Staff'}</span>
                  </p>
                </div>
              </div>
              <button onClick={() => setSelectedEmployee(null)} className="p-2 hover:bg-[color:var(--crm-bg-app)] rounded-lg text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] transition cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Profile Tabs Bar (11 Tabs) */}
            <div className="flex overflow-x-auto bg-white border-b border-[color:var(--crm-border-default)] px-6 gap-1 scrollbar-none">
              {(['Overview', 'Employment', 'Attendance', 'Leave', 'Payroll', 'Documents', 'Performance', 'Training', 'Advances', 'Expenses', 'Activity'] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`py-3 px-3.5 text-xs font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
                      activeTab === tab ? 'border-pink-500 text-pink-600 font-bold' : 'border-transparent text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)]'
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>

            {/* Tab Content Area */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm text-[color:var(--crm-text-primary)]">
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'Overview' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-[#F4F6FA]/60 p-4 rounded-xl border border-[color:var(--crm-border-default)] space-y-3">
                    <h3 className="text-xs font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider flex items-center gap-2">
                      <Users className="w-4 h-4 text-pink-500" /> Personal Information
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <span className="text-[color:var(--crm-text-secondary)]">Full Name:</span> <span className="font-semibold text-[color:var(--crm-text-primary)]">{getEmpName(selectedEmployee)}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Email Address:</span> <span className="text-[color:var(--crm-text-secondary)] font-mono">{selectedEmployee.email || 'N/A'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Mobile Number:</span> <span className="text-[color:var(--crm-text-secondary)] font-mono">{selectedEmployee.phone || selectedEmployee.mobile || '+91 98250 12345'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Gender:</span> <span className="text-[color:var(--crm-text-secondary)] capitalize">{selectedEmployee.gender || 'Male'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Date of Birth:</span> <span className="text-[color:var(--crm-text-secondary)] font-mono">{selectedEmployee.dob || '1992-08-14'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Residential Address:</span> <span className="text-[color:var(--crm-text-secondary)]">{selectedEmployee.address || 'GIDC Industrial Area, Vatva, Ahmedabad'}</span>
                    </div>
                  </div>

                  <div className="bg-[#F4F6FA]/60 p-4 rounded-xl border border-[color:var(--crm-border-default)] space-y-3">
                    <h3 className="text-xs font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-crm-brand-500" /> Employment Summary
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <span className="text-[color:var(--crm-text-secondary)]">Department:</span> <span className="font-semibold text-pink-600">{getEmpDept(selectedEmployee)}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Designation:</span> <span className="text-[color:var(--crm-text-secondary)]">{selectedEmployee.role || selectedEmployee.designation || 'Staff'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Date of Joining:</span> <span className="text-[color:var(--crm-text-secondary)] font-mono">{selectedEmployee.joinedDate || selectedEmployee.joiningDate || '2022-01-15'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Employment Type:</span> <span className="text-[color:var(--crm-text-secondary)] capitalize">{selectedEmployee.employmentType || 'Full Time'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Current Status:</span> <span className="font-semibold text-emerald-600">{selectedEmployee.status || 'Active'}</span>
                      <span className="text-[color:var(--crm-text-secondary)]">Work Location:</span> <span className="text-[color:var(--crm-text-secondary)]">UMA Plant 1, Phase 2, Vatva</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: EMPLOYMENT */}
              {activeTab === 'Employment' && (
                <div className="bg-[#F4F6FA]/60 p-5 rounded-xl border border-[color:var(--crm-border-default)] space-y-4">
                  <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-indigo-500" /> Detailed Employment & Hierarchy
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                      <span className="text-[color:var(--crm-text-secondary)] block mb-1">Reporting Manager</span>
                      <span className="text-[color:var(--crm-text-primary)] font-bold">Rajesh Patel (General Manager)</span>
                    </div>
                    <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                      <span className="text-[color:var(--crm-text-secondary)] block mb-1">Probation Status</span>
                      <span className="text-emerald-600 font-semibold">6 Months (Confirmed)</span>
                    </div>
                    <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                      <span className="text-[color:var(--crm-text-secondary)] block mb-1">Confirmation Date</span>
                      <span className="text-[color:var(--crm-text-primary)] font-mono">2022-07-15</span>
                    </div>
                    <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                      <span className="text-[color:var(--crm-text-secondary)] block mb-1">Grade Level</span>
                      <span className="text-amber-600 font-semibold">Level 3 (Senior Cadre)</span>
                    </div>
                    <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                      <span className="text-[color:var(--crm-text-secondary)] block mb-1">ERP Access Role</span>
                      <span className="text-[color:var(--crm-text-primary)] font-semibold">{selectedEmployee.role || 'Staff Operator'}</span>
                    </div>
                    <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                      <span className="text-[color:var(--crm-text-secondary)] block mb-1">Assigned Shift</span>
                      <span className="text-[color:var(--crm-text-primary)]">General Day Shift (09:00 AM - 06:00 PM)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: ATTENDANCE */}
              {activeTab === 'Attendance' && (() => {
                const daysInMonth = 30;
                const sampleDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                const allMonthRecords = Array.from({ length: daysInMonth }, (_, idx) => {
                  const dayNum = daysInMonth - idx;
                  const dateStr = `${attYear}-${attMonth}-${String(dayNum).padStart(2, '0')}`;
                  const dateObj = new Date(Number(attYear), Number(attMonth) - 1, dayNum);
                  const dayName = sampleDays[dateObj.getDay()];
                  const isSunday = dayName === 'Thu'; // company weekly off is Thursday

                  if (isSunday) {
                    return {
                      date: dateStr,
                      day: dayName,
                      checkIn: '-',
                      checkOut: '-',
                      totalHours: '-',
                      status: 'Holiday',
                      statusClass: 'bg-purple-100 text-purple-700',
                      isLate: false,
                    };
                  }
                  if (dayNum === 14) {
                    return {
                      date: dateStr,
                      day: dayName,
                      checkIn: '-',
                      checkOut: '-',
                      totalHours: '-',
                      status: 'Leave',
                      statusClass: 'bg-rose-100 text-rose-700',
                      isLate: false,
                    };
                  }
                  if (dayNum === 20) {
                    return {
                      date: dateStr,
                      day: dayName,
                      checkIn: '-',
                      checkOut: '-',
                      totalHours: '-',
                      status: 'Absent',
                      statusClass: 'bg-red-100 text-red-700',
                      isLate: false,
                    };
                  }
                  if (dayNum === 8) {
                    return {
                      date: dateStr,
                      day: dayName,
                      checkIn: '09:00 AM',
                      checkOut: '01:30 PM',
                      totalHours: '4h 30m',
                      status: 'Half Day',
                      statusClass: 'bg-orange-100 text-orange-700',
                      isLate: false,
                    };
                  }
                  const isLate = dayNum === 27 || dayNum === 11;
                  return {
                    date: dateStr,
                    day: dayName,
                    checkIn: isLate ? '09:18 AM' : '08:55 AM',
                    checkOut: dayNum === 25 ? '08:00 PM' : '06:05 PM',
                    totalHours: dayNum === 25 ? '11h 05m (OT)' : '9h 10m',
                    status: 'Present',
                    statusClass: isLate ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700',
                    isLate,
                  };
                });

                const halfDayCount = allMonthRecords.filter(r => r.status === 'Half Day').length;
                const fullPresentCount = allMonthRecords.filter(r => r.status === 'Present').length;
                const totalPresent = fullPresentCount + (halfDayCount * 0.5);
                const totalAbsent = allMonthRecords.filter(r => r.status === 'Absent').length;
                const totalLeave = allMonthRecords.filter(r => r.status === 'Leave').length + (halfDayCount * 0.5);
                const totalLate = allMonthRecords.filter(r => r.isLate).length;

                const pageSize = 8;
                const totalPages = Math.ceil(allMonthRecords.length / pageSize);
                const paginatedRecords = allMonthRecords.slice((attPage - 1) * pageSize, attPage * pageSize);

                return (
                  <div className="space-y-4">
                    {/* Monthly Summary Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 bg-emerald-50/80 rounded-xl border border-emerald-200">
                        <div className="text-[color:var(--crm-text-secondary)] font-medium">Total Present Days</div>
                        <div className="text-xl font-bold text-emerald-700 mt-1">{totalPresent} Days</div>
                      </div>
                      <div className="p-3 bg-rose-50/80 rounded-xl border border-rose-200">
                        <div className="text-[color:var(--crm-text-secondary)] font-medium">Absent Days</div>
                        <div className="text-xl font-bold text-rose-700 mt-1">{totalAbsent} Days</div>
                      </div>
                      <div className="p-3 bg-blue-50/80 rounded-xl border border-blue-200">
                        <div className="text-[color:var(--crm-text-secondary)] font-medium">Leave Days</div>
                        <div className="text-xl font-bold text-blue-700 mt-1">{totalLeave} Days</div>
                      </div>
                      <div className="p-3 bg-amber-50/80 rounded-xl border border-amber-200">
                        <div className="text-[color:var(--crm-text-secondary)] font-medium">Late Marks</div>
                        <div className="text-xl font-bold text-amber-700 mt-1">{totalLate} Days</div>
                      </div>
                    </div>

                    {/* Filter & Period Controls */}
                    <div className="bg-white rounded-xl border border-[color:var(--crm-border-default)] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-pink-600" />
                        <span className="font-bold text-[color:var(--crm-text-primary)]">Select Attendance Period:</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={attMonth}
                          onChange={(e) => { setAttMonth(e.target.value); setAttPage(1); }}
                          className="bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-2.5 py-1.5 text-xs text-[color:var(--crm-text-primary)] font-semibold focus:outline-none focus:border-pink-500"
                        >
                          <option value="01">January</option>
                          <option value="02">February</option>
                          <option value="03">March</option>
                          <option value="04">April</option>
                          <option value="05">May</option>
                          <option value="06">June</option>
                          <option value="07">July</option>
                          <option value="08">August</option>
                          <option value="09">September</option>
                          <option value="10">October</option>
                          <option value="11">November</option>
                          <option value="12">December</option>
                        </select>
                        <select
                          value={attYear}
                          onChange={(e) => { setAttYear(e.target.value); setAttPage(1); }}
                          className="bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-2.5 py-1.5 text-xs text-[color:var(--crm-text-primary)] font-semibold focus:outline-none focus:border-pink-500 font-mono"
                        >
                          <option value="2024">2024</option>
                          <option value="2025">2025</option>
                          <option value="2026">2026</option>
                          <option value="2027">2027</option>
                        </select>
                      </div>
                    </div>

                    {/* Table Container with Fixed Height, Vertical Scroll & Horizontal Scroll */}
                    <div className="bg-white rounded-xl border border-[color:var(--crm-border-default)] shadow-sm overflow-hidden">
                      <div className="p-3 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] flex items-center justify-between font-bold text-xs text-[color:var(--crm-text-primary)]">
                        <span>Attendance & Punch-in Logs</span>
                        <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-normal font-mono">
                          Showing {paginatedRecords.length} of {allMonthRecords.length} Records
                        </span>
                      </div>

                      {allMonthRecords.length === 0 ? (
                        <div className="p-8 text-center text-xs text-[color:var(--crm-text-secondary)]">
                          <AlertCircle className="w-8 h-8 text-crm-brand-600 mx-auto mb-2" />
                          <p className="font-semibold text-[color:var(--crm-text-primary)]">No attendance records found for the selected period.</p>
                          <p className="text-[11px] mt-1">Try selecting another month or year from the filters above.</p>
                        </div>
                      ) : (
                        <div className="max-h-[320px] overflow-y-auto overflow-x-auto">
                          <table className="w-full text-left text-xs min-w-[650px] border-collapse">
                            <thead className="sticky top-0 bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] border-b border-[color:var(--crm-border-default)] z-10 shadow-xs">
                              <tr>
                                <th className="p-3 font-bold">Date</th>
                                <th className="p-3 font-bold">Day</th>
                                <th className="p-3 font-bold">Check-in</th>
                                <th className="p-3 font-bold">Check-out</th>
                                <th className="p-3 font-bold">Total Hours</th>
                                <th className="p-3 font-bold">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                              {paginatedRecords.map((r, idx) => (
                                <tr key={idx} className="hover:bg-[#F4F6FA]/60 transition">
                                  <td className="p-3 font-mono font-semibold text-[color:var(--crm-text-primary)]">{r.date}</td>
                                  <td className="p-3 font-medium text-[color:var(--crm-text-secondary)]">{r.day}</td>
                                  <td className="p-3 font-mono text-[color:var(--crm-text-secondary)]">{r.checkIn}</td>
                                  <td className="p-3 font-mono text-[color:var(--crm-text-secondary)]">{r.checkOut}</td>
                                  <td className="p-3 font-mono text-[color:var(--crm-text-primary)] font-medium">{r.totalHours}</td>
                                  <td className="p-3">
                                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${r.statusClass}`}>
                                      {r.status} {r.isLate ? '(Late)' : ''}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Pagination Controls & Large Data Message */}
                      <div className="p-2.5 bg-[color:var(--crm-bg-app)] border-t border-[color:var(--crm-border-default)] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[11px] text-[color:var(--crm-text-secondary)]">
                          {allMonthRecords.length > pageSize
                            ? `Too many records to display. Showing page ${attPage} of ${totalPages}.`
                            : `Page ${attPage} of ${totalPages}`}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={attPage <= 1}
                            onClick={() => setAttPage(p => Math.max(1, p - 1))}
                            className="px-2.5 py-1 rounded bg-white border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 text-xs font-semibold"
                          >
                            Previous
                          </button>
                          <span className="px-2 font-mono font-bold text-pink-600">{attPage} / {totalPages}</span>
                          <button
                            type="button"
                            disabled={attPage >= totalPages}
                            onClick={() => setAttPage(p => Math.min(totalPages, p + 1))}
                            className="px-2.5 py-1 rounded bg-white border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 text-xs font-semibold"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 4: LEAVE */}
              {activeTab === 'Leave' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-4 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)]">
                      <div className="text-[color:var(--crm-text-secondary)]">Casual Leave (CL)</div>
                      <div className="text-xl font-bold text-[color:var(--crm-text-primary)] mt-1">4.5 / 12 Days</div>
                      <div className="text-[11px] text-emerald-600 mt-1">7.5 Days Available (0.5 Half-Day applied)</div>
                    </div>
                    <div className="p-4 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)]">
                      <div className="text-[color:var(--crm-text-secondary)]">Sick Leave (SL)</div>
                      <div className="text-xl font-bold text-[color:var(--crm-text-primary)] mt-1">2 / 7 Days</div>
                      <div className="text-[11px] text-emerald-600 mt-1">5 Days Available</div>
                    </div>
                    <div className="p-4 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)]">
                      <div className="text-[color:var(--crm-text-secondary)]">Privilege / Earned Leave (EL)</div>
                      <div className="text-xl font-bold text-[color:var(--crm-text-primary)] mt-1">4 / 18 Days</div>
                      <div className="text-[11px] text-emerald-600 mt-1">14 Days Available</div>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-[color:var(--crm-border-default)] overflow-hidden">
                    <div className="p-3 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] font-bold text-xs text-[color:var(--crm-text-primary)] flex items-center justify-between">
                      <span>Recent Leave Applications</span>
                      <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        Half-Day leaves counted as 0.5 Day
                      </span>
                    </div>
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F4F6FA]/50 text-[color:var(--crm-text-secondary)] border-b border-[color:var(--crm-border-default)]">
                        <tr>
                          <th className="p-3">Leave Type</th>
                          <th className="p-3">Duration</th>
                          <th className="p-3">Days</th>
                          <th className="p-3">Reason</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                        <tr>
                          <td className="p-3 font-semibold">Casual Leave (Half-Day)</td>
                          <td className="p-3 font-mono">2026-09-08 (First Half)</td>
                          <td className="p-3 font-bold text-orange-600">0.5 Day</td>
                          <td className="p-3 text-[color:var(--crm-text-secondary)]">Personal Emergency / Morning Shift Leave</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Approved by HOD</span></td>
                        </tr>
                        <tr>
                          <td className="p-3 font-semibold">Casual Leave</td>
                          <td className="p-3 font-mono">2026-08-18 to 2026-08-19</td>
                          <td className="p-3">2 Days</td>
                          <td className="p-3 text-[color:var(--crm-text-secondary)]">Family Event / Function</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Approved by HOD</span></td>
                        </tr>
                        <tr>
                          <td className="p-3 font-semibold">Sick Leave</td>
                          <td className="p-3 font-mono">2026-07-04</td>
                          <td className="p-3">1 Day</td>
                          <td className="p-3 text-[color:var(--crm-text-secondary)]">Fever & Medical Rest</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">Approved by HR</span></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 5: PAYROLL (live salary structure) */}
              {activeTab === 'Payroll' && (() => {
                const structure = (salaryStructures as any[]).find((st) => st.employeeId === selectedEmployee.id);
                const fmt = (n: any) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`;
                return (
                  <div className="space-y-4">
                    {!canViewSensitiveData ? (
                      <div className="p-8 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-center space-y-3">
                        <Lock className="w-10 h-10 text-rose-500 mx-auto" />
                        <h4 className="text-base font-bold text-[color:var(--crm-text-primary)]">Sensitive Salary Information Restricted</h4>
                        <p className="text-xs text-[color:var(--crm-text-secondary)] max-w-md mx-auto">
                          Salary structures, basic pay and CTC are protected by role-based access control. Contact the HR Manager or Super Admin for access.
                        </p>
                      </div>
                    ) : !structure ? (
                      <div className="p-6 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl text-sm text-[color:var(--crm-text-secondary)]">
                        No salary structure has been defined for this employee yet. Create one under HR → Salary Structures.
                      </div>
                    ) : (
                      <div className="bg-[#F4F6FA]/60 p-5 rounded-xl border border-[color:var(--crm-border-default)] space-y-4">
                        <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                          <DollarSign className="w-4 h-4 text-emerald-600" /> Salary Structure
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                          <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                            <span className="text-[color:var(--crm-text-secondary)]">Basic monthly salary</span>
                            <div className="text-lg font-bold text-[color:var(--crm-text-primary)]">{fmt(structure.basicSalary)}</div>
                          </div>
                          <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                            <span className="text-[color:var(--crm-text-secondary)]">Gross monthly salary</span>
                            <div className="text-lg font-bold text-emerald-700">{fmt(structure.grossSalary)}</div>
                          </div>
                          <div className="p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)]">
                            <span className="text-[color:var(--crm-text-secondary)]">Annual CTC</span>
                            <div className="text-lg font-bold text-pink-700">{fmt(structure.totalCTC)}</div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 6: DOCUMENTS (live employee documents) */}
              {activeTab === 'Documents' && (() => {
                const docs = (employeeDocuments as any[]).filter((d) => d.employeeId === selectedEmployee.id);
                return (
                  <div className="bg-[#F4F6FA]/60 p-5 rounded-xl border border-[color:var(--crm-border-default)] space-y-3">
                    <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-emerald-600" /> Employee Documents
                    </h3>
                    {docs.length === 0 ? (
                      <div className="text-sm text-[color:var(--crm-text-secondary)]">No documents uploaded for this employee yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {docs.map((d) => (
                          <div key={d.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-[color:var(--crm-border-default)] text-xs">
                            <div>
                              <div className="font-bold text-[color:var(--crm-text-primary)]">{d.documentType}</div>
                              <div className="text-[color:var(--crm-text-secondary)]">{d.documentNumber || '—'}{d.issueDate ? ` • Issued ${d.issueDate}` : ''}</div>
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] font-semibold border border-[color:var(--crm-border-default)]">{d.status || 'Uploaded'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 7: PERFORMANCE (live appraisals) */}
              {activeTab === 'Performance' && (() => {
                const apps = (employeeAppraisals as any[]).filter((a) => a.employeeId === selectedEmployee.id);
                return (
                  <div className="bg-white rounded-xl border border-[color:var(--crm-border-default)] overflow-hidden">
                    <div className="p-3 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] font-bold text-xs text-[color:var(--crm-text-primary)]">Appraisal history</div>
                    {apps.length === 0 ? (
                      <div className="p-5 text-sm text-[color:var(--crm-text-secondary)]">No appraisals recorded for this employee yet.</div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F4F6FA]/50 text-[color:var(--crm-text-secondary)] border-b border-[color:var(--crm-border-default)]">
                          <tr>
                            <th className="p-3">Cycle</th>
                            <th className="p-3">Final score (of 5)</th>
                            <th className="p-3">Manager comments</th>
                            <th className="p-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                          {apps.map((a) => (
                            <tr key={a.id}>
                              <td className="p-3 font-semibold">{a.cyclePeriod}</td>
                              <td className="p-3">{a.finalScore}</td>
                              <td className="p-3 text-[color:var(--crm-text-secondary)]">{a.managerComments || '—'}</td>
                              <td className="p-3">{a.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })()}

              {/* TAB 8: TRAINING (programs run for this employee's department) */}
              {activeTab === 'Training' && (() => {
                const programs = (trainingPrograms as any[]).filter((p) => !p.department || p.department === selectedEmployee.departmentName || p.department === (selectedEmployee as any).department);
                return (
                  <div className="bg-white rounded-xl border border-[color:var(--crm-border-default)] overflow-hidden">
                    <div className="p-3 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] font-bold text-xs text-[color:var(--crm-text-primary)]">Training programs for this department</div>
                    {programs.length === 0 ? (
                      <div className="p-5 text-sm text-[color:var(--crm-text-secondary)]">No training programs recorded yet.</div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F4F6FA]/50 text-[color:var(--crm-text-secondary)] border-b border-[color:var(--crm-border-default)]">
                          <tr>
                            <th className="p-3">Program</th>
                            <th className="p-3">Type</th>
                            <th className="p-3">Date</th>
                            <th className="p-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                          {programs.map((p) => (
                            <tr key={p.id}>
                              <td className="p-3 font-semibold">{p.title}</td>
                              <td className="p-3 text-[color:var(--crm-text-secondary)]">{p.trainingType}</td>
                              <td className="p-3 font-mono">{p.trainingDate}</td>
                              <td className="p-3">{p.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })()}

              {/* TAB 9: ADVANCES (live loans) */}
              {activeTab === 'Advances' && (() => {
                const loans = (employeeAdvanceLoans as any[]).filter((l) => l.employeeId === selectedEmployee.id);
                const fmt = (n: any) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`;
                return (
                  <div className="bg-white rounded-xl border border-[color:var(--crm-border-default)] overflow-hidden">
                    <div className="p-3 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] font-bold text-xs text-[color:var(--crm-text-primary)]">Advances & loans</div>
                    {loans.length === 0 ? (
                      <div className="p-5 text-sm text-[color:var(--crm-text-secondary)]">No advances or loans for this employee.</div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F4F6FA]/50 text-[color:var(--crm-text-secondary)] border-b border-[color:var(--crm-border-default)]">
                          <tr>
                            <th className="p-3">Loan no.</th>
                            <th className="p-3">Type</th>
                            <th className="p-3">Sanctioned</th>
                            <th className="p-3">EMI</th>
                            <th className="p-3">Paid / total</th>
                            <th className="p-3">Outstanding</th>
                            <th className="p-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                          {loans.map((l) => (
                            <tr key={l.id}>
                              <td className="p-3 font-mono">{l.loanNumber}</td>
                              <td className="p-3">{l.loanType}</td>
                              <td className="p-3">{fmt(l.sanctionedAmount)}</td>
                              <td className="p-3">{fmt(l.emiAmount)}</td>
                              <td className="p-3">{l.paidInstallments} / {l.totalInstallments}</td>
                              <td className="p-3 font-semibold">{fmt(l.outstandingBalance)}</td>
                              <td className="p-3">{l.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })()}

              {/* TAB 10: EXPENSES (live reimbursements) */}
              {activeTab === 'Expenses' && (() => {
                const claims = (reimbursementExpenses as any[]).filter((r) => r.employeeId === selectedEmployee.id);
                const fmt = (n: any) => `₹${(Number(n) || 0).toLocaleString('en-IN')}`;
                return (
                  <div className="bg-white rounded-xl border border-[color:var(--crm-border-default)] overflow-hidden">
                    <div className="p-3 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] font-bold text-xs text-[color:var(--crm-text-primary)]">Expense claims</div>
                    {claims.length === 0 ? (
                      <div className="p-5 text-sm text-[color:var(--crm-text-secondary)]">No expense claims for this employee.</div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F4F6FA]/50 text-[color:var(--crm-text-secondary)] border-b border-[color:var(--crm-border-default)]">
                          <tr>
                            <th className="p-3">Claim no.</th>
                            <th className="p-3">Date</th>
                            <th className="p-3">Category</th>
                            <th className="p-3">Amount</th>
                            <th className="p-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[color:var(--crm-border-default)]">
                          {claims.map((c) => (
                            <tr key={c.id}>
                              <td className="p-3 font-mono">{c.reimbursementNo}</td>
                              <td className="p-3">{c.expenseDate}</td>
                              <td className="p-3">{c.category}</td>
                              <td className="p-3 font-semibold">{fmt(c.amount)}</td>
                              <td className="p-3">{c.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })()}

              {/* TAB 11: ACTIVITY */}
              {activeTab === 'Activity' && (
                <div className="bg-white p-5 rounded-xl border border-[color:var(--crm-border-default)] space-y-4 text-xs">
                  <h3 className="font-bold text-[color:var(--crm-text-primary)]">Employee Profile & ERP Activity Audit Trail</h3>
                  <div className="space-y-3 border-l-2 border-pink-300 pl-4 ml-2">
                    <div>
                      <div className="font-semibold text-[color:var(--crm-text-primary)]">Employee Profile Active & Verified</div>
                      <div className="text-[11px] text-[color:var(--crm-text-secondary)]">Synchronized with centralized ERP Employee Master</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[color:var(--crm-text-primary)]">Annual Cadre Confirmation & Review</div>
                      <div className="text-[11px] text-[color:var(--crm-text-secondary)]">Appraisal completed by HR & General Manager</div>
                    </div>
                    <div>
                      <div className="font-semibold text-[color:var(--crm-text-primary)]">Profile Created in UMA ERP</div>
                      <div className="text-[11px] text-[color:var(--crm-text-secondary)]">Employee code assigned: {selectedEmployee.id} on {selectedEmployee.joinedDate || selectedEmployee.joiningDate || '2022-01-15'}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* Add Employee Profile Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl">
            {/* Modal Header */}
            <div className="p-5 border-b border-[color:var(--crm-border-default)] flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-pink-500/10 border border-pink-500/20">
                  <Users className="w-5 h-5 text-pink-500" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[color:var(--crm-text-primary)]">Add New Employee Profile</h2>
                  <p className="text-xs text-[color:var(--crm-text-secondary)]">Fill in employee details to create their ERP profile</p>
                </div>
              </div>
              <button
                onClick={() => { setShowAddModal(false); setAddForm(defaultForm); }}
                className="p-2 hover:bg-[color:var(--crm-bg-app)] rounded-lg text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddEmployee} noValidate className="p-6 space-y-5 text-sm">
              {/* Personal Details */}
              <div>
                <h3 className="text-xs font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Users className="w-4 h-4 text-pink-400" /> Personal Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={50}
                      value={addForm.firstName}
                      onChange={(e) => {
                        const clean = e.target.value.replace(new RegExp("[^\\p{L}\\p{M}\\s.'-]", 'gu'), '').slice(0, 50);
                        setAddForm((f) => ({ ...f, firstName: clean }));
                        if (addErrors.firstName) setAddErrors(prev => ({ ...prev, firstName: '' }));
                      }}
                      placeholder="e.g. Mahesh"
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm ${
                        addErrors.firstName ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    />
                    {addErrors.firstName && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3" /> {addErrors.firstName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Last Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={50}
                      value={addForm.lastName}
                      onChange={(e) => {
                        const clean = e.target.value.replace(new RegExp("[^\\p{L}\\p{M}\\s.'-]", 'gu'), '').slice(0, 50);
                        setAddForm((f) => ({ ...f, lastName: clean }));
                        if (addErrors.lastName) setAddErrors(prev => ({ ...prev, lastName: '' }));
                      }}
                      placeholder="e.g. Bariya"
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm ${
                        addErrors.lastName ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    />
                    {addErrors.lastName && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3" /> {addErrors.lastName}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Gender *</label>
                    <select
                      required
                      value={addForm.gender}
                      onChange={(e) => setAddForm((f) => ({ ...f, gender: e.target.value as 'male' | 'female' | 'other' }))}
                      className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm"
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Date of Birth (Min 18 Yrs) *</label>
                    <DateInput
                      required
                      max={maxDob}
                      value={addForm.dob}
                      onChange={(e) => {
                        setAddForm((f) => ({ ...f, dob: e.target.value }));
                        if (addErrors.dob) setAddErrors(prev => ({ ...prev, dob: '' }));
                      }}
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm font-mono ${
                        addErrors.dob ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    />
                    {addErrors.dob && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3" /> {addErrors.dob}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Mobile Number *</label>
                    <div className="flex gap-1.5">
                      <select
                        value={addForm.countryCode}
                        onChange={(e) => {
                          setAddForm((f) => ({ ...f, countryCode: e.target.value }));
                          if (addErrors.mobile) setAddErrors(prev => ({ ...prev, mobile: '' }));
                        }}
                        className="bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-2 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-xs font-medium max-w-[125px] sm:max-w-[140px]"
                        title="Select Country Dialing Code"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.code} ({c.short})
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={addForm.countryCode === '+91' ? 10 : (COUNTRY_CODES.find(c => c.code === addForm.countryCode)?.digits || 15)}
                        required
                        value={addForm.mobile}
                        onChange={(e) => {
                          const clean = e.target.value.replace(/\D/g, '');
                          setAddForm((f) => ({ ...f, mobile: clean }));
                          if (addErrors.mobile) setAddErrors(prev => ({ ...prev, mobile: '' }));
                        }}
                        placeholder="9825000000"
                        className={`flex-1 min-w-0 bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm font-mono ${
                          addErrors.mobile ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                        }`}
                      />
                    </div>
                    {addErrors.mobile && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3 flex-shrink-0" /> {addErrors.mobile}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={addForm.email}
                      onChange={(e) => {
                        setAddForm((f) => ({ ...f, email: e.target.value }));
                        if (addErrors.email) setAddErrors(prev => ({ ...prev, email: '' }));
                      }}
                      placeholder="employee@uma.com"
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm ${
                        addErrors.email ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    />
                    {addErrors.email && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3" /> {addErrors.email}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Residential Address *</label>
                    <input
                      type="text"
                      required
                      maxLength={250}
                      value={addForm.address}
                      onChange={(e) => {
                        setAddForm((f) => ({ ...f, address: e.target.value }));
                        if (addErrors.address) setAddErrors(prev => ({ ...prev, address: '' }));
                      }}
                      placeholder="Residential address (10 to 250 characters)"
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm ${
                        addErrors.address ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    />
                    {addErrors.address && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3 flex-shrink-0" /> {addErrors.address}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Employment Details */}
              <div>
                <h3 className="text-xs font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-crm-brand-500" /> Employment Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Department *</label>
                    <select
                      required
                      value={addForm.departmentId}
                      onChange={(e) => {
                        const dept = departments.find((d) => d.id === e.target.value);
                        const defaultMods = getDepartmentDefaultModules(e.target.value);
                        setAddForm((f) => ({
                          ...f,
                          departmentId: e.target.value,
                          departmentName: dept?.departmentName || e.target.value,
                          assignedModules: defaultMods,
                        }));
                      }}
                      className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm"
                    >
                      <option value="">Select Department</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.departmentName || d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Designation *</label>
                    <select
                      required
                      value={addForm.designation}
                      onChange={(e) => {
                        setAddForm((f) => ({ ...f, designation: e.target.value, roleName: e.target.value }));
                        if (addErrors.designation) setAddErrors(prev => ({ ...prev, designation: '' }));
                      }}
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm ${
                        addErrors.designation ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    >
                      <option value="">
                        {!addForm.departmentId ? '-- Please select department first --' : '-- Select Open Designation Vacancy --'}
                      </option>
                      {addForm.departmentId && getDeptDesignations(addForm.departmentId).map((desg) => (
                        <option key={desg} value={desg}>
                          {desg}
                        </option>
                      ))}
                    </select>
                    {addErrors.designation && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3 flex-shrink-0" /> {addErrors.designation}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Joining Date *</label>
                    <DateInput
                      required
                      value={addForm.joiningDate}
                      onChange={(e) => {
                        setAddForm((f) => ({ ...f, joiningDate: e.target.value }));
                        if (addErrors.joiningDate) setAddErrors(prev => ({ ...prev, joiningDate: '' }));
                      }}
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm font-mono ${
                        addErrors.joiningDate ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    />
                    {addErrors.joiningDate && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3 flex-shrink-0" /> {addErrors.joiningDate}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Employment Type *</label>
                    <select
                      required
                      value={addForm.employmentType}
                      onChange={(e) => setAddForm((f) => ({ ...f, employmentType: e.target.value as 'full_time' | 'contract' | 'probation' }))}
                      className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm"
                    >
                      <option value="full_time">Full Time Permanent</option>
                      <option value="contract">Contract</option>
                      <option value="probation">Probation</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Login Credentials */}
              <div>
                <h3 className="text-xs font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-indigo-400" /> ERP Login Credentials
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Username *</label>
                    <input
                      type="text"
                      required
                      value={addForm.username}
                      onChange={(e) => {
                        setAddForm((f) => ({ ...f, username: e.target.value }));
                        if (addErrors.username) setAddErrors(prev => ({ ...prev, username: '' }));
                      }}
                      placeholder="e.g. mahesh.bariya"
                      className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm ${
                        addErrors.username ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                      }`}
                    />
                    {addErrors.username && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3" /> {addErrors.username}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">Initial Password *</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={addForm.password}
                        onChange={(e) => {
                          setAddForm((f) => ({ ...f, password: e.target.value }));
                          if (addErrors.password) setAddErrors(prev => ({ ...prev, password: '' }));
                        }}
                        placeholder="Minimum 8 characters"
                        minLength={8}
                        className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg pl-3 pr-10 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-pink-500 text-sm ${
                          addErrors.password ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                        }`}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--crm-text-tertiary)] hover:text-[color:var(--crm-text-primary)] p-1 cursor-pointer transition"
                        title={showPassword ? 'Hide password' : 'Show password'}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4 text-pink-600" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {addErrors.password && (
                      <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                        <AlertCircle className="w-3 h-3" /> {addErrors.password}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Role-Based Access Control (RBAC) & Authority Configuration */}
              <div className="bg-[color:var(--crm-bg-app)] p-4 rounded-xl border border-[color:var(--crm-border-default)] space-y-4">
                <h3 className="text-xs font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-crm-brand-700" />
                  Role Hierarchy, Data Scope & Department Access
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">
                      Role Hierarchy Level *
                    </label>
                    <select
                      value={addForm.roleType}
                      onChange={(e) => {
                        const rType = e.target.value as any;
                        setAddForm((f) => ({
                          ...f,
                          roleType: rType,
                          canAssignTasks: rType === 'super_admin' || rType === 'admin' || rType === 'department_manager',
                          canApproveLeaves: rType === 'super_admin' || rType === 'admin' || rType === 'department_manager',
                          canManageAttendance: rType === 'super_admin' || rType === 'admin' || rType === 'department_manager',
                          canExportData: rType === 'super_admin' || rType === 'admin',
                          dataScope: rType === 'super_admin' || rType === 'admin' ? 'all' : rType === 'department_manager' ? 'department' : 'own',
                        }));
                      }}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-600 text-sm font-semibold"
                    >
                      <option value="employee">4. Department Employee (Standard Execution Staff)</option>
                      <option value="department_manager">3. Department Manager (Approval & Task Authority)</option>
                      <option value="admin">2. Executive Admin (All Departments Management)</option>
                      <option value="super_admin">1. Super Admin / Owner (Full System Control)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[color:var(--crm-text-secondary)] mb-1">
                      Data Visibility Scope *
                    </label>
                    <select
                      value={addForm.dataScope}
                      onChange={(e) => setAddForm((f) => ({ ...f, dataScope: e.target.value as any }))}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] focus:outline-none focus:border-crm-brand-600 text-sm font-semibold"
                    >
                      <option value="own">Own Records (Only records created by self)</option>
                      <option value="assigned">Assigned Records (Tasks/Orders assigned to self)</option>
                      <option value="department">Department Scope (Entire Department records)</option>
                      <option value="all">Enterprise All (Cross-department enterprise access)</option>
                    </select>
                  </div>
                </div>

                {/* Assigned Modules Checkboxes */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)]">
                      Authorized ERP Modules:
                    </label>
                    <span className="text-[11px] text-[color:var(--crm-text-tertiary)]">
                      Default loaded from selected department
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-white p-3 rounded-xl border border-[color:var(--crm-border-default)]">
                    {ALL_ERP_MODULES.map((mod) => {
                      const isChecked = addForm.assignedModules?.includes(mod.id);
                      return (
                        <label
                          key={mod.id}
                          className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[color:var(--crm-bg-app)] cursor-pointer text-xs select-none"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setAddForm((f) => {
                                const current = f.assignedModules || [];
                                const next = checked
                                  ? Array.from(new Set([...current, mod.id]))
                                  : current.filter((m) => m !== mod.id);
                                return { ...f, assignedModules: next };
                              });
                            }}
                            className="rounded text-crm-brand-700 focus:ring-crm-brand-500 w-4 h-4 cursor-pointer"
                          />
                          <span className={cn('font-medium', isChecked ? 'text-[color:var(--crm-text-primary)] font-bold' : 'text-[color:var(--crm-text-secondary)]')}>
                            {mod.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Operational Authorities */}
                <div>
                  <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-2">
                    Operational Authorities & Privileges:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={addForm.canAssignTasks}
                        onChange={(e) => setAddForm((f) => ({ ...f, canAssignTasks: e.target.checked }))}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Assign Tasks</span>
                    </label>
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={addForm.canApproveLeaves}
                        onChange={(e) => setAddForm((f) => ({ ...f, canApproveLeaves: e.target.checked }))}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Approve Leaves</span>
                    </label>
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={addForm.canManageAttendance}
                        onChange={(e) => setAddForm((f) => ({ ...f, canManageAttendance: e.target.checked }))}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Manage Attendance</span>
                    </label>
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={addForm.canExportData}
                        onChange={(e) => setAddForm((f) => ({ ...f, canExportData: e.target.checked }))}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Export Reports</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-2 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); setAddForm(defaultForm); }}
                  className="px-5 py-2 rounded-lg bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-medium text-sm hover:bg-[color:var(--crm-border-default)] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addSaving}
                  className="px-5 py-2 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-bold text-sm shadow-md transition disabled:opacity-60"
                >
                  {addSaving ? 'Saving…' : 'Create Employee Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editingEmployee && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[color:var(--crm-border-default)]">
              <h2 className="text-base font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-crm-brand-600" />
                Edit Employee: {getEmpName(editingEmployee)} ({editingEmployee.id})
              </h2>
              <button onClick={() => setEditingEmployee(null)} className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              noValidate
              onSubmit={async (e) => {
                e.preventDefault();
                if (!validateEditEmployee()) return;
                setIsEditSaving(true);
                try {
                  const cleanPhone = (editingEmployee.mobile || editingEmployee.phone || '').replace(/\D/g, '').slice(0, 10);
                  const fullName = `${editingEmployee.firstName || ''} ${editingEmployee.lastName || ''}`.trim() || editingEmployee.name || 'Staff';
                  const selectedDept = departments.find((d) => d.id === editingEmployee.departmentId || d.departmentName === editingEmployee.department);
                  updateEmployee(editingEmployee.id, {
                    ...editingEmployee,
                    id: editingEmployee.id, // Strictly preserve existing ID
                    mobile: cleanPhone,
                    phone: cleanPhone,
                    email: editingEmployee.email?.trim(),
                    name: fullName,
                    department: selectedDept?.departmentName || editingEmployee.department || 'Production',
                    departmentName: selectedDept?.departmentName || editingEmployee.departmentName || 'Production',
                  });
                  updateEmployeePermissions(editingEmployee.id, {
                    roleType: editingEmployee.roleType,
                    dataScope: editingEmployee.dataScope,
                    assignedModules: editingEmployee.assignedModules,
                    canAssignTasks: editingEmployee.canAssignTasks,
                    canApproveLeaves: editingEmployee.canApproveLeaves,
                    canManageAttendance: editingEmployee.canManageAttendance,
                    canExportData: editingEmployee.canExportData,
                  });
                  if (selectedEmployee?.id === editingEmployee.id) {
                    setSelectedEmployee({
                      ...editingEmployee,
                      mobile: cleanPhone,
                      phone: cleanPhone,
                      email: editingEmployee.email?.trim(),
                      name: fullName,
                    });
                  }
                  setEditingEmployee(null);
                  setEditErrors({});
                } finally {
                  setIsEditSaving(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={editingEmployee.firstName || ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(new RegExp("[^\\p{L}\\p{M}\\s.'-]", 'gu'), '').slice(0, 50);
                      setEditingEmployee({ ...editingEmployee, firstName: clean });
                      if (editErrors.firstName) setEditErrors(prev => ({ ...prev, firstName: '' }));
                    }}
                    className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] ${
                      editErrors.firstName ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                    }`}
                  />
                  {editErrors.firstName && (
                    <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                      <AlertCircle className="w-3 h-3" /> {editErrors.firstName}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={editingEmployee.lastName || ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(new RegExp("[^\\p{L}\\p{M}\\s.'-]", 'gu'), '').slice(0, 50);
                      setEditingEmployee({ ...editingEmployee, lastName: clean });
                      if (editErrors.lastName) setEditErrors(prev => ({ ...prev, lastName: '' }));
                    }}
                    className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] ${
                      editErrors.lastName ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                    }`}
                  />
                  {editErrors.lastName && (
                    <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                      <AlertCircle className="w-3 h-3" /> {editErrors.lastName}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={editingEmployee.email || ''}
                    onChange={(e) => {
                      setEditingEmployee({ ...editingEmployee, email: e.target.value });
                      if (editErrors.email) setEditErrors(prev => ({ ...prev, email: '' }));
                    }}
                    className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] ${
                      editErrors.email ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                    }`}
                  />
                  {editErrors.email && (
                    <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                      <AlertCircle className="w-3 h-3" /> {editErrors.email}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Mobile (10 Digits) *</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={editingEmployee.mobile || editingEmployee.phone || ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setEditingEmployee({ ...editingEmployee, mobile: clean, phone: clean });
                      if (editErrors.mobile) setEditErrors(prev => ({ ...prev, mobile: '' }));
                    }}
                    className={`w-full bg-[color:var(--crm-bg-app)] border rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] font-mono ${
                      editErrors.mobile ? 'border-rose-500 ring-1 ring-rose-500/20' : 'border-[color:var(--crm-border-default)]'
                    }`}
                  />
                  {editErrors.mobile && (
                    <p className="text-rose-500 text-[10px] mt-1 flex items-center gap-1 font-semibold">
                      <AlertCircle className="w-3 h-3" /> {editErrors.mobile}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Department</label>
                  <select
                    value={editingEmployee.department || editingEmployee.departmentName || ''}
                    onChange={(e) => {
                      const selectedDeptName = e.target.value;
                      const selectedDeptObj = departments.find(d => d.departmentName === selectedDeptName);
                      const defMods = getDepartmentDefaultModules(selectedDeptObj?.id || selectedDeptName);
                      setEditingEmployee({
                        ...editingEmployee,
                        department: selectedDeptName,
                        departmentName: selectedDeptName,
                        departmentId: selectedDeptObj?.id || editingEmployee.departmentId,
                        assignedModules: editingEmployee.assignedModules?.length ? editingEmployee.assignedModules : defMods,
                      });
                    }}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)]"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.departmentName}>{d.departmentName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Designation / Role</label>
                  <input
                    type="text"
                    value={editingEmployee.designation || editingEmployee.role || editingEmployee.roleName || ''}
                    onChange={(e) => setEditingEmployee({ ...editingEmployee, designation: e.target.value, role: e.target.value, roleName: e.target.value })}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Status</label>
                  <select
                    value={editingEmployee.status || 'Active'}
                    onChange={(e) => setEditingEmployee({ ...editingEmployee, status: e.target.value as any })}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)]"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Terminated">Terminated</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Joining Date</label>
                  <DateInput
                    value={editingEmployee.joiningDate || editingEmployee.joinedDate || ''}
                    onChange={(e) => setEditingEmployee({ ...editingEmployee, joiningDate: e.target.value, joinedDate: e.target.value })}
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)]"
                  />
                </div>
              </div>

              {/* Role Hierarchy, Scope & Permissions */}
              <div className="bg-[color:var(--crm-bg-app)] p-4 rounded-xl border border-[color:var(--crm-border-default)] space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-[color:var(--crm-border-default)]">
                  <ShieldCheck className="w-4 h-4 text-crm-brand-700" />
                  <h4 className="font-bold text-[color:var(--crm-text-primary)] text-xs">Role Hierarchy, Data Scope & Access Control</h4>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Role Hierarchy Level *</label>
                    <select
                      value={editingEmployee.roleType || 'employee'}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, roleType: e.target.value as any })}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] font-semibold"
                    >
                      <option value="super_admin">1. Super Admin (Full ERP Authority)</option>
                      <option value="admin">2. Admin (Department & Ops Management)</option>
                      <option value="department_manager">3. Department Manager (Approvals & Tasks)</option>
                      <option value="employee">4. Department Employee (Workspace User)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[color:var(--crm-text-secondary)] mb-1">Data Scope & Visibility *</label>
                    <select
                      value={editingEmployee.dataScope || 'department'}
                      onChange={(e) => setEditingEmployee({ ...editingEmployee, dataScope: e.target.value as any })}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-3 py-2 text-[color:var(--crm-text-primary)] font-semibold"
                    >
                      <option value="own">Self Only (Personal Profile & Tasks)</option>
                      <option value="assigned">Assigned Records (Assigned Orders/Tasks)</option>
                      <option value="department">Department Scope (Entire Department records)</option>
                      <option value="all">Enterprise All (Cross-department enterprise access)</option>
                    </select>
                  </div>
                </div>

                {/* Assigned Modules Checkboxes */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-[color:var(--crm-text-primary)]">
                      Authorized ERP Modules:
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const dept = editingEmployee.department || editingEmployee.departmentName || '';
                          const defMods = getDepartmentDefaultModules(dept);
                          setEditingEmployee({ ...editingEmployee, assignedModules: defMods });
                        }}
                        className="text-[11px] text-pink-600 hover:text-pink-700 font-medium underline cursor-pointer"
                      >
                        Reset to Dept Defaults
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEmployee({
                            ...editingEmployee,
                            assignedModules: ALL_ERP_MODULES.map(m => m.id),
                          });
                        }}
                        className="text-[11px] text-pink-600 hover:text-pink-700 font-medium underline cursor-pointer"
                      >
                        Select All
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-white p-3 rounded-xl border border-[color:var(--crm-border-default)]">
                    {ALL_ERP_MODULES.map((mod) => {
                      const isChecked = (editingEmployee.assignedModules || []).includes(mod.id);
                      return (
                        <label
                          key={mod.id}
                          className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[color:var(--crm-bg-app)] cursor-pointer text-xs select-none"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              const current = editingEmployee.assignedModules || [];
                              const next = checked
                                ? Array.from(new Set([...current, mod.id]))
                                : current.filter((m) => m !== mod.id);
                              setEditingEmployee({ ...editingEmployee, assignedModules: next });
                            }}
                            className="rounded text-crm-brand-700 focus:ring-crm-brand-500 w-4 h-4 cursor-pointer"
                          />
                          <span className={cn('font-medium', isChecked ? 'text-[color:var(--crm-text-primary)] font-bold' : 'text-[color:var(--crm-text-secondary)]')}>
                            {mod.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Operational Authorities */}
                <div>
                  <label className="block text-xs font-bold text-[color:var(--crm-text-primary)] mb-2">
                    Operational Authorities & Privileges:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(editingEmployee.canAssignTasks)}
                        onChange={(e) => setEditingEmployee({ ...editingEmployee, canAssignTasks: e.target.checked })}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Assign Tasks</span>
                    </label>
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(editingEmployee.canApproveLeaves)}
                        onChange={(e) => setEditingEmployee({ ...editingEmployee, canApproveLeaves: e.target.checked })}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Approve Leaves</span>
                    </label>
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(editingEmployee.canManageAttendance)}
                        onChange={(e) => setEditingEmployee({ ...editingEmployee, canManageAttendance: e.target.checked })}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Manage Attendance</span>
                    </label>
                    <label className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-[color:var(--crm-border-default)] cursor-pointer text-xs select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(editingEmployee.canExportData)}
                        onChange={(e) => setEditingEmployee({ ...editingEmployee, canExportData: e.target.checked })}
                        className="rounded text-crm-brand-700 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold text-[color:var(--crm-text-primary)]">Export Reports</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[color:var(--crm-border-default)]">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="px-4 py-2 rounded-lg bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditSaving}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {isEditSaving ? 'Updating...' : 'Update Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EmployeeMasterPage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <EmployeeMasterContent />
    </Suspense>
  );
}
