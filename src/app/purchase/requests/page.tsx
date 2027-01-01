'use client';

import { projectRefs, useProjectNo, UtfNo } from '@/components/list/utfColumn';
import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { RequestForQuotation, RFQItem, Supplier } from '../../../types/purchase';
import { toast } from '../../../context/ToastContext';
import { printContent } from '@/lib/printUtils';
import {
  FileText,
  Plus,
  Printer,
  Share2,
  Mail,
  Send,
  Eye,
  Edit,
  Trash2,
  CheckCircle2,
  X,
  Phone,
  MessageSquare,
  Building,
  Package,
  ArrowRight,
  Sparkles,
  Layers,
  Calendar,
  AlertTriangle,
  FolderKanban,
  Loader2,
} from 'lucide-react';
import { api } from '@/lib/apiClient';
import { NumInput } from '@/components/ui/NumInput';

export default function PurchaseRequestsPage() {
  const router = useRouter();
  const {
    rfqs = [],
    addRFQ,
    updateRFQ,
    deleteRFQ,
    suppliers = [],
    purchaseRequisitions = [],
    materialRequirements = [],
    boms = [],
    itemMasters = [],
    projectJobs: projects = [],
    currentUser,
    isInitialLoading,
  } = useERP();
  const projectNo = useProjectNo();

  // Modals state
  const [selectedRequest, setSelectedRequest] = useState<RequestForQuotation | null>(null);
  const [isViewLetterOpen, setIsViewLetterOpen] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Email Modal State (Matching CRM Send Email Quotation)
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailTargetRequest, setEmailTargetRequest] = useState<RequestForQuotation | null>(null);
  const [targetEmail, setTargetEmail] = useState('');
  const [additionalVendors, setAdditionalVendors] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Success Toast
  const showToast = (msg: string) => {
    toast.success(msg);
  };

  // ---------------------------------------------------------------------------
  // AVAILABLE ITEMS STRUCTURE & AUTO-DETECT HELPERS
  // ---------------------------------------------------------------------------
  interface AvailableItemOption {
    key: string;
    source: 'requisition' | 'requirement' | 'bom' | 'master';
    itemCode: string;
    itemName: string;
    specification?: string;
    category: string;
    quantity: number;
    unitOfMeasure: string;
    prNumber?: string;
    projectRef?: string;
    label: string;
  }

  // Helper to extract all required items for a selected project from PRs, shortages, and BOMs
  const getProjectRequiredItems = (projId: string): AvailableItemOption[] => {
    if (!projId) return [];

    const cleanProjId = projId.trim().toLowerCase();
    const matchedProject = projects.find(
      (p) =>
        (p.projectNumber && p.projectNumber.toLowerCase() === cleanProjId) ||
        (p.id && p.id.toLowerCase() === cleanProjId) ||
        (p.jobNumber && p.jobNumber.toLowerCase() === cleanProjId) ||
        (p.projectName && p.projectName.toLowerCase() === cleanProjId)
    );

    const targetTokens = [
      cleanProjId,
      matchedProject?.id?.toLowerCase(),
      matchedProject?.projectNumber?.toLowerCase(),
      matchedProject?.jobNumber?.toLowerCase(),
      matchedProject?.projectName?.toLowerCase(),
    ].filter(Boolean) as string[];

    const isProjectMatch = (val?: string) => {
      if (!val) return false;
      const v = val.toLowerCase().trim();
      return targetTokens.some((t) => v === t || v.includes(t) || t.includes(v));
    };

    const results: AvailableItemOption[] = [];
    const seenItemKeys = new Set<string>();

    const getDedupeKey = (code: string, name: string, spec: string) => {
      const cleanCode = code ? code.toLowerCase().trim() : '';
      if (cleanCode && cleanCode !== '-') return cleanCode;
      const cleanName = name ? name.toLowerCase().trim() : '';
      const cleanSpec = spec ? spec.toLowerCase().trim() : '';
      return `${cleanName}___${cleanSpec}`;
    };

    // 1. From purchaseRequisitions (Material Requisition / Bom shortage PRs - Highest priority)
    (purchaseRequisitions || []).forEach((pr) => {
      const prMatches =
        isProjectMatch(pr.projectId) ||
        isProjectMatch(pr.jobId) ||
        isProjectMatch(pr.jobNumber) ||
        isProjectMatch(pr.bomId);

      if (prMatches && Array.isArray(pr.items)) {
        pr.items.forEach((it, idx) => {
          const itemCode = it.itemCode || '';
          const itemName = it.itemName || it.materialName || 'Engineering Component';
          const spec = it.specification || '';
          const dKey = getDedupeKey(itemCode, itemName, spec);
          if (dKey && !seenItemKeys.has(dKey)) {
            seenItemKeys.add(dKey);
            results.push({
              key: `pr-${pr.id || pr.prNumber}-${it.id || idx}-${itemCode || itemName}`,
              source: 'requisition',
              itemCode,
              itemName,
              specification: spec,
              category: it.category || 'Fabricated',
              quantity: Number(it.requiredQuantity ?? it.quantity ?? 1),
              unitOfMeasure: (it.unitOfMeasure || it.unit || 'NOS').toUpperCase(),
              prNumber: pr.prNumber,
              projectRef: pr.projectId || pr.jobId || projId,
              label: `[PR: ${pr.prNumber || 'REQ'}] ${itemCode ? `${itemCode} - ` : ''}${itemName} (${it.requiredQuantity ?? it.quantity ?? 1} ${it.unitOfMeasure || 'NOS'})`,
            });
          }
        });
      }
    });

    // 2. From materialRequirements (MRP shortages - only if not already in results)
    (materialRequirements || []).forEach((mr, idx) => {
      const mrMatches =
        isProjectMatch(mr.projectId) ||
        isProjectMatch(mr.jobId) ||
        isProjectMatch(mr.jobNumber);

      if (mrMatches) {
        const itemCode = mr.itemCode || mr.partNumber || '';
        const itemName = mr.itemName || mr.materialName || 'Engineering Component';
        const spec = mr.specification || '';
        const dKey = getDedupeKey(itemCode, itemName, spec);
        if (dKey && !seenItemKeys.has(dKey)) {
          seenItemKeys.add(dKey);
          results.push({
            key: `mr-${mr.id || idx}-${itemCode || itemName}`,
            source: 'requirement',
            itemCode,
            itemName,
            specification: spec,
            category: mr.category || 'Raw Material',
            quantity: Number(mr.requiredQuantity ?? mr.shortageQuantity ?? 1),
            unitOfMeasure: (mr.unitOfMeasure || mr.unit || 'NOS').toUpperCase(),
            projectRef: mr.projectId || mr.jobId || projId,
            label: `[Required] ${itemCode ? `${itemCode} - ` : ''}${itemName} (${mr.requiredQuantity ?? mr.shortageQuantity ?? 1} ${mr.unitOfMeasure || 'NOS'})`,
          });
        }
      }
    });

    // 3. From boms (Approved Bill of Materials - only if not already in results)
    (boms || []).forEach((b) => {
      const bomMatches =
        isProjectMatch(b.projectId) ||
        isProjectMatch(b.jobNumber) ||
        isProjectMatch(b.bomNumber);

      if (bomMatches && Array.isArray(b.items)) {
        b.items.forEach((it: any, idx: number) => {
          const itemCode = it.partNumber || it.itemCode || '';
          const itemName = it.itemName || 'Engineering Component';
          const spec = it.specification || it.description || '';
          const dKey = getDedupeKey(itemCode, itemName, spec);
          if (dKey && !seenItemKeys.has(dKey)) {
            seenItemKeys.add(dKey);
            results.push({
              key: `bom-${b.id}-${it.id || idx}-${itemCode || itemName}`,
              source: 'bom',
              itemCode,
              itemName,
              specification: spec,
              category: it.category || it.itemType || 'Fabricated',
              quantity: Number(it.quantity ?? it.qty ?? 1),
              unitOfMeasure: (it.unit || it.unitOfMeasure || 'NOS').toUpperCase(),
              projectRef: b.projectId || b.jobNumber || projId,
              label: `[BOM] ${itemCode ? `${itemCode} - ` : ''}${itemName} (${it.quantity ?? it.qty ?? 1} ${it.unit || 'NOS'})`,
            });
          }
        });
      }
    });

    return results;
  };

  // ---------------------------------------------------------------------------
  // DEFAULT STANDARD TERMS (with Headlines matching Quotations format)
  // ---------------------------------------------------------------------------
  // the terms printed on the company's REQUIRE letter (the e-mailed PDF uses the same)
  const defaultTerms = [
    'All are required to deliver material strictly along with required /applicable document as (1) Delivery Challan (2)Commercial invoice (Original +Duplicate) (3)Test & guarantee certificates etc.',
    'Please submit your challan & invoices in duplicate and in English only.',
    'No revision in rate shall be accepted without written confirmation.',
    'No packing, forwarding, delivery charges will be allowed unless specifically authorized by the company in writing.',
    'Material if rejected. It will be your duty to lift the material within one week from the date of rejection (GRN). We will not be responsible for such rejected material lying within our premises.',
  ];
  // the short terms this screen used to fill in: an RFQ that still has only these shows the letter's terms
  const OLD_DEFAULT_TERMS = [
    'Delivery: Material strictly along with Delivery Challan, Tax Invoice & Test Certificate (TC).',
    'Documentation: Please submit your challan & invoices in duplicate and in English only.',
    'Rate Validity: No revision in rate shall be accepted without written confirmation.',
    'Freight & Packaging: No packing, forwarding, delivery charges will be allowed unless authorized in writing.',
    'Rejection: Rejected material must be lifted within one week from the date of rejection (GRN).',
  ];
  const letterTerms = (terms?: string[]) => {
    const own = (terms || []).map((t) => String(t || '').trim()).filter(Boolean);
    return own.length && !own.every((t) => OLD_DEFAULT_TERMS.includes(t)) ? own : defaultTerms;
  };

  // Helper for today's formatted date (e.g. 18.10.2026)
  const getTodayFormattedDate = () => {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  // Helper for due formatted date (e.g. 7 days from today)
  const getDueFormattedDate = (daysAhead = 7) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}.${month}.${year}`;
  };

  // Blank Form State Generator (No hardcoded values, everything blank until selected)
  const getEmptyFormData = (customRfqNo?: string) => {
    const yr = new Date().getFullYear();
    const nextReqNo =
      customRfqNo ||
      `${Math.floor(200 + rfqs.length * 5 + 1)}-${yr.toString().slice(-2)}/${(yr + 1).toString().slice(-2)}`;

    return {
      rfqNumber: nextReqNo,
      rfqDate: getTodayFormattedDate(),
      dueDate: getDueFormattedDate(7),
      selectedProjectId: '',
      selectedSupplierId: '',
      vendorName: '',
      vendorAddress: '',
      vendorMobile: '',
      vendorEmail: '',
      vendorGstin: '',
      buyer: 'Uma Technofab.',
      surcharges: 'NIL',
      taxes: 'AS APPLICABLE.',
      shipTo: 'LOCAL',
      deliveryLocation: 'RAJPUR',
      pageNo: 'PAGE NO: 1 OF 1',
      subject: '',
      specialNote: '',
      terms: [...defaultTerms],
      items: [
        {
          id: `item-${Date.now()}-1`,
          selectedItemKey: '',
          groupTitle: '',
          itemName: '',
          dimensions: '',
          specification: '',
          thk: '',
          quantity: '' as any,
          unitOfMeasure: 'NOS',
          rate: 0,
          amount: 0,
        },
      ],
    };
  };

  const [formData, setFormData] = useState<any>(getEmptyFormData);

  // Available options for current selected project
  const currentProjectItems = useMemo(
    () => getProjectRequiredItems(formData.selectedProjectId),
    [formData.selectedProjectId, purchaseRequisitions, materialRequirements, boms, projects]
  );

  // All requisitions items across projects
  const allRequisitionItems = useMemo(() => {
    const list: (AvailableItemOption & { projectRef: string })[] = [];
    const seen = new Set<string>();
    (purchaseRequisitions || []).forEach((pr) => {
      (pr.items || []).forEach((it, idx) => {
        const itemCode = it.itemCode || '';
        const itemName = it.itemName || 'Component';
        const pRef = pr.projectId || pr.jobId || 'PR';
        const dKey = `${pRef}___${itemCode ? itemCode.toLowerCase().trim() : itemName.toLowerCase().trim()}`;
        if (!seen.has(dKey)) {
          seen.add(dKey);
          list.push({
            key: `all-pr-${pr.id}-${it.id || idx}`,
            source: 'requisition',
            itemCode,
            itemName,
            specification: it.specification || '',
            category: it.category || 'Fabricated',
            quantity: Number(it.requiredQuantity ?? it.quantity ?? 1),
            unitOfMeasure: (it.unitOfMeasure || it.unit || 'NOS').toUpperCase(),
            prNumber: pr.prNumber,
            projectRef: pRef,
            label: `[${pRef}] ${itemCode ? `${itemCode} - ` : ''}${itemName}`,
          });
        }
      });
    });
    return list;
  }, [purchaseRequisitions]);

  // Master catalog options
  const masterItemOptions = useMemo(() => {
    return (itemMasters || []).map((m: any) => ({
      key: `master-${m.id || m.itemCode}`,
      source: 'master' as const,
      itemCode: m.itemCode || '',
      itemName: m.itemName || 'Master Item',
      specification: m.specification || m.description || '',
      category: m.category || 'Raw Material',
      quantity: 1,
      unitOfMeasure: (m.uom || m.unit || m.unitOfMeasure || 'NOS').toUpperCase(),
      label: `${m.itemCode ? `${m.itemCode} - ` : ''}${m.itemName}${m.category ? ` (${m.category})` : ''}`,
    }));
  }, [itemMasters]);

  // Handle Project Selection in Form (Auto-fill required items into lines)
  const handleProjectSelect = (projId: string) => {
    if (!projId) {
      setFormData((prev: any) => ({
        ...prev,
        selectedProjectId: '',
      }));
      return;
    }

    const matchedProject = projects.find(
      (p) => p.projectNumber === projId || p.id === projId || p.jobNumber === projId
    );
    const projLabel = matchedProject?.projectNumber || projId;
    const projItems = getProjectRequiredItems(projId);

    setFormData((prev: any) => {
      if (projItems.length > 0) {
        const newItems = projItems.map((pItm, idx) => ({
          id: `item-${Date.now()}-${idx + 1}`,
          selectedItemKey: pItm.key,
          groupTitle: pItm.category || 'Fabricated',
          itemName: pItm.itemName,
          dimensions: pItm.specification || '',
          specification: pItm.specification || '',
          thk: '',
          quantity: pItm.quantity || 1,
          unitOfMeasure: (pItm.unitOfMeasure || 'NOS').toUpperCase(),
          rate: 0,
          amount: 0,
        }));

        const itemSummary = projItems
          .map((i) => i.itemName)
          .slice(0, 3)
          .join(', ');
        const autoSubject =
          !prev.subject || prev.subject.startsWith('REQUIRE FOR')
            ? `REQUIRE FOR ${itemSummary.toUpperCase()} - ${projLabel}`
            : prev.subject;

        return {
          ...prev,
          selectedProjectId: projId,
          subject: autoSubject,
          items: newItems,
        };
      }

      return {
        ...prev,
        selectedProjectId: projId,
      };
    });

    if (projItems.length > 0) {
      toast.success(`Loaded ${projItems.length} required item(s) for project ${projLabel}`);
    } else {
      toast.info(`Project ${projLabel} selected. You can select items from Master or add custom items.`);
    }
  };

  // Handle Item Dropdown Selection in any Line
  const handleSelectItemForLine = (lineId: string, selectedKey: string) => {
    if (!selectedKey) {
      setFormData((prev: any) => ({
        ...prev,
        items: prev.items.map((itm: any) =>
          itm.id === lineId ? { ...itm, selectedItemKey: '' } : itm
        ),
      }));
      return;
    }

    const allAvailable = [
      ...currentProjectItems,
      ...allRequisitionItems,
      ...masterItemOptions,
    ];
    const picked = allAvailable.find((opt) => opt.key === selectedKey);
    if (!picked) return;

    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.map((itm: any) => {
        if (itm.id !== lineId) return itm;
        return {
          ...itm,
          selectedItemKey: selectedKey,
          groupTitle: picked.category || itm.groupTitle || 'Fabricated',
          itemName: picked.itemName,
          dimensions: picked.specification || itm.dimensions || '',
          specification: picked.specification || itm.specification || '',
          quantity: picked.quantity || itm.quantity || 1,
          unitOfMeasure: (picked.unitOfMeasure || itm.unitOfMeasure || 'NOS').toUpperCase(),
        };
      }),
    }));
  };

  // Reload all project required items into the lines
  const handleReloadProjectItems = () => {
    if (!formData.selectedProjectId) {
      toast.warning('Please select a Linked Project Reference first.');
      return;
    }
    const projItems = getProjectRequiredItems(formData.selectedProjectId);
    if (projItems.length === 0) {
      toast.info('No requisition items found for this project.');
      return;
    }
    const newItems = projItems.map((pItm, idx) => ({
      id: `item-${Date.now()}-${idx + 1}`,
      selectedItemKey: pItm.key,
      groupTitle: pItm.category || 'Fabricated',
      itemName: pItm.itemName,
      dimensions: pItm.specification || '',
      specification: pItm.specification || '',
      thk: '',
      quantity: pItm.quantity || 1,
      unitOfMeasure: (pItm.unitOfMeasure || 'NOS').toUpperCase(),
      rate: 0,
      amount: 0,
    }));
    setFormData((prev: any) => ({
      ...prev,
      items: newItems,
    }));
    toast.success(`Reloaded ${projItems.length} item(s) from project requisition.`);
  };

  // Handle Supplier Selection in Form (Auto-fill vendor details)
  const handleSupplierSelect = (suppId: string) => {
    if (!suppId) {
      setFormData((prev: any) => ({
        ...prev,
        selectedSupplierId: '',
        vendorName: '',
        vendorAddress: '',
        vendorMobile: '',
        vendorEmail: '',
        vendorGstin: '',
      }));
      return;
    }

    const supp = suppliers.find((s) => s.id === suppId || s.vendorCode === suppId);
    if (supp) {
      const fullAddr =
        [supp.address, supp.city, supp.state ? `${supp.state} - ${supp.pinCode || ''}` : ''].filter(Boolean).join('\n') ||
        (supp.addresses && supp.addresses[0]?.addressLine) ||
        '';

      setFormData((prev: any) => ({
        ...prev,
        selectedSupplierId: supp.id,
        vendorName: (supp.supplierName || supp.name || '').toUpperCase(),
        vendorAddress: fullAddr,
        vendorMobile: supp.mobile || supp.phone || (supp.contacts && supp.contacts[0]?.phone) || '',
        vendorEmail: supp.email || (supp.contacts && supp.contacts[0]?.email) || '',
        vendorGstin: supp.gstin || '',
      }));
    }
  };

  // Open Create Modal (resets all fields to blank and auto-fetches current date)
  const handleOpenCreateModal = () => {
    setEditingId(null);
    setFormData(getEmptyFormData());
    setIsFormModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (req: RequestForQuotation) => {
    setEditingId(req.id);
    setFormData({
      rfqNumber: req.rfqNumber || '',
      rfqDate: req.rfqDate || (req as any).rfq_date || getTodayFormattedDate(),
      dueDate: req.dueDate || (req as any).due_date || getDueFormattedDate(7),
      selectedProjectId: req.projectId || (req as any).project_id || '',
      selectedSupplierId: req.supplierId || (req as any).supplier_id || '',
      vendorName: req.supplierName || (req as any).supplier_name || '',
      vendorAddress: req.supplierAddress || (req as any).supplier_address || '',
      vendorMobile: req.supplierMobile || (req as any).supplier_mobile || '',
      vendorEmail: req.supplierEmail || (req as any).supplier_email || '',
      vendorGstin: req.supplierGstin || (req as any).supplier_gstin || '',
      buyer: req.buyer || (req as any).buyer_name || '',
      surcharges: req.surcharges || '',
      taxes: req.taxes || '',
      shipTo: req.shipTo || (req as any).ship_to || '',
      deliveryLocation: req.deliveryLocation || (req as any).delivery_location || '',
      pageNo: req.pageNo || '',
      subject: req.subject || '',
      specialNote: req.specialNote || (req as any).special_note || '',
      terms: req.terms && req.terms.length > 0 ? [...req.terms] : [],
      items:
        req.items && req.items.length > 0
          ? req.items.map((itm, idx) => ({
              id: itm.id || `item-${idx + 1}`,
              selectedItemKey: (itm as any).selectedItemKey || '',
              groupTitle: itm.groupTitle || '',
              itemName: itm.itemName || itm.description || itm.materialName || '',
              dimensions: itm.dimensions || itm.size || itm.specification || '',
              specification: itm.specification || '',
              thk: itm.thk || '',
              quantity: itm.quantity !== undefined ? itm.quantity : (itm.requiredQuantity || ''),
              unitOfMeasure: itm.unitOfMeasure || itm.unit || 'NOS',
              rate: Number(itm.rate || 0),
              amount: Number(itm.amount || 0),
            }))
          : [
              {
                id: `item-${Date.now()}-1`,
                selectedItemKey: '',
                groupTitle: '',
                itemName: '',
                dimensions: '',
                specification: '',
                thk: '',
                quantity: '' as any,
                unitOfMeasure: 'NOS',
                rate: 0,
                amount: 0,
              },
            ],
    });
    setIsFormModalOpen(true);
  };

  // Add Item Line
  const handleAddItem = () => {
    const nextIdx = formData.items.length + 1;
    setFormData((prev: any) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item-${Date.now()}-${nextIdx}`,
          selectedItemKey: '',
          groupTitle: prev.items[prev.items.length - 1]?.groupTitle || '',
          itemName: '',
          dimensions: '',
          specification: '',
          thk: '',
          quantity: '',
          unitOfMeasure: 'NOS',
          rate: 0,
          amount: 0,
        },
      ],
    }));
  };

  // Remove Item Line
  const handleRemoveItem = (id: string) => {
    if (formData.items.length <= 1) {
      toast.warning('At least one material item is required.');
      return;
    }
    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.filter((itm: any) => itm.id !== id),
    }));
  };

  // Update Item field
  const handleItemFieldChange = (id: string, field: string, val: any) => {
    setFormData((prev: any) => ({
      ...prev,
      items: prev.items.map((itm: any) => (itm.id === id ? { ...itm, [field]: val } : itm)),
    }));
  };

  // Terms and conditions handlers (Matching Quotations Headline format)
  const handleAddTerm = () => {
    setFormData((prev: any) => ({
      ...prev,
      terms: [...prev.terms, ''],
    }));
  };

  const handleRemoveTerm = (index: number) => {
    setFormData((prev: any) => ({
      ...prev,
      terms: prev.terms.filter((_: any, idx: number) => idx !== index),
    }));
  };

  const handleTermChange = (index: number, val: string) => {
    setFormData((prev: any) => {
      const updated = [...prev.terms];
      updated[index] = val;
      return { ...prev, terms: updated };
    });
  };

  // Submit Save Create / Edit
  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = formData.items.filter((itm: any) => itm.itemName?.trim() || itm.groupTitle?.trim());
    if (validItems.length === 0) {
      toast.warning('Please enter at least one material description.');
      return;
    }

    const vendorMeta = {
      supplierId: formData.selectedSupplierId || '',
      supplierName: (formData.vendorName || '').trim(),
      supplierAddress: (formData.vendorAddress || '').trim(),
      supplierMobile: (formData.vendorMobile || '').trim(),
      supplierEmail: (formData.vendorEmail || '').trim(),
      supplierGstin: (formData.vendorGstin || '').trim(),
      projectId: formData.selectedProjectId || '',
      subject: formData.subject.trim(),
      specialNote: formData.specialNote.trim(),
      buyer: formData.buyer,
      taxes: formData.taxes,
      shipTo: formData.shipTo,
      deliveryLocation: formData.deliveryLocation,
      pageNo: formData.pageNo,
      terms: formData.terms.filter((t: string) => t && t.trim()),
    };

    const payload: RequestForQuotation = {
      id: editingId || `REQ-${Date.now()}`,
      rfqNumber: formData.rfqNumber.trim() || `REQ-${Date.now().toString().slice(-4)}`,
      rfqDate: formData.rfqDate,
      dueDate: formData.dueDate || formData.rfqDate,
      projectId: formData.selectedProjectId || '',
      supplierId: formData.selectedSupplierId || '',
      supplierName: (formData.vendorName || '').trim(),
      supplierAddress: (formData.vendorAddress || '').trim(),
      supplierMobile: (formData.vendorMobile || '').trim(),
      supplierEmail: (formData.vendorEmail || '').trim(),
      supplierGstin: (formData.vendorGstin || '').trim(),
      buyer: formData.buyer,
      surcharges: formData.surcharges,
      taxes: formData.taxes,
      shipTo: formData.shipTo,
      deliveryLocation: formData.deliveryLocation,
      pageNo: formData.pageNo,
      subject: formData.subject.trim(),
      specialNote: formData.specialNote.trim(),
      terms: formData.terms.filter((t: string) => t && t.trim()),
      termsAndConditions: formData.terms.filter((t: string) => t && t.trim()).join('\n'),
      signatory: 'For, UMA TECHNOFAB.',
      status: 'Sent to Suppliers',
      suppliers: [vendorMeta],
      items: validItems.map((itm: any, idx: number) => ({
        id: itm.id || `item-${idx + 1}`,
        rfqId: editingId || `REQ-${Date.now()}`,
        groupTitle: itm.groupTitle || '',
        itemName: itm.itemName || `Item ${idx + 1}`,
        description: itm.itemName || '',
        dimensions: itm.dimensions || '',
        specification: itm.specification || '',
        thk: itm.thk || '',
        quantity: Number(itm.quantity) || 1,
        requiredQuantity: Number(itm.quantity) || 1,
        unitOfMeasure: itm.unitOfMeasure || 'KG',
        rate: Number(itm.rate) || 0,
        amount: Number(itm.amount) || 0,
      })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      updateRFQ(editingId, payload);
      showToast(`Purchase Request ${payload.rfqNumber} updated successfully!`);
    } else {
      addRFQ(payload as any);
      showToast(`Purchase Request ${payload.rfqNumber} generated successfully!`);
    }

    setIsFormModalOpen(false);
  };

  // Open Letterhead View
  const handleOpenLetterView = (req: RequestForQuotation) => {
    setSelectedRequest(req);
    setIsViewLetterOpen(true);
  };

  // Delete Request
  const handleDeleteRequest = (req: RequestForQuotation) => {
    toast.confirm({
      title: 'Delete Purchase Request',
      message: `Are you sure you want to delete Purchase Request "${req.rfqNumber}"${req.supplierName ? ` for ${req.supplierName}` : ''}? This action cannot be undone.`,
      confirmText: 'Yes, Delete',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: () => {
        deleteRFQ(req.id);
        toast.success(`Purchase Request ${req.rfqNumber} deleted.`);
      },
    });
  };

  // Helper to resolve contact details (name, phone, email, address) for any request
  const resolveVendorDetails = (req: RequestForQuotation) => {
    let supp: Supplier | undefined;

    // 0. Check direct suppliers[0] object if available
    const rawSupps = (req as any).suppliers;
    const firstSuppObj = Array.isArray(rawSupps) && rawSupps.length > 0 && typeof rawSupps[0] === 'object'
      ? rawSupps[0]
      : null;

    // 1. Match by supplierId or vendorCode
    const rawSuppId = req.supplierId || (req as any).supplier_id || firstSuppObj?.supplierId || '';
    if (rawSuppId) {
      supp = suppliers.find(
        (s) =>
          String(s.id).toLowerCase() === String(rawSuppId).toLowerCase() ||
          String(s.vendorCode || '').toLowerCase() === String(rawSuppId).toLowerCase()
      );
    }

    // 2. Match by supplierName if not a generic placeholder
    const rawReqName = (
      req.supplierName ||
      (req as any).supplier_name ||
      (req as any).vendorName ||
      (req as any).vendor_name ||
      firstSuppObj?.supplierName ||
      firstSuppObj?.name ||
      ''
    ).trim();

    if (!supp && rawReqName && rawReqName.length > 1) {
      const q = rawReqName.toLowerCase().trim();
      if (q !== 'vendor' && q !== 'supplier' && q !== 'undefined' && q !== 'null' && q !== 'no supplier assigned') {
        supp = suppliers.find(
          (s) =>
            s.supplierName?.toLowerCase().trim() === q ||
            s.name?.toLowerCase().trim() === q
        );
      }
    }

    // 3. Match from invitedSuppliers array
    if (!supp && (req as any).invitedSuppliers && Array.isArray((req as any).invitedSuppliers) && (req as any).invitedSuppliers.length > 0) {
      const firstId = (req as any).invitedSuppliers[0];
      supp = suppliers.find((s) => s.id === firstId || s.vendorCode === firstId);
    }

    const firstContact = supp?.contacts && supp.contacts.length > 0 ? supp.contacts[0] : null;
    const firstAddr = supp?.addresses && supp.addresses.length > 0 ? supp.addresses[0] : null;

    const vendorName = rawReqName && rawReqName.toLowerCase() !== 'vendor' && rawReqName.toLowerCase() !== 'supplier' && rawReqName.toLowerCase() !== 'no supplier assigned'
      ? rawReqName.toUpperCase()
      : (supp?.supplierName || supp?.name || 'NO SUPPLIER ASSIGNED').toUpperCase();

    const contactPerson =
      (req as any).contactPerson ||
      (req as any).contact_person ||
      firstSuppObj?.contactPerson ||
      firstContact?.contactPerson ||
      supp?.contactPerson ||
      '';

    const rawPhone =
      req.supplierMobile ||
      (req as any).supplier_mobile ||
      (req as any).vendorMobile ||
      (req as any).mobile ||
      (req as any).phone ||
      firstSuppObj?.supplierMobile ||
      firstSuppObj?.mobile ||
      firstSuppObj?.phone ||
      firstContact?.phone ||
      supp?.mobile ||
      supp?.phone ||
      '';

    const email =
      req.supplierEmail ||
      (req as any).supplier_email ||
      (req as any).vendorEmail ||
      (req as any).email ||
      firstSuppObj?.supplierEmail ||
      firstSuppObj?.email ||
      firstContact?.email ||
      supp?.email ||
      '';

    const address =
      req.supplierAddress ||
      (req as any).supplier_address ||
      (req as any).vendorAddress ||
      (req as any).address ||
      firstSuppObj?.supplierAddress ||
      firstSuppObj?.address ||
      supp?.address ||
      (firstAddr ? firstAddr.addressLine : '') ||
      '';

    const gstin =
      req.supplierGstin ||
      (req as any).supplier_gstin ||
      (req as any).vendorGstin ||
      (req as any).gstin ||
      firstSuppObj?.supplierGstin ||
      firstSuppObj?.gstin ||
      supp?.gstin ||
      '';

    return { vendorName, contactPerson, phone: rawPhone, email, address, gstin, supp };
  };

  // Send WhatsApp Inquiry
  const handleSendWhatsApp = (req: RequestForQuotation) => {
    const { vendorName, phone } = resolveVendorDetails(req);
    let cleanPhone = (phone || '').replace(/[^0-9]/g, '');

    // Strip leading zeroes
    while (cleanPhone.startsWith('0')) {
      cleanPhone = cleanPhone.slice(1);
    }

    if (!cleanPhone || cleanPhone.length < 10) {
      toast.error(`Phone number not found in database for ${vendorName}. Please add in Vendor Master.`);
      return;
    }

    // Format phone with country code: 91 for India if 10 digits
    let finalPhone = cleanPhone;
    if (cleanPhone.length === 10) {
      finalPhone = `91${cleanPhone}`;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith('0')) {
      finalPhone = `91${cleanPhone.slice(1)}`;
    } else if (cleanPhone.startsWith('91')) {
      finalPhone = cleanPhone;
    }

    // Build comprehensive, professional inquiry message
    const itemsText = (req.items || [])
      .map((itm, idx) => {
        const spec = itm.dimensions || itm.specification;
        const desc = itm.itemName || 'Material Item';
        const qty = Number(itm.quantity || itm.requiredQuantity || 1).toLocaleString();
        const uom = itm.unitOfMeasure || 'NOS';
        return `*${idx + 1}.* ${desc}${spec ? ` [${spec}]` : ''} - *Qty:* ${qty} ${uom}`;
      })
      .join('\n');

    const message =
      `*OFFICIAL PURCHASE INQUIRY (REQUIRE)*\n` +
      `*UMA TECHNOFAB*\n` +
      `---------------------------------------\n` +
      `*Req No:* ${req.rfqNumber}\n` +
      `*Date:* ${req.rfqDate}\n` +
      `*Project Ref:* ${req.projectId || 'General'}\n` +
      `*To Vendor:* ${vendorName}\n` +
      `*Subject:* ${req.subject || 'Material Purchase Requirement'}\n` +
      `---------------------------------------\n` +
      `*REQUIRED MATERIAL ITEMS:*\n` +
      itemsText +
      `\n---------------------------------------\n` +
      (req.specialNote ? `*Instructions:* ${req.specialNote}\n\n` : '') +
      `Please provide your best quotation, rate per kg/unit, delivery schedule and Test Certificate (TC) availability at the earliest.\n\n` +
      `*Thanking you,*\n` +
      `Purchase & Procurement Department\n` +
      `*UMA TECHNOFAB*\n` +
      `Kadi - Mehsana Highway, Rajpur, Gujarat\n` +
      `Email: info@umatechnofab.com`;

    const encodedMsg = encodeURIComponent(message);
    window.open(`https://wa.me/${finalPhone}?text=${encodedMsg}`, '_blank');
    toast.success(`Opening WhatsApp for ${vendorName} (${finalPhone})...`);
  };

  // Open Official Purchase Inquiry (REQUIRE) Send Email Modal (matching CRM Send Email Quotation)
  const handleOpenEmailModal = (req: RequestForQuotation) => {
    setEmailTargetRequest(req);
    const { email } = resolveVendorDetails(req);
    setTargetEmail(email || '');
    setAdditionalVendors([]);
    setShowEmailModal(true);
  };

  // Backward compatibility alias for buttons
  const handleSendEmail = (req: RequestForQuotation) => {
    handleOpenEmailModal(req);
  };

  // Dispatch Official Purchase Inquiry Email via Backend SMTP (Real Email with PDF attachment)
  const handleDispatchEmailInquiry = async () => {
    if (!emailTargetRequest) return;
    const primary = targetEmail.trim();
    const additional = additionalVendors.map((v) => v.email.trim()).filter(Boolean);
    const allEmails = Array.from(new Set([
      ...(primary && primary.includes('@') ? [primary] : []),
      ...additional.filter((e) => e && e.includes('@')),
    ]));

    if (allEmails.length === 0) {
      toast.error('Please enter a recipient email address or select a vendor from the master.');
      return;
    }

    setIsSendingEmail(true);

    try {
      const res = await api.purchase.rfqs.sendEmail(emailTargetRequest.id, {
        recipientEmail: (primary && primary.includes('@')) ? primary : allEmails[0],
        recipients: allEmails,
        additionalEmails: additional,
        rfq: emailTargetRequest,
      });

      if (res && res.success === false) {
        throw new Error(res.error || 'Failed to dispatch RFQ email via SMTP.');
      }

      // Update RFQ status to 'Sent to Suppliers' locally
      updateRFQ(emailTargetRequest.id, { status: 'Sent to Suppliers' });

      toast.success(
        `Official Purchase Inquiry ${emailTargetRequest.rfqNumber} sent successfully via SMTP to ${allEmails.length} recipient(s) with PDF attachment!`
      );
      setShowEmailModal(false);
    } catch (err: any) {
      console.error('Failed to send RFQ email:', err);
      toast.error(err?.message || 'Failed to dispatch RFQ email via SMTP. Please verify mail settings.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  // Print Letterhead Action
  const handlePrint = () => {
    printContent('printable-rfq-letter', {
      title: selectedRequest ? `RFQ_${selectedRequest.rfqNumber}` : 'Purchase_Requirement_RFQ',
    });
  };

  // Table Columns
  const columns: ERPColumn<RequestForQuotation>[] = [
    {
      key: 'utfNo',
      header: 'UTF no.',
      cell: (r) => <UtfNo value={projectNo(...projectRefs(r), ...(r.items || []).flatMap((i: any) => [i.projectNumber, i.projectId, i.jobId, i.jobNumber]), r.subject)} />,
    },
    {
      key: 'rfqNumber',
      header: 'REQ. NO',
      isCodeLink: true,
      onCodeClick: handleOpenLetterView,
      cell: (r) => (
        <button
          type="button"
          onClick={() => handleOpenLetterView(r)}
          className="text-amber-800 hover:text-amber-950 font-mono font-bold text-xs underline cursor-pointer text-left flex items-center gap-1"
        >
          <FileText className="w-3 h-3 text-crm-brand-600 shrink-0" />
          <span>{r.rfqNumber}</span>
        </button>
      ),
    },
    {
      key: 'rfqDate',
      header: 'DATES',
      cell: (r) => {
        const reqDate = r.rfqDate || (r as any).rfq_date || '—';
        const dueDate = r.dueDate || (r as any).due_date || '';
        return (
          <div className="space-y-0.5 text-xs font-mono">
            <div className="flex items-center gap-1 text-[color:var(--crm-text-primary)] font-semibold">
              <Calendar className="w-3 h-3 text-slate-500 shrink-0" />
              <span>Created: {reqDate}</span>
            </div>
            {dueDate ? (
              <div className="flex items-center gap-1 text-amber-900 font-bold text-[11px] bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                <span>Req: {dueDate}</span>
              </div>
            ) : (
              <div className="text-[10px] text-slate-400">Req: Immediate</div>
            )}
          </div>
        );
      },
    },
    {
      key: 'subject',
      header: 'REQUESTED MATERIALS & ITEMS',
      cell: (r) => {
        const items = r.items || [];
        const total = items.reduce((acc, itm) => acc + Number(itm.quantity || itm.requiredQuantity || 0), 0);
        const firstUom = items[0]?.unitOfMeasure || 'NOS';

        return (
          <div className="space-y-1.5 max-w-sm">
            <span className="font-bold text-xs text-[color:var(--crm-text-primary)] block truncate">
              {r.subject || 'Material Purchase Requirement'}
            </span>

            {/* Itemized lines breakdown */}
            <div className="space-y-1">
              {items.slice(0, 3).map((itm: any, idx: number) => {
                const iName = itm.itemName || itm.description || itm.materialName || `Item ${idx + 1}`;
                const iQty = Number(itm.quantity || itm.requiredQuantity || 1);
                const iUom = itm.unitOfMeasure || 'NOS';
                const spec = itm.dimensions || itm.specification || '';

                return (
                  <div
                    key={itm.id || idx}
                    className="flex items-center justify-between text-[11px] bg-slate-50 border border-slate-200 rounded px-2 py-0.5 gap-2"
                  >
                    <div className="truncate text-slate-800 font-medium">
                      <span className="font-bold text-amber-900 mr-1">#{idx + 1}</span>
                      <span>{iName}</span>
                      {spec && <span className="text-gray-400 ml-1 text-[10px]">({spec})</span>}
                    </div>
                    <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded shrink-0 border border-emerald-200">
                      {iQty} {iUom}
                    </span>
                  </div>
                );
              })}
              {items.length > 3 && (
                <span className="text-[10px] text-amber-700 font-bold block">
                  + {items.length - 3} more items requested...
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] pt-0.5">
              <span className="font-mono font-bold text-amber-950 bg-amber-100/70 border border-amber-300 rounded px-1.5 py-0.5">
                Total: {total.toLocaleString()} {firstUom}
              </span>
              <span className="text-gray-500 font-medium">
                ({items.length} line item{items.length !== 1 ? 's' : ''})
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'STATUS',
      cell: (r) => (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
          {r.status || 'Sent to Suppliers'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'ACTIONS',
      cell: (r) => (
        <div className="flex items-center gap-1.5 justify-end">
          <button
            type="button"
            onClick={() => handleOpenLetterView(r)}
            title="View & Print Official REQUIRE Letter"
            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleSendWhatsApp(r)}
            title="Send Inquiry via WhatsApp"
            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleSendEmail(r)}
            title="Send Inquiry via Email"
            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleOpenEditModal(r)}
            title="Edit Purchase Request"
            className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteRequest(r)}
            title="Delete Request"
            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  // Helper metrics
  const totalRequestsCount = rfqs.length;
  const totalItemLines = rfqs.reduce((sum, r) => sum + (r.items?.length || 0), 0);

  return (
    <div className="space-y-4">

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">
              Total Purchase Requests
            </span>
            <span className="text-2xl font-black text-[color:var(--crm-text-primary)] font-mono mt-0.5 block">
              {totalRequestsCount}
            </span>
            <span className="text-[11px] text-amber-700 font-medium">Inquiries sent to vendors</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center border border-crm-brand-100">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">
              Total Material Lines
            </span>
            <span className="text-2xl font-black text-[color:var(--crm-text-primary)] font-mono mt-0.5 block">
              {totalItemLines}
            </span>
            <span className="text-[11px] text-emerald-700 font-medium">Plates, Coils, Bought-out</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center border border-crm-brand-100">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[color:var(--crm-border-default)] rounded-2xl p-4 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-[color:var(--crm-text-secondary)] uppercase tracking-wider block">
              Registered Suppliers
            </span>
            <span className="text-2xl font-black text-[color:var(--crm-text-primary)] font-mono mt-0.5 block">
              {suppliers.length}
            </span>
            <span className="text-[11px] text-blue-700 font-medium">Active vendors in directory</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center border border-crm-brand-100">
            <Building className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main List Layout */}
      <ERPListPageLayout<RequestForQuotation>
        breadcrumbs={['DASHBOARD', 'PURCHASE', 'PURCHASE REQUESTS (REQUIRE / RFQ)']}
        data={rfqs}
        columns={columns}
        searchPlaceholder="Search requisition no, subject or items..."
        addNewLabel="+ Create Purchase Request"
        onAddNew={handleOpenCreateModal}
        isLoading={isInitialLoading}
      />

      {/* ===================================================================== */}
      {/* MODAL 1: CREATE / EDIT PURCHASE REQUEST FORM */}
      {/* ===================================================================== */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden my-auto animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-crm-brand-50 to-crm-brand-50 border-b border-[color:var(--crm-border-default)] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shadow-xs">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-[color:var(--crm-text-primary)] text-sm">
                    {editingId ? 'Edit Purchase Request' : 'Create New Purchase Request (REQUIRE)'}
                  </h3>
                  <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
                    Generates official inquiry letter matching Uma Technofab format
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white text-[color:var(--crm-text-secondary)] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSubmitForm} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Row 1: Project & Document Details */}
              <div className="p-3.5 rounded-xl bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] space-y-3">
                <h4 className="font-bold text-[color:var(--crm-text-primary)] text-xs flex items-center gap-1.5">
                  <FolderKanban className="w-3.5 h-3.5 text-crm-brand-600" />
                  <span>Project & Document Details</span>
                </h4>

                <div>
                  {/* Linked Project Reference */}
                  <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1">
                    Linked Project Reference:
                  </label>
                  <select
                    value={formData.selectedProjectId}
                    onChange={(e) => handleProjectSelect(e.target.value)}
                    className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2.5 py-1.5 text-xs text-[color:var(--crm-text-primary)] font-semibold focus:outline-none focus:border-amber-600 font-mono"
                  >
                    <option value="">-- Select Project Reference --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.projectNumber || p.id}>
                        {[p.projectNumber || p.jobNumber || p.id, p.projectName || p.productName || (p as any).machineProduct || ''].filter(Boolean).join(' - ')}{p.customerName ? ` (${p.customerName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>


                {/* Document Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-[color:var(--crm-border-default)]">
                  <div>
                    <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1">REQ. NO:</label>
                    <input
                      type="text"
                      value={formData.rfqNumber}
                      onChange={(e) => setFormData({ ...formData, rfqNumber: e.target.value })}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1 text-xs font-mono font-bold text-amber-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1">DATE:</label>
                    <input
                      type="text"
                      value={formData.rfqDate}
                      onChange={(e) => setFormData({ ...formData, rfqDate: e.target.value })}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1 text-xs font-mono font-bold text-[color:var(--crm-text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-amber-800 block mb-1">REQUIRED BY (DUE):</label>
                    <input
                      type="text"
                      value={formData.dueDate || ''}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      placeholder="e.g. 30.10.2026"
                      className="w-full bg-white border border-amber-300 rounded-lg px-2 py-1 text-xs font-mono font-bold text-amber-900 focus:outline-none focus:border-amber-600"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1">DELIVERY LOCATION:</label>
                    <input
                      type="text"
                      value={formData.deliveryLocation}
                      onChange={(e) => setFormData({ ...formData, deliveryLocation: e.target.value })}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1 text-xs font-bold text-[color:var(--crm-text-primary)]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1">TAXES:</label>
                    <input
                      type="text"
                      value={formData.taxes}
                      onChange={(e) => setFormData({ ...formData, taxes: e.target.value })}
                      className="w-full bg-white border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1 text-xs font-bold text-[color:var(--crm-text-primary)]"
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Subject */}
              <div>
                <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1 uppercase tracking-wider">
                  Subject Line *:
                </label>
                <input
                  type="text"
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="e.g. REQUIRE FOR SS 316 L HR PLATE & COIL JINDAL MAKE"
                  className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-3 py-2 text-xs font-bold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600"
                />
              </div>

              {/* Row 3: Material Requirement Items Builder */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-[color:var(--crm-text-primary)] text-xs flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-crm-brand-600" />
                      <span>Material Lines to Quote ({formData.items.length})</span>
                    </h4>
                    <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
                      Select items from project requirement dropdown or customize description, quantity, and UOM
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {currentProjectItems.length > 0 && (
                      <button
                        type="button"
                        onClick={handleReloadProjectItems}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs transition cursor-pointer shadow-2xs active:scale-95"
                        title="Reload all items from project requisition"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Auto-fill All ({currentProjectItems.length} items)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs transition cursor-pointer shadow-2xs active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5 text-crm-brand-600" />
                      <span>Add Material Line</span>
                    </button>
                  </div>
                </div>

                {/* Project requirement status banner if project is selected */}
                {formData.selectedProjectId && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                      <span className="font-semibold text-amber-950">
                        {currentProjectItems.length > 0 ? (
                          <>
                            <strong className="font-bold font-mono text-amber-900">{currentProjectItems.length} required item(s)</strong> found for project <span className="font-mono font-bold text-amber-900">{formData.selectedProjectId}</span>.
                          </>
                        ) : (
                          <>
                            No requisition items recorded for project <span className="font-mono font-bold text-amber-900">{formData.selectedProjectId}</span>. You can select items from Master Catalog below.
                          </>
                        )}
                      </span>
                    </div>
                    {currentProjectItems.length > 0 && (
                      <span className="text-[11px] text-amber-800 font-medium">
                        Items auto-populated in table below
                      </span>
                    )}
                  </div>
                )}

                <div className="border border-[color:var(--crm-border-default)] rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[850px]">
                    <thead className="bg-[color:var(--crm-bg-app)] text-[10px] font-bold text-[color:var(--crm-text-secondary)] uppercase border-b border-[color:var(--crm-border-default)]">
                      <tr>
                        <th className="p-2 w-8 text-center">SR.</th>
                        <th className="p-2 w-52">SELECT ITEM (DROPDOWN)</th>
                        <th className="p-2 w-44">GROUP / CATEGORY TITLE</th>
                        <th className="p-2">DESCRIPTION OF ITEM(S)</th>
                        <th className="p-2 w-24 text-center">QTY</th>
                        <th className="p-2 w-20 text-center">UOM</th>
                        <th className="p-2 w-8 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[color:var(--crm-border-default)] bg-white">
                      {formData.items.map((itm: any, idx: number) => (
                        <tr key={itm.id} className="hover:bg-[#F4F6FA]/50">
                          <td className="p-2 text-center font-mono font-bold text-[color:var(--crm-text-secondary)]">
                            {idx + 1}
                          </td>
                          <td className="p-1.5">
                            <select
                              value={itm.selectedItemKey || ''}
                              onChange={(e) => handleSelectItemForLine(itm.id, e.target.value)}
                              className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-xs font-semibold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600 truncate"
                              title="Select item from project requisition or master catalog"
                            >
                              <option value="">-- Choose Item / Requisition --</option>
                              {currentProjectItems.length > 0 && (
                                <optgroup label={`📋 Project Required Items (${currentProjectItems.length})`}>
                                  {currentProjectItems.map((pItm) => (
                                    <option key={pItm.key} value={pItm.key}>
                                      {pItm.itemCode ? `${pItm.itemCode} - ` : ''}{pItm.itemName} (Req: {pItm.quantity} {pItm.unitOfMeasure})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {allRequisitionItems.length > 0 && (
                                <optgroup label={`📑 Other Project Requisitions (${allRequisitionItems.length})`}>
                                  {allRequisitionItems.map((aItm) => (
                                    <option key={aItm.key} value={aItm.key}>
                                      [{aItm.projectRef}] {aItm.itemCode ? `${aItm.itemCode} - ` : ''}{aItm.itemName} ({aItm.quantity} {aItm.unitOfMeasure})
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {masterItemOptions.length > 0 && (
                                <optgroup label={`📦 Master Catalog (${masterItemOptions.length})`}>
                                  {masterItemOptions.map((m) => (
                                    <option key={m.key} value={m.key}>
                                      {m.label}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                            </select>
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              value={itm.groupTitle || ''}
                              onChange={(e) => handleItemFieldChange(itm.id, 'groupTitle', e.target.value)}
                              placeholder="❖ Fabricated / SS 316 L"
                              className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-amber-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <textarea
                              rows={2}
                              required
                              value={itm.itemName}
                              onChange={(e) => handleItemFieldChange(itm.id, 'itemName', e.target.value)}
                              placeholder="e.g. tank box 7865X4548 SIZE"
                              className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-xs font-bold text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <NumInput
                              type="number"
                              min="0"
                              step="any"
                              required
                              value={itm.quantity}
                              onChange={(e) => handleItemFieldChange(itm.id, 'quantity', e.target.value)}
                              placeholder="e.g. 2"
                              className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-center text-amber-900 focus:outline-none focus:border-amber-600"
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              value={(itm.unitOfMeasure || 'NOS').toUpperCase()}
                              onChange={(e) => handleItemFieldChange(itm.id, 'unitOfMeasure', e.target.value)}
                              className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-lg px-1 py-1.5 text-xs font-bold text-center text-[color:var(--crm-text-primary)]"
                            >
                              <option value="NOS">NOS</option>
                              <option value="KG">KG</option>
                              <option value="MTR">MTR</option>
                              <option value="SET">SET</option>
                              <option value="TON">TON</option>
                              <option value="PKT">PKT</option>
                              <option value="PCS">PCS</option>
                              <option value="LOT">LOT</option>
                              <option value="PAIR">PAIR</option>
                              <option value="BAG">BAG</option>
                              <option value="LTR">LTR</option>
                              {itm.unitOfMeasure &&
                                !['NOS', 'KG', 'MTR', 'SET', 'TON', 'PKT', 'PCS', 'LOT', 'PAIR', 'BAG', 'LTR'].includes(
                                  itm.unitOfMeasure.toUpperCase()
                                ) && (
                                  <option value={itm.unitOfMeasure.toUpperCase()}>
                                    {itm.unitOfMeasure.toUpperCase()}
                                  </option>
                                )}
                            </select>
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(itm.id)}
                              className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer transition"
                              title="Remove item line"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Row 4: Special Note & Signatory */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[color:var(--crm-border-default)]">
                <div>
                  <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1">
                    Special Note / Instruction:
                  </label>
                  <textarea
                    rows={3}
                    value={formData.specialNote}
                    onChange={(e) => setFormData({ ...formData, specialNote: e.target.value })}
                    placeholder="e.g. REQUIRE TC&#10;SEND A BEST RATE"
                    className="w-full bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl px-2.5 py-1.5 text-xs font-bold text-amber-950"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-[color:var(--crm-text-secondary)] block mb-1">
                    Signatory Authority:
                  </label>
                  <div className="p-3 bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] rounded-xl space-y-1">
                    <span className="text-xs font-bold text-[color:var(--crm-text-primary)] block">Thanking you we remain.</span>
                    <span className="text-xs font-extrabold text-amber-900 block">For, UMA TECHNOFAB.</span>
                    <span className="text-[11px] text-[color:var(--crm-text-secondary)] block">Authorized Purchase Representative</span>
                  </div>
                </div>
              </div>

              {/* Row 5: Terms & Conditions with Headlines (Matching Quotation structure) */}
              <div className="space-y-2.5 pt-3 border-t border-[color:var(--crm-border-default)]">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-[color:var(--crm-text-primary)] text-xs flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-crm-brand-600" />
                      <span>Terms & Conditions</span>
                    </h4>
                    <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
                      Official terms printed at the bottom of the purchase inquiry letter
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTerm}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3.5 h-3.5 text-crm-brand-600" />
                    <span>Add Term Line</span>
                  </button>
                </div>

                <div className="space-y-2 bg-[color:var(--crm-bg-app)] p-3 rounded-xl border border-[color:var(--crm-border-default)]">
                  {formData.terms.map((term: string, tIdx: number) => (
                    <div key={tIdx} className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[color:var(--crm-text-secondary)] w-6 shrink-0 font-mono text-center">
                        {tIdx + 1}.
                      </span>
                      <input
                        type="text"
                        value={term}
                        onChange={(e) => handleTermChange(tIdx, e.target.value)}
                        placeholder="e.g. Delivery: Material strictly along with Test Certificate & Challan"
                        className="w-full px-3 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:border-amber-600 font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveTerm(tIdx)}
                        className="p-1.5 text-rose-400 hover:text-rose-600 rounded-lg transition shrink-0 cursor-pointer"
                        title="Remove Term"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  {formData.terms.length === 0 && (
                    <div className="text-center py-2 text-xs text-[color:var(--crm-text-secondary)]">
                      No terms added. Click &quot;+ Add Term Line&quot; to add custom terms.
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Submit Footer */}
              <div className="border-t border-[color:var(--crm-border-default)] pt-3 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-[color:var(--crm-bg-app)] border border-[color:var(--crm-border-default)] text-[color:var(--crm-text-secondary)] font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs transition flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Update Purchase Request' : 'Generate & Save Purchase Request'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: OFFICIAL REQUIRE LETTERHEAD PRINT & VIEW MODAL */}
      {/* ===================================================================== */}
      {isViewLetterOpen && selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:static print:inset-auto print:p-0 print:bg-white print:overflow-visible print:block print:z-auto">
          <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-2xl max-w-4xl w-full max-h-[95vh] flex flex-col overflow-hidden my-auto animate-in zoom-in-95 duration-200 print:static print:max-h-none print:overflow-visible print:border-none print:shadow-none print:transform-none print:animate-none print:w-full print:m-0 print:block">
            {/* Modal Top Action Bar (Hidden during print) */}
            <div className="px-5 py-3 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] flex items-center justify-between shrink-0 print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 border border-amber-300">
                  {selectedRequest.rfqNumber}
                </span>
                <span className="text-xs font-semibold text-[color:var(--crm-text-secondary)]">
                  Official Purchase Inquiry Letter (REQUIRE)
                </span>
                {selectedRequest.projectId && (
                  <span className="text-xs font-bold text-crm-brand-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 font-mono">
                    Project: {selectedRequest.projectId}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSendWhatsApp(selectedRequest)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-2xs cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSendEmail(selectedRequest)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition shadow-2xs cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition shadow-2xs cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Letter</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsViewLetterOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-white text-[color:var(--crm-text-secondary)] transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Letter Content Container (Formatted strictly as Uma Technofab reference sheet) */}
            <div className="p-4 sm:p-6 overflow-y-auto bg-slate-100 flex justify-center print:p-0 print:overflow-visible print:bg-white print:block">
              <div id="printable-rfq-letter" className="bg-white text-black p-6 sm:p-8 border-2 border-slate-900 max-w-3xl w-full mx-auto shadow-lg font-sans text-xs print:p-2 print:border-2 print:border-black print:shadow-none print:max-w-full print:w-full">
                {/* 1. Official Header */}
                <div className="border-b-2 border-slate-900 pb-2 flex items-end justify-between gap-3" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
                  <div className="flex items-center gap-3">
                    <img src="/login/uma-logo.png" alt="Uma Techno Fab" className="h-16 w-auto object-contain" />
                    <div className="text-[11px] leading-snug text-slate-900">
                      <h1 className="text-2xl font-bold leading-tight">Uma Technofab</h1>
                      <div className="font-bold">Survey No.1040/3 , Village Rajpur ,</div>
                      <div className="font-bold">Mehsana Highway, Nr.Sandvik Tube Ta.Kadi,</div>
                      <div className="font-bold">Dist : Mehsana</div>
                      <div>Email:- umatechnofab@gmail.com</div>
                      <div>G.S.T.NO:24AAEFU9027H1Z3</div>
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-900 leading-snug">
                    <div>Mobile No.:9925011676</div>
                    <div>Phone No. :02764 233976</div>
                  </div>
                </div>

                {/* 2. Document Title: REQUIRE */}
                <div className="text-center py-1 border-b-2 border-slate-900 bg-slate-50 font-black tracking-wider text-sm uppercase">
                  REQUIRE
                </div>

                {/* 3. Address & Document Details Grid */}
                {(() => {
                  const vendorInfo = resolveVendorDetails(selectedRequest);
                  const displayVendorName = vendorInfo.vendorName;
                  const displayAddress = vendorInfo.address || selectedRequest.supplierAddress || '';
                  const displayPhone = vendorInfo.phone || selectedRequest.supplierMobile;
                  const displayGstin = vendorInfo.gstin || selectedRequest.supplierGstin;
                  const displayContactPerson = vendorInfo.contactPerson;
                  const displayEmail = vendorInfo.email;
                  return (
                    <div className="grid grid-cols-2 border-b-2 border-slate-900 text-xs">
                      {/* Left: TO Address */}
                      <div className="p-2.5 border-r-2 border-slate-900 space-y-0.5">
                        <span className="font-bold text-[11px] block text-slate-900">TO,</span>
                        <span className="font-black text-xs block uppercase text-slate-900 tracking-wide">{displayVendorName}</span>
                        {displayContactPerson && displayContactPerson !== 'Contact Person' && (
                          <span className="text-[10px] font-semibold text-slate-700 block">Attn: {displayContactPerson}</span>
                        )}
                        <p className="text-[11px] whitespace-pre-line text-slate-800">
                          {displayAddress}
                        </p>
                        <p className="font-bold text-[11px] pt-1 text-slate-900">
                          MOB:- {displayPhone}
                        </p>
                        {displayEmail && (
                          <p className="text-[10px] text-slate-700 font-semibold">
                            EMAIL: {displayEmail}
                          </p>
                        )}
                        {displayGstin && (
                          <p className="font-mono text-[10px] text-slate-700">
                            GSTIN: {displayGstin}
                          </p>
                        )}
                      </div>

                  {/* Right: Metadata Grid Table */}
                  <div className="divide-y divide-slate-900 text-[11px]">
                    <div className="grid grid-cols-2 divide-x divide-slate-900">
                      <div className="p-1 font-bold">DATE: {selectedRequest.rfqDate}</div>
                      <div className="p-1 font-bold text-right">{selectedRequest.pageNo || 'PAGE NO: 1 OF 1'}</div>
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-slate-900">
                      <div className="p-1 font-bold">REQ.NO: {selectedRequest.rfqNumber}</div>
                      <div className="p-1 font-bold">SURCHARGES: NIL</div>
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-slate-900">
                      <div className="p-1 font-bold">BUYER: {selectedRequest.buyer || 'Uma Techno fab.'}</div>
                      <div className="p-1 font-bold">TAXES: {selectedRequest.taxes || 'AS APPLICABLE.'}</div>
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-slate-900">
                      <div className="p-1 font-bold">SHIP TO: {selectedRequest.shipTo || 'LOCAL'}</div>
                      <div className="p-1 font-bold">DELIVERY: {selectedRequest.deliveryLocation || 'RAJPUR'}</div>
                    </div>
                    <div className="p-1 font-bold col-span-2">
                      G.S.T.NO: 24AAEFU9027H1Z3
                    </div>
                  </div>
                </div>
              );
            })()}

                {/* 4. Subject Line */}
                <div className="p-2 border-b-2 border-slate-900 font-black text-xs uppercase bg-slate-50">
                  Sub:- {(selectedRequest.subject || 'REQUIRE FOR MATERIAL PURCHASE INQUIRY').replace(/^\s*sub\s*:?-?\s*/i, '')}
                </div>

                {/* 5. Material Table */}
                <div className="border-b-2 border-slate-900">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b-2 border-slate-900 text-[11px] font-bold text-center bg-slate-50">
                        <th className="p-1.5 w-10 border-r-2 border-slate-900">Sr.<br />No.</th>
                        <th className="p-1.5 border-r-2 border-slate-900 text-left">Description of item(s)</th>
                        <th className="p-1.5 w-24 border-r-2 border-slate-900">QTY.</th>
                        <th className="p-1.5 w-24 border-r-2 border-slate-900">Rate .Per<br />/Kg</th>
                        <th className="p-1.5 w-24">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300 text-xs">
                      {selectedRequest.items?.map((item, idx) => {
                        // Strip duplicate dimension / specification from itemName if already present
                        const rawName = (item.itemName || '').trim();
                        const spec = (item.dimensions || item.specification || '').trim();
                        let cleanName = rawName;
                        if (spec && rawName.toLowerCase().includes(spec.toLowerCase())) {
                          cleanName = rawName
                            .replace(new RegExp(`\\n?\\s*${spec.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}`, 'gi'), '')
                            .trim();
                        }

                        return (
                          <tr key={item.id || idx} className="align-top">
                            <td className="p-2 text-center font-bold border-r-2 border-slate-900">
                              {idx + 1}
                            </td>
                            <td className="p-2 border-r-2 border-slate-900">
                              {item.groupTitle && (
                                <div className="font-black text-xs mb-1 uppercase tracking-tight flex items-center gap-1 text-slate-900">
                                  <span>◆</span>
                                  <span>{item.groupTitle}</span>
                                </div>
                              )}
                              <div className="font-bold uppercase text-[11px] pl-2 whitespace-pre-line text-slate-900">
                                [{idx + 1}] {cleanName || rawName}
                              </div>
                              {spec && (
                                <div className="text-[11px] pl-6 text-slate-800 whitespace-pre-line font-medium mt-0.5">
                                  {spec}
                                </div>
                              )}
                            </td>
                            <td className="p-2 text-center font-bold border-r-2 border-slate-900 whitespace-nowrap">
                              {Number(item.quantity || item.requiredQuantity).toLocaleString()} {item.unitOfMeasure || 'KG'}
                            </td>
                            <td className="p-2 text-center font-mono border-r-2 border-slate-900">
                              {item.rate && Number(item.rate) > 0 ? `₹ ${item.rate}` : ''}
                            </td>
                            <td className="p-2 text-right font-mono">
                              {item.amount && Number(item.amount) > 0 ? `₹ ${item.amount}` : ''}
                            </td>
                          </tr>
                        );
                      })}

                      {/* Special Note Box inside Table */}
                      {selectedRequest.specialNote && (
                        <tr className="border-t-2 border-slate-900">
                          <td className="p-2 border-r-2 border-slate-900"></td>
                          <td className="p-2.5 border-r-2 border-slate-900 font-bold text-xs uppercase tracking-tight whitespace-pre-line text-slate-900">
                            {selectedRequest.specialNote}
                          </td>
                          <td className="p-2 border-r-2 border-slate-900"></td>
                          <td className="p-2 border-r-2 border-slate-900"></td>
                          <td className="p-2"></td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* 6. Terms & Conditions and Signature Grid */}
                <div className="grid grid-cols-12 text-[10px] leading-tight border-b-2 border-slate-900">
                  {/* Left 8 columns: Terms with Headlines */}
                  <div className="col-span-8 p-3 border-r-2 border-slate-900 space-y-1 bg-white">
                    <span className="font-black text-[11px] underline block uppercase tracking-wider text-slate-900">
                      TERMS & CONDITIONS
                    </span>
                    <ol className="list-decimal pl-4 space-y-1 text-slate-900 text-[10px]">
                      {letterTerms(selectedRequest.terms).map((term, tIdx) => {
                        const colonIdx = term.indexOf(':');
                        const hasHeadline = colonIdx !== -1 && colonIdx < 30;
                        const headline = hasHeadline ? term.slice(0, colonIdx + 1) : '';
                        const desc = hasHeadline ? term.slice(colonIdx + 1) : term;

                        return (
                          <li key={tIdx} className="leading-tight">
                            {hasHeadline ? (
                              <>
                                <strong className="font-black text-slate-900">{headline}</strong>
                                <span>{desc}</span>
                              </>
                            ) : (
                              <span>{term}</span>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  {/* Right 4 columns: Authorized Signature */}
                  <div className="col-span-4 p-3 flex flex-col justify-between text-center bg-white min-h-[140px]">
                    <div className="font-bold text-xs pt-1 text-slate-900">
                      Thanking you we remain.
                    </div>
                    <div className="pb-1">
                      <div className="font-black text-xs uppercase tracking-wider text-slate-900">
                        FOR,
                      </div>
                      <div className="font-black text-sm uppercase tracking-wide mt-0.5 text-slate-900">
                        UMA TECHNOFAB.
                      </div>
                      <div className="text-[10px] text-slate-600 mt-6">
                        Authorized Signatory
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Note */}
                <div className="text-[9px] text-slate-500 text-center pt-3 font-mono print:pt-2">
                  This is a computer generated purchase request letter from UMA TECHNOFAB Enterprise ERP.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Official Purchase Inquiry (REQUIRE / RFQ) Send Email Modal (Matching CRM Send Email Quotation Design) */}
      {showEmailModal && emailTargetRequest && (() => {
        const { email: resolvedVendorEmail } = resolveVendorDetails(emailTargetRequest);
        const primaryClean = targetEmail.trim();
        const hasPrimaryEmail = primaryClean.length > 0 && primaryClean.includes('@');
        const validAdditional = additionalVendors.filter(
          (v) => v.email && v.email.trim() && v.email.includes('@')
        );

        // Combined unique list of recipient emails
        const allRecipientEmails = Array.from(
          new Set([
            ...(hasPrimaryEmail ? [primaryClean] : []),
            ...validAdditional.map((v) => v.email.trim()),
          ])
        );
        const totalRecipientCount = allRecipientEmails.length;

        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#1D222E] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl border border-[color:var(--crm-border-default)]">
              <div className="flex items-center justify-between border-b border-[color:var(--crm-border-default)] pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-crm-brand-50 text-crm-brand-700 flex items-center justify-center font-bold">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[color:var(--crm-text-primary)] dark:text-white">
                      Send Official Purchase Inquiry Letter (REQUIRE)
                    </h3>
                    <p className="text-[11px] text-[color:var(--crm-text-secondary)]">
                      Dispatches formal Purchase Inquiry with attached official RFQ letter PDF.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmailModal(false)}
                  className="text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] text-lg font-bold p-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleDispatchEmailInquiry();
                }}
                className="space-y-4 text-xs"
              >
                <div className="p-3 bg-[color:var(--crm-bg-app)] dark:bg-[#1f1915] rounded-xl border border-[color:var(--crm-border-default)] space-y-2">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[color:var(--crm-text-secondary)]">Inquiry Reference:</span>
                    <span className="font-mono font-bold text-emerald-700">{emailTargetRequest.rfqNumber}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[color:var(--crm-text-secondary)]">Project / Job:</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">{emailTargetRequest.projectId || 'General'}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[color:var(--crm-text-secondary)]">Total Items:</span>
                    <strong className="font-mono text-slate-800 dark:text-slate-200">{emailTargetRequest.items?.length || 0} Required Line Items</strong>
                  </div>
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[color:var(--crm-text-secondary)]">PDF Attachment:</span>
                    <span className="font-mono text-emerald-800 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      Official_Purchase_Inquiry_{emailTargetRequest.rfqNumber}.pdf
                    </span>
                  </div>
                </div>

                {/* Primary Recipient Email Input */}
                <div>
                  <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1 flex items-center justify-between">
                    <span>
                      Recipient Email ID {validAdditional.length === 0 && <span className="text-rose-500">*</span>}
                    </span>
                    {resolvedVendorEmail && targetEmail === resolvedVendorEmail && (
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200">
                        ✓ Auto-populated
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[color:var(--crm-text-secondary)] absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required={validAdditional.length === 0}
                      value={targetEmail}
                      onChange={(e) => setTargetEmail(e.target.value)}
                      placeholder={validAdditional.length > 0 ? 'Enter additional recipient email (optional)' : 'Enter recipient email address'}
                      className="w-full pl-9 pr-3 py-2 bg-[color:var(--crm-bg-app)] dark:bg-[#1f1915] border border-[color:var(--crm-border-default)] rounded-lg font-mono text-sm font-semibold text-[color:var(--crm-text-primary)] dark:text-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                {/* Multi-Vendor Option: Add Additional Vendors from Master */}
                <div className="p-3 bg-amber-50/60 dark:bg-amber-950/20 rounded-xl border border-amber-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-crm-brand-600" />
                      <span>Send to Additional Vendors (Multi-Vendor Dispatch):</span>
                    </label>
                    <span className="text-[10px] text-amber-800 font-semibold">
                      {additionalVendors.length} additional added
                    </span>
                  </div>

                  <select
                    value=""
                    onChange={(e) => {
                      const suppId = e.target.value;
                      if (!suppId) return;
                      const s = suppliers.find((sp) => sp.id === suppId);
                      if (s) {
                        const sEmail = s.email || (s.contacts && s.contacts[0]?.email) || '';
                        if (!sEmail) {
                          toast.warning(`Vendor "${s.supplierName || s.name}" has no email configured in master.`);
                          return;
                        }
                        if (
                          targetEmail.toLowerCase().trim() === sEmail.toLowerCase().trim() ||
                          additionalVendors.some((v) => v.email.toLowerCase().trim() === sEmail.toLowerCase().trim())
                        ) {
                          toast.info('This vendor email is already included in recipients.');
                          return;
                        }
                        if (!targetEmail.trim()) {
                          setTargetEmail(sEmail);
                          toast.success(`Recipient set: ${s.supplierName || s.name} (${sEmail})`);
                        } else {
                          setAdditionalVendors((prev) => [
                            ...prev,
                            { id: s.id, name: s.supplierName || s.name, email: sEmail },
                          ]);
                          toast.success(`Added ${s.supplierName || s.name} (${sEmail}) to email dispatch!`);
                        }
                      }
                    }}
                    className="w-full bg-white dark:bg-[#1D222E] border border-amber-300 rounded-lg px-2.5 py-1.5 text-xs text-[color:var(--crm-text-primary)] dark:text-white font-medium focus:outline-none focus:border-amber-600 cursor-pointer"
                  >
                    <option value="">+ Select another vendor from Vendor Master to add...</option>
                    {suppliers
                      .filter((s) => s.id !== emailTargetRequest.supplierId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.supplierName || s.name} ({s.email || 'No email'})
                        </option>
                      ))}
                  </select>

                  {/* Badges of selected additional vendors */}
                  {additionalVendors.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {additionalVendors.map((v, vIdx) => (
                        <span
                          key={vIdx}
                          className="inline-flex items-center gap-1.5 bg-white dark:bg-[#1D222E] border border-amber-300 text-amber-950 dark:text-amber-200 px-2 py-1 rounded-md text-[11px] font-medium shadow-2xs"
                        >
                          <span className="font-bold">{v.name}:</span>
                          <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300">{v.email}</span>
                          <button
                            type="button"
                            onClick={() => setAdditionalVendors((prev) => prev.filter((_, idx) => idx !== vIdx))}
                            className="text-rose-500 hover:text-rose-700 ml-0.5 font-bold cursor-pointer"
                            title="Remove vendor"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-[10px] text-amber-900/80 dark:text-amber-300/80 leading-relaxed">
                    All selected vendors will receive the official inquiry and attached PDF simultaneously via SMTP.
                  </p>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-[color:var(--crm-border-default)]">
                  <div className="text-[11px] text-[color:var(--crm-text-secondary)]">
                    Total Recipients: <strong className="text-emerald-700 font-bold">{totalRecipientCount} Email(s)</strong>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEmailModal(false)}
                      disabled={isSendingEmail}
                      className="px-4 py-2 border border-[color:var(--crm-border-default)] rounded-lg font-semibold text-[color:var(--crm-text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSendingEmail || totalRecipientCount === 0}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg font-bold shadow-xs cursor-pointer flex items-center gap-1.5 transition-all"
                    >
                      {isSendingEmail ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Dispatching via SMTP...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            Send Inquiry & PDF ({totalRecipientCount} Recipient{totalRecipientCount === 1 ? '' : 's'})
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
