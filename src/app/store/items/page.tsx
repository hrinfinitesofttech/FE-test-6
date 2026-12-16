'use client';

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useERP } from '../../../context/ERPContext';
import { ERPListPageLayout, ERPColumn } from '../../../components/ui/ERPListPageLayout';
import { ItemMaster } from '../../../types/store';
import { toast } from '../../../context/ToastContext';
import { request } from '@/lib/apiClient';
import { ItemListImport } from '../../../components/store/ItemListImport';
import { StockInDialog } from '../../../components/store/StockInDialog';
import { useCategoryTree } from '../../../components/store/catalog';
import { NEST_STORE, NestingSheetTable, useNestingSheets } from '../../../components/store/nestingStock';
import {
  CheckCircle2,
  Eye,
  Truck,
  FileText,
  Calendar,
  Building2,
  FolderKanban,
  Scale,
  User,
  X,
  Edit2,
  Save,
  Clock,
  Sparkles,
  Info,
  Check,
  FileSpreadsheet,
  Upload,
  Download,
  Layers,
  Boxes,
  AlertTriangle,
  RefreshCw,
  Filter,
} from 'lucide-react';

export default function ItemMasterListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    allItemMasters: itemMasters,
    deleteItemMaster,
    updateItemMaster,
    goodsReceipts,
    stockBalances,
    isInitialLoading,
  } = useERP();

  const createdParam = searchParams?.get('created');
  const updatedParam = searchParams?.get('updated');

  // Local state for fetched items if user imports or refreshes
  const [localItems, setLocalItems] = useState<ItemMaster[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Sync with context
  useEffect(() => {
    if (itemMasters && itemMasters.length > 0) {
      setLocalItems(itemMasters);
    }
  }, [itemMasters]);

  // Load items directly from API
  const refreshItemsFromApi = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const res = await request<any[]>('/items/', {}, true);   // straight from the server: a saved item list must show at once
      if (Array.isArray(res)) {
        const normalized: ItemMaster[] = res.map((item: any) => ({
          ...item,
          id: String(item.id || item.item_code || item.itemCode || ''),
          itemCode: item.item_code || item.itemCode || item.id || '',
          itemName: item.item_name || item.itemName || 'Item',
          itemType: (item.item_type || item.itemType || 'Raw Material') as any,
          category: item.category || '',
          subCategory: item.sub_category || item.subCategory || '',
          description: item.description || '',
          specification: item.specification || '',
          brandMake: item.brand_make || item.brandMake || '',
          hsnSac: item.hsn_sac || item.hsnSac || '72193200',
          gstRate: Number(item.gst_rate || item.gstRate || 18.0),
          uom: item.uom || 'NOS',
          minimumStock: Number(item.minimum_stock || item.minimumStock || 0),
          maximumStock: Number(item.maximum_stock || item.maximumStock || 0),
          reorderLevel: Number(item.reorder_level || item.reorderLevel || 0),
          safetyStock: Number(item.safety_stock || item.safetyStock || 0),
          leadTimeDays: Number(item.lead_time_days || item.leadTimeDays || 7),
          defaultWarehouseId: item.default_warehouse_id || item.defaultWarehouseId || 'WH-MAIN',
          defaultLocationBin: item.default_location_bin || item.defaultLocationBin || 'A-01',
          batchTracking: Boolean(item.batch_tracking ?? item.batchTracking ?? false),
          serialTracking: Boolean(item.serial_tracking ?? item.serialTracking ?? false),
          lotTracking: Boolean(item.lot_tracking ?? item.lotTracking ?? false),
          defaultPurchaseRate: Number(item.unit_cost || item.defaultPurchaseRate || 0),
          lastPurchaseRate: Number(item.unit_cost || item.lastPurchaseRate || 0),
          standardCost: Number(item.unit_cost || item.standardCost || 0),
          status: (item.status || 'Active') as any,
          currentStock: Number(item.currentStock || item.quantity || 0),
        }));
        setLocalItems(normalized);
      }
    } catch (err) {
      console.error('Failed to refresh items from API:', err);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // a new / changed item: show it from the server at once
  useEffect(() => {
    if (createdParam || updatedParam) refreshItemsFromApi();
  }, [createdParam, updatedParam, refreshItemsFromApi]);

  // Filter & Category States
  const { tree } = useCategoryTree();
  const { sheets: nestSheets } = useNestingSheets();
  const nestCount = (nestSheets || []).reduce((t, s) => t + s.quantity, 0);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [subFilter, setSubFilter] = useState('ALL');
  const [stockInItem, setStockInItem] = useState<ItemMaster | null>(null);
  const [stockOverride, setStockOverride] = useState<Record<string, number>>({});
  const [stockStatusFilter, setStockStatusFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL');

  // Item list (Excel) window and the extra filters
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [showHidden, setShowHidden] = useState(false);
  const isHidden = (it: ItemMaster) => String(it.status || '').toLowerCase() === 'inactive';

  // Inward Traceability Modal State
  const [selectedItemForInward, setSelectedItemForInward] = useState<ItemMaster | null>(null);
  const [isEditingInward, setIsEditingInward] = useState(false);
  const [inwardForm, setInwardForm] = useState({
    supplierName: '',
    invoiceNumber: '',
    challanNumber: '',
    invoiceDate: '',
    vehicleNumber: '',
    jobNumber: '',
    projectNumber: '',
    weight: '',
    receivedBy: '',
    remarks: '',
  });
  const [inwardSuccessToast, setInwardSuccessToast] = useState('');

  // Items Source (localItems or context)
  const allItems: ItemMaster[] = useMemo(() => {
    return localItems.length > 0 ? localItems : itemMasters || [];
  }, [localItems, itemMasters]);

  const visibleItems = useMemo(() => allItems.filter((it) => showHidden || !isHidden(it)), [allItems, showHidden]);
  const hiddenCount = useMemo(() => allItems.filter(isHidden).length, [allItems]);
  // Main categories in the order of the category master, with how many items each; items whose category is not in
  // the master (or empty) are counted under "Category not set"
  const NOT_SET = 'Category not set';
  const mainOf = useCallback((it: ItemMaster) => {
    const c = (it.category || '').trim();
    return tree.length === 0 ? (c || NOT_SET) : (tree.some((m) => m.name === c) ? c : NOT_SET);
  }, [tree]);
  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    visibleItems.forEach((it) => { const c = mainOf(it); m.set(c, (m.get(c) || 0) + 1); });
    const order = tree.map((t) => t.name);
    return Array.from(m.entries()).sort((a, b) => {
      const ia = order.indexOf(a[0]), ib = order.indexOf(b[0]);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || b[1] - a[1] || a[0].localeCompare(b[0]);
    });
  }, [visibleItems, mainOf, tree]);
  const subCounts = useMemo(() => {
    if (selectedCategoryFilter === 'ALL' || selectedCategoryFilter === NOT_SET) return [] as [string, number][];
    const m = new Map<string, number>();
    visibleItems.forEach((it) => {
      if (mainOf(it) !== selectedCategoryFilter) return;
      const sc = (it.subCategory || '').trim() || '(no sub category)';
      m.set(sc, (m.get(sc) || 0) + 1);
    });
    const order = tree.find((t) => t.name === selectedCategoryFilter)?.subs.map((x) => x.name) || [];
    return Array.from(m.entries()).sort((a, b) => {
      const ia = order.indexOf(a[0]), ib = order.indexOf(b[0]);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a[0].localeCompare(b[0]);
    });
  }, [visibleItems, selectedCategoryFilter, mainOf, tree]);
  const uniqueCategories = useMemo(() => categoryCounts.map(([c]) => c), [categoryCounts]);
  const brands = useMemo(() => Array.from(new Set(visibleItems.map((it) => (it.brandMake || '').trim()).filter(Boolean))).sort(), [visibleItems]);

  // Stock rows and GRN lines are normalised ONCE (lower-case code / name); the old code re-did this for every
  // item x every stock row (thousands x thousands), which froze the page for several seconds.
  const stockIndex = useMemo(() => (stockBalances || []).map((s) => ({
    s,
    code: (s.itemCode || (s as any).item_code || '').trim().toLowerCase(),
    name: (s.itemName || (s as any).item_name || '').split(' (')[0].trim().toLowerCase(),
  })), [stockBalances]);
  // Stock of an item = all its stock rows (one per warehouse) added up, matched by the EXACT code (else exact name).
  // It used to take the first row whose name merely CONTAINED the item name, or the GRN receipts (which never go
  // down) -- so material issues never showed as less stock here.
  const stockTotals = useMemo(() => {
    const byCode = new Map<string, number>();
    const byName = new Map<string, number>();
    stockIndex.forEach(({ s, code, name }) => {
      const q = Number((s as any).availableQty ?? (s as any).quantity ?? 0) || 0;
      if (code) byCode.set(code, (byCode.get(code) || 0) + q);
      if (name) byName.set(name, (byName.get(name) || 0) + q);
    });
    return { byCode, byName };
  }, [stockIndex]);

  // Helper to extract stock/quantity
  const getItemQuantity = useCallback((item: ItemMaster) => {
    const cleanCode = (item.itemCode || item.id || '').trim().toLowerCase();
    if (cleanCode in stockOverride) return stockOverride[cleanCode];
    const cleanName = (item.itemName || '').split(' (')[0].trim().toLowerCase();
    if (cleanCode && stockTotals.byCode.has(cleanCode)) return stockTotals.byCode.get(cleanCode) as number;
    if (cleanName && stockTotals.byName.has(cleanName)) return stockTotals.byName.get(cleanName) as number;
    return Number(item.currentStock ?? (item as any).quantity ?? 0) || 0;
  }, [stockTotals, stockOverride]);

  // Helper to extract description
  const getItemDescription = (item: ItemMaster) => {
    if (item.description && item.description.trim()) {
      return item.description;
    }
    if (item.specification && item.specification.trim()) {
      return item.specification;
    }
    return (item as any).size || (item as any).thk || '-';
  };

  // KPI Calculations
  const kpiStats = useMemo(() => {
    const total = visibleItems.length;
    let inStock = 0;
    let lowStock = 0;
    let totalValuation = 0;

    visibleItems.forEach((it) => {
      const qty = getItemQuantity(it);
      const cost = Number((it as any).unitCost || it.standardCost || it.defaultPurchaseRate || 0);
      totalValuation += qty > 0 ? qty * cost : 0;
      if (qty > (it.minimumStock || 0)) {
        inStock++;
      } else {
        lowStock++;
      }
    });

    return {
      total,
      categoriesCount: uniqueCategories.length,
      inStock,
      lowStock,
      totalValuation,
    };
  }, [visibleItems, uniqueCategories, getItemQuantity]);

  // Filtered Display Items
  const filteredDisplayItems = useMemo(() => {
    return visibleItems.filter((item) => {
      // Category filter
      if (selectedCategoryFilter !== 'ALL' && mainOf(item) !== selectedCategoryFilter) {
        return false;
      }
      if (subFilter !== 'ALL' && ((item.subCategory || '').trim() || '(no sub category)') !== subFilter) return false;
      if (brandFilter !== 'ALL' && (item.brandMake || '').trim() !== brandFilter) return false;
      // Stock Status filter
      if (stockStatusFilter !== 'ALL') {
        const qty = getItemQuantity(item);
        const min = item.minimumStock || 0;
        if (stockStatusFilter === 'IN_STOCK' && qty <= min) return false;
        if (stockStatusFilter === 'LOW_STOCK' && (qty <= 0 || qty > min)) return false;
        if (stockStatusFilter === 'OUT_OF_STOCK' && qty > 0) return false;
      }
      return true;
    });
  }, [visibleItems, selectedCategoryFilter, subFilter, brandFilter, stockStatusFilter, getItemQuantity, mainOf]);

  // Open Inward Details Modal
  const handleOpenInwardModal = (item: ItemMaster) => {
    setSelectedItemForInward(item);
    setIsEditingInward(false);
    setInwardSuccessToast('');

    const matchedGrn = (goodsReceipts || []).find((grn) =>
      grn.items?.some(
        (it) =>
          it.itemId === item.id ||
          it.itemCode === item.itemCode ||
          it.itemName.toLowerCase() === item.itemName.toLowerCase()
      )
    );

    const anyItem = item as any;
    setInwardForm({
      supplierName:
        anyItem.supplierName ||
        item.preferredSupplierName ||
        matchedGrn?.supplierName ||
        '',
      invoiceNumber:
        anyItem.invoiceNumber ||
        matchedGrn?.invoiceNumber ||
        '',
      challanNumber:
        anyItem.challanNumber ||
        matchedGrn?.deliveryChallanNumber ||
        '',
      invoiceDate:
        anyItem.invoiceDate ||
        anyItem.inwardDate ||
        matchedGrn?.grnDate ||
        '',
      vehicleNumber:
        anyItem.vehicleNumber ||
        matchedGrn?.vehicleNumber ||
        '',
      jobNumber:
        anyItem.jobNumber ||
        anyItem.projectNumber ||
        '',
      projectNumber:
        anyItem.projectNumber ||
        anyItem.jobNumber ||
        '',
      weight:
        anyItem.weight ||
        '',
      receivedBy:
        anyItem.receivedBy ||
        matchedGrn?.receivedBy ||
        'Store Inward Team',
      remarks:
        anyItem.inwardRemarks ||
        matchedGrn?.remarks ||
        '',
    });
  };

  const handleSaveInwardDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemForInward) return;

    if (updateItemMaster) {
      updateItemMaster(selectedItemForInward.id, {
        supplierName: inwardForm.supplierName,
        preferredSupplierName: inwardForm.supplierName,
        invoiceNumber: inwardForm.invoiceNumber,
        challanNumber: inwardForm.challanNumber,
        invoiceDate: inwardForm.invoiceDate,
        inwardDate: inwardForm.invoiceDate,
        vehicleNumber: inwardForm.vehicleNumber,
        jobNumber: inwardForm.jobNumber,
        projectNumber: inwardForm.projectNumber,
        weight: inwardForm.weight,
        receivedBy: inwardForm.receivedBy,
        inwardRemarks: inwardForm.remarks,
      } as any);
    }

    toast.success('Inward details saved to database successfully!');
    setInwardSuccessToast('Inward details saved to database successfully!');
    setIsEditingInward(false);
    setTimeout(() => setInwardSuccessToast(''), 4000);
  };

  const handleEdit = (item: ItemMaster) => {
    const targetId = item.id || item.itemCode || '';
    if (targetId) {
      router.push(`/store/items/${encodeURIComponent(targetId)}/edit`);
    }
  };

  const handleDelete = (item: ItemMaster) => {
    toast.confirm({
      title: 'Delete Item Master',
      message: `Are you sure you want to delete item "${item.itemName}" (${item.itemCode})? This action cannot be undone.`,
      confirmText: 'Yes, Delete',
      cancelText: 'Cancel',
      variant: 'danger',
      onConfirm: () => {
        if (deleteItemMaster) {
          deleteItemMaster(item.id);
        }
        setLocalItems((prev) => prev.filter((i) => i.id !== item.id && i.itemCode !== item.itemCode));
        toast.success(`Item "${item.itemName}" deleted successfully.`);
      },
    });
  };

  const dash = <span className="text-slate-300">—</span>;
  const g = (n: unknown) => String(Number(Number(n).toFixed(3)));
  const sizeOf = (item: ItemMaster) => {
    const t = Number(item.thicknessMm) || 0, l = Number(item.lengthMm) || 0, w = Number(item.widthMm) || 0;
    const dims = [t ? `${g(t)} thk` : '', l && w ? `${g(l)} x ${g(w)}` : l ? `L ${g(l)}` : ''].filter(Boolean).join(' · ');
    return [dims, item.size].filter(Boolean).join(' · ');
  };

  // ERP Columns: one item = name, type / size, grade, size and company, in its category and sub category
  const columns: ERPColumn<ItemMaster>[] = [
    {
      key: 'itemCode',
      header: 'Item Code',
      isCodeLink: true,
      onCodeClick: handleEdit,
      cell: (item) => (
        <button
          onClick={() => handleEdit(item)}
          className="text-blue-600 hover:text-blue-800 hover:underline font-bold font-mono text-xs cursor-pointer text-left whitespace-nowrap"
        >
          {item.itemCode || item.id}
        </button>
      ),
    },
    {
      key: 'itemName',
      header: 'Item',
      cell: (item) => (
        <div className="max-w-[260px]">
          <span className="font-bold text-slate-900 text-xs block truncate" title={item.itemName}>
            {item.baseName || item.itemName}
            {item.variant && <span className="ml-1 font-semibold text-blue-800">{item.variant}</span>}
          </span>
          {isHidden(item) && <span className="text-[10.5px] text-rose-600 font-semibold">Hidden</span>}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category / Sub',
      cell: (item) => (
        <div className="leading-tight whitespace-nowrap">
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
            mainOf(item) === NOT_SET ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-amber-50 text-amber-900 border-amber-200'}`}>
            {mainOf(item) === NOT_SET ? (item.category ? `${item.category} (old)` : NOT_SET) : item.category}
          </span>
          {item.subCategory && <span className="block text-[10.5px] text-slate-600 mt-0.5">{item.subCategory}</span>}
        </div>
      ),
    },
    {
      key: 'size',
      header: 'Size (mm)',
      cell: (item) => {
        const v = sizeOf(item);
        return v ? <span className="text-xs text-slate-800 whitespace-nowrap">{v}</span> : dash;
      },
    },
    {
      key: 'materialGrade',
      header: 'Grade',
      cell: (item) => item.materialGrade
        ? <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 whitespace-nowrap">{item.materialGrade}</span>
        : dash,
    },
    {
      key: 'brandMake',
      header: 'Brand / Make',
      cell: (item) => <span className="text-xs text-slate-800 whitespace-nowrap">{item.brandMake || dash}</span>,
    },
    {
      key: 'quantity',
      header: 'Stock',
      cell: (item) => {
        const qty = getItemQuantity(item);
        const min = item.minimumStock || 0;
        const tone = qty <= 0 ? 'bg-rose-50 text-rose-800 border-rose-200'
          : qty <= min ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200';
        const alt = item.altUnit && Number(item.altFactor) > 0 ? qty / Number(item.altFactor) : null;
        return (
          <div className="whitespace-nowrap" title={min ? `Minimum ${min} ${item.uom || ''}${item.maximumStock ? `, maximum ${item.maximumStock}` : ''}` : undefined}>
            <div className="flex items-center gap-1.5">
              <span className={`px-2 py-0.5 rounded font-mono font-bold text-xs border ${tone}`}>{Number(qty.toFixed(3))}</span>
              <span className="text-[11px] font-bold text-slate-500 uppercase">{item.uom || 'NOS'}</span>
            </div>
            {alt !== null && <span className="block text-[10.5px] text-slate-500 mt-0.5">≈ {Number(alt.toFixed(2))} {item.altUnit}</span>}
          </div>
        );
      },
    },
    {
      key: 'storageLocation',
      header: 'Location',
      cell: (item) => <span className="text-xs text-slate-700 whitespace-nowrap">{item.storageLocation || dash}</span>,
    },
    {
      key: 'stockIn',
      header: 'Stock In',
      cell: (item) => (
        <button
          type="button"
          onClick={() => setStockInItem(item)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition cursor-pointer whitespace-nowrap"
          title="Put stock in by hand (old stock, stock count, material without a GRN)"
        >
          + Stock
        </button>
      ),
    },
    {
      key: 'inwardAction',
      header: 'Inward',
      cell: (item) => (
        <button
          type="button"
          onClick={() => handleOpenInwardModal(item)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 transition shadow-2xs cursor-pointer whitespace-nowrap"
          title="View Supplier, Invoice/Challan No, Date, Vehicle No & Project Reference"
        >
          <Eye className="w-3.5 h-3.5 text-amber-700" />
          <span>Details</span>
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-col space-y-4 pb-12">
      {/* ======================================================================= */}
      {/* 1. TOP KPI METRIC BANNER CARDS                                          */}
      {/* ======================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mx-4 sm:mx-6 mt-4">
        {/* Total Materials */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Total Materials
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block font-mono">
              {kpiStats.total.toLocaleString()}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">Cataloged Items</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        {/* Active Categories */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Item Categories
            </span>
            <span className="text-2xl font-black text-slate-900 mt-1 block font-mono">
              {kpiStats.categoriesCount}
            </span>
            <span className="text-[11px] text-slate-500 font-medium">Industrial Groups</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* In-Stock Items */}
        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-xs bg-emerald-50/20 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
              In Stock Items
            </span>
            <span className="text-2xl font-black text-emerald-700 mt-1 block font-mono">
              {kpiStats.inStock.toLocaleString()}
            </span>
            <span className="text-[11px] text-emerald-600 font-medium">Available in Store</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 border border-emerald-300">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Low Stock / Alerts */}
        <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-xs bg-rose-50/20 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800 block">
              Low / Reorder Alerts
            </span>
            <span className="text-2xl font-black text-rose-700 mt-1 block font-mono">
              {kpiStats.lowStock.toLocaleString()}
            </span>
            <span className="text-[11px] text-rose-600 font-medium">Below Min Threshold</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0 border border-rose-300">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Success Notifications */}
      {createdParam && (
        <div className="mx-4 sm:mx-6 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>Item &quot;{decodeURIComponent(createdParam)}&quot; created successfully!</span>
        </div>
      )}

      {updatedParam && (
        <div className="mx-4 sm:mx-6 p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>Item &quot;{decodeURIComponent(updatedParam)}&quot; updated successfully!</span>
        </div>
      )}

      {/* Items by category: one click shows one category, then its sub categories */}
        <div className="mx-4 sm:mx-6 flex gap-1.5 overflow-x-auto pb-1" title="Items by category">
          {[['ALL', visibleItems.length] as [string, number], ...categoryCounts].map(([c, n]) => {
            const on = selectedCategoryFilter === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => { setSelectedCategoryFilter(on && c !== 'ALL' ? 'ALL' : c); setSubFilter('ALL'); }}
                className={`shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  on ? 'bg-[color:var(--crm-brand-600)] border-[color:var(--crm-brand-600)] text-white'
                    : c === NOT_SET ? 'bg-rose-50 border-rose-200 text-rose-800 hover:border-rose-400' : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                }`}
              >
                {c === 'ALL' ? 'All items' : c} <span className={`font-mono ${on ? 'text-white/80' : 'text-slate-400'}`}>{n}</span>
              </button>
            );
          })}
          {nestSheets && nestSheets.length > 0 && (
            <button
              type="button"
              onClick={() => { setSelectedCategoryFilter(selectedCategoryFilter === NEST_STORE ? 'ALL' : NEST_STORE); setSubFilter('ALL'); }}
              title="Sheets and reusable pieces of the nesting store"
              className={`shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedCategoryFilter === NEST_STORE ? 'bg-teal-700 border-teal-700 text-white' : 'bg-teal-50 border-teal-200 text-teal-900 hover:border-teal-400'
              }`}
            >
              ▦ {NEST_STORE} <span className={`font-mono ${selectedCategoryFilter === NEST_STORE ? 'text-white/80' : 'text-teal-500'}`}>{nestCount}</span>
            </button>
          )}
        </div>
        {subCounts.length > 0 && (
          <div className="mx-4 sm:mx-6 -mt-2 flex gap-1.5 overflow-x-auto pb-1" title="Sub categories">
            {subCounts.map(([c, n]) => {
              const on = subFilter === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSubFilter(on ? 'ALL' : c)}
                  className={`shrink-0 px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                    on ? 'bg-blue-700 border-blue-700 text-white' : 'bg-blue-50/60 border-blue-200 text-blue-900 hover:border-blue-400'
                  }`}
                >
                  {c} <span className={`font-mono ${on ? 'text-white/80' : 'text-blue-400'}`}>{n}</span>
                </button>
              );
            })}
          </div>
        )}

      {/* Main List Layout (or the nesting sheets when their chip is picked) */}
      {selectedCategoryFilter === NEST_STORE ? <NestingSheetTable sheets={nestSheets} /> : (
      <ERPListPageLayout<ItemMaster>
        breadcrumbs={['DASHBOARD', 'STORE', 'ITEM MASTER']}
        title="Item Master (Store Inward & Material Directory)"
        data={filteredDisplayItems}
        columns={columns}
        searchPlaceholder="Search item, type, size, grade, brand, location or code..."
        addNewHref="/store/items/add"
        addNewLabel="Add Item Master"
        onEdit={handleEdit}
        onDelete={handleDelete}
        isLoading={isInitialLoading || isRefreshing}
        defaultPageSize={50}
        pageSizeOptions={[10, 25, 50, 100, 250]}
        getRowKey={(item, i) => item.id || item.itemCode || i}
        extraHeaderActions={
          <div className="flex items-center gap-2 flex-wrap">
            {brands.length > 0 && (
              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs max-w-[180px] truncate cursor-pointer"
                title="Filter by brand / make"
              >
                <option value="ALL">All brands ({brands.length})</option>
                {brands.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            )}
            {hiddenCount > 0 && (
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-600 cursor-pointer" title="Old copies and items not in the store item list">
                <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
                Hidden items ({hiddenCount})
              </label>
            )}

            <button
              type="button"
              onClick={refreshItemsFromApi}
              disabled={isRefreshing}
              className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-2xs transition cursor-pointer"
              title="Refresh from server"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-700' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
              title="Download the store item list format, or upload it filled in"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Item list (Excel)</span>
            </button>
          </div>
        }
      />
      )}

      <StockInDialog
        item={stockInItem}
        currentStock={stockInItem ? getItemQuantity(stockInItem) : 0}
        onClose={() => setStockInItem(null)}
        onDone={(r) => {
          setStockOverride((p) => ({ ...p, [String(r.itemCode || '').toLowerCase()]: Number(r.stock) || 0 }));
          refreshItemsFromApi();
        }}
      />

      <ItemListImport
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSaved={refreshItemsFromApi}
        itemCount={allItems.filter((it) => !isHidden(it)).length}
      />

      {/* ======================================================================= */}
      {/* 3. INWARD TRACEABILITY MODAL (Authentic Scanned Register Style)         */}
      {/* ======================================================================= */}
      {selectedItemForInward && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-[color:var(--crm-border-default)] shadow-2xl max-w-2xl w-full overflow-hidden my-auto">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Truck className="w-5 h-5 text-crm-brand-700" />
                  <h2 className="text-base font-bold text-[color:var(--crm-text-primary)]">
                    Material Inward &amp; Source Traceability
                  </h2>
                </div>
                <p className="text-xs text-[color:var(--crm-text-secondary)] mt-0.5">
                  Supplier, Invoice, Challan, Date, Vehicle &amp; Job Reference (Inward Register)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItemForInward(null)}
                className="p-1.5 text-[color:var(--crm-text-tertiary)] hover:text-[color:var(--crm-text-primary)] hover:bg-[color:var(--crm-surface-subtle)] rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {inwardSuccessToast && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{inwardSuccessToast}</span>
                </div>
              )}

              {/* Item Summary Banner */}
              <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                      {selectedItemForInward.itemCode}
                    </span>
                    <span className="text-xs font-bold text-[color:var(--crm-text-primary)]">
                      {selectedItemForInward.itemName}
                    </span>
                  </div>
                  <div className="text-xs text-[color:var(--crm-text-secondary)] mt-1">
                    <strong>Description:</strong> {getItemDescription(selectedItemForInward)}
                  </div>
                </div>

                <div className="text-right sm:border-l sm:border-amber-200 sm:pl-4">
                  <span className="text-[10px] uppercase font-bold text-[color:var(--crm-text-secondary)] block">In Stock Qty</span>
                  <span className="font-mono text-lg font-black text-emerald-700">
                    {getItemQuantity(selectedItemForInward)}{' '}
                    <span className="text-xs font-normal text-[color:var(--crm-text-secondary)]">{selectedItemForInward.uom || 'NOS'}</span>
                  </span>
                </div>
              </div>

              {/* Inward Details Grid / Form */}
              {!isEditingInward ? (
                <div className="border border-[color:var(--crm-border-default)] rounded-xl overflow-hidden shadow-2xs">
                  <div className="px-4 py-2.5 bg-[color:var(--crm-bg-app)] border-b border-[color:var(--crm-border-default)] flex items-center justify-between">
                    <span className="text-xs font-bold text-[color:var(--crm-text-primary)] uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-crm-brand-700" />
                      <span>Physical Register Inward Data</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingInward(true)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-crm-brand-700 hover:text-crm-brand-800 cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" />
                      <span>Edit Inward Info</span>
                    </button>
                  </div>

                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white text-xs">
                    <div className="space-y-1">
                      <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-semibold flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-crm-brand-700" />
                        <span>Supplier / Source Vendor:</span>
                      </span>
                      <div className="font-bold text-[color:var(--crm-text-primary)] text-sm bg-[color:var(--crm-bg-app)] p-2 rounded-lg border border-[color:var(--crm-border-default)]">
                        {inwardForm.supplierName || 'UMA FABRICATION & ENG'}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-semibold flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        <span>Invoice &amp; Challan No:</span>
                      </span>
                      <div className="font-mono font-bold text-[color:var(--crm-text-primary)] text-sm bg-[color:var(--crm-bg-app)] p-2 rounded-lg border border-[color:var(--crm-border-default)] flex items-center justify-between">
                        <span>Inv: {inwardForm.invoiceNumber || '-'}</span>
                        <span className="text-purple-700">Challan: {inwardForm.challanNumber || '-'}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-semibold flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Challan / Inward Date:</span>
                      </span>
                      <div className="font-bold text-[color:var(--crm-text-primary)] text-xs bg-[color:var(--crm-bg-app)] p-2 rounded-lg border border-[color:var(--crm-border-default)]">
                        {inwardForm.invoiceDate || '01/08/2026'}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-semibold flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-crm-brand-600" />
                        <span>Vehicle No. / Transporter:</span>
                      </span>
                      <div className="font-mono font-bold text-[color:var(--crm-text-primary)] text-xs bg-[color:var(--crm-bg-app)] p-2 rounded-lg border border-[color:var(--crm-border-default)]">
                        {inwardForm.vehicleNumber || 'GJ-02-AT-3826'}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-semibold flex items-center gap-1">
                        <FolderKanban className="w-3.5 h-3.5 text-purple-600" />
                        <span>Project / Job Reference:</span>
                      </span>
                      <div className="font-mono font-bold text-crm-brand-700 text-xs bg-[color:var(--crm-bg-app)] p-2 rounded-lg border border-[color:var(--crm-border-default)]">
                        {inwardForm.projectNumber || inwardForm.jobNumber || 'PRJ-2026-001'}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-semibold flex items-center gap-1">
                        <Scale className="w-3.5 h-3.5 text-rose-600" />
                        <span>Weight:</span>
                      </span>
                      <div className="font-mono font-bold text-[color:var(--crm-text-primary)] text-xs bg-[color:var(--crm-bg-app)] p-2 rounded-lg border border-[color:var(--crm-border-default)]">
                        {inwardForm.weight || '14.750 KG'}
                      </div>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                      <span className="text-[11px] text-[color:var(--crm-text-secondary)] font-semibold flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-stone-600" />
                        <span>Received By / Handover Staff:</span>
                      </span>
                      <div className="font-medium text-[color:var(--crm-text-primary)] text-xs bg-[color:var(--crm-bg-app)] p-2 rounded-lg border border-[color:var(--crm-border-default)]">
                        {inwardForm.receivedBy || 'Store Inward Team / Harsh'}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveInwardDetails} className="space-y-3 bg-[color:var(--crm-bg-app)] p-4 rounded-xl border border-[color:var(--crm-border-default)]">
                  <div className="text-xs font-bold text-[color:var(--crm-text-primary)] mb-1 flex items-center justify-between">
                    <span>Edit Inward Provenance Details</span>
                    <button
                      type="button"
                      onClick={() => setIsEditingInward(false)}
                      className="text-xs text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Supplier Name *</label>
                      <input
                        type="text"
                        value={inwardForm.supplierName}
                        onChange={(e) => setInwardForm({ ...inwardForm, supplierName: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-medium text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. UMA FABRICATION & ENG"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Invoice Number</label>
                      <input
                        type="text"
                        value={inwardForm.invoiceNumber}
                        onChange={(e) => setInwardForm({ ...inwardForm, invoiceNumber: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-mono text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. 402"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Delivery Challan Number</label>
                      <input
                        type="text"
                        value={inwardForm.challanNumber}
                        onChange={(e) => setInwardForm({ ...inwardForm, challanNumber: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-mono text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. CH-402"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Challan / Invoice Date</label>
                      <input
                        type="text"
                        value={inwardForm.invoiceDate}
                        onChange={(e) => setInwardForm({ ...inwardForm, invoiceDate: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. 01/08/2026"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Vehicle Number</label>
                      <input
                        type="text"
                        value={inwardForm.vehicleNumber}
                        onChange={(e) => setInwardForm({ ...inwardForm, vehicleNumber: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-mono text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. GJ-02-AT-3826 or BY HARSH"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Project Reference</label>
                      <input
                        type="text"
                        value={inwardForm.projectNumber || inwardForm.jobNumber}
                        onChange={(e) => setInwardForm({ ...inwardForm, projectNumber: e.target.value, jobNumber: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-mono text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. PRJ-26-130 or UMA FOOD"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Material Weight</label>
                      <input
                        type="text"
                        value={inwardForm.weight}
                        onChange={(e) => setInwardForm({ ...inwardForm, weight: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs font-mono text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. 14.750 KG"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[color:var(--crm-text-primary)] mb-1">Received By / Handover</label>
                      <input
                        type="text"
                        value={inwardForm.receivedBy}
                        onChange={(e) => setInwardForm({ ...inwardForm, receivedBy: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-white border border-[color:var(--crm-border-default)] rounded-lg text-xs text-[color:var(--crm-text-primary)] focus:outline-none focus:ring-1 focus:ring-crm-brand-700"
                        placeholder="e.g. Store Inward Team"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditingInward(false)}
                      className="px-3 py-1.5 text-xs text-[color:var(--crm-text-secondary)] hover:text-[color:var(--crm-text-primary)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-crm-brand-700 hover:bg-crm-brand-800 rounded-lg shadow-2xs cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Inward Info</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-[color:var(--crm-border-default)] bg-[color:var(--crm-bg-app)] flex items-center justify-between">
              <span className="text-[11px] text-[color:var(--crm-text-secondary)]">
                Linked directly to Uma Technofab Material Inward Physical Register.
              </span>
              <button
                type="button"
                onClick={() => setSelectedItemForInward(null)}
                className="px-4 py-1.5 text-xs font-bold text-[color:var(--crm-text-primary)] bg-white border border-[color:var(--crm-border-default)] hover:bg-[color:var(--crm-surface-subtle)] rounded-lg shadow-2xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
