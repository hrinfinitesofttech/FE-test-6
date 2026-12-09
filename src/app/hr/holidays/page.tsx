'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useERP } from '../../../context/ERPContext';
import { HolidayItem } from '../../../types/hr';
import {
  Sparkles,
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  Search,
  Filter,
  Trash2,
  Edit2,
  Building2,
  PartyPopper,
  Tag,
  AlertCircle,
  AlertTriangle,
  X,
  LayoutGrid,
  List,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Sun,
  Flame,
  Star,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { ERPCalendarView, CalendarEventItem } from '../../../components/ui/ERPCalendarView';
import { ERPDatePicker } from '../../../components/ui/ERPDatePicker';
import { HolidaysExcelImport } from '../../../components/common/EntityImports';

const DEPARTMENT_OPTIONS = [
  'All Departments',
  'Production',
  'Engineering & Design',
  'Accounting',
  'HR & Admin',
  'Quality',
  'Store',
];

export default function HolidayCalendarPage() {
  const { holidays = [], addHoliday, updateHoliday, deleteHoliday, departments } = useERP();

  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<HolidayItem | null>(null);
  const [deleteConfirmHoliday, setDeleteConfirmHoliday] = useState<HolidayItem | null>(null);

  // Filters & Views
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'calendar' | 'cards' | 'table'>('calendar');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  // Form State
  const initialFormState = {
    holidayName: '',
    holidayDate: new Date().toISOString().split('T')[0],
    holidayType: 'Public Holiday',
    financialYear: 'FY 2026-27',
    applicableDepartments: ['All Departments'],
    isOptional: false,
    description: '',
  };

  const [formData, setFormData] = useState(initialFormState);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Input refs for auto-focusing the first invalid field
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const dateInputRef = useRef<HTMLInputElement | null>(null);

  // Check if form is dirty
  const isFormDirty = useMemo(() => {
    if (editingHoliday) {
      const origName = editingHoliday.holidayName || (editingHoliday as any).name || '';
      const origDate = editingHoliday.holidayDate || editingHoliday.date || '';
      const origDesc = editingHoliday.description || '';
      return (
        formData.holidayName !== origName ||
        formData.holidayDate !== origDate ||
        formData.description !== origDesc
      );
    }
    return (
      formData.holidayName.trim() !== '' ||
      formData.description.trim() !== '' ||
      formData.isOptional !== false
    );
  }, [formData, editingHoliday]);

  const closeModalWithConfirm = () => {
    if (isFormDirty) {
      const confirmClose = window.confirm(
        'You have unsaved changes. Are you sure you want to close?'
      );
      if (!confirmClose) return;
    }
    setShowModal(false);
    setEditingHoliday(null);
    setFormData(initialFormState);
    setFormErrors({});
    setTouched({});
  };

  // Close modal on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showModal) closeModalWithConfirm();
        if (deleteConfirmHoliday) setDeleteConfirmHoliday(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal, isFormDirty, deleteConfirmHoliday]);

  // Validation function
  const validateField = (name: string, value: any): string | null => {
    switch (name) {
      case 'holidayName': {
        const trimmed = (value || '').trim();
        if (!trimmed) return 'Please enter the holiday name.';
        return null;
      }
      case 'holidayDate': {
        if (!value || value.trim() === '') return 'Please select the holiday date.';
        // Check duplicate date across other holidays
        const isDuplicate = holidays.some((h) => {
          const hId = h.id;
          const hDate = h.holidayDate || h.date;
          if (editingHoliday && (hId === editingHoliday.id || (editingHoliday as any).id === hId)) return false;
          return hDate === value;
        });
        if (isDuplicate) return 'A holiday already exists on this date.';
        return null;
      }
      default:
        return null;
    }
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};

    const nameErr = validateField('holidayName', formData.holidayName);
    if (nameErr) errors.holidayName = nameErr;

    const dateErr = validateField('holidayDate', formData.holidayDate);
    if (dateErr) errors.holidayDate = dateErr;

    setFormErrors(errors);

    // Auto-focus first invalid field
    if (errors.holidayName && nameInputRef.current) {
      nameInputRef.current.focus();
    } else if (errors.holidayDate && dateInputRef.current) {
      dateInputRef.current.focus();
    }

    return Object.keys(errors).length === 0;
  };

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const error = validateField(field, (formData as any)[field]);
    setFormErrors((prev) => {
      const next = { ...prev };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  };

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (touched[field] || formErrors[field]) {
      const error = validateField(field, value);
      setFormErrors((prev) => {
        const next = { ...prev };
        if (error) next[field] = error;
        else delete next[field];
        return next;
      });
    }
  };

  // Toggle department in selection with instant feedback
  const toggleDepartment = (dept: string) => {
    if (dept === 'All Departments') {
      setFormData((prev) => ({ ...prev, applicableDepartments: ['All Departments'] }));
      return;
    }

    setFormData((prev) => {
      const current = prev.applicableDepartments.filter((d) => d !== 'All Departments');
      const next = current.includes(dept)
        ? current.filter((d) => d !== dept)
        : [...current, dept];
      return {
        ...prev,
        applicableDepartments: next.length === 0 ? ['All Departments'] : next,
      };
    });
  };

  const handleOpenAddModal = () => {
    setEditingHoliday(null);
    setFormData(initialFormState);
    setFormErrors({});
    setTouched({});
    setShowModal(true);
  };

  const handleOpenEditModal = (hol: HolidayItem) => {
    setEditingHoliday(hol);
    setFormData({
      holidayName: hol.holidayName || (hol as any).name || '',
      holidayDate: hol.holidayDate || hol.date || new Date().toISOString().split('T')[0],
      holidayType: hol.holidayType || 'Public Holiday',
      financialYear: hol.financialYear || 'FY 2026-27',
      applicableDepartments:
        hol.applicableDepartments && Array.isArray(hol.applicableDepartments) && hol.applicableDepartments.length > 0
          ? hol.applicableDepartments
          : ['All Departments'],
      isOptional: Boolean(hol.isOptional),
      description: hol.description || '',
    });
    setFormErrors({});
    setTouched({});
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    setTouched({
      holidayName: true,
      holidayDate: true,
    });

    if (!validateForm()) return;

    try {
      if (editingHoliday) {
        updateHoliday(editingHoliday.id, {
          holidayName: formData.holidayName.trim(),
          holidayDate: formData.holidayDate,
          date: formData.holidayDate,
          holidayType: formData.holidayType,
          applicableDepartments:
            formData.applicableDepartments.length > 0 ? formData.applicableDepartments : ['All Departments'],
          isOptional: formData.isOptional,
          financialYear: formData.financialYear,
          description: formData.description.trim(),
        });
        setSuccessToast('The holiday has been updated successfully.');
      } else {
        addHoliday({
          holidayName: formData.holidayName.trim(),
          holidayDate: formData.holidayDate,
          date: formData.holidayDate,
          holidayType: formData.holidayType,
          applicableDepartments:
            formData.applicableDepartments.length > 0 ? formData.applicableDepartments : ['All Departments'],
          isOptional: formData.isOptional,
          financialYear: formData.financialYear,
          description: formData.description.trim(),
          status: 'Active',
        });
        setSuccessToast('The holiday has been created successfully.');
      }

      setShowModal(false);
      setEditingHoliday(null);
      setFormData(initialFormState);
      setFormErrors({});
      setTouched({});
      setTimeout(() => setSuccessToast(null), 4000);
    } catch (err) {
      console.error('Failed to save holiday:', err);
      setLoadError('The holiday could not be saved. Please try again.');
    }
  };

  const executeDelete = () => {
    if (!deleteConfirmHoliday) return;
    deleteHoliday(deleteConfirmHoliday.id);
    setSuccessToast(`Holiday "${deleteConfirmHoliday.holidayName || (deleteConfirmHoliday as any).name}" deleted successfully.`);
    setDeleteConfirmHoliday(null);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const handleRefresh = () => {
    setIsLoading(true);
    setLoadError(null);
    setTimeout(() => {
      setIsLoading(false);
    }, 300);
  };

  // Filtered Holidays List
  const filteredHolidays = useMemo(() => {
    const list = holidays || [];
    return list.filter((hol) => {
      const hName = (hol.holidayName || (hol as any).name || '').toLowerCase();
      const hDesc = (hol.description || '').toLowerCase();
      const hDate = hol.holidayDate || hol.date || '';
      const q = (searchTerm || '').toLowerCase();

      const matchesSearch = !q || hName.includes(q) || hDesc.includes(q) || hDate.includes(q);
      const hType = hol.holidayType || 'Public Holiday';
      const matchesType = typeFilter === 'all' || hType === typeFilter;

      let holMonth = 0;
      if (hDate) {
        const parsed = new Date(hDate);
        if (!isNaN(parsed.getTime())) {
          holMonth = parsed.getMonth() + 1;
        }
      }
      const matchesMonth = monthFilter === 'all' || holMonth === Number(monthFilter);

      let matchesDept = true;
      if (deptFilter !== 'all') {
        const depts = hol.applicableDepartments || ['All Departments'];
        matchesDept = depts.includes('All Departments') || depts.includes(deptFilter);
      }

      return matchesSearch && matchesType && matchesMonth && matchesDept;
    });
  }, [holidays, searchTerm, typeFilter, monthFilter, deptFilter]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, typeFilter, monthFilter, deptFilter, pageSize]);

  // Paginated Slices
  const totalPages = Math.ceil(filteredHolidays.length / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedHolidays = filteredHolidays.slice(startIndex, startIndex + pageSize);

  // Statistics
  const totalHolidays = (holidays || []).length;
  const publicCount = (holidays || []).filter((h) => h.holidayType === 'Public Holiday' || h.holidayType === 'Festival').length;
  const optionalCount = (holidays || []).filter((h) => h.isOptional || h.holidayType === 'Optional Holiday').length;

  const holidayCalendarEvents: CalendarEventItem[] = useMemo(() => {
    return filteredHolidays.map((hol) => {
      const type = hol.holidayType || 'Public Holiday';
      const isFestival = type === 'Festival';
      const isOptional = hol.isOptional;
      const isCompany = type === 'Company Holiday';

      const badgeColor = isOptional
        ? 'bg-purple-50 text-purple-800 border-purple-200'
        : isFestival
        ? 'bg-amber-50 text-amber-900 border-amber-200'
        : isCompany
        ? 'bg-sky-50 text-sky-800 border-sky-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200';

      const dotColor = isOptional
        ? 'bg-purple-500'
        : isFestival
        ? 'bg-amber-500'
        : isCompany
        ? 'bg-sky-500'
        : 'bg-emerald-500';

      return {
        id: hol.id,
        title: hol.holidayName || (hol as any).name || 'Holiday',
        date: hol.holidayDate || hol.date || '',
        category: type,
        badgeColor,
        dotColor,
        description: hol.description || `${type} • ${(hol.applicableDepartments || []).join(', ')}`,
        status: hol.status || 'Active',
        raw: hol,
      };
    });
  }, [filteredHolidays]);

  return (
    <div className="p-6 space-y-6 bg-[color:var(--crm-bg-app)] min-h-screen text-[color:var(--crm-text-primary)]">
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-5 h-5 text-emerald-100" />
          <span className="font-semibold text-sm">{successToast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[color:var(--crm-border-default)] pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-[color:var(--crm-text-primary)] tracking-tight flex items-center gap-2.5">
            <div className="p-2 bg-amber-500/10 rounded-lg text-amber-700">
              <PartyPopper className="w-6 h-6" />
            </div>
            Company & Financial Year Holiday Calendar (FY 2026-27)
          </h1>
          <p className="text-sm text-[color:var(--crm-text-secondary)] mt-1">
            Statutory Public Holidays, Plant Maintenance Shutdowns, Festive Observances & Departmental Schedules
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-[color:var(--crm-border-default)] hover:bg-[#F5EFEB] text-[color:var(--crm-text-secondary)] font-semibold text-xs rounded-lg transition shadow-sm"
            title="Reload holiday records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <HolidaysExcelImport />
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm rounded-lg shadow-md transition"
          >
            <Plus className="w-4 h-4" /> Add Holiday Entry
          </button>
        </div>
      </div>

      {/* Load Error Banner */}
      {loadError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-3 text-rose-800 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>The holidays could not be loaded. Please try again.</span>
          </div>
          <button
            onClick={handleRefresh}
            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-700 rounded-xl">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-[color:var(--crm-text-primary)]">{totalHolidays}</div>
            <div className="text-xs font-semibold text-[color:var(--crm-text-secondary)]">Total Annual Holidays</div>
          </div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl">
            <Sun className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-[color:var(--crm-text-primary)]">{publicCount}</div>
            <div className="text-xs font-semibold text-[color:var(--crm-text-secondary)]">Public & Festival Holidays</div>
          </div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-purple-50 text-purple-700 rounded-xl">
            <Star className="w-6 h-6" />
          </div>
          <div>
            <div className="text-2xl font-black text-[color:var(--crm-text-primary)]">{optionalCount}</div>
            <div className="text-xs font-semibold text-[color:var(--crm-text-secondary)]">Optional / Choice Offs</div>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-[color:var(--crm-border-default)] rounded-xl p-3.5 shadow-sm flex flex-col lg:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[color:var(--crm-text-tertiary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search holiday name, date (YYYY-MM-DD), notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600 focus:bg-white transition"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600"
          >
            <option value="all">All Holiday Types</option>
            <option value="Public Holiday">Public Holiday</option>
            <option value="Festival">Festival</option>
            <option value="Company Holiday">Company Holiday</option>
            <option value="Optional Holiday">Optional Holiday</option>
          </select>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600"
          >
            <option value="all">All Months</option>
            <option value="1">January</option>
            <option value="2">February</option>
            <option value="3">March</option>
            <option value="4">April</option>
            <option value="5">May</option>
            <option value="6">June</option>
            <option value="7">July</option>
            <option value="8">August</option>
            <option value="9">September</option>
            <option value="10">October</option>
            <option value="11">November</option>
            <option value="12">December</option>
          </select>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-2 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600"
          >
            <option value="all">All Departments</option>
            {DEPARTMENT_OPTIONS.filter((d) => d !== 'All Departments').map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <div className="flex items-center border border-[color:var(--crm-border-default)] rounded-lg p-0.5 bg-[color:var(--crm-bg-app)]">
            <button
              onClick={() => setViewMode('calendar')}
              className={`p-1.5 rounded-md transition ${viewMode === 'calendar' ? 'bg-white text-amber-700 shadow-xs' : 'text-[color:var(--crm-text-secondary)]'}`}
              title="Interactive Calendar View"
            >
              <CalendarDays className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`p-1.5 rounded-md transition ${viewMode === 'cards' ? 'bg-white text-amber-700 shadow-xs' : 'text-[color:var(--crm-text-secondary)]'}`}
              title="Card View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition ${viewMode === 'table' ? 'bg-white text-amber-700 shadow-xs' : 'text-[color:var(--crm-text-secondary)]'}`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Holiday Content: Calendar / Cards / Table */}
      {isLoading ? (
        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-12 text-center shadow-sm">
          <RefreshCw className="w-8 h-8 text-crm-brand-600 animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-[color:var(--crm-text-secondary)]">Loading holidays...</p>
        </div>
      ) : viewMode === 'calendar' ? (
        <ERPCalendarView
          events={holidayCalendarEvents}
          title="Company Holiday & Festival Calendar"
          subtitle="Interactive monthly grid with declared factory holidays, national festivals, and departmental leaves."
          onAddEvent={(dateStr) => {
            handleOpenAddModal();
            if (dateStr) {
              setFormData((prev) => ({ ...prev, holidayDate: dateStr }));
            }
          }}
          onSelectEvent={(ev) => {
            if (ev.raw) handleOpenEditModal(ev.raw);
          }}
          addEventLabel="Add Holiday"
          categories={[
            { key: 'Public Holiday', label: 'Public Holiday', color: 'bg-emerald-500' },
            { key: 'Festival', label: 'Festival', color: 'bg-amber-500' },
            { key: 'Company Holiday', label: 'Company Holiday', color: 'bg-sky-500' },
            { key: 'Optional Holiday', label: 'Optional', color: 'bg-purple-500' },
          ]}
        />
      ) : filteredHolidays.length === 0 ? (
        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <Calendar className="w-12 h-12 text-[color:var(--crm-text-tertiary)] mx-auto" />
          <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">No holidays found</h3>
          <p className="text-xs text-[color:var(--crm-text-secondary)] max-w-md mx-auto">
            {searchTerm || typeFilter !== 'all' || monthFilter !== 'all' || deptFilter !== 'all'
              ? 'No holiday records match your search criteria.'
              : 'No holidays have been configured for this financial year. Click "+ Add Holiday Entry" to create one.'}
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedHolidays.map((hol) => {
              const hDate = hol.holidayDate || hol.date || '';
              const parsedDate = hDate ? new Date(hDate) : null;
              const dayNum = parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.getDate() : '--';
              const monthStr = parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.toLocaleDateString('en-US', { month: 'short' }) : '';
              const dayName = parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.toLocaleDateString('en-US', { weekday: 'long' }) : '';

              return (
                <div
                  key={hol.id}
                  className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-5 space-y-4 shadow-sm hover:shadow-md hover:border-amber-300 transition duration-200 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 bg-amber-500 text-white rounded-2xl flex flex-col items-center justify-center font-bold shadow-xs shrink-0">
                          <span className="text-lg leading-none">{dayNum}</span>
                          <span className="text-[10px] uppercase tracking-wider">{monthStr}</span>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[color:var(--crm-text-primary)] leading-snug">
                            {hol.holidayName || (hol as any).name}
                          </h3>
                          <div className="text-xs font-semibold text-amber-800 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{dayName}</span>
                            <span className="text-[color:var(--crm-text-tertiary)] font-mono font-normal">({hDate})</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                          hol.holidayType === 'Festival'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : hol.holidayType === 'Company Holiday'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {hol.holidayType || 'Public Holiday'}
                      </span>
                    </div>

                    <div className="bg-[color:var(--crm-bg-app)] p-3 rounded-xl border border-[color:var(--crm-border-default)] space-y-1.5 text-xs">
                      <div className="flex items-center gap-1.5 text-[color:var(--crm-text-secondary)]">
                        <Building2 className="w-3.5 h-3.5 text-[color:var(--crm-text-secondary)] shrink-0" />
                        <span className="truncate">
                          {hol.applicableDepartments && Array.isArray(hol.applicableDepartments) && hol.applicableDepartments.length > 0
                            ? hol.applicableDepartments.join(', ')
                            : 'All Departments'}
                        </span>
                      </div>
                      {hol.description && (
                        <p className="text-[11px] text-[color:var(--crm-text-secondary)] line-clamp-2 italic">
                          &ldquo;{hol.description}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E2E7EF]/60 flex items-center justify-between text-xs">
                    <span className="font-mono text-[10px] text-[color:var(--crm-text-secondary)] bg-[color:var(--crm-bg-app)] px-2 py-0.5 rounded">
                      {hol.financialYear || 'FY 2026-27'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEditModal(hol)}
                        className="p-1.5 text-[color:var(--crm-text-secondary)] hover:text-amber-700 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                        title="Edit holiday"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmHoliday(hol)}
                        className="p-1.5 text-[color:var(--crm-text-secondary)] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                        title="Delete holiday"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Cards Pagination */}
          <div className="p-3.5 bg-white rounded-xl border border-[color:var(--crm-border-default)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[color:var(--crm-text-secondary)]">
            <div className="flex items-center gap-4">
              <div>
                Showing <span className="font-bold text-[color:var(--crm-text-primary)]">{startIndex + 1}</span> to{' '}
                <span className="font-bold text-[color:var(--crm-text-primary)]">{Math.min(startIndex + pageSize, filteredHolidays.length)}</span> of{' '}
                <span className="font-bold text-[color:var(--crm-text-primary)]">{filteredHolidays.length}</span> holidays
              </div>
              <div className="flex items-center gap-1.5">
                <span>Show:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded px-2 py-0.5 text-xs font-semibold text-[color:var(--crm-text-primary)]"
                >
                  <option value="6">6 per page</option>
                  <option value="12">12 per page</option>
                  <option value="24">24 per page</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-[color:var(--crm-border-default)] disabled:opacity-30 hover:bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-[color:var(--crm-text-primary)] px-2 font-mono">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-[color:var(--crm-border-default)] disabled:opacity-30 hover:bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold uppercase text-[11px] tracking-wider">
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Holiday Name</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Applicable Departments</th>
                    <th className="py-3.5 px-4">Financial Year</th>
                    <th className="py-3.5 px-4">Description</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E7EF]/60 text-[color:var(--crm-text-primary)]">
                  {paginatedHolidays.map((hol) => (
                    <tr key={hol.id} className="hover:bg-[#F4F6FA]/60 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-800">
                        {hol.holidayDate || hol.date}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[color:var(--crm-text-primary)]">
                        {hol.holidayName || (hol as any).name}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            hol.holidayType === 'Festival'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : hol.holidayType === 'Company Holiday'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}
                        >
                          {hol.holidayType || 'Public Holiday'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[color:var(--crm-text-secondary)]">
                        {hol.applicableDepartments && Array.isArray(hol.applicableDepartments) && hol.applicableDepartments.length > 0
                          ? hol.applicableDepartments.join(', ')
                          : 'All Departments'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[color:var(--crm-text-secondary)]">
                        {hol.financialYear || 'FY 2026-27'}
                      </td>
                      <td className="py-3.5 px-4 text-[color:var(--crm-text-secondary)] max-w-xs truncate">
                        {hol.description || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleOpenEditModal(hol)}
                            className="p-1.5 text-[color:var(--crm-text-secondary)] hover:text-amber-700 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                            title="Edit holiday"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmHoliday(hol)}
                            className="p-1.5 text-[color:var(--crm-text-secondary)] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete holiday"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Table Pagination */}
          <div className="p-3.5 bg-white rounded-xl border border-[color:var(--crm-border-default)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[color:var(--crm-text-secondary)]">
            <div className="flex items-center gap-4">
              <div>
                Showing <span className="font-bold text-[color:var(--crm-text-primary)]">{startIndex + 1}</span> to{' '}
                <span className="font-bold text-[color:var(--crm-text-primary)]">{Math.min(startIndex + pageSize, filteredHolidays.length)}</span> of{' '}
                <span className="font-bold text-[color:var(--crm-text-primary)]">{filteredHolidays.length}</span> records
              </div>
              <div className="flex items-center gap-1.5">
                <span>Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded px-2 py-0.5 text-xs font-semibold text-[color:var(--crm-text-primary)]"
                >
                  <option value="6">6</option>
                  <option value="12">12</option>
                  <option value="24">24</option>
                  <option value="50">50</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-[color:var(--crm-border-default)] disabled:opacity-30 hover:bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-[color:var(--crm-text-primary)] px-2 font-mono">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-[color:var(--crm-border-default)] disabled:opacity-30 hover:bg-[color:var(--crm-bg-app)] text-[color:var(--crm-text-secondary)] transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Holiday Modal */}
      {showModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModalWithConfirm();
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl relative my-8"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
              <h3 className="text-base font-bold text-[color:var(--crm-text-primary)] flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-crm-brand-600" />
                {editingHoliday ? `Edit Holiday (${editingHoliday.id})` : 'Add Holiday Entry'}
              </h3>
              <button
                type="button"
                onClick={closeModalWithConfirm}
                className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] p-1.5 rounded-lg hover:bg-[#F5EFEB] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form with noValidate to prevent native tooltip */}
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5 text-xs">
              {/* 1. Holiday Name */}
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                  Holiday Name <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  placeholder="e.g. Diwali (Laxmi Pujan)"
                  value={formData.holidayName}
                  onBlur={() => handleBlur('holidayName')}
                  onChange={(e) => handleChange('holidayName', e.target.value)}
                  className={`w-full px-3.5 py-2.5 bg-white border rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none transition ${
                    formErrors.holidayName
                      ? 'border-rose-400 bg-rose-50/20 focus:border-rose-500'
                      : 'border-[color:var(--crm-border-default)] focus:border-amber-600'
                  }`}
                />
                {formErrors.holidayName && (
                  <p className="text-rose-600 text-[11px] mt-1 flex items-center gap-1 font-medium animate-in fade-in duration-150">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {formErrors.holidayName}
                  </p>
                )}
              </div>

              {/* 2. Holiday Date & Holiday Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                    Holiday Date <span className="text-rose-500">*</span>
                  </label>
                  <ERPDatePicker
                    value={formData.holidayDate}
                    onChange={(val) => {
                      handleChange('holidayDate', val);
                      handleBlur('holidayDate');
                    }}
                    placeholder="Select holiday date..."
                    className="w-full"
                  />
                  {formErrors.holidayDate && (
                    <p className="text-rose-600 text-[11px] mt-1 flex items-center gap-1 font-medium animate-in fade-in duration-150">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {formErrors.holidayDate}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">
                    Holiday Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.holidayType}
                    onChange={(e) => handleChange('holidayType', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600 transition"
                  >
                    <option value="Public Holiday">Public Holiday</option>
                    <option value="Festival">Festival</option>
                    <option value="Company Holiday">Company Holiday</option>
                    <option value="Optional Holiday">Optional Holiday</option>
                  </select>
                </div>
              </div>

              {/* 3. Financial Year & Optional Choice */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Financial Year</label>
                  <input
                    type="text"
                    value={formData.financialYear}
                    onChange={(e) => handleChange('financialYear', e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600 transition"
                  />
                </div>

                <div className="flex items-center sm:pt-6">
                  <label className="flex items-center gap-2 cursor-pointer text-[color:var(--crm-text-secondary)] font-medium">
                    <input
                      type="checkbox"
                      checked={formData.isOptional}
                      onChange={(e) => handleChange('isOptional', e.target.checked)}
                      className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4 border-[color:var(--crm-border-default)]"
                    />
                    <span>Is Optional / Choice Holiday</span>
                  </label>
                </div>
              </div>

              {/* 4. Applicable Departments with Instant Selection */}
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Applicable Departments</label>
                <div className="flex flex-wrap gap-1.5 p-2.5 bg-[color:var(--crm-bg-app)] rounded-xl border border-[color:var(--crm-border-default)]">
                  {DEPARTMENT_OPTIONS.map((dept) => {
                    const isSelected = formData.applicableDepartments.includes(dept);
                    return (
                      <button
                        type="button"
                        key={dept}
                        onClick={() => toggleDepartment(dept)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-600 text-white shadow-xs'
                            : 'bg-white text-[color:var(--crm-text-secondary)] border border-[color:var(--crm-border-default)] hover:bg-[#F5EFEB]'
                        }`}
                      >
                        {dept}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Description / Notes */}
              <div>
                <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  placeholder="Optional details or instructions..."
                  value={formData.description}
                  onChange={(e) => handleChange('description', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600 transition"
                />
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 border-t border-[color:var(--crm-border-default)] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeModalWithConfirm}
                  className="px-4 py-2 bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold text-xs rounded-lg transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-lg shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {editingHoliday ? 'Update Holiday' : 'Save Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmHoliday && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteConfirmHoliday(null);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[color:var(--crm-text-primary)]">Delete Holiday Entry</h3>
                <p className="text-xs text-[color:var(--crm-text-secondary)]">
                  {deleteConfirmHoliday.id} • {deleteConfirmHoliday.holidayName || (deleteConfirmHoliday as any).name}
                </p>
              </div>
            </div>

            <p className="text-sm text-[color:var(--crm-text-secondary)] leading-relaxed">
              Are you sure you want to delete holiday <strong>{deleteConfirmHoliday.holidayName || (deleteConfirmHoliday as any).name}</strong> on {deleteConfirmHoliday.holidayDate || deleteConfirmHoliday.date}?
            </p>

            <div className="pt-3 border-t border-[color:var(--crm-border-default)] flex items-center justify-end gap-3 text-xs">
              <button
                type="button"
                onClick={() => setDeleteConfirmHoliday(null)}
                className="px-4 py-2 bg-[color:var(--crm-bg-app)] hover:bg-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-semibold rounded-lg transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg shadow transition cursor-pointer"
              >
                Yes, Delete Holiday
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
