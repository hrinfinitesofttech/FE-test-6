'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useERP } from '../../../context/ERPContext';
import { DesignJob, DesignJobStatus } from '../../../types/designer';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { formatDate } from '../../../lib/utils';
import { limited, uploadDesignFile, UPLOADS_AT_ONCE } from '../../../lib/designFiles';
import { DxfViewer } from '../../../components/designer/DxfViewer';
import { DesignParts } from '../../../components/designer/DesignParts';
import { toast } from '../../../context/ToastContext';
import { isBomTask, isDesignTask } from '../../../lib/designTasks';
import {
  Palette,
  CheckCircle2,
  Clock,
  User,
  Calendar,
  X,
  FileText,
  Upload,
  UploadCloud,
  File,
  Eye,
  Download,
  Trash2,
  Check,
  Sparkles,
  ExternalLink,
  Layers,
  FolderArchive,
  Image as ImageIcon,
  AlertCircle,
  FileCheck,
  Building2,
  Tag,
  ArrowRight,
  Loader2,
} from 'lucide-react';

interface UploadedDesignFile {
  name: string;
  sizeText: string;
  type: string;
  dataUrl?: string;
  /** drawings and documents are sent as picked; only photos are resized first (dataUrl) */
  file?: File;
}

const PLACEHOLDER_DESIGNERS = new Set(['', 'unassigned', 'design team', 'design dept', 'design department']);
const isPlaceholderDesigner = (name?: string) => PLACEHOLDER_DESIGNERS.has(String(name || '').trim().toLowerCase());
const hasUploadedDrawing = (job: DesignJob) => Boolean(job.drawingFileName || (job.attachments && job.attachments.length > 0));

