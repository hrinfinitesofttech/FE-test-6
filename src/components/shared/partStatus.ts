/** Where a design part stands between Design, Nesting and Production. */
export type PartStatus = 'design_pending' | 'ready' | 'nesting' | 'waiting' | 'rejected' | 'cutting' | 'partly_cut' | 'cut';

export const PART_STATUS: Record<PartStatus, { label: string; cls: string }> = {
  design_pending: { label: 'Design pending', cls: 'bg-white text-amber-700 border-amber-300 border-dashed' },
  ready: { label: 'Not started', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  nesting: { label: 'Plate being set', cls: 'bg-violet-100 text-violet-800 border-violet-200' },
  waiting: { label: 'Waiting for approval', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  rejected: { label: 'Rejected — start again', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
  cutting: { label: 'Approved — cutting', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
  partly_cut: { label: 'Partly cut', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  cut: { label: 'Done — ready for production', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
};

export const partStatus = (s?: string) => PART_STATUS[(s || 'ready') as PartStatus] || PART_STATUS.ready;

/** Parts grouped by design job, with how much of each job is cut. */
export function groupByProject(parts: any[]) {
  const map = new Map<string, any>();
  for (const p of parts) {
    const id = String(p.designJobId ?? p.design_job_id);
    if (!map.has(id)) {
      map.set(id, {
        id, project: p.projectNumber || p.project_number || p.designJobNumber || p.design_job_number || '',
        projectId: p.projectId || p.project_id || '',
        designJobNumber: p.designJobNumber || p.design_job_number || '', product: p.productName || p.product_name || '',
        customer: p.customerName || p.customer_name || '', parts: [] as any[],
      });
    }
    map.get(id).parts.push(p);
  }
  return Array.from(map.values()).map((g) => {
    const by = (s: PartStatus) => g.parts.filter((p: any) => p.status === s).length;
    const total = g.parts.length;
    const done = by('cut');
    const last = g.parts.reduce((m: string, p: any) => (String(p.uploadedAt || p.uploaded_at || '') > m ? String(p.uploadedAt || p.uploaded_at) : m), '');
    return {
      ...g, total, done, waiting: by('waiting'), cutting: by('cutting') + by('partly_cut'), rejected: by('rejected'),
      notStarted: by('ready') + by('nesting'), percent: total ? Math.round((done / total) * 100) : 0, lastUpload: last,
    };
  }).sort((a, b) => b.lastUpload.localeCompare(a.lastUpload));
}
