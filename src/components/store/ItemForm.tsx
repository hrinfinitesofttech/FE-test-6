'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PackagePlus } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ERPFormLayout, ERPFormSection, ERPFormGrid, ERPInput, ERPSelect } from '../ui/ERPFormLayout';
import { ItemMaster } from '../../types/store';
import { fullItemName } from './itemName';
import { GRADES, UNITS, codePrefix, kgPerPiece, useCategoryTree } from './catalog';
import { StockInDialog } from './StockInDialog';

type Form = {
  category: string; subCategory: string; variant: string; itemName: string; materialGrade: string;
  thicknessMm: string; lengthMm: string; widthMm: string; size: string; brandMake: string;
  uom: string; altUnit: string; altFactor: string; hsnSac: string; gstRate: number; rate: string;
  storageLocation: string; minimumStock: string; maximumStock: string; openingStock: string; remarks: string;
};

const EMPTY: Form = {
  category: '', subCategory: '', variant: '', itemName: '', materialGrade: '', thicknessMm: '', lengthMm: '', widthMm: '',
  size: '', brandMake: '', uom: 'NOS', altUnit: '', altFactor: '', hsnSac: '', gstRate: 18, rate: '',
  storageLocation: '', minimumStock: '', maximumStock: '', openingStock: '', remarks: '',
};
const s = (v: unknown) => (v === null || v === undefined || v === 0 ? '' : String(v));
const num = (v: string) => (String(v).trim() === '' ? null : Number(v));

