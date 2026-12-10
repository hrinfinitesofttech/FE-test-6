import { request } from '@/lib/apiClient';

export interface TplLine {
  id: string; partNumber: string; description: string; pCode: string; thk: string; size: string; mat: string; quantity: number; remarks: string;
}
export interface BomTemplate {
  id: number; name: string; machineName: string; description: string; items: any[]; createdBy: string; updatedAt: string;
}

export const P_CODES = [['C', 'C (Cutting)'], ['B', 'B (Bending)'], ['OC', 'OC (Other Cutting)'], ['P', 'P (Purchase)'], ['M', 'M (Machining)']];

export const loadTemplates = async (): Promise<BomTemplate[]> => {
  const res: any = await request('/designer/bom-templates/', { method: 'GET' }, true);
  return Array.isArray(res) ? res : res?.items || res?.results || [];
};

export const blankLine = (): TplLine => ({
  id: `ln-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  partNumber: '', description: '', pCode: 'C', thk: '', size: '', mat: '', quantity: 1, remarks: '',
});

/** Lines of a saved BOM / default BOM, ready to be edited in a form. */
export const copyLines = (items: any[] = []): TplLine[] =>
  items.map((it) => ({
    ...blankLine(),
    partNumber: it.partNumber || '',
    description: it.description || it.itemName || '',
    pCode: it.pCode || 'C',
    thk: String(it.thk ?? ''),
    size: String(it.size || it.specification || ''),
    mat: it.mat || it.material || '',
    quantity: Number(it.quantity) || 1,
    remarks: it.remarks || '',
  }));