export default function DesignJobsPage() {
  const [mounted, setMounted] = useState(false);
  const {
    designJobs,
    updateDesignJob,
    createDesignJobFromPlan,
    completeDesignJob,
    addDesignJob,
    projectPlanningRecords,
    projectJobs,
    currentUser,
    assignableStaff: availableEmployees,
    addDrawing2D,
    loadedModules,
  } = useERP();
  const employees = availableEmployees;
  // Until the design jobs have come from the server the counts are not known yet: show … instead of a wrong 0
  const ready = (loadedModules || []).includes('designer');
  const n = (v: number) => (ready ? v : '…');

  const [notificationMsg, setNotificationMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'completed'>('all');

  // Upload Modal State
  const [uploadingJob, setUploadingJob] = useState<DesignJob | null>(null);
  const [partsJob, setPartsJob] = useState<DesignJob | null>(null);
  const [modalUploadFiles, setModalUploadFiles] = useState<UploadedDesignFile[]>([]);
  const [modalDrawingTitle, setModalDrawingTitle] = useState('');
  const [modalDrawingCategory, setModalDrawingCategory] = useState<'GA' | 'Fabrication' | 'P&ID' | 'Electrical' | 'Layout' | '3D Model'>('GA');
  const [modalDrawingRevision, setModalDrawingRevision] = useState('REV-01');
  const [modalIsDragging, setModalIsDragging] = useState(false);
  const [modalRemarks, setModalRemarks] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const modalFileInputRef = useRef<HTMLInputElement | null>(null);

  // View / Preview Modal State
  const [previewJob, setPreviewJob] = useState<DesignJob | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const processFiles = (files: FileList | File[]) => {
    Array.from(files).forEach((file) => {
      const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|bmp)$/i.test(file.name);

      if (isImg) {
        // High-resolution canvas downscaling (max 1600px, 85% JPEG) to prevent oversized payloads and 400 errors
        const reader = new FileReader();
        reader.onload = (e) => {
          const rawData = e.target?.result as string;
          const img = new Image();
          img.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              const maxDim = 1600;
              let width = img.width;
              let height = img.height;
              if (width > maxDim || height > maxDim) {
                if (width > height) {
                  height = Math.round((height * maxDim) / width);
                  width = maxDim;
                } else {
                  width = Math.round((width * maxDim) / height);
                  height = maxDim;
                }
              }
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0, width, height);
                const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
                const approxBytes = Math.round((compressedDataUrl.length - 23) * 0.75);
                const newFileItem: UploadedDesignFile = {
                  name: file.name.replace(/\.[^/.]+$/, '.jpg'),
                  sizeText: formatFileSize(approxBytes > 0 ? approxBytes : file.size),
                  type: 'image/jpeg',
                  dataUrl: compressedDataUrl,
                };
                setModalUploadFiles((prev) => [...prev, newFileItem]);
                if (!modalDrawingTitle) {
                  setModalDrawingTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
                }
                return;
              }
            } catch (err) {
              console.warn('Canvas resize fallback:', err);
            }
            // Fallback if canvas context fails
            const newFileItem: UploadedDesignFile = {
              name: file.name,
              sizeText: formatFileSize(file.size),
              type: file.type || 'image/jpeg',
              dataUrl: rawData,
            };
            setModalUploadFiles((prev) => [...prev, newFileItem]);
            if (!modalDrawingTitle) {
              setModalDrawingTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
            }
          };
          img.onerror = () => {
            const newFileItem: UploadedDesignFile = {
              name: file.name,
              sizeText: formatFileSize(file.size),
              type: file.type || 'image/jpeg',
              dataUrl: rawData,
            };
            setModalUploadFiles((prev) => [...prev, newFileItem]);
          };
          img.src = rawData;
        };
        reader.readAsDataURL(file);
      } else {
        // CAD, PDF, ZIP files: kept as they are, byte for byte
        const ext = file.name.split('.').pop()?.toUpperCase() || 'FILE';
        setModalUploadFiles((prev) => [...prev, { name: file.name, sizeText: formatFileSize(file.size), type: file.type || ext, file }]);
        if (!modalDrawingTitle) {
          setModalDrawingTitle(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
        }
      }
    });
  };

  // Merge designJobs with any design tasks from projectPlanningRecords that aren't synced yet
  const allMergedJobs = useMemo(() => {
    // BOM jobs are made on the BOM page, so only design work is listed here
    const list: DesignJob[] = designJobs.filter((j) => !isBomTask(j.drawingTitle));

    projectPlanningRecords.forEach((plan) => {
      if (!plan.tasks) return;
      const designTasks = plan.tasks.filter((t) => isDesignTask(t.taskName, t.assignedPersons));
      designTasks.forEach((task, idx) => {
        const desNo = `DES-${plan.projectNumber}-${idx + 1}`;
        const alreadyExists = list.some(
          (j) =>
            j.id === desNo ||
            (j.planningTaskId && j.planningTaskId === task.id) ||
            (j.projectId === plan.projectId && (j.drawingTitle || '').toLowerCase() === task.taskName.toLowerCase())
        );

        if (!alreadyExists) {
          const desNum = desNo;
          list.push({
            id: desNum,
            designJobNumber: desNum,
            projectId: plan.projectId,
            projectNumber: plan.projectNumber,
            jobNumber: (plan as any).jobNumber || plan.projectNumber,
            customerId: (plan as any).customerId || '',
            customerName: plan.customerName || 'Customer',
            customerPoNumber: plan.customerPoNumber || '',
            salesOrderNumber: '',
            productName: plan.productName || 'Process Equipment',
            quantity: 1,
            deliveryDate: plan.deliveryDate || task.endDate || '',
            designManager: task.assignedPersons?.[0] && !isPlaceholderDesigner(task.assignedPersons[0]) ? task.assignedPersons[0] : 'Unassigned',
            assignedDesigner: task.assignedPersons && task.assignedPersons.length > 0 ? task.assignedPersons.join(', ') : 'Unassigned',
            priority: 'high',
            requiredDate: task.endDate || plan.deliveryDate || '',
            startDate: task.startDate || '',
            targetCompletionDate: task.endDate || '',
            durationDays: task.durationDays || 0,
            status: task.status === 'completed' ? 'approved' : 'assigned',
            remarks: task.remarks || `From Project Planning (${plan.projectNumber})`,
            activeRevision: 'REV-00',
            drawingTitle: task.taskName,
            createdDate: plan.createdAt ? plan.createdAt.split('T')[0] : '2026-10-18',
            planningTaskId: task.id,
            planningId: plan.id,
          });
        }
      });
    });

    return list;
  }, [designJobs, projectPlanningRecords]);

  // Statistics calculation
  const stats = useMemo(() => {
    const total = allMergedJobs.length;
    const completed = allMergedJobs.filter(
      (j) =>
        j.status === 'approved' ||
        j.status === 'released_to_production' ||
        j.status === 'bom_approved' ||
        Boolean(j.completedDate)
    ).length;
    const withDrawings = allMergedJobs.filter(
      (j) => Boolean(j.drawingFileName) || Boolean(j.attachments && j.attachments.length > 0)
    ).length;
    const pending = total - completed;
    return { total, completed, withDrawings, pending };
  }, [allMergedJobs]);

  // Filtered by status
  const displayData = useMemo(() => {
    return allMergedJobs.filter((j) => {
      const isCompleted =
        j.status === 'approved' ||
        j.status === 'released_to_production' ||
        j.status === 'bom_approved' ||
        Boolean(j.completedDate);
      if (statusFilter === 'completed') return isCompleted;
      if (statusFilter === 'in_progress') return !isCompleted;
      return true;
    });
  }, [allMergedJobs, statusFilter]);

  // Assign a named designer directly from the Design Jobs table
  const handleAssignDesigner = async (job: DesignJob, designerName: string) => {
    const clean = designerName.trim();
    if (!clean) return;
    try {
      if (isSavedDesignJob(job.id)) {
        updateDesignJob(job.id, { assignedDesigner: clean });
      } else {
        await createDesignJobFromPlan({ ...job, assignedDesigner: clean, status: 'assigned' });
      }
      toast.success(`Assigned ${job.designJobNumber} to ${clean}.`);
    } catch (err: any) {
      toast.error(err?.data?.error || err?.message || 'Could not assign designer');
    }
  };

  // Handle Complete Work (requires a named designer, uploaded drawing, and confirmation)
  const handleCompleteWork = (job: DesignJob) => {
    if (isPlaceholderDesigner(job.assignedDesigner)) {
      toast.warning('Assign a Designer First', `Assign a named designer to ${job.designJobNumber} before marking it Completed.`);
      return;
    }
    if (!hasUploadedDrawing(job)) {
      toast.warning('Upload Drawing First', `Upload a drawing file for ${job.designJobNumber} before marking it Completed.`);
      return;
    }
    toast.confirm({
      title: 'Mark Design Job Completed?',
      message: `Complete ${job.designJobNumber} (${job.productName}) assigned to ${job.assignedDesigner} with drawing "${job.drawingFileName || job.attachments?.[0]?.name || 'attached'}"?`,
      confirmText: 'Mark Completed',
      cancelText: 'Cancel',
      onConfirm: async () => {
        const by = currentUser?.name || job.assignedDesigner || 'Designer';
        let target = job;
        // A job that is still only a planning task has to be saved before it can be completed
        if (!isSavedDesignJob(job.id)) {
          try {
            target = await createDesignJobFromPlan({ ...job, status: 'approved', completedDate: new Date().toISOString().split('T')[0], completedBy: by });
          } catch (err: any) {
            toast.error(err?.data?.error || err?.message || 'The job could not be saved');
            return;
          }
        }
        completeDesignJob(target.id, by, 'Design completed and approved', target);
        setNotificationMsg(`Design Job "${job.designJobNumber}" for ${job.productName} marked as Completed successfully!`);
        setTimeout(() => setNotificationMsg(''), 6000);
      },
    });
  };

  // Open Upload Modal
  const handleOpenUploadModal = (job: DesignJob) => {
    setUploadingJob(job);
    setModalDrawingTitle(job.drawingTitle || `${job.productName} Design Drawing`);
    setModalDrawingRevision(job.activeRevision || 'REV-01');
    setModalUploadFiles([]);
    setModalRemarks('');
  };

  const isSavedDesignJob = (id: string) => designJobs.some((x) => x.id === id);

  // Parts are saved on the server against the job, so a job that is still only a planning task is saved first
  const openParts = async (job: DesignJob) => {
    try {
      setPartsJob(isSavedDesignJob(job.id) ? job : await createDesignJobFromPlan(job));
    } catch (err: any) {
      toast.error(err?.data?.error || err?.message || 'The design job could not be opened');
    }
  };

  // Save Uploaded Design
  const handleSaveUploadDesign = async (andComplete = false) => {
    if (!uploadingJob) return;
    if (andComplete) {
      if (isPlaceholderDesigner(uploadingJob.assignedDesigner)) {
        toast.warning('Assign a Designer First', `Assign a named designer to ${uploadingJob.designJobNumber} before completing it.`);
        return;
      }
      if (!modalUploadFiles.length && !hasUploadedDrawing(uploadingJob)) {
        toast.warning('Drawing Required', 'Attach at least one drawing file before marking this job Completed.');
        return;
      }
    }

    setIsSaving(true);
    try {
      const primaryFile = modalUploadFiles[0];
      const drwCategory = modalDrawingCategory || 'GA';
      const drwNum = `DWG-${uploadingJob.jobNumber || uploadingJob.projectNumber || '2026'}-${Date.now().toString().slice(-3)}`;
      const drwTitle = modalDrawingTitle || (primaryFile ? primaryFile.name.replace(/\.[^/.]+$/, '') : `${uploadingJob.productName} Drawing`);
      const drwRev = modalDrawingRevision || 'REV-01';

      const existingAtts = uploadingJob.attachments || [];
      // The server keeps each file compressed and gives back a link that returns the original
      const jobKey = uploadingJob.designJobNumber || uploadingJob.id;
      const run = limited(UPLOADS_AT_ONCE);   // several files go up at the same time
      const links = await Promise.all(modalUploadFiles.map((f) => run(async () =>
        uploadDesignFile(f.file || (await (await fetch(f.dataUrl as string)).blob()), f.name, jobKey))));
      const newAtts = modalUploadFiles.map((f, idx) => ({
        id: `ATT-${Date.now()}-${idx}`,
        name: f.name,
        size: f.sizeText,
        type: f.type,
        category: drwCategory,
        url: links[idx],
        uploadedAt: new Date().toISOString().split('T')[0],
      }));

      const updates: Partial<DesignJob> = {
        drawingTitle: drwTitle,
        drawingCategory: drwCategory,
        activeRevision: drwRev,
        remarks: modalRemarks ? `${uploadingJob.remarks ? uploadingJob.remarks + ' | ' : ''}${modalRemarks}` : uploadingJob.remarks,
      };

      if (primaryFile) {
        updates.drawingFileName = primaryFile.name;
        updates.drawingNumber = drwNum;
        updates.drawingFormat = primaryFile.name.split('.').pop()?.toUpperCase() || 'FILE';
        updates.fileSize = primaryFile.sizeText;
        updates.fileUrl = links[0];
        updates.attachments = [...newAtts, ...existingAtts];
      }

      if (andComplete) {
        updates.status = 'approved';
        updates.completedDate = new Date().toISOString().split('T')[0];
        updates.completedBy = currentUser?.name || uploadingJob.assignedDesigner || 'Designer';
      } else {
        if (uploadingJob.status === 'assigned') {
          updates.status = 'in_progress';
        }
      }

      // A job that so far was only a task in Project Planning has to be saved first, or the file would be lost
      let target: DesignJob = { ...uploadingJob, ...updates };
      if (isSavedDesignJob(uploadingJob.id)) updateDesignJob(uploadingJob.id, updates);
      else target = await createDesignJobFromPlan(target);

      // If andComplete is requested, trigger completeDesignJob logic as well to sync project planning
      if (andComplete) {
        completeDesignJob(target.id, currentUser?.name || uploadingJob.assignedDesigner, 'Completed with design file upload', target);
      }

      // Register drawing in 2D Drawing registry
      if (primaryFile && addDrawing2D) {
        addDrawing2D({
          drawingNumber: drwNum,
          projectId: uploadingJob.projectId,
          jobNumber: uploadingJob.jobNumber,
          designJobId: target.designJobNumber || target.id,
          machineName: uploadingJob.productName,
          drawingTitle: drwTitle,
          category: drwCategory as any,
          revision: drwRev,
          designer: uploadingJob.assignedDesigner || 'Design Team',
          fileFormat: (primaryFile.name.split('.').pop()?.toUpperCase() as any) || 'IMAGE',
          fileUrl: links[0],
          fileSize: primaryFile.sizeText,
          status: andComplete ? 'approved' : 'draft',
        });
      }

      setNotificationMsg(
        andComplete
          ? `Uploaded design "${primaryFile?.name || drwTitle}" and marked Job ${target.designJobNumber} as COMPLETED!`
          : `Uploaded design file(s) for Job ${target.designJobNumber} successfully!`
      );
      setTimeout(() => setNotificationMsg(''), 6000);
      setUploadingJob(null);
      setModalUploadFiles([]);
    } catch (err: any) {
      console.error('Error saving design upload:', err);
      toast.error(err?.data?.error || err?.message || 'The file could not be uploaded');
    } finally {
      setIsSaving(false);
    }
  };

  // Table Columns Definition
  const columns: ERPColumn<DesignJob>[] = [
    {
      key: 'projectDetails',
      header: 'UTF no. & Customer',
      cell: (job) => {
        return (
          <div className="space-y-1 max-w-[240px]">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-bold text-xs text-crm-brand-700">
                {job.projectNumber || job.projectId}
              </span>
              {job.customerPoNumber && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                  PO: {job.customerPoNumber}
                </span>
              )}
            </div>
            <div className="font-bold text-xs text-slate-800 truncate" title={job.productName}>
              {job.productName}
            </div>
            <div className="text-[11px] text-slate-500 truncate" title={job.customerName}>
              {job.customerName}
            </div>
          </div>
        );
      },
    },
    {
      key: 'designJobNumber',
      header: 'Design Job #',
      cell: (job) => {
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-black text-xs text-crm-brand-700 tracking-tight">
                {job.designJobNumber}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                {job.activeRevision || 'REV-00'}
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Created: {formatDate(job.createdDate)}
            </div>
          </div>
        );
      },
    },
    {
      key: 'drawingTitle',
      header: 'Design Task / Title',
      cell: (job) => {
        return (
          <div className="space-y-1 max-w-[220px]">
            <div className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-crm-brand-600 flex-shrink-0" />
              <span className="truncate" title={job.drawingTitle || 'Design Preparation'}>
                {job.drawingTitle || 'Design Preparation'}
              </span>
            </div>
            {job.remarks && (
              <p className="text-[10px] text-slate-500 line-clamp-1 italic" title={job.remarks}>
                {job.remarks}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'assignedDesigner',
      header: 'Assigned Designer',
      cell: (job) => {
        const raw = job.assignedDesigner || '';
        const unassigned = isPlaceholderDesigner(raw);
        const displayName = unassigned ? 'Unassigned' : raw;
        const isCompleted =
          job.status === 'approved' ||
          job.status === 'released_to_production' ||
          job.status === 'bom_approved' ||
          Boolean(job.completedDate);
        const designerOptions = employees.map((e) => e.name).filter(Boolean);
        return (
          <div className="flex items-center gap-2 min-w-[155px]">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border flex-shrink-0 ${unassigned ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-crm-brand-100 text-crm-brand-800 border-crm-brand-200'}`}>
              {unassigned ? '!' : displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              {isCompleted ? (
                <span className="text-xs font-semibold text-slate-800 block truncate max-w-[130px]" title={displayName}>
                  {displayName}
                </span>
              ) : (
                <select
                  aria-label={`Assign designer for ${job.designJobNumber}`}
                  value={unassigned ? '' : raw}
                  onChange={(e) => handleAssignDesigner(job, e.target.value)}
                  className={`w-full max-w-[145px] px-1.5 py-0.5 rounded-md border text-[11px] font-semibold bg-white cursor-pointer focus:outline-none ${unassigned ? 'border-amber-300 text-amber-800 bg-amber-50' : 'border-slate-200 text-slate-800'}`}
                >
                  <option value="">Unassigned — pick designer</option>
                  {!unassigned && !designerOptions.includes(raw) && <option value={raw}>{raw}</option>}
                  {designerOptions.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              )}
              <span className={`text-[10px] block ${unassigned ? 'text-amber-700 font-medium' : 'text-slate-500'}`}>
                {unassigned ? 'Assign a designer' : 'Engineering'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'timeline',
      header: 'Target Timeline',
      cell: (job) => {
        const target = job.targetCompletionDate || job.requiredDate || job.deliveryDate;
        return (
          <div className="space-y-0.5 text-xs font-mono">
            {job.startDate && (
              <div className="text-[10px] text-slate-500">
                Start: <span className="font-semibold text-slate-700">{formatDate(job.startDate)}</span>
              </div>
            )}
            <div className="text-xs font-bold text-amber-700">
              Due: {formatDate(target)}
            </div>
            {job.durationDays ? (
              <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                {job.durationDays} Days Duration
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'uploadedDesign',
      header: 'Uploaded Design / Image',
      cell: (job) => {
        const hasFile = Boolean(job.drawingFileName || (job.attachments && job.attachments.length > 0));
        const primaryFile = job.attachments?.[0] || (job.drawingFileName ? {
          name: job.drawingFileName,
          type: job.drawingFormat || 'DOCUMENT',
          size: job.fileSize,
          url: job.fileUrl,
        } : null);

        const isImage = primaryFile?.type?.toLowerCase().includes('image') ||
          primaryFile?.name?.toLowerCase().endsWith('.jpg') ||
          primaryFile?.name?.toLowerCase().endsWith('.jpeg') ||
          primaryFile?.name?.toLowerCase().endsWith('.png') ||
          primaryFile?.name?.toLowerCase().endsWith('.webp');

        if (!hasFile || !primaryFile) {
          return (
            <div className="flex items-center gap-1.5 text-amber-600 bg-amber-50 px-2 py-1 rounded-lg border border-amber-200 w-fit">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="text-[11px] font-semibold">Pending Upload</span>
            </div>
          );
        }

        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {isImage && primaryFile.url ? (
                <button
                  type="button"
                  onClick={() => setPreviewJob(job)}
                  className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 flex-shrink-0 hover:opacity-80 transition cursor-pointer"
                  title="Click to view image"
                >
                  <img src={primaryFile.url} alt={primaryFile.name} className="w-full h-full object-cover" />
                </button>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-crm-brand-50 border border-crm-brand-200 text-crm-brand-700 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
              )}
              <div className="overflow-hidden">
                <span className="text-xs font-bold text-slate-800 block truncate max-w-[130px]" title={primaryFile.name}>
                  {primaryFile.name}
                </span>
                <span className="text-[10px] text-slate-500 font-mono block">
                  {primaryFile.size || 'Design File'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPreviewJob(job)}
              className="text-[10px] font-bold text-crm-brand-700 hover:text-crm-brand-900 flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>Preview Design</span>
            </button>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      cell: (job) => {
        const isCompleted =
          job.status === 'approved' ||
          job.status === 'released_to_production' ||
          job.status === 'bom_approved' ||
          Boolean(job.completedDate);

        if (isCompleted) {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                Completed
              </span>
              {job.completedDate && (
                <span className="block text-[10px] text-slate-400 font-mono">
                  {formatDate(job.completedDate)}
                </span>
              )}
            </div>
          );
        }

        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            In Progress
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (job) => {
        const isCompleted =
          job.status === 'approved' ||
          job.status === 'released_to_production' ||
          job.status === 'bom_approved' ||
          Boolean(job.completedDate);

        return (
          <div className="flex items-center gap-2 flex-wrap">
            {/* Upload Design Image / File */}
            <button
              type="button"
              onClick={() => handleOpenUploadModal(job)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-crm-brand-600 text-slate-700 hover:text-crm-brand-700 text-xs font-bold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              title="Upload JPG/PNG image, PDF or CAD folder"
            >
              <Upload className="w-3.5 h-3.5 text-crm-brand-600" />
              <span>{job.drawingFileName || (job.attachments && job.attachments.length > 0) ? 'Update Design' : 'Upload Design'}</span>
            </button>

            {/* Part-wise drawings: each part goes to Nesting on its own */}
            <button
              type="button"
              onClick={() => openParts(job)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-crm-brand-600 text-slate-700 hover:text-crm-brand-700 text-xs font-bold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              title="Upload the drawing of each part"
            >
              <Layers className="w-3.5 h-3.5 text-crm-brand-600" />
              <span>Parts</span>
            </button>

            {/* Complete Work Button */}
            {!isCompleted ? (
              <button
                type="button"
                onClick={() => handleCompleteWork(job)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                title="Mark design work as completed"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Complete Work</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPreviewJob(job)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                title="View completed details"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>View</span>
              </button>
            )}
          </div>
        );
      },
    },
  ];

  if (!mounted) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Design Jobs</span>
            <Palette className="w-4 h-4 text-crm-brand-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{n(stats.total)}</div>
          <div className="text-[11px] text-slate-500">Planned from projects</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">In Progress</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-blue-600">{n(stats.pending)}</div>
          <div className="text-[11px] text-slate-500">Currently active on drafting</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Designs Uploaded</span>
            <ImageIcon className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-purple-600">{n(stats.withDrawings)}</div>
          <div className="text-[11px] text-slate-500">Drawings / images attached</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Completed Work</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600">{n(stats.completed)}</div>
          <div className="text-[11px] text-slate-500">Approved & released</div>
        </div>
      </div>

      {/* Notification Toast */}
      {notificationMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-950 flex items-center justify-between gap-2 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{notificationMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotificationMsg('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Standard ERP List View */}
      <ERPListPageLayout<DesignJob>
        breadcrumbs={['DASHBOARD', 'DESIGN & ENGINEERING', 'DESIGN JOBS']}
        columns={columns}
        data={displayData}
        onRowClick={openParts}
        searchPlaceholder="Search Design Job #, Project #, Customer, Scope, Designer..."
        extraHeaderActions={
          <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg flex-shrink-0" role="group" aria-label="Job status">
            {([
              ['all', `All (${n(stats.total)})`],
              ['in_progress', `In Progress (${n(stats.pending)})`],
              ['completed', `Completed (${n(stats.completed)})`],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={statusFilter === id}
                onClick={() => setStatusFilter(id)}
                className={`h-8 px-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  statusFilter === id ? 'bg-white text-crm-brand-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {/* ========================================================================= */}
      {/* MODAL 1: UPLOAD DESIGN / DRAWING IMAGE & COMPLETE WORK                     */}
      {/* ========================================================================= */}
      {partsJob && <DesignParts job={partsJob} onClose={() => setPartsJob(null)} />}

      {uploadingJob && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 space-y-5 my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-crm-brand-700" />
                  <span>Upload Design Image / File</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Job <span className="font-mono font-bold text-slate-700">{uploadingJob.designJobNumber}</span> • {uploadingJob.productName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadingJob(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Project Context Summary */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px]">PROJECT / PO</span>
                <span className="font-mono font-bold text-slate-800">{uploadingJob.projectNumber || uploadingJob.projectId}</span>
                {uploadingJob.customerPoNumber && (
                  <span className="text-[10px] text-blue-600 block">PO: {uploadingJob.customerPoNumber}</span>
                )}
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">CUSTOMER</span>
                <span className="font-bold text-slate-800 truncate block">{uploadingJob.customerName}</span>
              </div>
            </div>

            {/* Drawing Meta Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Drawing Title / Scope</label>
                <input
                  type="text"
                  value={modalDrawingTitle}
                  onChange={(e) => setModalDrawingTitle(e.target.value)}
                  placeholder="e.g. GA Drawing, 3D Equipment Layout"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-crm-brand-700"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Revision</label>
                <input
                  type="text"
                  value={modalDrawingRevision}
                  onChange={(e) => setModalDrawingRevision(e.target.value)}
                  placeholder="e.g. REV-01"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono font-bold uppercase focus:outline-none focus:border-crm-brand-700"
                />
              </div>
            </div>

            {/* Drag & Drop File Upload Area */}
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                Select Design Image / CAD / ZIP Folder
              </label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setModalIsDragging(true);
                }}
                onDragLeave={() => setModalIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setModalIsDragging(false);
                  if (e.dataTransfer.files) processFiles(e.dataTransfer.files);
                }}
                onClick={() => modalFileInputRef.current?.click()}
                className={`p-6 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer transition text-center ${
                  modalIsDragging
                    ? 'border-crm-brand-600 bg-crm-brand-50'
                    : 'border-slate-300 hover:border-crm-brand-600 bg-slate-50 hover:bg-white'
                }`}
              >
                <input
                  ref={modalFileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/svg+xml,application/pdf,.dwg,.dxf,.step,.stp,.zip,.rar"
                  onChange={(e) => {
                    if (e.target.files) processFiles(e.target.files);
                  }}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-full bg-crm-brand-100 text-crm-brand-700 flex items-center justify-center">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-800 block">
                    Click to browse or drag & drop design files
                  </span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    Supports JPG, PNG, PDF, CAD (DWG/DXF), ZIP / Drawing folders
                  </span>
                </div>
              </div>
            </div>

            {/* File Previews List */}
            {modalUploadFiles.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-slate-700 block">Selected Files ({modalUploadFiles.length})</span>
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {modalUploadFiles.map((file, idx) => {
                    const isImg = file.type.toLowerCase().includes('image') || file.dataUrl?.startsWith('data:image');
                    return (
                      <div
                        key={idx}
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 overflow-hidden">
                          {isImg && file.dataUrl ? (
                            <img src={file.dataUrl} alt={file.name} className="w-8 h-8 rounded object-cover flex-shrink-0 border border-slate-200" />
                          ) : (
                            <div className="w-8 h-8 rounded bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center flex-shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                          )}
                          <div className="truncate">
                            <span className="font-bold text-slate-800 block truncate" title={file.name}>{file.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{file.sizeText}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setModalUploadFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 rounded text-red-500 hover:bg-red-50 transition cursor-pointer"
                          title="Remove file"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Designer Notes */}
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Notes / Remarks</label>
              <input
                type="text"
                value={modalRemarks}
                onChange={(e) => setModalRemarks(e.target.value)}
                placeholder="e.g. Design verified with client specifications, ready for manufacturing"
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-crm-brand-700"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setUploadingJob(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSaveUploadDesign(false)}
                className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 font-bold rounded-xl text-xs transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />}
                <span>Upload File Only</span>
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSaveUploadDesign(true)}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving & Syncing...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Upload & Complete Work</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: VIEW / PREVIEW DESIGN DRAWINGS & SPECS                           */}
      {/* ========================================================================= */}
      {previewJob && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-sm text-crm-brand-700">{previewJob.designJobNumber}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    {previewJob.activeRevision || 'REV-00'}
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900 mt-1">
                  {previewJob.productName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewJob(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Project Details Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold">PROJECT NUMBER</span>
                <span className="font-mono font-bold text-slate-800">{previewJob.projectNumber || previewJob.projectId}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold">CUSTOMER</span>
                <span className="font-bold text-slate-800 truncate block">{previewJob.customerName}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold">CUSTOMER PO</span>
                <span className="font-mono font-bold text-blue-700">{previewJob.customerPoNumber || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold">DESIGNER</span>
                <span className="font-bold text-slate-800">{previewJob.assignedDesigner}</span>
              </div>
            </div>

            {/* Design Images / Drawing Attachments Preview */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">Design Drawing / Uploaded Files</span>
              {previewJob.attachments && previewJob.attachments.length > 0 ? (
                <div className="space-y-3">
                  {previewJob.attachments.map((att, idx) => {
                    const isImg = att.type?.toLowerCase().includes('image') || att.url?.startsWith('data:image') ||
                      att.name.toLowerCase().endsWith('.jpg') || att.name.toLowerCase().endsWith('.jpeg') || att.name.toLowerCase().endsWith('.png');
                    return (
                      <div key={idx} className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-crm-brand-700" />
                            <span className="text-xs font-bold text-slate-800">{att.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">({att.size || 'File'})</span>
                          </div>
                          {att.url && (
                            <a
                              href={att.url}
                              download={att.name}
                              className="px-2.5 py-1 bg-white border border-slate-200 hover:border-crm-brand-600 rounded-lg text-xs font-bold text-crm-brand-700 flex items-center gap-1 shadow-2xs cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>Download</span>
                            </a>
                          )}
                        </div>
                        {att.url && att.name.toLowerCase().endsWith('.dxf') && (
                          <DxfViewer url={att.url} name={att.name} />
                        )}
                        {isImg && att.url && (
                          <div className="max-h-96 rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center p-2">
                            <img src={att.url} alt={att.name} className="max-h-92 w-auto object-contain rounded" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : previewJob.fileUrl ? (
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">{previewJob.drawingFileName || 'Drawing File'}</span>
                    <a
                      href={previewJob.fileUrl}
                      download={previewJob.drawingFileName || 'design-drawing'}
                      className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-crm-brand-700 flex items-center gap-1 shadow-2xs"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </a>
                  </div>
                  {previewJob.fileUrl.startsWith('http') && (previewJob.drawingFileName || '').toLowerCase().endsWith('.dxf') && (
                    <DxfViewer url={previewJob.fileUrl} name={previewJob.drawingFileName || 'drawing.dxf'} />
                  )}
                  {previewJob.fileUrl.startsWith('data:image') && (
                    <div className="max-h-96 rounded-lg overflow-hidden border border-slate-200 bg-white flex items-center justify-center p-2">
                      <img src={previewJob.fileUrl} alt="Design drawing" className="max-h-92 w-auto object-contain rounded" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl text-slate-500 text-xs">
                  <AlertCircle className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                  No design image or CAD drawing has been uploaded for this job yet.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setPreviewJob(null);
                  handleOpenUploadModal(previewJob);
                }}
                className="px-4 py-2 bg-white border border-slate-200 hover:border-crm-brand-600 text-crm-brand-700 font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Upload / Update Files</span>
              </button>

              <div className="flex items-center gap-2">
                {previewJob.status !== 'approved' && previewJob.status !== 'released_to_production' && !previewJob.completedDate && (
                  <button
                    type="button"
                    onClick={() => {
                      handleCompleteWork(previewJob);
                      setPreviewJob(null);
                    }}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>Complete Work</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewJob(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
