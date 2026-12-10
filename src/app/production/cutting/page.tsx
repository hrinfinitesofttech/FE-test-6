'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

import { Header, Table } from '../../../components/shared/listKit';
import { btnGhost, errText, ProgressBar } from '../../../components/shared/ui';
import { f, nestGet, WORK_STATUS, when } from '../../../components/shared/nesting';

/** Production's view of Nesting: what has been cut and in what quantity, so the next work can start. */
export default function ProductionCuttingPage() {
  const [works, setWorks] = useState<any[] | null>(null);
  const [problem, setProblem] = useState('');
  const load = useCallback(async () => {
    try {
      const data: any = await nestGet('works/');
      setWorks((data?.items || []).filter((w: any) => ['accepted', 'cutting', 'done'].includes(w.status)));
      setProblem('');
    } catch (e: any) {
      setWorks([]);
      setProblem(errText(e, 'Could not load the cutting status'));
    }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);

  return (
    <div className="space-y-3">
      <Header title="Cutting Status" hint="Cutting done by Nesting, with the quantity ready for the next work." problem={problem}
        action={<button className={btnGhost} onClick={load}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>} />
      <Table head={['Work', 'Project', 'Part', 'Cut', 'Status']} rows={works} empty="No cutting work yet">
        {works?.map((w) => (
          <tr key={w.id}>
            <td className="font-bold">{w.number}</td>
            <td>{f(w, 'project_type') === 'external' ? f(w, 'customer_name') : f(w, 'project_name')}</td>
            <td>{f(w, 'task_name')}</td>
            <td className="min-w-[120px]"><b>{f(w, 'done_qty')}</b> of {w.quantity}<ProgressBar value={(f(w, 'done_qty') / w.quantity) * 100} tone={w.status === 'done' ? 'green' : 'brand'} /></td>
            <td><span className={`px-2 py-0.5 rounded-md border font-bold whitespace-nowrap ${WORK_STATUS[w.status]?.cls}`}>{WORK_STATUS[w.status]?.label}</span>
              {f(w, 'done_at') && <div className="text-[11px] text-slate-500">{when(f(w, 'done_at'))}</div>}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