/** Text box with a pick list under it (types / sizes, grades); anything else can be typed too. */
function ListInput({ label, value, onChange, options, placeholder, id }: {
  label: string; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; id: string;
}) {
  return (
    <div className="flex flex-col space-y-1">
      <label className="text-xs font-medium text-slate-600">{label}</label>
      <input
        list={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-9 px-3 text-[13px] bg-white border border-[#CBD5E1] rounded-lg text-slate-900 placeholder:text-slate-400"
      />
      <datalist id={id}>{options.map((o) => <option key={o} value={o} />)}</datalist>
    </div>
  );
}

/**
 * Item master form (new item and edit): Category -> Sub Category -> Type / Size, grade, thickness x length x width,
 * unit with a second unit (KG <-> NOS for plates), storage location, min / max stock and stock put in by hand.
 */
export function ItemForm({ item }: { item?: ItemMaster }) {
  const router = useRouter();
  const { addItemMaster, updateItemMaster, uoms, allItemMasters, stockBalances } = useERP() as any;
  const { tree } = useCategoryTree();
  const editing = !!item;
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [errorSummary, setErrorSummary] = useState('');
  const [stockOpen, setStockOpen] = useState(false);
  const [stockNow, setStockNow] = useState<number | null>(null);
  const autoName = useRef('');            // the name the form filled in from the sub-category
  const altAuto = useRef(true);           // the second unit follows the plate weight until it is typed by hand

  useEffect(() => {
    if (!item) return;
    const a = item as any;
    setF({
      category: item.category || '', subCategory: item.subCategory || a.sub_category || '', variant: item.variant || '',
      itemName: item.baseName || a.base_name || item.itemName || '', materialGrade: item.materialGrade || a.material_grade || '',
      thicknessMm: s(item.thicknessMm ?? a.thickness_mm), lengthMm: s(item.lengthMm ?? a.length_mm), widthMm: s(item.widthMm ?? a.width_mm),
      size: item.size || '', brandMake: item.brandMake || a.brand_make || '', uom: item.uom || 'NOS',
      altUnit: item.altUnit || '', altFactor: s(item.altFactor), hsnSac: item.hsnSac || '',
      gstRate: Number(item.gstRate ?? 18), rate: s(item.standardCost ?? a.unit_cost),
      storageLocation: item.storageLocation || '', minimumStock: s(item.minimumStock), maximumStock: s(item.maximumStock),
      openingStock: '', remarks: item.description || '',
    });
    altAuto.current = !item.altUnit;
    // filled once per item: a background refresh of the app data must not wipe what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const set = (patch: Partial<Form>) => setF((p) => ({ ...p, ...patch }));
  const main = tree.find((m) => m.name === f.category);
  const sub = main?.subs.find((x) => x.name === f.subCategory);
  const kg = kgPerPiece(f.materialGrade, f.thicknessMm, f.lengthMm, f.widthMm);

  // plate / sheet in KG: 1 NOS = its weight
  useEffect(() => {
    if (altAuto.current && kg > 0 && f.uom.toUpperCase() === 'KG') setF((p) => ({ ...p, altUnit: 'NOS', altFactor: String(kg) }));
  }, [kg, f.uom]);

  const pickCategory = (name: string) => {
    if (autoName.current && f.itemName === autoName.current) { set({ category: name, subCategory: '', variant: '', itemName: '' }); autoName.current = ''; return; }
    set({ category: name, subCategory: '', variant: '' });
  };
  const pickSub = (name: string) => {
    const patch: Partial<Form> = { subCategory: name, variant: '' };
    if (name && (!f.itemName.trim() || f.itemName === autoName.current)) { patch.itemName = name; autoName.current = name; }
    // MS / SS 304 / SS 316 raw material: the grade follows the sub-category when none is given
    if (!f.materialGrade && f.category === 'Raw Material') {
      if (/^MS /.test(name)) patch.materialGrade = 'IS 2062';
      else if (/316/.test(name)) patch.materialGrade = 'SS316';
      else if (/^SS /.test(name)) patch.materialGrade = 'SS304';
    }
    set(patch);
  };

  const fullName = fullItemName(f.itemName, {
    variant: f.variant, size: f.size, grade: f.materialGrade, brand: f.brandMake, t: f.thicknessMm, l: f.lengthMm, w: f.widthMm,
  });
  const nextCode = useMemo(() => {
    if (editing) return item?.itemCode || '';
    const prefix = codePrefix(tree, f.category, f.subCategory);
    const taken = new Set((allItemMasters || []).map((i: ItemMaster) => String(i.itemCode || '').toLowerCase()));
    let n = 1;
    while (taken.has(`${prefix}-${String(n).padStart(3, '0')}`.toLowerCase())) n++;
    return `${prefix}-${String(n).padStart(3, '0')}`;
  }, [editing, item, tree, f.category, f.subCategory, allItemMasters]);

  const unitOptions = useMemo(() => {
    const list = [...UNITS, ...(uoms || []).map((u: any) => String(u.uomCode || u.code || '').toUpperCase())];
    if (f.uom) list.unshift(f.uom);
    return Array.from(new Set(list.filter(Boolean)));
  }, [uoms, f.uom]);

  const currentStock = useMemo(() => {
    if (stockNow !== null) return stockNow;
    if (!item) return 0;
    const code = (item.itemCode || '').toLowerCase();
    const rows = (stockBalances || []).filter((r: any) => String(r.itemCode || r.item_code || '').toLowerCase() === code);
    if (rows.length) return rows.reduce((t: number, r: any) => t + (Number(r.availableQty ?? r.quantity ?? 0) || 0), 0);
    return Number(item.currentStock || 0);
  }, [item, stockBalances, stockNow]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorSummary('');
    const errs: Record<string, string> = {};
    if (!f.category) errs.category = 'Pick the category.';
    if (main && main.subs.length && !f.subCategory) errs.subCategory = 'Pick the sub category.';
    if (!f.itemName.trim()) errs.itemName = 'Write the item name.';
    if (!f.uom) errs.uom = 'Pick the unit.';
    if (f.altUnit && !(Number(f.altFactor) > 0)) errs.altFactor = `How many ${f.uom} is 1 ${f.altUnit}?`;
    if (num(f.minimumStock) !== null && num(f.maximumStock) !== null && Number(f.maximumStock) && Number(f.maximumStock) < Number(f.minimumStock)) {
      errs.maximumStock = 'Maximum is below the minimum.';
    }
    setErrors(errs);
    if (Object.keys(errs).length) { setErrorSummary('Please fill the marked fields.'); return; }

    const rate = Number(f.rate) || 0;
    const payload: any = {
      itemName: fullName, baseName: f.itemName.trim(), category: f.category, subCategory: f.subCategory,
      variant: f.variant.trim(), materialGrade: f.materialGrade.trim(), thicknessMm: num(f.thicknessMm),
      lengthMm: num(f.lengthMm), widthMm: num(f.widthMm), size: f.size.trim(), brandMake: f.brandMake.trim(),
      uom: f.uom, altUnit: f.altUnit, altFactor: f.altUnit ? Number(f.altFactor) || 0 : 0,
      hsnSac: f.hsnSac.trim(), gstRate: Number(f.gstRate), standardCost: rate, defaultPurchaseRate: rate,
      storageLocation: f.storageLocation.trim(), minimumStock: Number(f.minimumStock) || 0,
      maximumStock: Number(f.maximumStock) || 0, reorderLevel: Number(f.minimumStock) || 0,
      description: f.remarks.trim(), specification: f.size.trim(),
    };
    setSaving(true);
    if (editing && item) {
      const ok = await updateItemMaster(item.id, payload);
      setSaving(false);
      if (ok) router.push('/store/items?updated=' + encodeURIComponent(item.itemCode || fullName));
      else setErrorSummary('The changes were not saved. Please try again.');
      return;
    }
    const res = await addItemMaster({
      ...payload, itemCode: '', itemType: f.category === 'Raw Material' ? 'Raw Material' : 'Consumable', status: 'Active',
      openingStock: Number(f.openingStock) || 0,
    });
    setSaving(false);
    if (res) router.push('/store/items?created=' + encodeURIComponent(`${res.itemCode || res.item_code || ''} ${fullName}`.trim()));
    else setErrorSummary('The item was not saved. Please check and try again.');
  };

  return (
    <ERPFormLayout
      breadcrumbs={['DASHBOARD', 'STORE', 'ITEM MASTER', editing ? 'EDIT' : 'CREATE']}
      actionTitle={editing ? 'UPDATE' : 'CREATE'}
      backHref="/store/items"
      onSubmit={submit}
      isSubmitting={saving}
      submitLabel={editing ? 'Save changes' : 'Save Item'}
      errorSummary={errorSummary}
    >
      <ERPFormSection number="1." title="Category & Item" defaultExpanded>
        <ERPFormGrid>
          <ERPSelect label="Category" required value={f.category} error={errors.category}
            onChange={(e: any) => pickCategory(e.target.value)}
            options={[{ label: '— pick —', value: '' }, ...tree.map((m) => ({ label: m.name, value: m.name })),
              ...(f.category && !main ? [{ label: `${f.category} (old)`, value: f.category }] : [])]} />
          <ERPSelect label="Sub Category" required={!main || main.subs.length > 0} value={f.subCategory} error={errors.subCategory}
            disabled={!main || !main.subs.length}
            onChange={(e: any) => pickSub(e.target.value)}
            options={[{ label: main && !main.subs.length ? '— none —' : '— pick —', value: '' }, ...(main?.subs || []).map((x) => ({ label: x.name, value: x.name })),
              ...(f.subCategory && !sub ? [{ label: `${f.subCategory} (old)`, value: f.subCategory }] : [])]} />
          <ListInput id="item-variant" label="Type / Size" value={f.variant} onChange={(v) => set({ variant: v })}
            options={sub?.options || []} placeholder={sub?.options.length ? `e.g. ${sub.options.slice(0, 3).join(', ')}` : 'e.g. 5mm'} />
          <ERPInput label="Item Name" required value={f.itemName} error={errors.itemName}
            onChange={(e) => { set({ itemName: e.target.value }); autoName.current = ''; }} placeholder="e.g. MS Plate" />
          <ListInput id="item-grade" label="Material Grade" value={f.materialGrade} onChange={(v) => set({ materialGrade: v })}
            options={GRADES} placeholder="IS 2062, SS304, SS316" />
          <ERPInput label={editing ? 'Item Code' : 'Item Code (given on save)'} value={nextCode} disabled />
        </ERPFormGrid>
        <div className="mt-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
          Full name: <b className="text-slate-900">{fullName || '—'}</b>
        </div>
      </ERPFormSection>

      <ERPFormSection number="2." title="Size" subtitle="Plates, sheets, pipes and bars: in mm" isCollapsible defaultExpanded>
        <ERPFormGrid>
          <ERPInput label="Thickness (mm)" type="number" value={f.thicknessMm} onChange={(e) => set({ thicknessMm: e.target.value })} placeholder="5" />
          <ERPInput label="Length (mm)" type="number" value={f.lengthMm} onChange={(e) => set({ lengthMm: e.target.value })} placeholder="2500" />
          <ERPInput label="Width (mm)" type="number" value={f.widthMm} onChange={(e) => set({ widthMm: e.target.value })} placeholder="1250" />
          <ERPInput label="Other Size / Spec" value={f.size} onChange={(e) => set({ size: e.target.value })} placeholder='M10, 2" NB Sch 10, 6205 ZZ' />
          <ERPInput label="Brand / Make" value={f.brandMake} onChange={(e) => set({ brandMake: e.target.value })} placeholder="Jindal, SKF, L&T" />
        </ERPFormGrid>
        {kg > 0 && (
          <div className="mt-3 text-xs text-emerald-800 font-semibold">
            1 piece ≈ {kg} kg ({/ss|30\d|31\d/i.test(f.materialGrade) ? 'SS 8.0' : 'MS 7.85'} g/cm³)
          </div>
        )}
      </ERPFormSection>

      <ERPFormSection number="3." title="Unit, Rate & Tax" isCollapsible defaultExpanded>
        <ERPFormGrid>
          <ERPSelect label="Stock Unit" required value={f.uom} error={errors.uom} onChange={(e: any) => set({ uom: e.target.value })}
            options={unitOptions.map((u) => ({ label: u, value: u }))} />
          <ERPSelect label="Second Unit" value={f.altUnit}
            onChange={(e: any) => { altAuto.current = false; set({ altUnit: e.target.value, altFactor: e.target.value ? f.altFactor : '' }); }}
            options={[{ label: '— none —', value: '' }, ...UNITS.filter((u) => u !== f.uom.toUpperCase()).map((u) => ({ label: u, value: u }))]} />
          <ERPInput label={f.altUnit ? `1 ${f.altUnit} = how many ${f.uom}` : 'Conversion'} type="number" value={f.altFactor}
            disabled={!f.altUnit} error={errors.altFactor}
            onChange={(e) => { altAuto.current = false; set({ altFactor: e.target.value }); }} placeholder={f.altUnit ? 'e.g. 122.656' : 'pick a second unit'} />
          <ERPInput label={`Rate (₹ per ${f.uom || 'unit'})`} type="number" value={f.rate} onChange={(e) => set({ rate: e.target.value })} placeholder="Purchase rate" />
          <ERPInput label="HSN Code" value={f.hsnSac} onChange={(e) => set({ hsnSac: e.target.value })} placeholder="7208" />
          <ERPSelect label="GST %" value={f.gstRate} onChange={(e: any) => set({ gstRate: Number(e.target.value) })}
            options={[18, 12, 28, 5, 0].map((g) => ({ label: `${g}%`, value: g }))} />
        </ERPFormGrid>
      </ERPFormSection>

      <ERPFormSection number="4." title="Stock & Location" isCollapsible defaultExpanded
        rightAction={editing ? (
          <button type="button" onClick={() => setStockOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold">
            <PackagePlus className="w-3.5 h-3.5" /> Stock In
          </button>
        ) : undefined}>
        <ERPFormGrid>
          <ERPInput label="Storage Location" value={f.storageLocation} onChange={(e) => set({ storageLocation: e.target.value })} placeholder="Rack A-01" />
          <ERPInput label="Minimum Stock" type="number" value={f.minimumStock} onChange={(e) => set({ minimumStock: e.target.value })} />
          <ERPInput label="Maximum Stock" type="number" value={f.maximumStock} error={errors.maximumStock} onChange={(e) => set({ maximumStock: e.target.value })} />
          {editing ? (
            <ERPInput label={`Stock now (${f.uom})`} value={Number(currentStock.toFixed(3))} disabled />
          ) : (
            <ERPInput label={`Opening Stock (${f.uom})`} type="number" value={f.openingStock} onChange={(e) => set({ openingStock: e.target.value })} placeholder="What is in the store today" />
          )}
          <ERPInput label="Remarks" value={f.remarks} onChange={(e) => set({ remarks: e.target.value })} className="sm:col-span-2" />
        </ERPFormGrid>
        {!editing && f.altUnit && Number(f.altFactor) > 0 && Number(f.openingStock) > 0 && (
          <div className="mt-2 text-xs text-slate-600">
            = {Number((Number(f.openingStock) / Number(f.altFactor)).toFixed(2))} {f.altUnit}
          </div>
        )}
      </ERPFormSection>

      {editing && item && (
        <StockInDialog
          item={stockOpen ? item : null}   // as saved: the server converts with the saved second unit
          currentStock={currentStock}
          onClose={() => setStockOpen(false)}
          onDone={(r) => { setStockNow(Number(r.stock) || 0); if (r.location) set({ storageLocation: r.location }); }}
        />
      )}
    </ERPFormLayout>
  );
}
